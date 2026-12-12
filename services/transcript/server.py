"""Loopback-only VAS Library + Transcript worker. Media bytes never enter transcript records."""
from __future__ import annotations
import argparse
import concurrent.futures
import hashlib
import importlib.util
import json
import mimetypes
import os
from pathlib import Path
import sqlite3
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

ROOT = Path(__file__).resolve().parents[2]
def stamp():
    return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
def uid():
    return str(uuid.uuid4())

class Conflict(Exception):
    pass

class Repository:
    def __init__(self, directory: Path):
        self.root = directory.resolve()
        self.library = self.root / 'library'
        self.library.mkdir(parents=True, exist_ok=True)
        self.database = self.root / 'transcript.sqlite3'
        with self.connect() as db:
            db.executescript('''
                PRAGMA journal_mode=WAL;
                CREATE TABLE IF NOT EXISTS library_assets(id TEXT PRIMARY KEY, path TEXT NOT NULL, payload TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS transcripts(id TEXT PRIMARY KEY, media_asset_id TEXT NOT NULL, storage_version INTEGER NOT NULL, payload TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS transcript_segments(id TEXT PRIMARY KEY, transcript_id TEXT NOT NULL, start_ms INTEGER NOT NULL, end_ms INTEGER NOT NULL, original_text TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS transcript_words(id TEXT PRIMARY KEY, segment_id TEXT NOT NULL, start_ms INTEGER NOT NULL, end_ms INTEGER NOT NULL, payload TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS asr_runs(id TEXT PRIMARY KEY, payload TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS audit_snapshots(transcript_id TEXT NOT NULL, storage_version INTEGER NOT NULL, at TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(transcript_id, storage_version));
            ''')
            for row in db.execute('SELECT id,payload FROM asr_runs').fetchall():
                run = json.loads(row['payload'])
                if run['status'] in ('queued', 'running'):
                    run.update(status='failed', error='Worker restarted before completion. Start a fresh run; source media is preserved.')
                    db.execute('UPDATE asr_runs SET payload=? WHERE id=?', (json.dumps(run), row['id']))

    def connect(self):
        db = sqlite3.connect(self.database, timeout=20)
        db.row_factory = sqlite3.Row
        return db

    def asset(self, asset_id):
        with self.connect() as db:
            row = db.execute('SELECT * FROM library_assets WHERE id=?', (asset_id,)).fetchone()
        if not row:
            raise ValueError('Library asset not found.')
        return json.loads(row['payload']), self.library / row['path']

    def assets(self):
        with self.connect() as db:
            return [json.loads(r['payload']) for r in db.execute('SELECT payload FROM library_assets ORDER BY rowid DESC')]

    def register(self, path: Path, name: str, media_type: str, digest: str, size: int):
        import av
        with av.open(str(path)) as media:
            if not media.streams.audio:
                raise ValueError('The imported asset has no audio track.')
            duration = round((media.duration or 0) / 1000)
            if duration <= 0:
                stream = media.streams.audio[0]
                duration = round(float(stream.duration * stream.time_base) * 1000) if stream.duration else 0
            if duration <= 0:
                raise ValueError('Media duration could not be read.')
        asset = dict(id=path.stem, name=name, mediaType=media_type, durationMs=duration, bytes=size, sha256=digest, createdAt=stamp(), location='library')
        with self.connect() as db:
            db.execute('INSERT INTO library_assets VALUES(?,?,?)', (asset['id'], path.name, json.dumps(asset)))
        return asset

    def transcripts(self):
        with self.connect() as db:
            return [json.loads(r['payload']) for r in db.execute('SELECT payload FROM transcripts ORDER BY rowid DESC')]

    def create_transcript(self, bundle):
        self.validate(bundle)
        with self.connect() as db:
            db.execute('INSERT INTO transcripts VALUES(?,?,?,?)', (bundle['document']['id'], bundle['asset']['id'], 1, json.dumps(bundle)))
            for segment in bundle['segments']:
                db.execute('INSERT INTO transcript_segments VALUES(?,?,?,?,?)', (segment['id'], bundle['document']['id'], segment['startMs'], segment['endMs'], segment['originalText']))
            for word in bundle['words']:
                db.execute('INSERT INTO transcript_words VALUES(?,?,?,?,?)', (word['id'], word['segmentId'], word['startMs'], word['endMs'], json.dumps(word)))
            db.execute('INSERT INTO audit_snapshots VALUES(?,?,?,?)', (bundle['document']['id'], 1, stamp(), json.dumps(bundle)))

    def validate(self, b):
        if b.get('schemaVersion') != 1 or not isinstance(b.get('storageVersion'), int):
            raise ValueError('Invalid transcript schema.')
        document, asset = b['document'], b['asset']
        original, _ = self.asset(asset['id'])
        if asset != original or document['mediaAssetId'] != asset['id']:
            raise ValueError('Media identity is immutable.')
        for table in ('segments', 'words', 'speakers', 'annotations', 'translations', 'proposals', 'handoffs', 'revisions', 'events'):
            rows = b[table]
            if not isinstance(rows, list) or len({r['id'] for r in rows}) != len(rows):
                raise ValueError('Duplicate or malformed record identities.')
        segments = {s['id']: s for s in b['segments']}
        for s in segments.values():
            if s['transcriptId'] != document['id'] or not 0 <= s['startMs'] < s['endMs'] <= asset['durationMs'] or not isinstance(s['originalText'], str):
                raise ValueError('Invalid source segment bounds.')
        for w in b['words']:
            s = segments[w['segmentId']]
            if not s['startMs'] <= w['startMs'] <= w['endMs'] <= s['endMs']:
                raise ValueError('Word timing escaped its source segment.')
        for item in b['annotations'] + b['translations']:
            if item['segmentId'] not in segments:
                raise ValueError('Annotation or translation lost its source.')
        for item in b['proposals'] + b['handoffs']:
            if item['mediaAssetId'] != asset['id'] or item['transcriptId'] != document['id'] or item['applied'] is not False:
                raise ValueError('Downstream writes are not implemented by the Transcript worker.')
            ranges = item.get('sourceRanges', item.get('ranges', []))
            if not ranges:
                raise ValueError('An edit requires source ranges.')
            for r in ranges:
                s = segments[r['segmentId']]
                if not s['startMs'] <= r['startMs'] < r['endMs'] <= s['endMs']:
                    raise ValueError('An edit range escaped its source.')

    def save(self, transcript_id, b):
        self.validate(b)
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            row = db.execute('SELECT payload, storage_version FROM transcripts WHERE id=?', (transcript_id,)).fetchone()
            if not row:
                raise ValueError('Transcript not found.')
            old = json.loads(row['payload'])
            if row['storage_version'] != b['storageVersion']:
                raise Conflict('A newer saved version exists. Reload before editing.')
            if b['document']['id'] != transcript_id or b['words'] != old['words']:
                raise ValueError('Source identity and aligned words are immutable. Retranscription creates a new document.')
            frozen = lambda values: [(s['id'], s['transcriptId'], s['startMs'], s['endMs'], s['originalText']) for s in values]
            if frozen(b['segments']) != frozen(old['segments']):
                raise ValueError('Original segment text and timing are immutable.')
            if b['document']['revision'] < old['document']['revision'] or b['document']['revision'] > old['document']['revision'] + 1:
                raise ValueError('Transcript revisions must advance monotonically.')
            for table in ('revisions', 'events'):
                if b[table][:len(old[table])] != old[table]:
                    raise ValueError('Existing audit history cannot be rewritten.')
            version = row['storage_version'] + 1
            b = dict(b, storageVersion=version)
            db.execute('UPDATE transcripts SET storage_version=?,payload=? WHERE id=?', (version, json.dumps(b), transcript_id))
            db.execute('INSERT INTO audit_snapshots VALUES(?,?,?,?)', (transcript_id, version, stamp(), json.dumps(b)))
        return version

    def put_run(self, run):
        with self.connect() as db:
            db.execute('INSERT OR REPLACE INTO asr_runs VALUES(?,?)', (run['id'], json.dumps(run)))

    def run(self, run_id):
        with self.connect() as db:
            row = db.execute('SELECT payload FROM asr_runs WHERE id=?', (run_id,)).fetchone()
        if not row:
            raise ValueError('Transcription run not found.')
        return json.loads(row['payload'])

class Worker:
    def __init__(self, repository, model_path):
        self.repo, self.model_path = repository, Path(model_path).resolve()
        self.pool = concurrent.futures.ThreadPoolExecutor(max_workers=1)
        self.model = None
        self.cancelled = set()
        self.lock = threading.Lock()

    def health(self):
        return dict(service='vas-transcript-worker', schemaVersion=1, engine='faster-whisper 1.2.1 / CPU int8', engineInstalled=bool(importlib.util.find_spec('faster_whisper')), modelReady=(self.model_path / 'model.bin').is_file(), model=self.model_path.name, storage='SQLite / canonical Library asset references', diarization=False)

    def start(self, asset_id, language='auto', previous=None):
        asset, _ = self.repo.asset(asset_id)
        if not self.health()['modelReady']:
            raise ValueError('Local model is unavailable. Run the documented setup command first.')
        if language not in ('auto', 'en', 'ar'):
            raise ValueError('Choose auto, en or ar. Additional language codes require adapter configuration.')
        if previous and not any(b['document']['id'] == previous and b['asset']['id'] == asset_id for b in self.repo.transcripts()):
            raise ValueError('Previous transcript must reference the same media asset.')
        run = dict(id=uid(), assetId=asset_id, language=language, status='queued', processedMs=0, durationMs=asset['durationMs'], transcriptId=None, error=None, createdAt=stamp(), previousTranscriptId=previous)
        self.repo.put_run(run)
        self.pool.submit(self.execute, run['id'])
        return run

    def cancel(self, run_id):
        with self.lock:
            run = self.repo.run(run_id)
            if run['status'] not in ('queued', 'running'):
                return run
            self.cancelled.add(run_id)
            run['status'] = 'cancelled'
            self.repo.put_run(run)
        return run

    def execute(self, run_id):
        run = self.repo.run(run_id)
        if run_id in self.cancelled:
            return
        try:
            from faster_whisper import WhisperModel
            if self.model is None:
                self.model = WhisperModel(str(self.model_path), device='cpu', compute_type='int8', cpu_threads=4, local_files_only=True)
            run['status'] = 'running'
            self.repo.put_run(run)
            asset, path = self.repo.asset(run['assetId'])
            stream, info = self.model.transcribe(str(path), language=None if run['language'] == 'auto' else run['language'], word_timestamps=True, vad_filter=True, condition_on_previous_text=False, beam_size=5)
            document_id = uid()
            segments, words = [], []
            for segment in stream:
                if run_id in self.cancelled:
                    return
                start, end = max(0, round(segment.start * 1000)), min(asset['durationMs'], round(segment.end * 1000))
                if end <= start or not segment.text.strip():
                    continue
                segment_id = uid()
                record = dict(id=segment_id, transcriptId=document_id, speakerId=None, startMs=start, endMs=end, originalText=segment.text.strip(), correctedText=None, reviewStatus='unreviewed', flags=[])
                for word in segment.words or []:
                    confidence = min(1., max(0., float(word.probability)))
                    words.append(dict(id=uid(), segmentId=segment_id, text=word.word, startMs=max(start, min(end, round(word.start * 1000))), endMs=max(start, min(end, round(word.end * 1000))), asrConfidence=confidence))
                    if confidence < .7 and 'low-confidence' not in record['flags']:
                        record['flags'].append('low-confidence')
                segments.append(record)
                run['processedMs'] = end
                with self.lock:
                    if run_id in self.cancelled:
                        return
                    self.repo.put_run(run)
            if not segments:
                raise ValueError('No speech was detected. The media remains in Library; no transcript was invented.')
            document = dict(id=document_id, workspaceId='vas-workspace', mediaAssetId=asset['id'], title=asset['name'], language=info.language, revision=1, status='draft', engineRunId=run_id, engine='faster-whisper / ' + self.model_path.name, createdAt=stamp(), source='local-whisper')
            if run['previousTranscriptId']:
                document['previousTranscriptId'] = run['previousTranscriptId']
            bundle = dict(schemaVersion=1, storageVersion=1, document=document, asset=asset, segments=segments, words=words, speakers=[], annotations=[], translations=[], proposals=[], handoffs=[], revisions=[], events=[dict(id=uid(), at=stamp(), action='transcribed', entityId=document_id, detail='Local Whisper result. Speaker attribution and factual claims are unverified.')])
            with self.lock:
                if run_id in self.cancelled:
                    return
                self.repo.create_transcript(bundle)
                run.update(status='complete', processedMs=asset['durationMs'], transcriptId=document_id)
                self.repo.put_run(run)
        except Exception as exc:
            with self.lock:
                if run_id not in self.cancelled:
                    run.update(status='failed', error=str(exc))
                    self.repo.put_run(run)

ALLOWED_PORTS = {4173, 5173, 5174, 5175, 5187, 5191, 5192}
class Handler(BaseHTTPRequestHandler):
    server_version = 'VAS-Transcript/1'
    def log_message(self, *_):
        pass
    def origin_allowed(self):
        host = self.headers.get('Host', '').split(':')[0]
        if host not in ('127.0.0.1', 'localhost'):
            return False
        origin = self.headers.get('Origin')
        if not origin:
            return True
        parsed = urlparse(origin)
        return parsed.scheme == 'http' and parsed.hostname in ('127.0.0.1', 'localhost') and parsed.port in ALLOWED_PORTS
    def headers_for(self, status, mime='application/json', size=None):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        if self.origin_allowed() and self.headers.get('Origin'):
            self.send_header('Access-Control-Allow-Origin', self.headers['Origin'])
            self.send_header('Vary', 'Origin')
        if size is not None:
            self.send_header('Content-Length', str(size))
    def reply(self, value, status=200):
        data = json.dumps(value, ensure_ascii=False).encode('utf-8')
        self.headers_for(status, size=len(data))
        self.end_headers()
        self.wfile.write(data)
    def do_OPTIONS(self):
        if not self.origin_allowed():
            return self.reply({'error': 'Origin not allowed'}, 403)
        self.headers_for(204)
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type,X-VAS-Client')
        self.end_headers()
    def do_GET(self):
        self.handle_request('GET')
    def do_POST(self):
        self.handle_request('POST')
    def do_PUT(self):
        self.handle_request('PUT')
    def body(self):
        size = int(self.headers.get('Content-Length', '0'))
        if size <= 0 or size > 32 * 1024 * 1024:
            raise ValueError('Invalid JSON body size.')
        return json.loads(self.rfile.read(size))
    def handle_request(self, method):
        if not self.origin_allowed() or method != 'GET' and self.headers.get('X-VAS-Client') != 'transcript-v3':
            return self.reply({'error': 'Local client access required.'}, 403)
        repo, worker = self.server.repo, self.server.worker
        parsed = urlparse(self.path)
        parts = parsed.path.strip('/').split('/')
        try:
            if method == 'GET' and parsed.path == '/health':
                return self.reply(worker.health())
            if method == 'GET' and parsed.path == '/library/assets':
                return self.reply(repo.assets())
            if method == 'POST' and parsed.path == '/library/assets':
                size = int(self.headers.get('Content-Length', '0'))
                if not 0 < size <= 2 * 1024 ** 3:
                    raise ValueError('Media imports must be between 1 byte and 2 GB.')
                query = parse_qs(parsed.query)
                name = Path(unquote(query.get('name', ['recording'])[0])).name[:200]
                extension = Path(name).suffix.lower()
                if extension not in ('.mp4', '.m4a', '.mp3', '.wav', '.webm', '.ogg', '.flac', '.mov', '.mkv'):
                    raise ValueError('Choose a supported audio or video file.')
                path = repo.library / (uid() + extension)
                digest = hashlib.sha256()
                remaining = size
                try:
                    with path.open('xb') as output:
                        while remaining:
                            chunk = self.rfile.read(min(1024 * 1024, remaining))
                            if not chunk:
                                raise ValueError('Incomplete media upload.')
                            output.write(chunk)
                            digest.update(chunk)
                            remaining -= len(chunk)
                    asset = repo.register(path, name, mimetypes.guess_type(name)[0] or 'application/octet-stream', digest.hexdigest(), size)
                except Exception:
                    path.unlink(missing_ok=True)
                    raise
                return self.reply(asset, 201)
            if method == 'GET' and len(parts) == 4 and parts[:2] == ['library', 'assets'] and parts[3] == 'media':
                asset, path = repo.asset(parts[2])
                size = path.stat().st_size
                start, end = 0, size - 1
                header = self.headers.get('Range', '')
                if header:
                    import re
                    match = re.fullmatch(r'bytes=(\d+)-(\d*)', header)
                    if not match:
                        return self.reply({'error': 'Unsupported byte range'}, 416)
                    start = int(match[1]); end = min(size-1, int(match[2])) if match[2] else size-1
                    if start > end or start >= size:
                        return self.reply({'error': 'Range outside media'}, 416)
                self.headers_for(206 if header else 200, asset['mediaType'], end-start+1)
                self.send_header('Accept-Ranges', 'bytes')
                if header:
                    self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
                self.end_headers()
                with path.open('rb') as source:
                    source.seek(start)
                    remaining = end-start+1
                    while remaining:
                        chunk = source.read(min(1024*1024, remaining))
                        self.wfile.write(chunk); remaining -= len(chunk)
                return
            if method == 'GET' and parsed.path == '/transcripts':
                return self.reply(repo.transcripts())
            if method == 'PUT' and len(parts) == 2 and parts[0] == 'transcripts':
                return self.reply({'storageVersion': repo.save(parts[1], self.body())})
            if method == 'POST' and parsed.path == '/asr/runs':
                data = self.body()
                return self.reply(worker.start(data['assetId'], data.get('language', 'auto'), data.get('previousTranscriptId')), 202)
            if len(parts) == 3 and parts[:2] == ['asr', 'runs'] and method == 'GET':
                return self.reply(repo.run(parts[2]))
            if len(parts) == 4 and parts[:2] == ['asr', 'runs'] and parts[3] == 'cancel' and method == 'POST':
                return self.reply(worker.cancel(parts[2]))
            return self.reply({'error': 'Unknown endpoint.'}, 404)
        except Conflict as exc:
            self.reply({'error': str(exc)}, 409)
        except (ValueError, KeyError, TypeError) as exc:
            self.reply({'error': str(exc)}, 400)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as exc:
            self.reply({'error': str(exc)}, 500)

def create_server(port=8765, data_dir=None, model_path=None):
    repo = Repository(Path(data_dir or ROOT / '.local' / 'transcript'))
    server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    server.repo = repo
    server.worker = Worker(repo, model_path or ROOT / '.local' / 'models' / 'whisper-base')
    server.daemon_threads = True
    return server

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--data-dir')
    parser.add_argument('--model-path')
    args = parser.parse_args()
    app = create_server(args.port, args.data_dir, args.model_path)
    print(f'VAS local Transcript worker: http://127.0.0.1:{args.port}', flush=True)
    try:
        app.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        app.worker.pool.shutdown(wait=False, cancel_futures=True)
        app.server_close()

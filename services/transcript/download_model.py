"""Explicit setup only; the running worker never downloads models or uploads recordings."""
import os
from pathlib import Path
os.environ['HF_HUB_DISABLE_TELEMETRY'] = '1'
os.environ['HF_HUB_DISABLE_SYMLINKS_WARNING'] = '1'
from faster_whisper.utils import download_model
target = Path(__file__).resolve().parents[2] / '.local' / 'models' / 'whisper-base'
target.mkdir(parents=True, exist_ok=True)
download_model('base', output_dir=str(target))
print(f'Local multilingual Whisper base ready: {target}')

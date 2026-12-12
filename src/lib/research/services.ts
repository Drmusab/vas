import { applyResearchEvent, makeResearchEvent, nextRunEvent, replayRunJournal } from './events.ts';
import type {
  ResearchExecutionAdapter,
  ResearchRepository,
  ResearchRequest,
  ResearchSearchProvider,
  SearchRequest,
  SearchResult,
} from './models';

/** Normalized local candidates only. No network or vendor API is invoked. */
export class MockResearchSearchProvider implements ResearchSearchProvider {
  providerId = 'vas-local-fixtures';
  private repository: ResearchRepository;
  constructor(repository: ResearchRepository) {
    this.repository = repository;
  }
  async search(request: SearchRequest): Promise<SearchResult> {
    if (request.signal?.aborted) throw new Error('Search cancelled.');
    const query = request.query.toLowerCase().trim();
    const tokens = query.split(/\s+/).filter((token) => token.length > 2);
    const sources = this.repository
      .load()
      .sources.filter(
        (source) =>
          source.projectId === request.projectId &&
          (!request.sourceTypes.length || request.sourceTypes.includes(source.type)) &&
          (request.minCredibility === 'all' || source.credibility === 'high') &&
          source.year >= request.minYear,
      );
    const ranked = sources
      .map((source) => ({
        source,
        score: tokens.filter((token) =>
          `${source.title} ${source.tags.join(' ')} ${source.citation}`
            .toLowerCase()
            .includes(token),
        ).length,
      }))
      .toSorted((a, b) => b.score - a.score);
    const matching = tokens.length ? ranked.filter((item) => item.score > 0) : ranked;
    return {
      providerId: this.providerId,
      query: request.query,
      sourceIds: matching.slice(0, request.limit).map((item) => item.source.id),
      warnings: ['Local fixture search only. No web retrieval or AI execution occurred.'],
      partial: false,
      cost: null,
      simulated: true,
    };
  }
}
export class MockResearchExecutionAdapter implements ResearchExecutionAdapter {
  private repository: ResearchRepository;
  private knownSkillIds: string[];
  constructor(repository: ResearchRepository, knownSkillIds: string[] = []) {
    this.repository = repository;
    this.knownSkillIds = [...knownSkillIds];
  }
  async createRun(request: ResearchRequest) {
    if (!request.objective.trim()) throw new Error('Define the research objective first.');
    const state = this.repository.load();
    if (
      request.sourceIds.some(
        (id) =>
          !state.sources.some(
            (source) => source.id === id && source.projectId === request.projectId,
          ),
      )
    )
      throw new Error('Run sources must belong to this project.');
    const id = crypto.randomUUID(),
      startedAt = new Date().toISOString();
    const event = makeResearchEvent(id, 1, { type: 'run.created', request }, startedAt);
    this.repository.save(
      applyResearchEvent(state, event, this.knownSkillIds.length ? this.knownSkillIds : undefined),
    );
    return this.repository.load().runs.find((run) => run.id === id)!;
  }
  async cancelRun(runId: string) {
    const run = await this.getRun(runId);
    if (['completed', 'cancelled', 'failed'].includes(run.status)) return;
    this.repository.save(
      applyResearchEvent(
        this.repository.load(),
        makeResearchEvent(
          run.id,
          run.lastSequence + 1,
          { type: 'run.cancelled', message: 'Cancelled by the editor; history preserved.' },
          run.createdAt,
        ),
      ),
    );
  }
  async getRun(runId: string) {
    const run = this.repository.load().runs.find((item) => item.id === runId);
    if (!run) throw new Error('Research run not found.');
    return run;
  }
  async getEvents(runId: string, afterSequence = 0) {
    return this.repository
      .load()
      .events.filter((event) => event.runId === runId && event.sequence > afterSequence)
      .toSorted((a, b) => a.sequence - b.sequence);
  }
  advance(runId: string) {
    const state = this.repository.load(),
      event = nextRunEvent(state, runId);
    if (event) this.repository.save(applyResearchEvent(state, event));
  }
  async resume(runId: string) {
    const run = await this.getRun(runId);
    this.repository.save(
      applyResearchEvent(
        this.repository.load(),
        makeResearchEvent(
          run.id,
          run.lastSequence + 1,
          {
            type: 'run.resumed',
            message:
              'Editor acknowledged a demo-only continuation. No real verification or execution was authorized.',
          },
          run.createdAt,
        ),
      ),
    );
  }
  async resynchronize(runId: string) {
    let state = this.repository.load();
    const events = await this.getEvents(runId, 0);
    for (const event of events) state = applyResearchEvent(state, event);
    this.repository.save(state);
  }
  replay(runId: string) {
    this.repository.save(
      replayRunJournal(
        this.repository.load(),
        runId,
        this.knownSkillIds.length ? this.knownSkillIds : undefined,
      ),
    );
  }
}

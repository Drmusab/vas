import { channels, createDesk } from './fixtures.ts';
import type { Context, Desk } from './domain.ts';
export const scopes = {
  'ws-ai-learning-demo': 'AI Learning',
  'ws-medical-media': 'Medical Media',
  'ws-shared-edu': 'Shared Education',
  'ws-empty-channels': 'Empty workspace',
};
export class StrategyStore {
  desks = $state<Record<string, Desk>>({});
  ws = $state<keyof typeof scopes>('ws-ai-learning-demo');
  channel = $state('CHN-YT-MAIN');
  get key() {
    return this.ws + '/' + this.channel;
  }
  select(data: Context['d'], ws = this.ws, id?: string) {
    const available = channels(data, ws);
    this.ws = ws;
    this.channel = available.find((c) => c.id === id)?.id ?? available[0]?.id ?? '';
    if (this.channel && !this.desks[this.key])
      this.desks[this.key] = createDesk(data, ws, this.channel);
  }
}

import { describe, it, expect, afterEach } from 'vitest';
import type { Server } from 'node:http';
import { startPreview } from '../src/core/preview.js';
import type { Draft } from '../src/core/draft.js';

const draft: Draft = {
  version: 'v1.0.0',
  sections: [{ name: 'Added', items: [{ text: 'New feature', refs: ['aaa1111'], source: 'commit' }] }],
  ungrouped: [],
};

let server: Server | null = null;
afterEach(() => { server?.close(); server = null; });

describe('preview server', () => {
  it('serves HTML and JSON, and saves edits', async () => {
    const started = await startPreview({ draft, port: 0 });
    server = started.server;
    const base = `http://127.0.0.1:${started.port}`;
    const html = await (await fetch(base + '/')).text();
    expect(html).toContain('New feature');
    expect(html).toContain('v1.0.0');
    const api = await (await fetch(base + '/api/draft')).json();
    expect(api.version).toBe('v1.0.0');
    const save = await fetch(base + '/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version: 'v1.0.0', sections: [{ name: 'Fixed', items: [{ text: 'Fixed bug', refs: [], source: 'manual' }] }], ungrouped: [] }) });
    expect(save.ok).toBe(true);
    const api2 = await (await fetch(base + '/api/draft')).json();
    expect(api2.sections[0].name).toBe('Fixed');
    expect(api2.sections[0].items[0].text).toBe('Fixed bug');
  });
});

import { createServer, type Server } from 'node:http';
import type { Draft } from './draft.js';

export interface PreviewServerOptions {
  draft: Draft;
  outPath?: string;
  onSave?: (draft: Draft) => void;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function renderPage(draft: Draft): string {
  const data = JSON.stringify(draft).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ChangelogPilot — ${escapeHtml(draft.version)}</title>
<style>
  :root { color-scheme: light dark; }
  body { font-family: ui-sans-serif, system-ui, sans-serif; max-width: 860px; margin: 0 auto; padding: 2rem 1.25rem 4rem; line-height: 1.5; }
  header { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; border-bottom: 1px solid #8884; padding-bottom: 1rem; margin-bottom: 1.5rem; }
  h1 { font-size: 1.6rem; margin: 0; }
  button { cursor: pointer; border: 1px solid #8886; border-radius: 6px; padding: 0.4rem 0.8rem; background: #2563eb; color: #fff; border-color: #2563eb; font-size: 0.9rem; }
  button.secondary { background: transparent; color: inherit; }
  section.group { border: 1px solid #8883; border-radius: 10px; padding: 1rem 1.25rem; margin-bottom: 1rem; }
  h2 { font-size: 1.05rem; text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 0.6rem; color: #888; }
  ul { list-style: none; padding: 0; margin: 0; }
  li.item { display: flex; gap: 0.5rem; align-items: flex-start; padding: 0.35rem 0; border-bottom: 1px dashed #8882; }
  li.item:last-child { border-bottom: none; }
  .text { flex: 1; outline: none; border-radius: 4px; padding: 0.15rem 0.3rem; }
  .text:focus { background: #2563eb14; box-shadow: 0 0 0 1px #2563eb55; }
  .refs { font-size: 0.75rem; color: #888; white-space: nowrap; font-family: ui-monospace, monospace; }
  .del { background: transparent; color: #c33; border: none; padding: 0.2rem 0.4rem; font-size: 1rem; }
  .add { margin-top: 0.5rem; }
  #status { margin-left: 0.75rem; font-size: 0.85rem; color: #16a34a; }
  .empty { color: #888; font-style: italic; }
</style>
</head>
<body>
<header>
  <h1>${escapeHtml(draft.version)}</h1>
  <div>
    <span id="status"></span>
    <button id="save">Save</button>
  </div>
</header>
<main id="sections"></main>
<script id="draft-data" type="application/json">${data}</script>
<script>
const draft = JSON.parse(document.getElementById('draft-data').textContent);
const main = document.getElementById('sections');

function render() {
  main.innerHTML = '';
  for (const section of draft.sections) {
    const sec = document.createElement('section');
    sec.className = 'group';
    const h = document.createElement('h2');
    h.textContent = section.name;
    sec.appendChild(h);
    const ul = document.createElement('ul');
    section.items.forEach((item, idx) => {
      const li = document.createElement('li');
      li.className = 'item';
      const t = document.createElement('div');
      t.className = 'text';
      t.contentEditable = 'true';
      t.textContent = item.text;
      t.addEventListener('input', () => { item.text = t.textContent; });
      const refs = document.createElement('span');
      refs.className = 'refs';
      refs.textContent = item.refs.join(' ');
      const del = document.createElement('button');
      del.className = 'del';
      del.textContent = '×';
      del.title = 'Remove item';
      del.addEventListener('click', () => { section.items.splice(idx, 1); render(); });
      li.appendChild(t); li.appendChild(refs); li.appendChild(del);
      ul.appendChild(li);
    });
    if (!section.items.length) {
      const e = document.createElement('div');
      e.className = 'empty'; e.textContent = '(empty)';
      sec.appendChild(e);
    }
    sec.appendChild(ul);
    const add = document.createElement('button');
    add.className = 'secondary add';
    add.textContent = '+ Add item';
    add.addEventListener('click', () => { section.items.push({ text: 'New item', refs: [], source: 'manual' }); render(); });
    sec.appendChild(add);
    main.appendChild(sec);
  }
}
render();

document.getElementById('save').addEventListener('click', async () => {
  const status = document.getElementById('status');
  status.textContent = 'Saving…';
  try {
    const res = await fetch('/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
    const body = await res.json();
    status.textContent = res.ok ? 'Saved ✓' : (body.error || 'Error');
    status.style.color = res.ok ? '#16a34a' : '#dc2626';
  } catch (err) {
    status.textContent = 'Save failed';
    status.style.color = '#dc2626';
  }
});
</script>
</body>
</html>`;
}

export function createPreviewServer(opts: PreviewServerOptions): Server {
  const draft = opts.draft;
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      const html = renderPage(draft);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/draft') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(draft));
      return;
    }
    if (req.method === 'POST' && url.pathname === '/save') {
      let raw = '';
      req.on('data', c => { raw += c; if (raw.length > 1_000_000) req.destroy(); });
      req.on('end', () => {
        try {
          const body = JSON.parse(raw);
          const next: Draft = {
            version: String(body.version ?? draft.version),
            sections: Array.isArray(body.sections) ? body.sections.map((s: any) => ({
              name: String(s.name ?? 'Changed'),
              items: Array.isArray(s.items) ? s.items.map((i: any) => ({
                text: String(i.text ?? ''),
                refs: Array.isArray(i.refs) ? i.refs.map(String) : [],
                source: String(i.source ?? 'manual'),
              })).filter((i: any) => i.text.trim()) : [],
            })).filter((s: any) => s.items.length > 0) : [],
            ungrouped: Array.isArray(body.ungrouped) ? body.ungrouped : [],
          };
          // mutate in place so GET /api/draft reflects the saved draft
          draft.version = next.version;
          draft.sections = next.sections;
          draft.ungrouped = next.ungrouped;
          if (opts.onSave) opts.onSave(next);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        } catch (err: any) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: String(err?.message ?? err) }));
        }
      });
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  });
  return server;
}

export function startPreview(opts: PreviewServerOptions & { port?: number; host?: string }): Promise<{ server: Server; port: number; url: string }> {
  return new Promise((resolve, reject) => {
    const server = createPreviewServer(opts);
    server.on('error', reject);
    server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : (opts.port ?? 0);
      resolve({ server, port, url: `http://127.0.0.1:${port}/` });
    });
  });
}

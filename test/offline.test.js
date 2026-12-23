import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const ORIGIN = 'https://chess.example';
const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

// Runs sw.js with a pretend browser: `network` answers requests, `saved` is the offline copy.
function serviceWorker(network, saved = {}) {
  const listeners = {};
  const stored = new Map(Object.entries(saved)); // path -> text
  const cache = {
    match: async (request) => {
      const text = stored.get(new URL(request.url).pathname);
      return text === undefined ? undefined : new Response(text);
    },
    put: async (request, response) => { stored.set(new URL(request.url).pathname, await response.text()); },
  };
  runInNewContext(source, {
    URL, location: { origin: ORIGIN }, fetch: network,
    caches: { open: async () => cache },
    self: { addEventListener: (type, listener) => { listeners[type] = listener; } },
  });
  const get = (path) => {
    let reply;
    listeners.fetch({
      request: { method: 'GET', url: ORIGIN + path },
      respondWith: (promise) => { reply = promise; },
      waitUntil: () => {},
    });
    return reply;
  };
  return { get, stored };
}
const page = (text, status = 200) => new Response(text, { status });

test('online visits get the newest file and keep a copy', async () => {
  const sw = serviceWorker(async () => page('new'), { '/js/main.js': 'old' });
  assert.equal(await (await sw.get('/js/main.js')).text(), 'new');
  await new Promise((done) => setTimeout(done));
  assert.equal(sw.stored.get('/js/main.js'), 'new');
});

test('an error page from the site is replaced by the saved copy', async () => {
  const sw = serviceWorker(async () => page('Verifying you are human', 403), { '/': 'game', '/js/ai-worker.js': 'worker' });
  assert.equal(await (await sw.get('/')).text(), 'game');
  assert.equal(await (await sw.get('/js/ai-worker.js')).text(), 'worker');
  assert.equal(sw.stored.get('/'), 'game', 'the error page is not saved');
});

test('an error page is shown when there is no saved copy', async () => {
  const sw = serviceWorker(async () => page('Verifying you are human', 403));
  const reply = await sw.get('/');
  assert.equal(reply.status, 403);
});

test('without network the saved copy is used, or the request fails', async () => {
  const offline = async () => { throw new TypeError('Failed to fetch'); };
  assert.equal(await (await serviceWorker(offline, { '/': 'game' }).get('/')).text(), 'game');
  await assert.rejects(serviceWorker(offline).get('/'), TypeError);
});

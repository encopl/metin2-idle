import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../public/service-worker.js', import.meta.url), 'utf8');

function createWorker({ fetchImpl = async () => new Response('network', { status: 200 }) } = {}) {
  const listeners = new Map();
  const entries = new Map();
  const cache = {
    async addAll(urls) {
      for (const url of urls) entries.set(new URL(url, 'https://game.test/').href, new Response('precache:' + url));
    },
    async match(request) {
      return entries.get(typeof request === 'string' ? new URL(request, 'https://game.test/').href : request.url)?.clone();
    },
    async put(request, response) {
      entries.set(typeof request === 'string' ? new URL(request, 'https://game.test/').href : request.url, response.clone());
    }
  };
  const caches = {
    async open() { return cache; },
    async keys() { return ['old-cache', 'metin2-idle-shell-v5']; },
    async delete(key) { return key === 'old-cache'; },
    async match(request) { return cache.match(request); }
  };
  const self = {
    location: { origin: 'https://game.test' },
    clients: { async claim() {} },
    async skipWaiting() {},
    addEventListener(name, callback) { listeners.set(name, callback); }
  };
  vm.runInNewContext(source, {
    self, caches, fetch: fetchImpl, URL, Response,
    Promise, Map, Error
  }, { filename: 'service-worker.js' });
  return {
    entries,
    async dispatchFetch(path, options = {}) {
      let responsePromise;
      const request = new Request(new URL(path, 'https://game.test/'), options);
      listeners.get('fetch')({
        request,
        respondWith(promise) { responsePromise = promise; }
      });
      assert.ok(responsePromise, 'fetch handler must call respondWith for same-origin GET requests');
      return responsePromise;
    },
    listeners,
    cache,
    async install() {
      let installPromise;
      listeners.get('install')({ waitUntil(promise) { installPromise = promise; } });
      await installPromise;
    }
  };
}

test('nawigacja odświeża index.html z sieci i zapisuje nową kopię offline', async () => {
  const worker = createWorker({ fetchImpl: async () => new Response('fresh-app-shell') });
  const response = await worker.dispatchFetch('/');
  assert.equal(await response.text(), 'fresh-app-shell');
  assert.equal(await (await worker.cache.match('https://game.test/')).text(), 'fresh-app-shell');
});

test('JSON korzysta z sieci, a po błędzie sieci wraca do zapisanej kopii', async () => {
  let online = true;
  const worker = createWorker({
    fetchImpl: async () => {
      if (!online) throw new Error('offline');
      return new Response('fresh-items');
    }
  });
  assert.equal(await (await worker.dispatchFetch('/data/items.json')).text(), 'fresh-items');
  online = false;
  assert.equal(await (await worker.dispatchFetch('/data/items.json')).text(), 'fresh-items');
});

test('brak zasobu JSON offline zwraca 503 zamiast HTML aplikacji', async () => {
  const worker = createWorker({ fetchImpl: async () => { throw new Error('offline'); } });
  const response = await worker.dispatchFetch('/data/missing.json');
  assert.equal(response.status, 503);
  assert.match(await response.text(), /Offline/);
});

test('zasoby statyczne używają cache-first i nie wykonują zbędnego fetch', async () => {
  let fetchCalls = 0;
  const worker = createWorker({ fetchImpl: async () => { fetchCalls += 1; return new Response('network'); } });
  await worker.install();
  const response = await worker.dispatchFetch('/icons/icon-192.png');
  assert.match(await response.text(), /precache/);
  assert.equal(fetchCalls, 0);
});

test('żądania POST i cross-origin nie są przejmowane przez Service Workera', async () => {
  const worker = createWorker();
  let calls = 0;
  worker.listeners.get('fetch')({
    request: new Request('https://game.test/save', { method: 'POST' }),
    respondWith() { calls += 1; }
  });
  worker.listeners.get('fetch')({
    request: new Request('https://other.test/data.json'),
    respondWith() { calls += 1; }
  });
  assert.equal(calls, 0);
});

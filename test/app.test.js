const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const app = require('../src/app');
const tasks = require('../src/tasks');

let server;
let baseUrl;

before(() => new Promise((resolve) => {
  server = app.listen(0, () => {
    baseUrl = `http://localhost:${server.address().port}`;
    resolve();
  });
}));

after(() => server.close());

beforeEach(() => tasks.reset());

function sendJson(method, path, body) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('GET /health renvoie ok', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { status: 'ok' });
});

test('GET / renvoie un message et une version', async () => {
  const res = await fetch(`${baseUrl}/`);
  const body = await res.json();
  assert.strictEqual(res.status, 200);
  assert.ok(body.message);
  assert.ok(body.version);
});

test('GET /tasks renvoie une liste vide au départ', async () => {
  const res = await fetch(`${baseUrl}/tasks`);
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), []);
});

test('POST /tasks crée une tâche', async () => {
  const res = await sendJson('POST', '/tasks', { title: 'Préparer la démo' });
  assert.strictEqual(res.status, 201);
  assert.deepStrictEqual(await res.json(), { id: 1, title: 'Préparer la démo', done: false, priority: 'normale' });

  const list = await (await fetch(`${baseUrl}/tasks`)).json();
  assert.strictEqual(list.length, 1);
});

test('POST /tasks refuse un titre absent ou vide', async () => {
  assert.strictEqual((await sendJson('POST', '/tasks', {})).status, 400);
  assert.strictEqual((await sendJson('POST', '/tasks', { title: '   ' })).status, 400);
});

test('GET /tasks/:id renvoie la tâche', async () => {
  await sendJson('POST', '/tasks', { title: 'Lire le sujet' });
  const res = await fetch(`${baseUrl}/tasks/1`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).title, 'Lire le sujet');
});

test('GET /tasks/:id renvoie 404 si la tâche n\'existe pas', async () => {
  const res = await fetch(`${baseUrl}/tasks/42`);
  assert.strictEqual(res.status, 404);
});

test('PATCH /tasks/:id marque la tâche comme faite', async () => {
  await sendJson('POST', '/tasks', { title: 'Configurer la CI' });
  const res = await sendJson('PATCH', '/tasks/1', { done: true });
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).done, true);
});

test('PATCH /tasks/:id refuse une valeur non booléenne', async () => {
  await sendJson('POST', '/tasks', { title: 'Configurer la CD' });
  const res = await sendJson('PATCH', '/tasks/1', { done: 'oui' });
  assert.strictEqual(res.status, 400);
});

test('PATCH /tasks/:id renvoie 404 si la tâche n\'existe pas', async () => {
  const res = await sendJson('PATCH', '/tasks/42', { done: true });
  assert.strictEqual(res.status, 404);
});

test('DELETE /tasks/:id supprime la tâche', async () => {
  await sendJson('POST', '/tasks', { title: 'Supprimer moi' });
  const res = await fetch(`${baseUrl}/tasks/1`, { method: 'DELETE' });
  assert.strictEqual(res.status, 204);
  assert.strictEqual((await fetch(`${baseUrl}/tasks/1`)).status, 404);
});

test('DELETE /tasks/:id renvoie 404 si la tâche n\'existe pas', async () => {
  const res = await fetch(`${baseUrl}/tasks/42`, { method: 'DELETE' });
  assert.strictEqual(res.status, 404);
});

test('GET /tasks?done=... filtre les tâches', async () => {
  await sendJson('POST', '/tasks', { title: 'A' });
  await sendJson('POST', '/tasks', { title: 'B' });
  await sendJson('PATCH', '/tasks/1', { done: true });
  const faites = await (await fetch(`${baseUrl}/tasks?done=true`)).json();
  const aFaire = await (await fetch(`${baseUrl}/tasks?done=false`)).json();
  assert.deepStrictEqual(faites.map((task) => task.id), [1]);
  assert.deepStrictEqual(aFaire.map((task) => task.id), [2]);
});
test('GET /stats compte les tâches', async () => {
  await sendJson('POST', '/tasks', { title: 'A' });
  await sendJson('POST', '/tasks', { title: 'B' });
  await sendJson('PATCH', '/tasks/1', { done: true });
  const res = await fetch(`${baseUrl}/stats`);
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { total: 2, done: 1, todo: 1 });
});
test('POST /tasks accepte une priorité', async () => {
  const res = await sendJson('POST', '/tasks', { title: 'Urgent', priority: 'haute' });
  assert.strictEqual(res.status, 201);
  assert.strictEqual((await res.json()).priority, 'haute');
});

test('POST /tasks refuse une priorité inconnue', async () => {
  const res = await sendJson('POST', '/tasks', { title: 'Bizarre', priority: 'extreme' });
  assert.strictEqual(res.status, 400);
});
test('GET /stats reste à jour après un ajout', async () => {
  const avant = await (await fetch(`${baseUrl}/stats`)).json();
  await sendJson('POST', '/tasks', { title: 'Nouvelle tâche' });
  const apres = await (await fetch(`${baseUrl}/stats`)).json();
  assert.strictEqual(apres.total, avant.total + 1);
});
test('les réponses portent les en-têtes de sécurité', async () => {
  const res = await fetch(`${baseUrl}/tasks`);
  assert.strictEqual(res.headers.get('x-content-type-options'), 'nosniff');
  assert.strictEqual(res.headers.get('x-powered-by'), null);
  assert.ok(res.headers.get('ratelimit-policy'));
});

test('POST /tasks refuse un corps trop gros', async () => {
  const res = await sendJson('POST', '/tasks', { title: 'x'.repeat(20000) });
  assert.strictEqual(res.status, 413);
});

const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const tasks = require('./tasks');

const app = express();
const VERSION = process.env.APP_VERSION || 'dev';

// Sécurité : en-têtes HTTP protecteurs,
// et on ne dit pas qu'on utilise Express
app.use(helmet());
app.disable('x-powered-by');

// Sécurité : 100 requêtes par minute et par adresse IP, sauf /health
app.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => req.path === '/health',
}));

// Sécurité : on refuse les corps JSON de plus de 10 ko
app.use(express.json({ limit: '10kb' }));

app.get('/', (req, res) => {
  res.json({ message: 'API de tâches', version: VERSION });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// F1 — Lister les tâches (filtre optionnel : ?done=true ou ?done=false)
app.get('/tasks', (req, res) => {
  let result = tasks.list();
  if (req.query.done === 'true' || req.query.done === 'false') {
    const done = req.query.done === 'true';
    result = result.filter((task) => task.done === done);
  }
  res.json(result);
});

// F2 — Créer une tâche (priorité optionnelle : basse, normale ou haute)
const PRIORITIES = ['basse', 'normale', 'haute'];
app.post('/tasks', (req, res) => {
  const title = req.body && req.body.title;
  if (typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: 'Le champ "title" est obligatoire.' });
  }
  const priority = (req.body && req.body.priority) || 'normale';
  if (!PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: 'La priorité doit valoir basse, normale ou haute.' });
  }
  return res.status(201).json(tasks.create(title.trim(), priority));
});

// F3 — Lire une tâche
app.get('/tasks/:id', (req, res) => {
  const task = tasks.find(Number(req.params.id));
  if (!task) {
    return res.status(404).json({ error: 'Tâche introuvable.' });
  }
  return res.json(task);
});

// F4 — Marquer une tâche comme faite (ou non)
app.patch('/tasks/:id', (req, res) => {
  const task = tasks.find(Number(req.params.id));
  if (!task) {
    return res.status(404).json({ error: 'Tâche introuvable.' });
  }
  const done = req.body && req.body.done;
  if (typeof done !== 'boolean') {
    return res.status(400).json({ error: 'Le champ "done" doit valoir true ou false.' });
  }
  task.done = done;
  return res.json(task);
});

// F5 — Supprimer une tâche
app.delete('/tasks/:id', (req, res) => {
  if (!tasks.remove(Number(req.params.id))) {
    return res.status(404).json({ error: 'Tâche introuvable.' });
  }
  return res.status(204).end();
});

// Statistiques
app.get('/stats', (req, res) => {
  const all = tasks.list();
  const done = all.filter((task) => task.done).length;
  res.json({ total: all.length, done, todo: all.length - done });
});module.exports = app;

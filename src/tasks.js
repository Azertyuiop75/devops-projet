// Stockage des tâches en mémoire : la liste repart à zéro à chaque démarrage.
let tasks = [];
let nextId = 1;

function list() {
  return tasks;
}

function find(id) {
  return tasks.find((task) => task.id === id);
}

function create(title, priority = 'normale') {
  const task = { id: nextId++, title, done: false, priority };
  tasks.push(task);
  return task;
}

function remove(id) {
  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) {
    return false;
  }
  tasks.splice(index, 1);
  return true;
}

// Utilisé par les tests pour repartir d'une liste vide.
function reset() {
  tasks = [];
  nextId = 1;
}

module.exports = { list, find, create, remove, reset };

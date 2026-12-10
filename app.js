const categories = [
  { id: 'health', name: 'Health', icon: '♡', subtitle: 'Care for your mind and body', defaults: ['Drink a glass of water', 'Take a walk or stretch', 'Take my vitamins', 'Wind down before bed'] },
  { id: 'wealth', name: 'Getting Rich', icon: '◈', subtitle: 'Build the life you want', defaults: ['Review my spending', 'Learn something about money', 'Work on a side project'] },
  { id: 'career', name: 'Career', icon: '↗', subtitle: 'Move your work forward', defaults: ['Choose my top priority', 'Make progress on focused work', 'Connect with someone in my field'] },
];
const STORAGE_KEY = 'daylight-planner-v1';
const dayKey = new Date().toLocaleDateString('en-CA');
let state = loadState();
let openSections = new Set(['health', 'wealth', 'career']);

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.tasks && saved.completed) {
      for (const category of categories) if (!Array.isArray(saved.tasks[category.id])) saved.tasks[category.id] = [...category.defaults];
      if (saved.day !== dayKey) return { ...saved, completed: {}, day: dayKey };
      return saved;
    }
  } catch (error) { console.warn('Could not read planner data.', error); }
  return { tasks: Object.fromEntries(categories.map(category => [category.id, [...category.defaults]])), completed: {}, day: dayKey };
}
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function completionKey(categoryId, task) { return `${categoryId}::${task}`; }
function renderPlanner() {
  const root = document.getElementById('sections');
  root.innerHTML = categories.map(category => {
    const tasks = state.tasks[category.id];
    const completedCount = tasks.filter(task => state.completed[completionKey(category.id, task)]).length;
    const isOpen = openSections.has(category.id);
    return `<article class="planner-section ${category.id}"><button class="section-toggle" data-section="${category.id}" aria-expanded="${isOpen}"><span class="section-icon">${category.icon}</span><span class="section-title">${category.name}</span><span class="section-meta">${completedCount} / ${tasks.length} done</span><span class="chevron">⌄</span></button>${isOpen ? `<div class="task-list">${tasks.length ? tasks.map(task => { const checked = !!state.completed[completionKey(category.id, task)]; return `<label class="task-row ${checked ? 'done' : ''}"><input type="checkbox" data-category="${category.id}" data-task="${escapeHtml(task)}" ${checked ? 'checked' : ''}><span>${escapeHtml(task)}</span></label>`; }).join('') : '<div class="empty-tasks">Nothing here yet — add a checklist item in Settings.</div>'}</div>` : ''}</article>`;
  }).join('');
  root.querySelectorAll('.section-toggle').forEach(button => button.addEventListener('click', () => { const id = button.dataset.section; openSections.has(id) ? openSections.delete(id) : openSections.add(id); renderPlanner(); }));
  root.querySelectorAll('input[type="checkbox"]').forEach(input => input.addEventListener('change', () => { state.completed[completionKey(input.dataset.category, input.dataset.task)] = input.checked; saveState(); renderPlanner(); updateProgress(); }));
  updateProgress();
}
function updateProgress() {
  const total = categories.reduce((sum, category) => sum + state.tasks[category.id].length, 0);
  const done = categories.reduce((sum, category) => sum + state.tasks[category.id].filter(task => state.completed[completionKey(category.id, task)]).length, 0);
  document.getElementById('progress-count').textContent = done;
  document.getElementById('progress-total').textContent = `/ ${total} completed`;
  document.getElementById('progress-fill').style.width = `${total ? done / total * 100 : 0}%`;
}
function renderSettings() {
  const root = document.getElementById('settings-sections');
  root.innerHTML = categories.map(category => `<article class="settings-section ${category.id}"><div class="settings-section-head"><span class="section-icon">${category.icon}</span><h2>${category.name}</h2><span class="item-count">${state.tasks[category.id].length} items</span></div><div class="edit-list">${state.tasks[category.id].map((task, index) => `<div class="edit-item"><input type="text" aria-label="${category.name} checklist item" data-edit-category="${category.id}" data-edit-index="${index}" value="${escapeHtml(task)}"><button class="remove-item" data-remove-category="${category.id}" data-remove-index="${index}" aria-label="Remove ${escapeHtml(task)}">×</button></div>`).join('')}</div><form class="add-row" data-add-form="${category.id}"><input type="text" placeholder="Add a checklist item…" aria-label="New ${category.name} item" maxlength="100"><button class="add-button" type="submit">＋ Add</button></form></article>`).join('');
  root.querySelectorAll('[data-edit-category]').forEach(input => input.addEventListener('change', () => { const id = input.dataset.editCategory, index = Number(input.dataset.editIndex), oldTask = state.tasks[id][index], newTask = input.value.trim(); if (!newTask) { input.value = oldTask; return; } if (newTask !== oldTask) { if (state.completed[completionKey(id, oldTask)]) state.completed[completionKey(id, newTask)] = true; delete state.completed[completionKey(id, oldTask)]; state.tasks[id][index] = newTask; saveState(); renderSettings(); renderPlanner(); } }));
  root.querySelectorAll('[data-remove-category]').forEach(button => button.addEventListener('click', () => { const id = button.dataset.removeCategory, index = Number(button.dataset.removeIndex), removed = state.tasks[id].splice(index, 1)[0]; delete state.completed[completionKey(id, removed)]; saveState(); renderSettings(); renderPlanner(); }));
  root.querySelectorAll('[data-add-form]').forEach(form => form.addEventListener('submit', event => { event.preventDefault(); const input = form.querySelector('input'), task = input.value.trim(); if (!task) return; const id = form.dataset.addForm; if (!state.tasks[id].includes(task)) state.tasks[id].push(task); input.value = ''; saveState(); renderSettings(); renderPlanner(); }));
}
function showView(name) { document.getElementById('today-view').classList.toggle('hidden', name !== 'today'); document.getElementById('settings-view').classList.toggle('hidden', name !== 'settings'); document.getElementById('breadcrumb-current').textContent = name === 'today' ? 'Today' : 'Settings'; document.querySelectorAll('.nav-link').forEach(button => button.classList.toggle('active', button.dataset.view === name)); }
document.querySelectorAll('.nav-link').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
document.getElementById('settings-shortcut').addEventListener('click', () => showView('settings'));
const date = new Date();
document.getElementById('today-date').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(date);
renderPlanner(); renderSettings();

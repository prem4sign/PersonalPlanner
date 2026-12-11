const categories = [
  { id: 'health', name: 'Health', icon: '♡', defaults: ['Drink a glass of water', 'Take a walk or stretch', 'Take my vitamins', 'Wind down before bed'] },
  { id: 'wealth', name: 'Getting Rich', icon: '◈', defaults: ['Review my spending', 'Learn something about money', 'Work on a side project'] },
  { id: 'career', name: 'Career', icon: '↗', defaults: ['Choose my top priority', 'Make progress on focused work', 'Connect with someone in my field'] },
];
const STORAGE_KEY = 'daylight-planner-v1';
const dayKey = localDateKey(new Date());
let state = loadState();
let openSections = new Set(['health', 'wealth', 'career']);
let cloudSaveTimer;
let remoteStorageAvailable = false;

function localDateKey(date) {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
function normalizeState(value) {
  const tasks = {};
  for (const category of categories) {
    const list = value?.tasks?.[category.id];
    tasks[category.id] = Array.isArray(list) ? list.filter(item => typeof item === 'string').map(item => item.trim()).filter(Boolean) : [...category.defaults];
  }
  const completed = value?.completed && typeof value.completed === 'object' && !Array.isArray(value.completed) ? value.completed : {};
  return { tasks, completed, day: typeof value?.day === 'string' ? value.day : dayKey };
}
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.tasks && saved?.completed) {
      const normalized = normalizeState(saved);
      if (normalized.day !== dayKey) normalized.completed = {};
      normalized.day = dayKey;
      return normalized;
    }
  } catch (error) { console.warn('Could not read planner data.', error); }
  return normalizeState({});
}
function saveState() {
  state.day = dayKey;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (remoteStorageAvailable) {
    setSyncStatus('Saving to your private Vercel file…');
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(pushRemoteState, 450);
  } else {
    setSyncStatus('Saved on this device');
  }
}
function setSyncStatus(message) { document.getElementById('sync-status').textContent = message; }
async function pushRemoteState() {
  const snapshot = JSON.parse(JSON.stringify(state));
  try {
    const response = await fetch('/api/planner', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(snapshot) });
    if (!response.ok) throw new Error(`Save returned ${response.status}`);
    setSyncStatus('Saved to your private Vercel file');
  } catch (error) {
    setSyncStatus('Cloud save failed · local copy kept');
    console.error('Vercel file save failed:', error);
  }
}
async function initializeRemoteStorage() {
  if (location.protocol === 'file:') return;
  setSyncStatus('Checking private Vercel storage…');
  try {
    const response = await fetch('/api/planner', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Load returned ${response.status}`);
    const payload = await response.json();
    remoteStorageAvailable = true;
    if (payload.planner) {
      state = normalizeState(payload.planner);
      if (state.day !== dayKey) { state.completed = {}; state.day = dayKey; }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      renderPlanner();
      renderSettings();
      setSyncStatus('Synced from your private Vercel file');
      if (payload.planner.day !== dayKey) await pushRemoteState();
    } else {
      await pushRemoteState();
    }
  } catch (error) {
    setSyncStatus('Private storage not connected · saved on this device');
    console.info('Vercel private storage is not available yet:', error.message);
  }
}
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
  root.querySelectorAll('input[type="checkbox"]').forEach(input => input.addEventListener('change', () => { state.completed[completionKey(input.dataset.category, input.dataset.task)] = input.checked; saveState(); renderPlanner(); }));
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
document.getElementById('today-date').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
renderPlanner(); renderSettings(); void initializeRemoteStorage();

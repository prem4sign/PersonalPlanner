const categories = [
  { id: 'health', name: 'Health', icon: '♡', defaults: ['Drink a glass of water', 'Take a walk or stretch', 'Take my vitamins', 'Wind down before bed'] },
  { id: 'wealth', name: 'Getting Rich', icon: '◈', defaults: ['Review my spending', 'Learn something about money', 'Work on a side project'] },
  { id: 'career', name: 'Career', icon: '↗', defaults: ['Choose my top priority', 'Make progress on focused work', 'Connect with someone in my field'] },
];
const STORAGE_KEY = 'daylight-planner-v1';
const dayKey = localDateKey(new Date());
const supabaseConfig = window.PLANNER_SUPABASE_CONFIG || {};
const supabaseReady = typeof window.supabase?.createClient === 'function'
  && /^https:\/\//.test(supabaseConfig.url || '')
  && !!supabaseConfig.publishableKey
  && !String(supabaseConfig.publishableKey).includes('YOUR_');
const supabaseClient = supabaseReady ? window.supabase.createClient(supabaseConfig.url, supabaseConfig.publishableKey) : null;
let state = loadState();
let openSections = new Set(['health', 'wealth', 'career']);
let cloudSaveTimer;
let activeUserId = null;
let cloudRequestId = 0;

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
  if (activeUserId && supabaseClient) {
    setSyncStatus('Saving to your Supabase account…');
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => pushCloudState(activeUserId), 450);
  } else {
    setSyncStatus('Saved on this device');
  }
}
function setSyncStatus(message) { document.getElementById('sync-status').textContent = message; }
async function pushCloudState(userId) {
  const requestId = ++cloudRequestId;
  const snapshot = JSON.parse(JSON.stringify(state));
  const { error } = await supabaseClient.from('planner_data').upsert({ user_id: userId, data: snapshot, updated_at: new Date().toISOString() });
  if (requestId !== cloudRequestId || activeUserId !== userId) return;
  setSyncStatus(error ? 'Supabase save failed · local copy kept' : 'Synced to Supabase');
  if (error) console.error('Supabase save failed:', error.message);
}
async function loadCloudState(user) {
  if (!supabaseClient || !user || activeUserId === user.id) return;
  activeUserId = user.id;
  const requestId = ++cloudRequestId;
  setSyncStatus('Loading your Supabase planner…');
  document.getElementById('account-button').textContent = 'Sign out';
  document.getElementById('auth-form').classList.add('hidden');
  const { data: record, error } = await supabaseClient.from('planner_data').select('data').eq('user_id', user.id).maybeSingle();
  if (requestId !== cloudRequestId || activeUserId !== user.id) return;
  if (error) {
    setSyncStatus('Could not load Supabase data · local copy kept');
    console.error('Supabase load failed:', error.message);
    return;
  }
  if (record?.data) {
    state = normalizeState(record.data);
    const needsSave = state.day !== dayKey;
    if (needsSave) { state.completed = {}; state.day = dayKey; }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderPlanner();
    renderSettings();
    if (needsSave) await pushCloudState(user.id);
    else setSyncStatus('Synced to Supabase');
  } else {
    await pushCloudState(user.id);
  }
}
function configureSupabaseAuth() {
  const button = document.getElementById('account-button');
  const form = document.getElementById('auth-form');
  if (!supabaseReady) setSyncStatus('Saved on this device · Supabase key needed');
  button.addEventListener('click', async () => {
    if (!supabaseReady) { setSyncStatus('Add the Supabase publishable key in supabase-config.js'); return; }
    if (activeUserId) {
      const { error } = await supabaseClient.auth.signOut();
      if (error) setSyncStatus('Sign out failed');
      else { activeUserId = null; cloudRequestId++; button.textContent = 'Sign in to sync'; setSyncStatus('Saved on this device'); }
      return;
    }
    form.classList.toggle('hidden');
    document.getElementById('auth-email').focus();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const email = document.getElementById('auth-email').value.trim();
    setSyncStatus('Sending sign-in link…');
    const { error } = await supabaseClient.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    setSyncStatus(error ? 'Could not send sign-in link' : 'Check your email for the sign-in link');
    if (error) console.error('Supabase sign-in failed:', error.message);
  });
  if (supabaseClient) {
    supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (session?.user) void loadCloudState(session.user);
      else if (activeUserId) { activeUserId = null; cloudRequestId++; button.textContent = 'Sign in to sync'; setSyncStatus('Saved on this device'); }
    });
    supabaseClient.auth.getSession().then(({ data, error }) => {
      if (error) { setSyncStatus('Could not check Supabase sign-in'); return; }
      if (data.session?.user) void loadCloudState(data.session.user);
      else button.textContent = 'Sign in to sync';
    });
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
renderPlanner(); renderSettings(); configureSupabaseAuth();

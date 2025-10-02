/* -------------------- User & Storage -------------------- */
let currentUser = null;
let tasks = [];

const uid = () => 't_' + Math.random().toString(36).slice(2,9);
const priorityColor = p => p === 'High' ? 'danger' : (p === 'Medium' ? 'warning' : 'secondary');
const formatDate = d => d ? new Date(d).toLocaleDateString() : '';
const escapeHtml = str => String(str || '').replace(/[&<>"]+/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[s]));

const STORAGE_KEY = (user) => `pm_tasks_${user}`;

function loadTasks(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY(currentUser));
    tasks = raw ? JSON.parse(raw) : [];
  }catch(e){
    tasks = [];
  }
}
function saveTasks(){
  localStorage.setItem(STORAGE_KEY(currentUser), JSON.stringify(tasks));
}

/* -------------------- Login Handling -------------------- */
document.getElementById('login-form').addEventListener('submit', e => {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  if(!username) return;
  currentUser = username;
  localStorage.setItem('pm_current_user', username);
  document.getElementById('current-user').textContent = username;
  document.getElementById('login-section').style.display = 'none';
  document.getElementById('app-section').style.display = 'block';
  loadTasks();
  setupDropZones();
  renderBoard();
});

document.getElementById('logout-btn').addEventListener('click', () => {
  localStorage.removeItem('pm_current_user');
  currentUser = null;
  tasks = [];
  document.getElementById('app-section').style.display = 'none';
  document.getElementById('login-section').style.display = 'flex';
});

// Auto-login if user exists
const savedUser = localStorage.getItem('pm_current_user');
if(savedUser){
  currentUser = savedUser;
  document.getElementById('current-user').textContent = currentUser;
  document.getElementById('login-section').style.display = 'none';
  document.getElementById('app-section').style.display = 'block';
  loadTasks();
  setupDropZones();
  renderBoard();
}

/* -------------------- Rendering -------------------- */
function renderBoard(){
  const todo = document.getElementById('todo-column');
  const inprogress = document.getElementById('inprogress-column');
  const done = document.getElementById('done-column');
  [todo,inprogress,done].forEach(c => c.innerHTML = '');

  const filterAssignee = document.getElementById('filter-assignee').value.trim().toLowerCase();
  const filterPriority = document.getElementById('filter-priority').value;

  const filtered = tasks.filter(t => {
    if(filterAssignee && !(t.assignee || '').toLowerCase().includes(filterAssignee)) return false;
    if(filterPriority && t.priority !== filterPriority) return false;
    return true;
  });

  filtered.forEach(task => {
    const card = document.createElement('div');
    card.className = 'card mb-2';
    card.setAttribute('draggable','true');
    card.dataset.id = task.id;
    card.innerHTML = `
      <div class="card-body p-2">
        <div class="d-flex justify-content-between align-items-start">
          <div>
            <h6 class="card-title mb-1">${escapeHtml(task.title)}</h6>
            <p class="mb-1 small text-muted">${escapeHtml(task.description)}</p>
            <div class="d-flex gap-2 align-items-center">
              <span class="badge bg-${priorityColor(task.priority)}">${task.priority}</span>
              <small class="text-muted">${escapeHtml(task.assignee || 'Unassigned')}</small>
            </div>
          </div>
          <div class="text-end small">
            <div class="dropdown">
              <button class="btn btn-sm btn-light" data-bs-toggle="dropdown"><i class="bi bi-three-dots"></i></button>
              <ul class="dropdown-menu dropdown-menu-end">
                <li><a class="dropdown-item edit-btn" href="#" data-id="${task.id}">Edit</a></li>
                <li><a class="dropdown-item delete-btn text-danger" href="#" data-id="${task.id}">Delete</a></li>
              </ul>
            </div>
            <div class="small text-muted mt-2">${task.dueDate ? formatDate(task.dueDate) : ''}</div>
          </div>
        </div>
      </div>
    `;

    card.addEventListener('dragstart', e => {
      e.dataTransfer.setData('text/plain', task.id);
      card.dataset.dragging = 'true';
    });
    card.addEventListener('dragend', () => card.removeAttribute('data-dragging'));

    if(task.status === 'To Do') todo.appendChild(card);
    else if(task.status === 'In Progress') inprogress.appendChild(card);
    else done.appendChild(card);
  });

  attachCardHandlers();
  updateStats();
}

function attachCardHandlers(){
  ['todo-column','inprogress-column','done-column'].forEach(id => {
    const container = document.getElementById(id);
    container.querySelectorAll('.edit-btn').forEach(btn => btn.addEventListener('click', onEditClicked));
    container.querySelectorAll('.delete-btn').forEach(btn => btn.addEventListener('click', onDeleteClicked));
  });
}

function onEditClicked(e){
  e.preventDefault();
  const id = e.currentTarget.dataset.id;
  const task = tasks.find(t => t.id === id);
  if(!task) return;
  document.getElementById('edit-id').value = task.id;
  document.getElementById('edit-title').value = task.title;
  document.getElementById('edit-description').value = task.description;
  document.getElementById('edit-assignee').value = task.assignee;
  document.getElementById('edit-priority').value = task.priority;
  document.getElementById('edit-status').value = task.status;
  document.getElementById('edit-dueDate').value = task.dueDate || '';
  new bootstrap.Modal(document.getElementById('editModal')).show();
}

function onDeleteClicked(e){
  e.preventDefault();
  const id = e.currentTarget.dataset.id;
  if(!confirm('Delete this task?')) return;
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  renderBoard();
}

/* -------------------- Drag & Drop -------------------- */
function setupDropZones(){
  ['todo-column','inprogress-column','done-column'].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('drag-over'); });
    el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
    el.addEventListener('drop', e => {
      e.preventDefault(); el.classList.remove('drag-over');
      const taskId = e.dataTransfer.getData('text/plain');
      const task = tasks.find(t => t.id === taskId);
      if(task){
        const newStatus = id === 'todo-column' ? 'To Do' : id === 'inprogress-column' ? 'In Progress' : 'Done';
        task.status = newStatus;
        saveTasks();
        renderBoard();
      }
    });
  });
}

/* -------------------- Form Handling -------------------- */
document.getElementById('task-form').addEventListener('submit', e => {
  e.preventDefault();
  const title = document.getElementById('title').value.trim();
  if(!title) return alert('Title is required');
  const task = {
    id: uid(),
    title,
    description: document.getElementById('description').value.trim(),
    assignee: document.getElementById('assignee').value.trim(),
    priority: document.getElementById('priority').value,
    dueDate: document.getElementById('dueDate').value || '',
    status: 'To Do',
    createdAt: Date.now()
  };
  tasks.push(task);
  saveTasks();
  renderBoard();
  e.target.reset();
});

document.getElementById('edit-form').addEventListener('submit', e => {
  e.preventDefault();
  const id = document.getElementById('edit-id').value;
  const task = tasks.find(t => t.id === id);
  if(!task) return;
  task.title = document.getElementById('edit-title').value.trim();
  task.description = document.getElementById('edit-description').value.trim();
  task.assignee = document.getElementById('edit-assignee').value.trim();
  task.priority = document.getElementById('edit-priority').value;
  task.status = document.getElementById('edit-status').value;
  task.dueDate = document.getElementById('edit-dueDate').value || '';
  saveTasks();
  renderBoard();
  bootstrap.Modal.getInstance(document.getElementById('editModal')).hide();
});

document.getElementById('clear-storage').addEventListener('click', () => {
  if(!confirm('Clear all your tasks?')) return;
  localStorage.removeItem(STORAGE_KEY(currentUser));
  loadTasks();
  renderBoard();
});

document.getElementById('filter-assignee').addEventListener('input', renderBoard);
document.getElementById('filter-priority').addEventListener('change', renderBoard);

function updateStats(){
  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'Done').length;
  document.getElementById('total-count').textContent = total;
  const pct = total ? Math.round((done/total)*100) : 0;
  document.getElementById('percent-complete').textContent = pct + '%';
  document.getElementById('progress-bar').style.width = pct + '%';
}

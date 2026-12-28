const link = (url) => `<a href="${esc(url)}" target="_blank" rel="noopener">Open repository</a>`;

async function tasksView(el) {
  const tasks = await api('/tasks');
  const done = tasks.filter((t) => t.status === 'Approved').length;
  el.innerHTML = (isAdmin() ? `<form class="bar" id="add"><input name="title" placeholder="Task title" required>
      <input name="description" placeholder="What should interns build?" required>
      <input name="due" type="date" required><button>Add task</button></form>`
    : stats([[`${done}/${tasks.length}`, 'Tasks approved'], [tasks.filter((t) => t.status === 'Pending').length, 'Awaiting review']]) +
      `<progress max="${tasks.length || 1}" value="${done}"></progress>`) +
    `<div class="grid">${tasks.map((t) => `<div class="card"><div class="row"><h3>${esc(t.title)}</h3>
      ${isAdmin() ? '' : `<span class="tag">${esc(t.status || 'Not submitted')}</span>`}</div>
      <p>${esc(t.description)}<br>Due ${esc(t.due)}</p>${t.feedback ? `<p><b>Feedback:</b> ${esc(t.feedback)}</p>` : ''}
      ${isAdmin() ? `<button class="ghost" data-id="${t.id}">Delete</button>`
        : t.status === 'Approved' ? link(t.repo)
        : `<form class="bar" data-id="${t.id}"><input name="repo" type="url" placeholder="https://github.com/name/repo"
          value="${esc(t.repo)}" required><button>${t.status ? 'Resubmit' : 'Submit repository'}</button></form>`}</div>`).join('')}</div>`;
  const grid = el.querySelector('.grid');
  grid.onsubmit = async (e) => {
    const id = e.target.dataset.id;
    await api(`/tasks/${id}/submission`, 'PUT', formData(e));
    await show();
    toast('Repository submitted');
  };
  grid.onclick = async (e) => {
    if (!isAdmin() || !e.target.dataset.id || e.target.tagName !== 'BUTTON') return;
    if (e.target.textContent !== 'Confirm delete') return (e.target.textContent = 'Confirm delete');
    await api('/tasks/' + e.target.dataset.id, 'DELETE');
    show();
  };
  if (isAdmin()) $('#add').onsubmit = async (e) => { await api('/tasks', 'POST', formData(e)); show(); };
}

async function reviews(el) {
  const list = await api('/submissions');
  el.innerHTML = `<div class="grid">${list.map((s) => `<div class="card"><div class="row"><h3>${esc(s.title)}</h3>
    <span class="tag">${esc(s.status)}</span></div><p>${esc(s.intern)}<br>${link(s.repo)}</p>
    <form class="bar" data-id="${s.id}"><input name="feedback" placeholder="Feedback" value="${esc(s.feedback)}">
    <button name="status" value="Approved">Approve</button>
    <button class="ghost" name="status" value="Changes requested">Request changes</button></form></div>`).join('')}</div>` +
    (list.length ? '' : '<p class="empty">No submissions yet. They appear here when interns submit a repository.</p>');
  el.querySelector('.grid').onsubmit = async (e) => {
    const status = e.submitter.value;
    await api('/submissions/' + e.target.dataset.id, 'PATCH', { ...formData(e), status });
    show();
  };
}

async function interns(el) {
  const list = await api('/interns');
  el.innerHTML = `<div class="grid">${list.map((i) => `<div class="card"><h3>${esc(i.name)}</h3><p>${esc(i.email)}</p>
    <progress max="${i.total || 1}" value="${i.approved}"></progress>
    <span>${i.approved} of ${i.total} approved, ${i.submitted} submitted</span></div>`).join('')}</div>`;
}
boot(() => isAdmin() ? { Tasks: tasksView, Submissions: reviews, Interns: interns } : { 'My tasks': tasksView });

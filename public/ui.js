// Shared frontend helpers: API calls, login screen, navigation
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let session = JSON.parse(sessionStorage.getItem('session') || 'null');

async function api(url, method = 'GET', body) {
  const res = await fetch('/api' + url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.token}` },
    body: body && JSON.stringify(body)
  });
  const data = await res.json();
  if (res.status === 401 && session) logout();
  if (!res.ok) { toast(data.error); throw new Error(data.error); }
  return data;
}
function toast(message) {
  const t = $('#toast');
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(t.timer);
  t.timer = setTimeout(() => t.classList.remove('show'), 2500);
}
const formData = (e) => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };
function logout() {
  sessionStorage.removeItem('session');
  location.reload();
}
function authScreen(mode = 'login') {
  const reg = mode === 'register';
  $('#root').innerHTML = `<form class="card auth" id="auth">
    <h1>${esc(document.title)}</h1><p>${reg ? 'Create your account' : 'Sign in to continue'}</p>
    ${reg ? '<input name="name" placeholder="Full name" required>' : ''}
    <input name="email" type="email" placeholder="Email" required>
    <input name="password" type="password" placeholder="Password" required minlength="6">
    <button>${reg ? 'Create account' : 'Sign in'}</button>
    <button type="button" class="ghost" id="swap">${reg ? 'I already have an account' : 'Create an account'}</button>
  </form>`;
  $('#swap').onclick = () => authScreen(reg ? 'login' : 'register');
  $('#auth').onsubmit = async (e) => {
    session = null;
    session = await api('/' + mode, 'POST', formData(e));
    sessionStorage.setItem('session', JSON.stringify(session));
    boot();
  };
}
// views = { 'Tab name': renderFunction }
let views, current, makeViews;
function boot(m = makeViews) {
  makeViews = m;
  if (!session) return authScreen();
  views = makeViews();
  $('#root').innerHTML = `<header><strong>${esc(document.title)}</strong><nav></nav>
    <span>${esc(session.user.name)}</span><button class="ghost" id="out">Sign out</button></header><main></main>`;
  $('#out').onclick = async () => { await api('/logout', 'POST'); logout(); };
  Object.keys(views).forEach((name) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => show(name);
    $('nav').append(b);
  });
  show(Object.keys(views)[0]);
}
function show(name = current) {
  current = name;
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('active', b.textContent === name));
  return views[name]($('main'));
}
const isAdmin = () => session.user.role === 'admin';
const stats = (items) => `<div class="stats">${items.map(([n, l]) =>
  `<div class="card"><b>${esc(n)}</b>${esc(l)}</div>`).join('')}</div>`;

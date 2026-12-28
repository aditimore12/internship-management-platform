// Internship Management Platform
const { app, db, run, get, all, auth, admin, fail, text, oneOf, start } = require('./core');

db.exec(`CREATE TABLE IF NOT EXISTS assignments(id INTEGER PRIMARY KEY, title TEXT, description TEXT, due TEXT);
CREATE TABLE IF NOT EXISTS submissions(id INTEGER PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id), repo TEXT, status TEXT DEFAULT 'Pending',
  feedback TEXT DEFAULT '', submitted TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(task_id,user_id));`);

if (!get('SELECT 1 FROM assignments')) {
  ['Employee Management System', 'Job Portal Website', 'Online Food Ordering System',
   'Project Management Dashboard'].forEach((t, i) =>
    run("INSERT INTO assignments(title,description,due) VALUES(?,?,date('now',?))",
      t, `Build the ${t} and submit your GitHub repository.`, `+${(i + 1) * 7} day`));
}

app.get('/api/tasks', auth, (req, res) => res.json(all(`SELECT a.*,s.repo,s.status,s.feedback
  FROM assignments a LEFT JOIN submissions s ON s.task_id=a.id AND s.user_id=? ORDER BY a.due`, req.user.id)));
app.post('/api/tasks', admin, (req, res) => {
  run('INSERT INTO assignments(title,description,due) VALUES(?,?,?)', text(req.body.title, 'Title'),
    text(req.body.description, 'Description'), text(req.body.due, 'Due date'));
  res.json({ ok: true });
});
app.delete('/api/tasks/:id', admin, (req, res) => {
  run('DELETE FROM assignments WHERE id=?', req.params.id);
  res.json({ ok: true });
});
app.put('/api/tasks/:id/submission', auth, (req, res) => {
  if (req.user.role === 'admin') fail(403, 'Admins do not submit tasks');
  const task = get('SELECT id FROM assignments WHERE id=?', req.params.id) || fail(404, 'Task not found');
  const repo = text(req.body.repo, 'Repository link');
  if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(repo)) fail(400, 'Enter a link like https://github.com/name/repo');
  const old = get('SELECT status FROM submissions WHERE task_id=? AND user_id=?', task.id, req.user.id);
  if (old?.status === 'Approved') fail(400, 'This task is already approved');
  run(`INSERT INTO submissions(task_id,user_id,repo) VALUES(?,?,?) ON CONFLICT(task_id,user_id)
    DO UPDATE SET repo=excluded.repo, status='Pending', feedback='', submitted=CURRENT_TIMESTAMP`, task.id, req.user.id, repo);
  res.json({ ok: true });
});
app.get('/api/submissions', admin, (req, res) => res.json(all(`SELECT s.*,a.title,u.name intern
  FROM submissions s JOIN assignments a ON a.id=s.task_id JOIN users u ON u.id=s.user_id
  ORDER BY s.status<>'Pending', s.submitted DESC`)));
app.patch('/api/submissions/:id', admin, (req, res) => {
  get('SELECT 1 FROM submissions WHERE id=?', req.params.id) || fail(404, 'Submission not found');
  const status = oneOf(req.body.status, ['Approved', 'Changes requested']);
  const feedback = String(req.body.feedback || '').trim();
  if (status !== 'Approved' && !feedback) fail(400, 'Write feedback so the intern knows what to change');
  run('UPDATE submissions SET status=?, feedback=? WHERE id=?', status, feedback, req.params.id);
  res.json({ ok: true });
});
app.get('/api/interns', admin, (req, res) => res.json(all(`SELECT u.name,u.email,
  COUNT(s.id) submitted, COALESCE(SUM(s.status='Approved'),0) approved,
  (SELECT COUNT(*) FROM assignments) total
  FROM users u LEFT JOIN submissions s ON s.user_id=u.id WHERE u.role='user' GROUP BY u.id ORDER BY u.name`)));
start(3003);

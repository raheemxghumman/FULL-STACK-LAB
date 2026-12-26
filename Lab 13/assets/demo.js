/* Lab 13 demo page: shows the real runs of the CI/CD pipeline, read with axios from GitHub's public API.
   If GitHub does not answer (it allows 60 requests an hour), a saved copy of a run is shown instead. */
import axios from 'axios';

const github = axios.create({
  baseURL: 'https://api.github.com/repos/raheemxghumman/FULL-STACK-LAB/actions',
  timeout: 8000
});
const STAGES = [
  ['Test', /^(Test|Check)/],
  ['Build and scan', /^Build/],
  ['Deploy and check', /^Deploy to staging/],
  ['Release', /^Release/],
  ['Production', /^Deploy to production/]
];
const MARKS = { success: '✓', failure: '✕', skipped: '–', cancelled: '–' };

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls ?? '', textContent: text ?? '' });
const state = (x) => x.conclusion ?? (x.status === 'in_progress' ? 'running' : 'waiting');
const date = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function duration(x) {
  if (!x.started_at || !x.completed_at) return state(x);
  const s = Math.max(0, Math.round((new Date(x.completed_at) - new Date(x.started_at)) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}
function mark(x) {
  const m = el('span', `mark ${state(x)}`, MARKS[x.conclusion] ?? '…');
  m.setAttribute('role', 'img');
  m.setAttribute('aria-label', state(x));
  return m;
}

function drawJob(job) {
  const box = el('details', 'job');
  const head = el('summary');
  head.append(mark(job), el('b', '', job.name), el('small', '', duration(job)));
  const steps = el('ol');
  // GitHub adds its own set-up and clean-up steps; show only the ones from the workflow file
  for (const s of job.steps.filter((s) => !/^(Set up job|Complete job|Post )/.test(s.name))) {
    const li = el('li', '', `${s.name.replace(/^Run (\S+)@\S+$/, '$1')} `);
    li.append(mark(s));
    steps.append(li);
  }
  box.append(head, steps);
  return box;
}

function draw({ runs, jobs }, note) {
  const run = runs[0];
  const link = el('a', '', `Run ${run.run_number}`);
  link.href = run.html_url;
  const result = { success: 'passed every step', failure: 'was stopped by a failed step' }[run.conclusion] ?? state(run);
  $('runInfo').replaceChildren(link, ` for commit ${run.head_sha.slice(0, 7)}, ${date(run.created_at)}: ${result}. ${note}`);
  $('pipeline').replaceChildren(...STAGES.map(([name, pattern]) => {
    const stage = el('div', 'stage');
    const found = jobs.filter((j) => pattern.test(j.name)).map(drawJob);
    stage.append(el('h3', '', name), ...(found.length ? found : [el('p', 'hint', 'Waiting for the stage before it.')]));
    return stage;
  }));
  $('runs').replaceChildren(...runs.map((r) => {
    const li = el('li');
    const a = el('a', '', `Run ${r.run_number}`);
    a.href = r.html_url;
    li.append(mark(r), a, el('span', '', r.display_title), el('time', '', date(r.created_at)));
    return li;
  }));
}

try {
  const { data } = await github.get('/workflows/lab-13-ci-cd.yml/runs', { params: { branch: 'main', per_page: 6 } });
  const jobs = await github.get(`/runs/${data.workflow_runs[0].id}/jobs`);
  draw({ runs: data.workflow_runs, jobs: jobs.data.jobs }, 'Read live from GitHub.');
} catch {
  const saved = await axios.get('docs/saved-run.json');
  draw(saved.data, 'GitHub could not be reached just now, so this is a saved copy.');
}

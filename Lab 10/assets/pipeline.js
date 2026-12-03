/* Lab 9 preview page: replays real recordings of the NestJS backend (docs/pipeline-traces.json,
   made by `npm run traces`) stage by stage. No framework: plain DOM and CSS animations. */
(function () {
  'use strict';

  const PHASES = [
    { kind: 'middleware', label: 'Middleware', icon: 'bi-funnel' },
    { kind: 'guard', label: 'Guards', icon: 'bi-shield-lock' },
    { kind: 'interceptor', label: 'Interceptors in', icon: 'bi-box-arrow-in-right' },
    { kind: 'pipe', label: 'Pipes', icon: 'bi-filter-square' },
    { kind: 'handler', label: 'Controller', icon: 'bi-diagram-3' },
    { kind: 'service', label: 'Service', icon: 'bi-database' },
    { kind: 'interceptor', label: 'Interceptors out', icon: 'bi-box-arrow-right' },
    { kind: 'filter', label: 'Exception filter', icon: 'bi-bug' }
  ];
  const STATUS = { 200: 'OK', 201: 'Created', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 408: 'Request Timeout', 409: 'Conflict', 415: 'Unsupported Media Type', 422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error' };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  let data = null;
  let current = 0;
  let run = 0;   // increases on every replay, so an older animation stops by itself

  /* Which of the 8 phases a stage belongs to. Interceptors appear twice: on the way in and on the way out. */
  function phaseOf(stage) {
    switch (stage.kind) {
      case 'middleware': return 0;
      case 'guard': return 1;
      case 'pipe': return 3;
      case 'handler': return 4;
      case 'service': return 5;
      case 'filter': return 7;
      default: return /^(after|408)/.test(stage.note || '') ? 6 : 2;
    }
  }

  function json(value) {
    const text = esc(JSON.stringify(value, null, 2));
    return text
      .replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="k">$1</span>$2')
      .replace(/:\s(&quot;.*?&quot;)/g, ': <span class="s">$1</span>')
      .replace(/:\s(-?\d+(\.\d+)?)/g, ': <span class="n">$1</span>')
      .replace(/:\s(true|false|null)/g, ': <span class="b">$1</span>');
  }

  function renderScenarios() {
    $('scenarios').innerHTML = data.scenarios.map((s, i) => `
      <button type="button" class="scenario${i === current ? ' active' : ''}" data-i="${i}" role="option" aria-selected="${i === current}">
        <span class="m m-${s.request.method}">${s.request.method}</span>
        <span class="t">${esc(s.title)}<small>${esc(s.request.path)}</small></span>
        <span class="code code-${String(s.status)[0]}">${s.status}</span>
      </button>`).join('');
  }

  function renderPieces() {
    $('pieces').innerHTML = data.pipeline.map((p) => `
      <tr>
        <td class="text-body-secondary mono small">${p.order}</td>
        <td><span class="kind-tag k-${p.kind}">${p.kind}</span></td>
        <td><b>${esc(p.name)}</b><div class="small text-body-secondary mono">${esc(p.file)}</div></td>
        <td><span class="scope">${esc(p.scope)}</span></td>
        <td class="small">${esc(p.does)}</td>
      </tr>`).join('');
  }

  function resetRail() {
    const rail = $('rail');
    rail.querySelectorAll('.phase').forEach((el) => el.remove());
    PHASES.forEach((p, i) => {
      rail.insertAdjacentHTML('beforeend', `<div class="phase k-${p.kind}" data-p="${i}"><span class="dot"><i class="bi ${p.icon}"></i></span><span class="lbl">${p.label}</span></div>`);
    });
    $('railFill').style.width = '0';
    $('railFill').classList.remove('error');
  }

  async function play(i) {
    const token = ++run;
    current = i;
    const s = data.scenarios[i];
    const speed = Number(document.querySelector('input[name="speed"]:checked').value);
    renderScenarios();

    const auth = s.request.headers.Authorization ? ` · Authorization: ${esc(s.request.headers.Authorization)}` : '';
    const ctype = s.request.headers['Content-Type'] ? ` · Content-Type: ${esc(s.request.headers['Content-Type'])}` : '';
    $('requestLine').innerHTML = `<span class="m m-${s.request.method}">${s.request.method}</span><span class="path">${esc(s.request.path)}</span>
      <span class="hdr">X-Debug-Pipeline: 1${ctype}${auth}${s.request.body ? `<br>body: ${esc(typeof s.request.body === 'string' ? s.request.body : JSON.stringify(s.request.body)).slice(0, 220)}` : ''}</span>`;
    $('story').textContent = s.story;
    $('timeline').innerHTML = '';
    $('response').classList.remove('show');
    $('response').innerHTML = '';
    resetRail();

    const phases = [...document.querySelectorAll('#rail .phase')];
    const visited = new Set();
    const isError = s.status >= 400;
    if (isError) $('railFill').classList.add('error');

    for (const stage of s.stages) {
      if (token !== run) return;
      const p = phaseOf(stage);
      visited.add(p);
      phases.forEach((el) => el.classList.remove('now'));
      phases[p].classList.add('on', 'now');
      if (stage.kind === 'filter' || /^408/.test(stage.note || '') || /\b(4\d\d|5\d\d)\b/.test(stage.note || '')) phases[p].classList.add('err');
      $('railFill').style.width = `${(p / (PHASES.length - 1)) * 100}%`;
      $('timeline').insertAdjacentHTML('beforeend', `
        <li class="k-${stage.kind}">
          <span class="n">${stage.step}</span>
          <span class="k">${stage.kind}</span>
          <span class="nm">${esc(stage.name)}${stage.note ? `<small>${esc(stage.note)}</small>` : ''}</span>
          <span class="at">+${stage.at} ms</span>
        </li>`);
      await wait(speed);
    }
    if (token !== run) return;
    phases.forEach((el, idx) => { el.classList.remove('now'); if (!visited.has(idx)) el.classList.add('skipped'); });
    if (!isError) $('railFill').style.width = '100%';

    const h = s.headers;
    $('response').innerHTML = `
      <div class="status-big s${String(s.status)[0]}">${s.status} <small>${STATUS[s.status] || ''}</small></div>
      <div class="headers">${Object.entries(h).map(([k, v]) => `<div><b>${esc(k)}:</b> ${esc(v)}</div>`).join('')}</div>
      <pre class="body-json">${json(s.body)}</pre>`;
    requestAnimationFrame(() => $('response').classList.add('show'));
  }

  $('scenarios').addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    play(Number(b.dataset.i));
    // on phones the list is above the player: bring the player into view
    if (window.innerWidth < 992) document.querySelector(".stage-card").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $('replay').addEventListener('click', () => play(current));
  document.querySelectorAll('input[name="speed"]').forEach((r) => r.addEventListener('change', () => play(current)));

  fetch('docs/pipeline-traces.json')
    .then((r) => r.json())
    .then((d) => {
      data = d;
      renderPieces();
      renderScenarios();
      // start playing when the player scrolls into view (or straight away on short screens)
      const start = () => play(0);
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { threshold: 0.25 });
        io.observe($('player'));
      } else start();
    })
    .catch(() => { $('story').textContent = 'The recordings could not be loaded (docs/pipeline-traces.json).'; });
})();

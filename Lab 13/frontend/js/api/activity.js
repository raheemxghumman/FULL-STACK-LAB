/* ==========================================================================
   Kashi Ghar — axios activity panel (Lab 12)
   A small button in the corner of the store. It opens a list of the requests
   axios has sent: method, URL, status and time. The list is kept for the tab,
   so it can be followed from page to page. Bodies and tokens are never kept.
   ========================================================================== */
import axios from 'axios';
import { http, watch } from './http.js';

const KEY = 'kg_axios_log';
const entries = JSON.parse(sessionStorage.getItem(KEY) || '[]');
let current = new Map();   // request id -> entry, for this page
let draw = () => {};

const shown = (config) => axios.getUri({ ...config, baseURL: config.baseURL ?? http.defaults.baseURL })
  .replace(/^https?:\/\/[^/]+/, '').replace(/(email=)[^&]*/, '$1…');

watch(({ step, config, status, attempt }) => {
  let entry = current.get(config.id);
  if (!entry) {
    entry = { method: config.method.toUpperCase(), url: shown(config), result: '…', ms: 0 };
    current.set(config.id, entry);
    entries.unshift(entry);
    entries.length = Math.min(entries.length, 40);
  }
  if (step === 'retry') entry.result = `retry ${attempt}`;
  if (step === 'cancelled') entry.result = 'cancelled';
  if (step === 'response' || step === 'error') entry.result = status || 'no answer';
  if (step !== 'request') entry.ms = Date.now() - config.startedAt;
  sessionStorage.setItem(KEY, JSON.stringify(entries));
  draw();
});

const tone = (result) => (result >= 200 && result < 300 ? 'ok' : result === '…' || result === 'cancelled' ? 'idle' : 'bad');

export function mountActivityPanel(target) {
  document.body.insertAdjacentHTML('beforeend', `
    <details class="axios-panel">
      <summary><i class="bi bi-activity" aria-hidden="true"></i> axios <span id="axiosCount"></span></summary>
      <div class="axios-log">
        <p>Requests sent by axios to ${target}, newest first.</p>
        <table><thead class="visually-hidden"><tr><th>Method</th><th>URL</th><th>Result</th><th>Time</th></tr></thead><tbody id="axiosRows"></tbody></table>
      </div>
    </details>`);
  const rows = document.getElementById('axiosRows');
  draw = () => {
    document.getElementById('axiosCount').textContent = entries.length;
    rows.replaceChildren(...entries.map((e) => {
      const tr = document.createElement('tr');
      for (const [text, cls] of [[e.method, 'm'], [e.url, 'u'], [e.result, tone(e.result)], [`${e.ms} ms`, 't']]) {
        const td = document.createElement('td');
        td.textContent = text;
        td.className = cls;
        tr.append(td);
      }
      return tr;
    }));
  };
  draw();
}

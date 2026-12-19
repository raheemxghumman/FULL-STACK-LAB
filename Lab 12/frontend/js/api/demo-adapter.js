/* ==========================================================================
   Kashi Ghar — axios adapter for the online demo (Lab 12)
   --------------------------------------------------------------------------
   GitHub Pages only serves files, so it cannot run the NestJS backend. In demo
   mode axios uses this adapter instead of sending an HTTP request: it hands the
   finished request to a stand-in API (../../demo-api, same endpoints and
   answers) that runs in the page and saves to localStorage.
   axios itself, the interceptors and the services are the real ones.
   ========================================================================== */
import axios from 'axios';
import { createStoreApi } from '../../demo-api/router.js';
import { BrowserStorage } from '../../demo-api/storage-browser.js';

const api = createStoreApi({ storage: new BrowserStorage('kg_api_db') });
const LATENCY = 120;

export async function demoAdapter(config) {
  await delay(LATENCY, config);
  // only for the "retry" example of the demo page: the first n attempts get no answer
  if ((config.attempt ?? 0) < (config.demoFailures ?? 0)) {
    throw new axios.AxiosError('Network Error', 'ERR_NETWORK', config);
  }

  const answer = await api.handle({
    method: config.method.toUpperCase(),
    url: axios.getUri(config),
    body: config.data,
    headers: { 'content-type': config.headers.get('Content-Type') || '', authorization: config.headers.get('Authorization') || '' }
  });

  const response = {
    status: answer.status,
    statusText: '',
    data: answer.body == null ? '' : JSON.stringify(answer.body),   // text, like a real response: axios parses it
    headers: new axios.AxiosHeaders(answer.headers),
    config,
    request: null
  };
  if (config.validateStatus(response.status)) return response;
  throw new axios.AxiosError(`Request failed with status code ${response.status}`,
    response.status < 500 ? 'ERR_BAD_REQUEST' : 'ERR_BAD_RESPONSE', config, null, response);
}

function delay(ms, config) {
  return new Promise((resolve, reject) => {
    const stop = () => reject(new axios.CanceledError(null, config));
    if (config.signal?.aborted) return stop();
    config.signal?.addEventListener('abort', stop, { once: true });
    setTimeout(resolve, ms);
  });
}

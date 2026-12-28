'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_BODY_BYTES = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 64 * 1024;
const MAX_PROMPT_CHARS = 2500;
const MAX_JOBS = 500;
const MAX_POLL_FAILURES = 5;
const FAL_TIMEOUT_MS = 60_000;
const ASPECT_RATIOS = ['16:9', '9:16', '1:1'];
const DURATIONS = [5, 10];
const DEFAULT_TEXT_MODEL = 'fal-ai/kling-video/v3/standard/text-to-video';
const DEFAULT_IMAGE_MODEL = 'fal-ai/kling-video/v3/standard/image-to-video';
const LOOPBACK_NAMES = ['localhost', '127.0.0.1', '[::1]'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isLoopbackAddress(address = '') {
  return address === '::1' || /^(::ffff:)?127\./.test(address);
}

function loadConfig(env) {
  const queueUrl = new URL(env.FAL_QUEUE_URL || 'https://queue.fal.run');
  // The API key is sent to this URL, so plain HTTP is only allowed locally (tests).
  const local = LOOPBACK_NAMES.includes(queueUrl.hostname);
  if (queueUrl.protocol !== 'https:' && !(queueUrl.protocol === 'http:' && local)) {
    throw new Error('FAL_QUEUE_URL must use https');
  }
  const model = (value, fallback) => {
    const id = value || fallback;
    if (!/^[\w.-]+(\/[\w.-]+)+$/.test(id) || id.split('/').some((p) => p === '.' || p === '..')) {
      throw new Error(`Invalid model id: ${id}`);
    }
    return id;
  };
  const rate = Number(env.MAX_GENERATIONS_PER_MINUTE || 5);
  if (!Number.isInteger(rate) || rate < 1) {
    throw new Error('MAX_GENERATIONS_PER_MINUTE must be a positive integer');
  }
  return {
    key: (env.FAL_KEY || '').trim(),
    queueUrl: queueUrl.href.replace(/\/+$/, ''),
    textModel: model(env.FAL_TEXT_MODEL, DEFAULT_TEXT_MODEL),
    imageModel: model(env.FAL_IMAGE_MODEL, DEFAULT_IMAGE_MODEL),
    imageField: env.FAL_IMAGE_FIELD || 'start_image_url',
    allowedHosts: (env.ALLOWED_HOSTS || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean),
    rate,
  };
}

// ---------- request checks ----------

function checkHostAndOrigin(req, config) {
  const host = (req.headers.host || '').toLowerCase();
  if (isLoopbackAddress(req.socket.localAddress)) {
    // Blocks DNS rebinding: a hostile domain resolving to 127.0.0.1 sends its own Host.
    const port = req.socket.localPort;
    const expected = LOOPBACK_NAMES.map((name) => `${name}:${port}`);
    if (port === 80) expected.push(...LOOPBACK_NAMES);
    if (!expected.includes(host) && !config.allowedHosts.includes(host)) {
      throw new HttpError(403, 'Unexpected Host header');
    }
  }
  const origin = req.headers.origin;
  if (origin !== undefined) {
    const value = origin.toLowerCase();
    if (value !== `http://${host}` && value !== `https://${host}`) {
      throw new HttpError(403, 'Cross-origin request rejected');
    }
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const tooLarge = () => new HttpError(413, 'Request body is too large');
    if (Number(req.headers['content-length']) > MAX_BODY_BYTES) {
      req.resume();
      reject(tooLarge());
      return;
    }
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        chunks.length = 0;
        reject(tooLarge());
      } else {
        chunks.push(chunk);
      }
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => reject(new HttpError(400, 'Could not read request body')));
  });
}

function validateImage(image) {
  const invalid = new HttpError(400, 'image must be a base64 data URL of a PNG, JPEG or WebP file');
  if (typeof image !== 'string') throw invalid;
  const match = /^data:image\/(png|jpeg|webp);base64,/.exec(image);
  if (!match) throw invalid;
  const data = image.slice(match[0].length);
  if (!data || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw invalid;
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  if ((data.length / 4) * 3 - padding > MAX_IMAGE_BYTES) {
    throw new HttpError(413, 'image must be 10MB or smaller');
  }
  const head = Buffer.from(data.slice(0, 16), 'base64');
  const matches = {
    png: () => head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    jpeg: () => head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff,
    webp: () => head.toString('latin1', 0, 4) === 'RIFF' && head.toString('latin1', 8, 12) === 'WEBP',
  };
  if (!matches[match[1]]()) throw new HttpError(400, 'image content does not match its declared type');
  return image;
}

function validateGenerate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Body must be a JSON object');
  }
  const { prompt = '', image = null, aspect_ratio: aspectRatio, duration } = body;
  if (typeof prompt !== 'string') throw new HttpError(400, 'prompt must be a string');
  const text = prompt.trim();
  if (text.length > MAX_PROMPT_CHARS) {
    throw new HttpError(400, `prompt must be at most ${MAX_PROMPT_CHARS} characters`);
  }
  const picture = image === null ? null : validateImage(image);
  if (!text && !picture) throw new HttpError(400, 'Provide a prompt or an image');
  if (!ASPECT_RATIOS.includes(aspectRatio)) {
    throw new HttpError(400, `aspect_ratio must be one of ${ASPECT_RATIOS.join(', ')}`);
  }
  if (!DURATIONS.includes(duration)) throw new HttpError(400, 'duration must be 5 or 10');
  return { prompt: text, image: picture, aspectRatio, duration };
}

// ---------- fal.ai queue API ----------

function buildFalRequest(config, input) {
  const payload = { duration: String(input.duration) };
  if (input.image) {
    // Kling image-to-video has no aspect_ratio parameter, and needs a prompt.
    payload.prompt = input.prompt || 'Animate this image with natural, subtle motion.';
    payload[config.imageField] = input.image;
    return { model: config.imageModel, payload };
  }
  payload.prompt = input.prompt;
  payload.aspect_ratio = input.aspectRatio;
  return { model: config.textModel, payload };
}

function redact(text, key) {
  return key ? String(text).split(key).join('[redacted]') : String(text);
}

function falErrorMessage(status, body, key) {
  if (status === 401 || status === 403) return 'fal.ai rejected the request: check FAL_KEY and account access';
  const detail = body && (body.detail ?? body.message ?? body.error);
  let message = '';
  if (typeof detail === 'string') message = detail;
  else if (Array.isArray(detail)) message = detail.map((d) => d && d.msg).filter(Boolean).join('; ');
  message = redact(message, key).replace(/data:[^\s"']+/g, '[data]').slice(0, 300);
  return `fal.ai error (HTTP ${status})${message ? `: ${message}` : ''}`;
}

function createFalClient(config, fetchImpl) {
  async function call(url, init = {}) {
    let response;
    let body = null;
    try {
      response = await fetchImpl(url, {
        ...init,
        redirect: 'error', // never forward the key to another location
        signal: AbortSignal.timeout(FAL_TIMEOUT_MS),
        headers: {
          Authorization: `Key ${config.key}`,
          Accept: 'application/json',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
      body = await response.json().catch(() => null);
    } catch (error) {
      console.error('fal.ai request failed:', redact(error.message, config.key));
      throw new HttpError(502, 'Could not reach fal.ai');
    }
    if (!response.ok) {
      const error = new HttpError(502, falErrorMessage(response.status, body, config.key));
      error.upstream = response.status;
      throw error;
    }
    return body || {};
  }

  // Status and result URLs use only the first two segments (owner/app) of the model id.
  const requestUrl = (model, requestId) =>
    `${config.queueUrl}/${model.split('/').slice(0, 2).join('/')}/requests/${requestId}`;

  return {
    async submit(model, payload) {
      // Deliberately never retried: a retry could be billed twice.
      const body = await call(`${config.queueUrl}/${model}`, { method: 'POST', body: JSON.stringify(payload) });
      if (typeof body.request_id !== 'string' || !/^[\w-]+$/.test(body.request_id)) {
        throw new HttpError(502, 'fal.ai returned an unexpected response');
      }
      return body.request_id;
    },
    status: (model, requestId) => call(`${requestUrl(model, requestId)}/status`),
    result: (model, requestId) => call(requestUrl(model, requestId)),
  };
}

async function refreshJob(job, fal) {
  try {
    const state = await fal.status(job.model, job.requestId);
    if (state.status === 'IN_QUEUE') {
      job.status = 'queued';
    } else if (state.status === 'IN_PROGRESS') {
      job.status = 'running';
    } else if (state.status === 'COMPLETED') {
      if (state.error) {
        fail(job, 'Video generation failed');
        return;
      }
      const result = await fal.result(job.model, job.requestId);
      const url = result.video && result.video.url;
      if (typeof url !== 'string' || !url.startsWith('https://')) {
        fail(job, 'fal.ai returned no video');
        return;
      }
      job.videoUrl = url;
      job.status = 'done';
    } else {
      throw new HttpError(502, 'fal.ai returned an unknown status');
    }
    job.failures = 0;
  } catch (error) {
    if (!(error instanceof HttpError)) throw error;
    // Network problems, 429 and 5xx may be temporary; other 4xx will not recover.
    const permanent = error.upstream >= 400 && error.upstream < 500 && ![408, 429].includes(error.upstream);
    job.failures += 1;
    if (permanent || job.failures >= MAX_POLL_FAILURES) fail(job, error.message);
  }
}

function fail(job, message) {
  job.status = 'error';
  job.error = message;
}

// ---------- responses ----------

function sendJson(res, status, body, extra = {}) {
  const data = Buffer.from(JSON.stringify(body));
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': data.length,
    'Cache-Control': 'no-store',
    ...extra,
  });
  res.end(data);
}

async function serveStatic(req, res, publicDir, pathname) {
  const notFound = new HttpError(404, 'Not found');
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed');
  let file;
  try {
    let decoded = decodeURIComponent(pathname);
    if (decoded.endsWith('/')) decoded += 'index.html';
    // Rejects "..", dotfiles, backslashes and NUL bytes.
    if (/[\0\\]/.test(decoded) || decoded.split('/').some((part) => part.startsWith('.'))) throw notFound;
    const root = await fs.promises.realpath(publicDir);
    file = await fs.promises.realpath(path.join(root, decoded));
    if (!file.startsWith(root + path.sep)) throw notFound; // symlink escape
    if (!(await fs.promises.stat(file)).isFile()) throw notFound;
  } catch {
    throw notFound;
  }
  const data = await fs.promises.readFile(file);
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': data.length,
    'Cache-Control': 'no-cache',
  });
  res.end(req.method === 'HEAD' ? undefined : data);
}

// ---------- server ----------

function createServer({ env = process.env, fetch: fetchImpl = globalThis.fetch, publicDir = path.join(__dirname, 'public') } = {}) {
  const config = loadConfig(env);
  const fal = createFalClient(config, fetchImpl);
  const jobs = new Map();
  let recent = [];

  async function generate(req, res) {
    const type = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/json') throw new HttpError(415, 'Content-Type must be application/json');
    if (!config.key) {
      req.resume();
      throw new HttpError(501, 'Demo mode: set FAL_KEY on the server to generate videos');
    }
    let body;
    const raw = await readBody(req);
    try {
      body = JSON.parse(raw);
    } catch {
      throw new HttpError(400, 'Invalid JSON');
    }
    const { model, payload } = buildFalRequest(config, validateGenerate(body));

    const now = Date.now();
    recent = recent.filter((time) => now - time < 60_000);
    if (recent.length >= config.rate) throw new HttpError(429, 'Too many generations, wait a minute and try again');
    recent.push(now);

    const requestId = await fal.submit(model, payload);
    const id = crypto.randomUUID();
    jobs.set(id, { model, requestId, status: 'queued', failures: 0, pending: null });
    if (jobs.size > MAX_JOBS) jobs.delete(jobs.keys().next().value);
    sendJson(res, 202, { id });
  }

  async function jobStatus(res, id) {
    const job = jobs.get(id);
    if (!job) throw new HttpError(404, 'Job not found');
    if (job.status !== 'done' && job.status !== 'error') {
      // Concurrent polls share one upstream request.
      job.pending ||= refreshJob(job, fal).finally(() => { job.pending = null; });
      await job.pending;
    }
    const body = { status: job.status };
    if (job.videoUrl) body.videoUrl = job.videoUrl;
    if (job.error) body.error = job.error;
    sendJson(res, 200, body);
  }

  async function route(req, res) {
    checkHostAndOrigin(req, config);
    const pathname = req.url.split('?')[0];
    if (pathname === '/api/config') {
      if (req.method !== 'GET') throw new HttpError(405, 'Method not allowed');
      return sendJson(res, 200, { mode: config.key ? 'fal' : 'demo' });
    }
    if (pathname === '/api/generate') {
      if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
      return generate(req, res);
    }
    const job = /^\/api\/jobs\/([\w-]+)$/.exec(pathname);
    if (job) {
      if (req.method !== 'GET') throw new HttpError(405, 'Method not allowed');
      return jobStatus(res, job[1]);
    }
    if (pathname === '/api' || pathname.startsWith('/api/')) throw new HttpError(404, 'Not found');
    return serveStatic(req, res, publicDir, pathname);
  }

  return http.createServer((req, res) => {
    route(req, res).catch((error) => {
      const known = error instanceof HttpError;
      if (!known) console.error('Unexpected error:', redact(error.stack || error.message, config.key));
      if (res.headersSent) return res.destroy();
      // Close the connection if part of the request body is still unread.
      const extra = req.complete ? {} : { Connection: 'close' };
      req.resume();
      sendJson(res, known ? error.status : 500, { error: known ? error.message : 'Internal server error' }, extra);
    });
  });
}

module.exports = { createServer };

if (require.main === module) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 3000);
  const server = createServer();
  server.listen(port, host, () => {
    const mode = process.env.FAL_KEY?.trim() ? 'fal' : 'demo';
    console.log(`video-studio listening on http://${host.includes(':') ? `[${host}]` : host}:${server.address().port} (${mode} mode)`);
    if (!LOOPBACK_NAMES.includes(host) && !host.startsWith('127.') && host !== '::1') {
      console.warn('WARNING: no authentication. Anyone who can reach this port can spend your fal.ai credit.');
    }
  });
}

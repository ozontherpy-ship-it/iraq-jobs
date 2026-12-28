'use strict';

const $ = (id) => document.getElementById(id);
const ui = Object.fromEntries(
  ['form', 'drop', 'file', 'pick', 'preview', 'preview-img', 'preview-name', 'remove', 'image-error',
    'prompt', 'prompt-error', 'generate', 'cancel', 'gate', 'pane-idle', 'canvas', 'pane-working',
    'working-title', 'video', 'pane-error', 'error-text', 'retry', 'progress', 'status',
    'demo-label', 'download', 'mode-note', 'aspect-hint']
    .map((id) => [id.replace(/-(\w)/g, (_, c) => c.toUpperCase()), $(id)])
);

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const SIZES = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [960, 960] };
const MOTION_PROMPTS = {
  'push-in': 'the camera slowly pushes in',
  'pull-out': 'the camera slowly pulls back',
  'pan-left': 'the camera pans left',
  'pan-right': 'the camera pans right',
  'tilt-up': 'the camera tilts up',
  orbit: 'the camera orbits around the subject',
  handheld: 'handheld camera with subtle shake',
  locked: 'locked-off static camera',
};
const POLL_MS = 2000;
const REQUEST_TIMEOUT_MS = 30000;
const JOB_TIMEOUT_MS = 10 * 60 * 1000;
const MAX_POLL_FAILURES = 5;

let image = null; // { dataUrl, element, name }
let imageTicket = 0;
let busy = null; // AbortController while generating
let resultUrl = null; // object URL owned by us
let aiMode = false;

/* ---------- mode ---------- */

const modeReady = (async () => {
  let mode = 'demo';
  try {
    const res = await fetchWithTimeout('api/config', {}, 6000);
    if (res.ok && (await res.json()).mode === 'fal') mode = 'fal';
  } catch { /* static hosting or server down: demo */ }
  ui.modeNote.textContent = mode === 'fal'
    ? 'AI generation is on'
    : 'Demo mode: previews are animated in your browser, not AI generated';
  aiMode = mode === 'fal';
  updateAspectHint();
  return mode;
})();

// Image-to-video models take their frame shape from the image itself.
function updateAspectHint() {
  ui.aspectHint.hidden = !(aiMode && image);
}

/* ---------- image uploader ---------- */

function showImageError(message) {
  ui.imageError.textContent = message || '';
  ui.imageError.hidden = !message;
}

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function takeFile(file) {
  if (!file || busy) return;
  showImageError('');
  if (!TYPES.includes(file.type)) return showImageError('That file type is not supported. Use a PNG, JPEG or WebP image.');
  if (file.size > MAX_BYTES) return showImageError('That image is larger than 10 MB. Choose a smaller one.');
  const ticket = ++imageTicket;
  try {
    const dataUrl = await readDataUrl(file);
    const element = new Image();
    element.src = dataUrl;
    await element.decode();
    if (ticket !== imageTicket) return;
    image = { dataUrl, element, name: file.name };
  } catch {
    if (ticket === imageTicket) showImageError('That image could not be read. It may be damaged.');
    return;
  }
  ui.previewImg.src = image.dataUrl;
  ui.previewName.textContent = image.name;
  ui.preview.hidden = false;
  ui.pick.hidden = true;
  setPromptError('');
  updateAspectHint();
  ui.remove.focus();
}

function removeImage() {
  imageTicket++;
  image = null;
  ui.file.value = '';
  ui.previewImg.removeAttribute('src');
  ui.preview.hidden = true;
  ui.pick.hidden = false;
  showImageError('');
  updateAspectHint();
  ui.pick.focus();
}

ui.pick.addEventListener('click', () => ui.file.click());
ui.file.addEventListener('change', () => { takeFile(ui.file.files[0]); ui.file.value = ''; });
ui.remove.addEventListener('click', removeImage);

const hasFiles = (event) => [...(event.dataTransfer?.types || [])].includes('Files');
// A file dropped outside the uploader must not navigate away from the studio.
for (const type of ['dragover', 'drop']) {
  window.addEventListener(type, (event) => { if (hasFiles(event)) event.preventDefault(); });
}
ui.drop.addEventListener('dragover', (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  if (!busy) ui.drop.classList.add('over');
});
ui.drop.addEventListener('dragleave', (event) => {
  if (!ui.drop.contains(event.relatedTarget)) ui.drop.classList.remove('over');
});
ui.drop.addEventListener('drop', (event) => {
  event.preventDefault();
  ui.drop.classList.remove('over');
  takeFile(event.dataTransfer.files[0]);
});

/* ---------- form and states ---------- */

function setPromptError(message) {
  ui.promptError.textContent = message;
  ui.promptError.hidden = !message;
  ui.prompt.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function settings() {
  const data = new FormData(ui.form);
  return {
    prompt: ui.prompt.value.trim(),
    image,
    aspect: data.get('aspect'),
    duration: Number(data.get('duration')),
    motion: data.get('motion'),
  };
}

function showPane(state) {
  ui.gate.dataset.state = state;
  ui.paneIdle.hidden = state !== 'idle';
  ui.canvas.hidden = state !== 'rendering';
  ui.paneWorking.hidden = state !== 'waiting';
  ui.video.hidden = state !== 'done';
  ui.paneError.hidden = state !== 'error';
}

function setBusy(on) {
  for (const el of ui.form.querySelectorAll('input, textarea, button')) {
    if (el !== ui.cancel) el.disabled = on;
  }
  ui.generate.textContent = on ? 'Generating' : 'Generate video';
  ui.cancel.hidden = !on;
  ui.progress.hidden = !on;
  // Disabling the focused control drops keyboard focus, so hand it on.
  if (on) ui.cancel.focus({ preventScroll: true });
  else if (document.activeElement === document.body) ui.generate.focus({ preventScroll: true });
}

function clearResult() {
  ui.video.pause();
  ui.video.removeAttribute('src');
  ui.video.load();
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl = null;
  ui.download.hidden = true;
  ui.download.removeAttribute('href');
  ui.demoLabel.hidden = true;
}

ui.prompt.addEventListener('input', () => setPromptError(''));
ui.prompt.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    ui.form.requestSubmit();
  }
});
ui.form.addEventListener('change', (event) => {
  if (event.target.name !== 'aspect') return;
  // A finished video keeps its own shape until the next take.
  if (ui.gate.dataset.state !== 'done') ui.gate.dataset.aspect = event.target.value;
});
ui.cancel.addEventListener('click', () => busy?.abort());
ui.retry.addEventListener('click', () => ui.form.requestSubmit());

ui.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  const job = settings();
  if (!job.prompt && !job.image) {
    setPromptError('Write a prompt or add a starting image first.');
    ui.prompt.focus();
    return;
  }
  setPromptError('');
  busy = new AbortController();
  const { signal } = busy;
  setBusy(true);
  clearResult();
  ui.gate.dataset.aspect = job.aspect;
  ui.progress.removeAttribute('value');
  ui.status.textContent = 'Starting.';
  showPane('waiting');
  if (window.matchMedia('(max-width: 860px)').matches) ui.gate.scrollIntoView({ block: 'center' });

  try {
    const mode = await modeReady;
    signal.throwIfAborted();
    if (mode === 'demo') await runDemo(job, signal);
    else await runRemote(job, signal);
    ui.status.textContent = 'Your video is ready.';
  } catch (error) {
    if (signal.aborted) {
      showPane('idle');
      ui.status.textContent = 'Cancelled.';
    } else {
      ui.errorText.textContent = error.message || 'Something went wrong.';
      showPane('error');
      ui.status.textContent = 'Generation failed.';
    }
  } finally {
    busy = null;
    setBusy(false);
  }
});

function present(src, extension) {
  showPane('done');
  ui.video.src = src;
  ui.download.href = src;
  ui.download.download = `reelsmith-${Date.now()}.${extension}`;
  ui.download.hidden = false;
  ui.video.play().catch(() => { /* autoplay refused: the controls are there */ });
}

ui.video.addEventListener('error', () => {
  if (!ui.video.getAttribute('src')) return;
  ui.status.textContent = 'This browser could not play the video. Try downloading it.';
});

/* ---------- real mode ---------- */

async function fetchWithTimeout(url, options = {}, timeout = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  options.signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, timeout);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    // Read the body inside the timeout, so a stalled response cannot hang.
    const body = await res.text();
    return new Response(body || null, { status: res.status, headers: res.headers });
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}

async function serverError(res) {
  try {
    const { error } = await res.json();
    if (typeof error === 'string' && error) return new Error(error);
  } catch { /* not JSON */ }
  return new Error(`The server answered with status ${res.status}.`);
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const stop = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, ms);
    signal.addEventListener('abort', stop, { once: true });
  });
}

async function runRemote(job, signal) {
  ui.workingTitle.textContent = 'Sending your shot';
  const motion = MOTION_PROMPTS[job.motion];
  const prompt = job.prompt ? `${job.prompt.replace(/[.\s]+$/, '')}, ${motion}` : motion;

  let res;
  try {
    res = await fetchWithTimeout('api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        image: job.image ? job.image.dataUrl : null,
        aspect_ratio: job.aspect,
        duration: job.duration,
      }),
      signal,
    }, 90000);
  } catch {
    signal.throwIfAborted();
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  if (!res.ok) throw await serverError(res);
  const { id } = await res.json().catch(() => ({}));
  if (!id) throw new Error('The server did not return a job id.');

  const started = Date.now();
  let failures = 0;
  while (Date.now() - started < JOB_TIMEOUT_MS) {
    await sleep(POLL_MS, signal);
    let data;
    try {
      const poll = await fetchWithTimeout(`api/jobs/${encodeURIComponent(id)}`, { signal, cache: 'no-store' });
      if (poll.status >= 400 && poll.status < 500 && poll.status !== 429) {
        throw Object.assign(await serverError(poll), { fatal: true });
      }
      if (!poll.ok) throw await serverError(poll);
      data = await poll.json();
      failures = 0;
    } catch (error) {
      signal.throwIfAborted();
      if (error.fatal) throw error;
      if (++failures >= MAX_POLL_FAILURES) {
        throw new Error('Lost contact with the server while waiting for your video.');
      }
      ui.status.textContent = 'Connection trouble. Retrying.';
      continue;
    }
    if (data.status === 'error') throw new Error(data.error || 'The video model reported an error.');
    if (data.status === 'done') {
      if (!data.videoUrl) throw new Error('The job finished without a video.');
      const url = new URL(data.videoUrl, document.baseURI);
      if (!['http:', 'https:', 'blob:', 'data:'].includes(url.protocol)) throw new Error('The server returned an unusable video address.');
      present(url.href, /\.webm$/i.test(url.pathname) ? 'webm' : 'mp4');
      return;
    }
    const seconds = Math.round((Date.now() - started) / 1000);
    ui.workingTitle.textContent = data.status === 'queued' ? 'Waiting in the queue' : 'Generating your video';
    ui.status.textContent = `${data.status === 'queued' ? 'Queued' : 'Running'}, ${seconds}s elapsed.`;
  }
  throw new Error('The video took too long. Please try again.');
}

// Browsers ignore "download" on another origin, so fetch the file first.
ui.download.addEventListener('click', async (event) => {
  const url = new URL(ui.download.href);
  if (url.origin === location.origin || url.protocol === 'blob:' || url.protocol === 'data:') return;
  event.preventDefault();
  const name = ui.download.download;
  ui.status.textContent = 'Preparing the download.';
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error();
    const blobUrl = URL.createObjectURL(await res.blob());
    const link = Object.assign(document.createElement('a'), { href: blobUrl, download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    ui.status.textContent = 'Download started.';
  } catch {
    ui.status.textContent = 'Direct download is blocked. Use the video menu, or open the link below.';
    const link = Object.assign(document.createElement('a'), {
      href: url.href, target: '_blank', rel: 'noopener', textContent: ' Open the video in a new tab', className: 'btn ghost',
    });
    ui.status.append(link);
  }
});

/* ---------- demo mode ---------- */

function pickMime() {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
  return [
    'video/mp4;codecs=avc1.42E01F',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ].find((type) => MediaRecorder.isTypeSupported(type)) || null;
}

const ease = (t) => t * t * (3 - 2 * t);

// Zoom and offsets (fractions of the frame) for a camera motion at time t in 0..1.
function camera(motion, t, seconds) {
  const e = ease(t);
  const s = t * seconds;
  switch (motion) {
    case 'push-in': return { zoom: 1.02 + 0.22 * e, x: 0, y: 0, roll: 0 };
    case 'pull-out': return { zoom: 1.24 - 0.22 * e, x: 0, y: 0, roll: 0 };
    case 'pan-left': return { zoom: 1.18, x: -0.08 + 0.16 * e, y: 0, roll: 0 };
    case 'pan-right': return { zoom: 1.18, x: 0.08 - 0.16 * e, y: 0, roll: 0 };
    case 'tilt-up': return { zoom: 1.18, x: 0, y: -0.08 + 0.16 * e, roll: 0 };
    case 'orbit': return { zoom: 1.2, x: 0.05 * Math.sin((e - 0.5) * Math.PI * 1.4), y: 0.015 * Math.cos(e * Math.PI * 2), roll: -0.035 + 0.07 * e };
    case 'handheld': return {
      zoom: 1.09,
      x: 0.008 * Math.sin(s * 5.1) + 0.005 * Math.sin(s * 11.3),
      y: 0.007 * Math.sin(s * 6.7 + 1) + 0.004 * Math.sin(s * 13.9),
      roll: 0.005 * Math.sin(s * 3.3),
    };
    default: return { zoom: 1, x: 0, y: 0, roll: 0 };
  }
}

function seeded(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function wrap(ctx, text, maxWidth, maxLines) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) { line = next; continue; }
    if (line) lines.push(line);
    line = word;
    while (ctx.measureText(line).width > maxWidth) {
      let cut = line.length - 1;
      while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) cut--;
      lines.push(line.slice(0, cut));
      line = line.slice(cut);
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/.{2}$/, '')}\u2026`;
  }
  return lines;
}

function makeScene(job, width, height) {
  const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const fonts = { display: token('--font-display'), body: token('--font-body') };
  const colors = { dark: token('--ink-well'), light: token('--text') };
  const random = seeded(job.prompt);
  const baseHue = Math.floor(random() * 360);
  const orbs = Array.from({ length: 9 }, (_, i) => ({
    x: random(), y: random(), r: 0.18 + random() * 0.35, phase: random() * Math.PI * 2,
    hue: (baseHue + (i % 3) * 45) % 360,
  }));
  const motes = Array.from({ length: 90 }, () => ({ x: random(), y: random(), z: 0.3 + random() * 0.7 }));
  const unit = Math.min(width, height);
  const rtl = /^[^A-Za-z\u00C0-\u024F]*[\u0590-\u08FF\uFB1D-\uFEFC]/.test(job.prompt);

  return (ctx, t) => {
    const cam = camera(job.motion, t, job.duration);
    const s = t * job.duration;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.dark;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2 + cam.x * width, height / 2 + cam.y * height);
    ctx.rotate(cam.roll);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-width / 2, -height / 2);

    if (job.image) {
      const img = job.image.element;
      const cover = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const w = img.naturalWidth * cover;
      const h = img.naturalHeight * cover;
      ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
    } else {
      ctx.globalCompositeOperation = 'lighter';
      for (const orb of orbs) {
        const x = (orb.x + 0.08 * Math.sin(s * 0.55 + orb.phase)) * width;
        const y = (orb.y + 0.08 * Math.cos(s * 0.45 + orb.phase)) * height;
        const r = orb.r * Math.max(width, height);
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, `hsl(${orb.hue} 75% 45% / 0.38)`);
        glow.addColorStop(1, `hsl(${orb.hue} 75% 30% / 0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      ctx.fillStyle = colors.light;
      for (const mote of motes) {
        const y = (((mote.y - s * 0.025 * mote.z) % 1) + 1) % 1;
        ctx.globalAlpha = 0.15 + 0.45 * mote.z;
        ctx.beginPath();
        ctx.arc(mote.x * width, y * height, unit * 0.0035 * mote.z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (!job.image) {
      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.font = `${Math.round(unit * 0.072)}px ${fonts.display}`;
      const lines = wrap(ctx, job.prompt, width * 0.82, 5);
      const step = unit * 0.1;
      ctx.globalAlpha = Math.min(1, s / 0.8);
      ctx.shadowColor = colors.dark;
      ctx.shadowBlur = unit * 0.03;
      ctx.fillStyle = colors.light;
      lines.forEach((line, i) => ctx.fillText(line, width / 2, height / 2 + (i - (lines.length - 1) / 2) * step));
      ctx.shadowBlur = 0;
    }

    const label = 'Demo preview, not AI generation';
    const size = Math.max(16, Math.round(unit * 0.028));
    ctx.direction = 'ltr';
    ctx.font = `${size}px ${fonts.body}`;
    const labelWidth = ctx.measureText(label).width + size * 1.4;
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = colors.dark;
    ctx.fillRect((width - labelWidth) / 2, height - size * 3, labelWidth, size * 1.9);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.light;
    ctx.fillText(label, width / 2, height - size * 2.05);
  };
}

// MediaRecorder writes WebM without a duration, which breaks the seek bar in
// the player and in downloaded files. Add it to the segment's Info element.
async function addWebmDuration(blob, ms) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const limit = Math.min(bytes.length - 12, 4096);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] !== 0x15 || bytes[i + 1] !== 0x49 || bytes[i + 2] !== 0xa9 || bytes[i + 3] !== 0x66) continue;
    const first = bytes[i + 4];
    const sizeLength = Math.clz32(first) - 23;
    if (sizeLength < 1 || sizeLength > 8) break;
    let size = first & (0xff >> sizeLength);
    for (let k = 1; k < sizeLength; k++) size = size * 256 + bytes[i + 4 + k];
    const start = i + 4 + sizeLength;
    const end = start + size;
    if (end > bytes.length) break;
    // Duration element: id 0x4489, 8-byte float, in timecode units (1 ms).
    const duration = new Uint8Array(11);
    duration.set([0x44, 0x89, 0x88]);
    new DataView(duration.buffer).setFloat64(3, ms);
    const newSize = new Uint8Array(8);
    let rest = size + duration.length;
    for (let k = 7; k > 0; k--) { newSize[k] = rest % 256; rest = Math.floor(rest / 256); }
    newSize[0] = 0x01;
    return new Blob([bytes.subarray(0, i + 4), newSize, bytes.subarray(start, end), duration, bytes.subarray(end)], { type: blob.type });
  }
  return blob;
}

async function runDemo(job, signal) {
  const mime = pickMime();
  if (!mime) throw new Error('This browser cannot record video. Try a current version of Chrome, Edge, Firefox or Safari.');
  const [width, height] = SIZES[job.aspect];
  const canvas = ui.canvas;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const draw = makeScene(job, width, height);
  draw(ctx, 0);
  showPane('rendering');
  ui.demoLabel.hidden = false;

  const stream = canvas.captureStream(30);
  const chunks = [];
  let recorder;
  let frame = 0;
  let onHide;
  let onAbort;
  const total = job.duration * 1000;
  try {
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
    await new Promise((resolve, reject) => {
      let elapsed = 0;
      let last = null;
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error('Recording failed in this browser.'));
      onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
      // Frames stop in a hidden tab, so the recording waits too.
      onHide = () => {
        if (recorder.state === 'inactive') return;
        if (document.hidden) { recorder.pause(); last = null; } else recorder.resume();
      };
      document.addEventListener('visibilitychange', onHide);
      const tick = (now) => {
        if (!document.hidden) {
          if (last !== null) elapsed += now - last;
          last = now;
          const t = Math.min(1, elapsed / total);
          draw(ctx, t);
          ui.progress.value = t;
          const text = `Rendering the preview, ${Math.floor(t * 10) * 10}%. Keep this tab open.`;
          if (ui.status.textContent !== text) ui.status.textContent = text;
          if (t >= 1) { recorder.stop(); return; }
        }
        frame = requestAnimationFrame(tick);
      };
      recorder.start(250);
      onHide();
      frame = requestAnimationFrame(tick);
    });
  } finally {
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', onHide);
    signal.removeEventListener('abort', onAbort);
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
  }

  const type = mime.split(';')[0];
  let blob = new Blob(chunks, { type });
  if (!blob.size) throw new Error('The recording came out empty. Please try again.');
  if (type === 'video/webm') blob = await addWebmDuration(blob, total);
  signal.throwIfAborted();
  resultUrl = URL.createObjectURL(blob);
  present(resultUrl, type === 'video/mp4' ? 'mp4' : 'webm');
}

// Execute only local, built code. jsdom loads no resources and has no rendering engine.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { JSDOM } from 'jsdom';
import { CONTENT } from '../src/data/content.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const server = read('../lead-receiver/server.py');
const telegram = Number(server.match(/TELEGRAM_TIMEOUT = (\d+)/)[1]);
const receiver = Number(server.match(/DELIVERY_TIMEOUT = (\d+)/)[1]);
const proxy = Number(read('../lead-receiver/labs-tmvshot.caddy').match(/response_header_timeout (\d+)s/)[1]);
assert(telegram < receiver && receiver < proxy);
const key = 'tmvlabs_cookie_consent_v1';
const sites = [
  ['dist', '/', 'ru', 'https://tmvlabs.ru'],
  ['dist', '/en/', 'en', 'https://tmvlabs.ru'],
  ['dist-en', '/', 'en', 'https://labs.tmvshot.app'],
];

async function until(check, label) {
  for (let i = 0; i < 100; i++) {
    if (check()) return;
    await delay(10);
  }
  assert.fail(label);
}

function init(html, url, saved) {
  const { window: w } = new JSDOM(html, { url, runScripts: 'outside-only' });
  const d = w.document;
  w.Element.prototype.scrollIntoView = () => {};
  if (saved) w.localStorage.setItem(key, saved);
  w.eval(d.querySelector('#cookie-controls').textContent);
  return w;
}

function checkCookies(html, url, standalone) {
  const w = init(html, url);
  const d = w.document;
  const panel = d.querySelector('[role="region"][aria-label]#cookie-panel');
  const trackers = () => d.querySelectorAll('script[src^="https://"]');
  const events = () => w.dataLayer || w.ym?.a || [];
  assert(!panel.hidden);
  w.reachGoal('form');
  assert.equal(events().length, 0);
  assert.equal(trackers().length, 0);
  panel.querySelector('[value="essential"]').click();
  assert(panel.hidden);
  assert.equal(w.localStorage.getItem(key), 'essential');
  assert.equal(trackers().length, 0);
  const settings = d.querySelector('footer [data-cookie-settings]');
  settings.click();
  assert.equal(d.activeElement, panel.querySelector('button'));
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }));
  assert(panel.hidden);
  assert.equal(d.activeElement, settings);
  settings.click();
  panel.querySelector('[value="allow"]').click();
  assert.equal(w.localStorage.getItem(key), 'allow');
  assert.equal(trackers().length, 1);
  assert(trackers()[0].src.includes(standalone ? 'G-1N39KVF7VY' : '115068171'));
  const count = events().length;
  w.reachGoal('form');
  assert.equal(events().length, count + 1);
  settings.click();
  panel.querySelector('[value="essential"]').click();
  const after = events().length;
  w.reachGoal('form');
  w.gtag?.('event', 'form');
  assert.equal(events().length, after);
  w.close();
  for (const saved of ['essential', 'allow']) {
    const next = init(html, url, saved);
    assert(next.document.querySelector('#cookie-panel').hidden);
    assert.equal(next.document.querySelectorAll('script[src^="https://"]').length, Number(saved === 'allow'));
    next.close();
  }
}

function simulateMedia(w) {
  const d = w.document;
  const frames = new Map();
  const timers = new Map();
  const observers = new Map();
  let id = 0;
  let timerId = 0;
  let hidden = false;
  Object.defineProperty(d, 'hidden', { get: () => hidden });
  const motion = Object.assign(new w.EventTarget(), { matches: false });
  w.matchMedia = query => query.includes('prefers-reduced-motion') ? motion : { matches: false };
  w.requestAnimationFrame = callback => { frames.set(++id, callback); return id; };
  w.cancelAnimationFrame = frame => frames.delete(frame);
  const schedule = w.setTimeout.bind(w);
  const clear = w.clearTimeout.bind(w);
  w.setTimeout = (fn, ms, ...args) => {
    if (!(ms > 0)) return schedule(fn, ms, ...args); // Let React's zero-delay tasks run.
    timers.set(--timerId, { fn, ms });
    return timerId;
  };
  w.clearTimeout = token => { if (!timers.delete(token)) clear(token); };
  w.ResizeObserver = class { observe() {} disconnect() {} };
  w.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; }
    observe(el) { observers.set(el, this); }
    disconnect() { for (const [el, observer] of observers) if (this === observer) observers.delete(el); }
  };
  w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });
  const media = w.HTMLMediaElement.prototype;
  Object.defineProperty(media, 'paused', { get() { return !this.playing; } });
  media.play = async function () { this.playing = true; };
  media.pause = function () { this.playing = false; };
  return {
    frames, timers, observers,
    view(el, isIntersecting) {
      assert(observers.has(el), 'Missing observer for ' + el.className);
      observers.get(el).callback([{ target: el, isIntersecting }]);
    },
    hide(value) { hidden = value; d.dispatchEvent(new w.Event('visibilitychange')); },
    reduce(value) { motion.matches = value; motion.dispatchEvent(new w.Event('change')); },
  };
}

async function checkForm(w, sim, copy, prefix) {
  const d = w.document;
  const form = d.querySelector('#contact form');
  const { website, consent, name, contact, task } = form.elements;
  assert.equal(website.type, 'text');
  assert.equal(website.tabIndex, -1);
  assert.equal(website.getAttribute('aria-hidden'), 'true');
  assert.equal(website.autocomplete, 'off');
  assert(website.hidden);
  assert.equal(consent.type, 'checkbox');
  assert(consent.required && !consent.checked && !consent.defaultChecked);
  const policy = form.querySelector('a');
  assert.equal(policy.pathname, prefix + 'privacy/');
  assert.equal(policy.target, '_blank');
  assert(!policy.closest('label'));
  assert.equal(d.querySelector('footer a[href*="privacy"]').pathname, policy.pathname);
  name.value = 'Test';
  contact.value = '@test';
  task.value = 'Estimate a project';
  let calls = 0;
  let result;
  w.fetch = async (url, { body, signal }) => {
    calls++;
    const data = JSON.parse(body);
    assert.equal(data.consent, true);
    assert.equal(data.website, website.value);
    if (result === 'timeout') {
      const timeout = [...sim.timers.values()].find(t => t.ms >= 10000);
      assert(timeout.ms > (proxy + 5) * 1000);
      timeout.fn();
      signal.throwIfAborted();
    }
    return { ok: result.ok, status: result.ok ? 200 : 400, json: async () => result };
  };
  const submit = () => form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  submit();
  await until(() => d.querySelector('#lead-status')?.textContent === copy.consentRequired, 'consent required');
  assert.equal(d.activeElement, consent);
  assert.equal(calls, 0);
  consent.click();
  await delay(10);
  website.value = 'autofill';
  for (const [response, message] of [
    [{ error: 'form_blocked' }, copy.formBlocked],
    [{ ok: true, legacy: true }, copy.formBlocked],
    [{ ok: true }, copy.formError],
    ['timeout', copy.formTimeout],
    [{ ok: true, id: 'test' }, copy.formSuccess],
  ]) {
    result = response;
    if (response.legacy) website.value = 'autofill';
    submit();
    await until(() => !website.value && d.querySelector('#lead-status')?.textContent === message, message);
    assert.equal(website.value, '');
    assert.equal(task.value, message === copy.formSuccess ? '' : 'Estimate a project');
  }
  assert.equal(calls, 5);
  assert.equal(name.value, '');
  assert.equal(contact.value, '');
  assert(!consent.checked);
  assert.equal(sim.timers.size, 0);
}

async function checkMotion(w, sim, copy) {
  const d = w.document;
  const { view, hide, reduce, frames, timers } = sim;
  const hero = d.querySelector('#top');
  const stat = d.querySelector('span[class="tabular-nums"]');
  const player = d.querySelector('.spotlight-frame video');
  const card = player.parentElement;
  const toggle = card.querySelector('button');
  assert(!toggle.parentElement.closest('button'));
  assert.equal(toggle.getAttribute('aria-label'), copy.pause);
  for (const frame of d.querySelectorAll('.spotlight-frame')) {
    assert(frame.querySelectorAll('video').length <= 1);
  }
  assert(player.paused && !player.autoplay);
  assert.equal(frames.size, 1, 'Lenis only');
  view(hero, true);
  view(card, true);
  view(stat, true);
  await until(() => !player.paused && timers.size === 2 && frames.size === 3, 'start hero, stats and video');
  assert.deepEqual([...timers.values()].map(t => t.ms).sort(), [3000, 6000]);
  card.dispatchEvent(new w.MouseEvent('pointermove', { bubbles: true, clientX: 50 }));
  assert.equal(frames.size, 4, 'lens started');
  view(card, false);
  view(stat, false);
  view(hero, false);
  await until(() => player.paused && !timers.size && frames.size === 1, 'pause offscreen');
  view(card, true);
  view(hero, true);
  await until(() => !player.paused && timers.size === 2, 'resume in view');
  hide(true);
  await until(() => player.paused && !frames.size && !timers.size, 'stop hidden');
  assert.equal(d.documentElement.dataset.docHidden, 'true');
  hide(false);
  await until(() => !player.paused && frames.size === 2, 'resume visible');
  reduce(true);
  await until(() => player.paused && !frames.size && !timers.size, 'stop for reduced motion');
  reduce(false);
  await until(() => !player.paused, 'resume after reduced motion');
  toggle.click();
  await until(() => player.paused && toggle.getAttribute('aria-label') === copy.resume, 'manual pause');
  assert(!d.querySelector('[role="dialog"]'));
  hide(true);
  await until(() => !frames.size, 'stop Lenis');
  hide(false);
  await until(() => frames.size === 2, 'restart Lenis');
  assert(player.paused);
  toggle.click();
  await until(() => !player.paused, 'manual play');
  card.click();
  await until(() => player.paused && d.querySelector('[role="dialog"] video'), 'suspend cards behind dialog');
  const modal = d.querySelector('[role="dialog"] video');
  view(modal, true);
  assert(!modal.paused);
  hide(true);
  assert(modal.paused);
  hide(false);
  assert(!modal.paused);
  view(modal, false);
  assert(modal.paused);
  view(modal, true);
  modal.pause();
  hide(true);
  hide(false);
  assert(modal.paused);
  await modal.play();
  reduce(true);
  assert(modal.paused);
  await until(() => !frames.size && !timers.size, 'no outstanding animation work');
}

for (const [bundle, prefix, lang, origin] of sites) {
  const root = bundle + prefix;
  const copy = CONTENT[lang];
  const policy = read(root + 'privacy/index.html');
  assert.equal(policy, read(root + 'privacy.html'));
  assert.doesNotMatch(policy, /TODO|\[ИНН\]|УТОЧНИТЬ|example\.com|\u2014|underline|border-bottom|->|→|↗|…|\.\.\.|\b0[123]\b/i);
  for (const value of [copy.operator, '235621373087', '308235626100026', 'cebbittmv@gmail.com', '@cebbit',
    'tmvlabs.ru', 'labs.tmvshot.app', 'SHA-256', 'localStorage', 'Telegram', '152-', 'TMV Labs']) assert(policy.includes(value), value);
  for (const page of ['privacy/', 'blog/']) checkCookies(read(root + page + 'index.html'), origin + prefix + page, bundle === 'dist-en');
  const html = read(root + 'index.html');
  const w = init(html, origin + prefix);
  const sim = simulateMedia(w);
  try {
    const script = w.document.querySelector('script[type="module"]').src;
    w.fetch = () => { throw Error('Unexpected request'); };
    w.eval(read(bundle + new URL(script).pathname));
    await until(() => w.document.querySelector('#contact form'), 'React mount');
    await until(() => sim.frames.size === 1, 'Lenis startup');
    assert.equal(w.document.querySelector('#cookie-panel a').pathname, prefix + 'privacy/');
    w.document.querySelector('#cookie-panel button').click();
    await checkForm(w, sim, copy, prefix);
    await checkAutoPause(w, sim, bundle);
    await checkMotion(w, sim, copy);
    console.log('PASS', root, 'policy, cookies, React form, live dots, audit copy, motion');
  } finally { w.close(); }
}
const css = read('src/index.css');
assert.match(css, /html\[data-doc-hidden="true"\][^{]*\{\s*animation-play-state: paused/);
assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none !important/);

async function checkAutoPause(w, sim, bundle) {
  const d = w.document;
  const q = selector => d.querySelector(selector);
  const style = d.createElement('style');
  style.textContent = read(bundle + new URL(q('link[href*=assets][rel=stylesheet]').href).pathname);
  d.head.append(style);
  const { observers, view, hide, reduce, timers, frames } = sim;
  const dots = [...d.querySelectorAll('.live-dot')];
  const state = dot => w.getComputedStyle(dot).animationPlayState;
  const allPaused = () => dots.every(dot => state(dot) === 'paused');
  for (const el of observers.keys()) view(el, el.id === 'top');
  await until(() => timers.size === 2, 'first screen visible');
  assert.equal(state(q('.studio-slot .live-dot')), 'paused');
  assert(dots.includes(q('header .live-dot')) && allPaused());
  view(q('#top'), false);
  for (const dot of dots) {
    view(dot, true);
    await until(() => state(dot) === 'running', 'visible dot pulses');
    assert(dots.every(other => other === dot || state(other) === 'paused'));
    view(dot, false);
    await until(allPaused, 'offscreen dot stops');
  }
  for (const dot of dots) view(dot, true);
  const running = () => dots.every(dot => state(dot) === 'running');
  await until(running, 'dots resume');
  reduce(true);
  await until(allPaused, 'reduced motion stops dots');
  reduce(false);
  await until(running, 'motion enabled again');

  const audit = q('#demo-audit');
  const copy = () => q('#demo-audit button:has(.lucide-copy)');
  const copied = () => q('#demo-audit button:has(.lucide-check)');
  w.navigator.clipboard = { writeText: async text => assert(text.length > 0) };
  view(audit, true);
  for (let i = 0; i < 3; i++) {
    const answer = q('#demo-audit button.text-left');
    answer.click();
    await until(() => !answer.isConnected, 'audit answer accepted');
  }
  const hasFeedback = () => copied() && timers.size === 1 && [...timers.values()][0].ms === 2500;
  copy().click();
  await until(hasFeedback, 'copy confirmation timer starts');
  w.dispatchEvent(new w.Event('resize'));
  hide(true);
  await until(() => copy() && !frames.size && allPaused(), 'hidden tab stops motion and resets copy');
  assert(d.hidden);
  assert.deepEqual([...timers.values()], []);
  hide(false);
  await until(() => frames.size === 1 && running(), 'return to tab');
  assert.equal(timers.size, 0);
  copy().click();
  await until(hasFeedback, 'copy again');
  view(audit, false);
  await until(() => copy() && !timers.size, 'offscreen audit clears feedback');

  view(audit, true);
  let finish;
  w.navigator.clipboard.writeText = () => new Promise(resolve => { finish = resolve; });
  copy().click();
  hide(true);
  finish();
  await until(() => !frames.size && allPaused(), 'hide while copying');
  hide(false);
  await until(() => frames.size === 1 && running(), 'resume after pending copy');
  assert(copy() && !timers.size, 'late clipboard completion must not restart feedback');
}

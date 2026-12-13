'use strict';

const get = id => document.getElementById(id);
const minute = 60000;
const initial = Number(new URLSearchParams(location.search).get('minutes'));
const timer = get('timer');
let duration = (Number.isInteger(initial) && initial >= 1 && initial <= 240 ? initial : 10) * minute;
let yellow = 120000;
let red = 30000;
let held = duration;
let end = null;
let idle = true;
let tick;
let clearCue;
let clearCopy;

const remaining = () => end === null ? held : end - Date.now();

function timeText(ms) {
  const seconds = ms > 0 ? Math.ceil(ms / 1000) : Math.floor(-ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const pad = n => String(n).padStart(2, '0');
  return (ms < 0 ? '+' : '') + (hours ? hours + ':' : '') +
    pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60);
}

function render() {
  const ms = remaining();
  const clock = timeText(ms);
  const phase = idle ? 'Ready' : end === null ? 'Paused' :
    ms <= 0 ? 'Overtime' : ms <= red ? 'Final seconds' : ms <= yellow ? 'Closing' : 'Running';
  if (get('clock').textContent !== clock) get('clock').textContent = clock;
  if (get('phase').textContent !== phase) get('phase').textContent = phase;
  get('clock').classList.toggle('plus', clock.length === 6);
  get('clock').classList.toggle('long', clock.length > 6);
  get('clock').setAttribute('aria-label', ms < 0 ? 'Overtime' : 'Time remaining');
  timer.dataset.tone = ms <= red ? 'red' : ms <= yellow ? 'amber' : 'normal';
  get('progress').style.transform = 'scaleX(' + Math.max(0, Math.min(1, ms / duration)) + ')';
  get('more').disabled = ms >= 240 * minute;
  get('less').disabled = idle && duration <= minute;
}

function setRunning(run) {
  // Derive time from the deadline so background tab throttling never accumulates drift.
  clearInterval(tick);
  if (run) {
    end = Date.now() + held;
    idle = false;
    tick = setInterval(render, 200);
  } else {
    held = remaining();
    end = null;
  }
  get('toggle').textContent = run ? 'Pause' : idle ? 'Start' : 'Resume';
  render();
}

function adjust(delta) {
  if (end === null) held = Math.min(240 * minute, held + delta);
  else end = Math.min(Date.now() + 240 * minute, end + delta);
  if (idle) {
    duration = held;
    resetCopy();
  }
  render();
}

get('less').onclick = () => adjust(-minute);
get('more').onclick = () => adjust(minute);
get('toggle').onclick = () => setRunning(end === null);
get('reset').onclick = () => {
  idle = true;
  end = null;
  held = duration;
  clearTimeout(clearCue);
  get('cue').textContent = '';
  setRunning(false);
};
get('wrap').onclick = () => {
  clearTimeout(clearCue);
  get('cue').textContent = 'WRAP UP';
  clearCue = setTimeout(() => { get('cue').textContent = ''; }, 4000);
};

function expand(on) {
  timer.classList.toggle('expanded', on);
  document.body.classList.toggle('presenting', on);
  for (const el of document.querySelectorAll('nav, .pitch, #setup, footer')) el.inert = on;
  const label = on ? 'Exit expanded timer' : 'Expand timer';
  get('expand').title = label;
  get('expand').setAttribute('aria-label', label);
}
get('expand').onclick = () => expand(!timer.classList.contains('expanded'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && timer.classList.contains('expanded')) expand(false);
});

function resetCopy() {
  clearTimeout(clearCopy);
  get('manual').hidden = true;
  get('copy').textContent = 'Copy timer link';
}

get('copy').onclick = async () => {
  resetCopy();
  const url = new URL(location.pathname, location.origin);
  // Fragments keep the practice settings out of requests to the static host.
  url.hash = 'timer?seconds=' + duration / 1000 + '&yellow=' + yellow / 1000 + '&red=' + red / 1000;
  try {
    await navigator.clipboard.writeText(url.href);
    get('copy').textContent = timeText(duration) + ' link copied';
    clearCopy = setTimeout(resetCopy, 3000);
  } catch {
    get('manual').value = url.href;
    get('manual').hidden = false;
    get('manual').select();
  }
};

function loadRehearsal() {
  if (!idle || !location.hash.startsWith('#timer?')) return;
  const match = /^#timer\?seconds=(\d{1,5})&yellow=(\d{1,4})&red=(\d{1,3})$/.exec(location.hash);
  const [seconds, warn, stop] = match ? match.slice(1).map(Number) : [];
  const valid = seconds > 0 && seconds <= 14400 && warn <= 3600 && stop <= 900 && stop <= warn;
  duration = held = valid ? seconds * 1000 : 10 * minute;
  yellow = valid ? warn * 1000 : 120000;
  red = valid ? stop * 1000 : 30000;
  resetCopy();
  render();
  timer.scrollIntoView({ block: 'center' });
}

timer.hidden = false;
render();
loadRehearsal();
window.addEventListener('hashchange', loadRehearsal);

'use strict';

const get = id => document.getElementById(id);
const minute = 60000;
const initial = Number(new URLSearchParams(location.search).get('minutes'));
const timer = get('timer');
let duration = (Number.isInteger(initial) && initial >= 1 && initial <= 240 ? initial : 10) * minute;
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
    ms <= 0 ? 'Overtime' : ms <= 30000 ? 'Final seconds' : ms <= 120000 ? 'Closing' : 'Running';
  if (get('clock').textContent !== clock) get('clock').textContent = clock;
  if (get('phase').textContent !== phase) get('phase').textContent = phase;
  get('clock').classList.toggle('plus', clock.length === 6);
  get('clock').classList.toggle('long', clock.length > 6);
  get('clock').setAttribute('aria-label', ms < 0 ? 'Overtime' : 'Time remaining');
  timer.dataset.tone = ms <= 30000 ? 'red' : ms <= 120000 ? 'amber' : 'normal';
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
  url.searchParams.set('minutes', duration / minute);
  url.hash = 'timer';
  try {
    await navigator.clipboard.writeText(url.href);
    get('copy').textContent = (duration / minute) + ' min link copied';
    clearCopy = setTimeout(resetCopy, 3000);
  } catch {
    get('manual').value = url.href;
    get('manual').hidden = false;
    get('manual').select();
  }
};

render();
timer.hidden = false;

import { getMedia, mediaReady, positionPresentation } from './media.js';

const stage = document.querySelector('#presentation');
const video = stage.querySelector('video');
const key = 'tt-studio-presentation-v1';
let run;
let finishTimer;

export function stopPresentation() {
  clearTimeout(finishTimer);
  run = null;
  sessionStorage.removeItem(key);
  stage.hidden = true;
  video.pause();
  video.removeAttribute('src');
  video.load();
}

function rememberPosition() {
  if (!run) return;
  if (run.ready) run.position = video.currentTime;
  sessionStorage.setItem(key,JSON.stringify({position:run.position,crop:run.crop}));
}

function finish() {
  if (!run || run.suspended || document.hidden) return;
  clearTimeout(finishTimer);
  finishTimer = setTimeout(()=>{
    if (run && !run.suspended && !document.hidden) document.dispatchEvent(new Event('tt-presentation-end'));
  },350);
}

function failed() {
  if (run) document.dispatchEvent(new Event('tt-presentation-error'));
}

function playVisible() {
  const active = run;
  if (!active?.ready || active.suspended || document.hidden) return;
  if (video.ended || video.currentTime >= video.duration) { finish(); return; }
  if (video.paused) video.play().catch(error=>{
    if (run===active && !active.suspended && !document.hidden && error.name!=='AbortError') failed();
  });
}

video.addEventListener('loadedmetadata',()=>{
  if (!run) return;
  if (run.position > 0) video.currentTime = Math.min(run.position,video.duration);
  run.ready = true;
  playVisible();
});
video.addEventListener('playing',()=>{
  if (!run) return;
  if (run.suspended || document.hidden) { suspend(); return; }
  stage.hidden = false;
  positionPresentation(video,run.crop);
});
video.addEventListener('timeupdate',()=>{ if (run?.ready && !run.suspended) rememberPosition(); });
video.addEventListener('ended',finish);
video.addEventListener('error',failed);

function suspend() {
  if (!run) return;
  run.suspended = true;
  clearTimeout(finishTimer);
  video.pause();
  rememberPosition();
}
function resume() {
  if (!run || document.hidden) return;
  run.suspended = false;
  playVisible();
}

document.addEventListener('visibilitychange',()=>{ if (document.hidden) suspend(); else resume(); });
document.addEventListener('freeze',suspend);
document.addEventListener('resume',resume);
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',resume);
window.addEventListener('resize',()=>{ if (run) positionPresentation(video,run.crop); });

export async function startPresentation(crop, position = 0) {
  const active = {crop,position,ready:false,suspended:document.hidden};
  run = active;
  rememberPosition();
  if (!getMedia('presentation')) await mediaReady;
  if (run !== active) return;
  const file = getMedia('presentation');
  if (!file) { failed(); return; }
  video.src = file.url;
}

export function restorePresentation() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (history.state?.presentation && saved) {
      // Only older sessions lack a media position. Convert their original timeline once.
      const position = saved.position ?? (Date.now()-saved.start)/1000;
      if (Number.isFinite(position)) {
        startPresentation(saved.crop,Math.max(0,position));
        return true;
      }
    }
  } catch { /* An incomplete session can start again from the editor. */ }
  sessionStorage.removeItem(key);
  return false;
}

import { getMedia, mediaReady, positionPresentation } from './media.js';

const stage = document.querySelector('#presentation');
const video = stage.querySelector('video');
const key = 'tt-studio-presentation-v1';
let run;
let finishTimer;
let recoveryTimer;
let resumeNeeded = false;

export function stopPresentation() {
  clearTimeout(finishTimer);
  clearInterval(recoveryTimer);
  run = null;
  resumeNeeded = false;
  sessionStorage.removeItem(key);
  stage.hidden = true;
  video.pause();
  video.removeAttribute('src');
  video.load();
}

function finish() {
  if (!run || run.ending || document.hidden) return;
  run.ending = true;
  finishTimer = setTimeout(()=>{
    if (document.hidden) { if (run) run.ending = false; return; }
    document.dispatchEvent(new Event('tt-presentation-end'));
  },350);
}

function failed() {
  if (!run) return;
  document.dispatchEvent(new Event('tt-presentation-error'));
}

function synchronize() {
  const active = run;
  if (!active || active.ending || !video.videoWidth || document.hidden) return;
  positionPresentation(video,active.crop);
  const target = active.start ? Math.max(0,(Date.now()-active.start)/1000) : 0;
  if (Number.isFinite(video.duration) && target >= video.duration) {
    if (video.currentTime < video.duration-.05) video.currentTime = video.duration;
    finish();
    return;
  }
  if (Math.abs(video.currentTime-target) > .18) video.currentTime = target;
  if (video.paused) video.play().catch(error=>{
    if (run === active && error.name !== 'AbortError' && !document.hidden) failed();
  });
}

video.addEventListener('loadedmetadata',synchronize);
video.addEventListener('playing',()=>{
  if (!run || run.ending) return;
  if (!run.start) {
    run.start = Date.now()-video.currentTime*1000;
    sessionStorage.setItem(key,JSON.stringify({start:run.start,crop:run.crop}));
  }
  stage.hidden = false;
  positionPresentation(video,run.crop);
});
video.addEventListener('ended',finish);
video.addEventListener('error',failed);

function resume() {
  if (!run || !resumeNeeded || document.hidden) return;
  resumeNeeded = false;
  synchronize();
}
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) resumeNeeded = true;
  else resume();
});
document.addEventListener('freeze',()=>{ resumeNeeded = true; });
document.addEventListener('resume',resume);
window.addEventListener('focus',resume);
window.addEventListener('pagehide',()=>{ resumeNeeded = true; });
window.addEventListener('pageshow',resume);
window.addEventListener('resize',()=>{ if (run) positionPresentation(video,run.crop); });

export async function startPresentation(crop, start = 0) {
  const active = {crop,start,ending:false};
  run = active;
  if (!getMedia('presentation')) await mediaReady;
  if (run !== active) return;
  const file = getMedia('presentation');
  if (!file) { failed(); return; }
  video.src = file.url;
  // Some Android browsers pause media or freeze timers without a visibility event.
  let lastCheck = Date.now();
  clearInterval(recoveryTimer);
  recoveryTimer = setInterval(()=>{
    const now = Date.now();
    if (run===active && active.start && !document.hidden &&
        (video.paused || now-lastCheck>900)) synchronize();
    lastCheck = now;
  },300);
  if (!document.hidden) {
    try { await video.play(); }
    catch (error) { if (run===active && error.name!=='AbortError' && !document.hidden) failed(); }
  } else resumeNeeded = true;
}

export function restorePresentation() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (history.state?.presentation && saved?.start > 0) {
      startPresentation(saved.crop,saved.start);
      return true;
    }
  } catch { /* An incomplete session can start again from the editor. */ }
  sessionStorage.removeItem(key);
  return false;
}

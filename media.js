const keys = {back:'back-video', preview:'preview-video', inline:'inline-video'};
const library = new Map();
const stage = document.querySelector('#video-stage');
const player = document.querySelector('#back-video');
let prepared;
let generation = 0;
let currentCrop = 0;
let wanted;

const database = new Promise((resolve,reject) => {
  const request = indexedDB.open('tt-studio-media',1);
  request.onupgradeneeded = () => request.result.createObjectStore('files');
  request.onerror = () => reject(request.error);
  request.onsuccess = () => resolve(request.result);
});

async function transaction(mode, action) {
  const db = await database;
  return new Promise((resolve,reject) => {
    const tx = db.transaction('files',mode);
    const requests = action(tx.objectStore('files'));
    tx.oncomplete = () => resolve(requests.map(request => request.result));
    tx.onabort = () => reject(tx.error);
  });
}

function replaceMedia(slot,file) {
  const old = library.get(slot);
  if (old) URL.revokeObjectURL(old.url);
  if (file) library.set(slot,{url:URL.createObjectURL(file),name:file.name});
  else library.delete(slot);
  if (prepared === slot) {
    closeMedia();
    player.removeAttribute('src');
    player.load();
    prepared = undefined;
  }
}

export const mediaReady = transaction('readonly',files =>
  Object.values(keys).map(key=>files.get(key))).then(results=>{
  Object.keys(keys).forEach((slot,i)=>replaceMedia(slot,results[i]));
  prepareMedia(wanted);
}).catch(()=>{});

export function getMedia(slot) {
  return library.get(slot);
}

export async function saveMedia(slot,file) {
  await mediaReady;
  await transaction('readwrite',files => [file ? files.put(file,keys[slot]) : files.delete(keys[slot])]);
  replaceMedia(slot,file);
  if (slot===wanted) prepareMedia(slot);
}

export function positionVideo(element,crop) {
  const top = Math.max(0,Math.min(Number(crop)||0,(element.videoHeight||1)-1));
  const scale = element.parentElement.clientWidth / (element.videoWidth||1);
  element.style.transform = 'translateY('+(-top*scale)+'px)';
}

export function prepareMedia(slot) {
  wanted = slot;
  const item = library.get(slot);
  if (!item || prepared===slot || !stage.hidden) return;
  prepared = slot;
  player.src = item.url;
}

function nextVideoFrame() {
  if (!player.requestVideoFrameCallback) return Promise.resolve();
  return new Promise(resolve=>{
    const timer = setTimeout(()=>{
      player.cancelVideoFrameCallback(id);
      resolve();
    },160);
    const id = player.requestVideoFrameCallback(()=>{
      clearTimeout(timer);
      resolve();
    });
  });
}

export async function playMedia(slot,crop) {
  if (!library.has(slot)) await mediaReady;
  if (!library.has(slot) || !stage.hidden) return false;
  prepareMedia(slot);
  const attempt = ++generation;
  currentCrop = crop;
  stage.dataset.slot = slot;
  stage.classList.add('priming');
  stage.hidden = false;
  positionVideo(player,crop);
  if (player.currentTime > .015) player.currentTime = 0;
  try {
    const frame = nextVideoFrame();
    await player.play();
    await frame;
    if (attempt !== generation) return false;
    stage.classList.remove('priming');
    return true;
  } catch {
    if (attempt === generation) closeMedia();
    return false;
  }
}

export function closeMedia(notify = false) {
  if (stage.hidden) return false;
  generation++;
  stage.hidden = true;
  player.pause();
  if (notify) document.dispatchEvent(new Event('tt-video-close'));
  return true;
}

function close() { closeMedia(true); }
player.addEventListener('loadedmetadata',()=>positionVideo(player,currentCrop));
player.addEventListener('ended',close);
player.addEventListener('error',close);
document.querySelector('#close-video').addEventListener('click',close);
document.addEventListener('keydown',event=>{ if (event.key==='Escape') close(); });
document.addEventListener('visibilitychange',()=>{ if (document.hidden) close(); });
window.addEventListener('resize',()=>{ if (!stage.hidden) positionVideo(player,currentCrop); });

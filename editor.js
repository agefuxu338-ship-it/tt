import { config, esc, render, setConfig } from './app.js';
import { editableGroups, initial, ranges } from './data.js';

const video = document.querySelector('#back-video');
const stage = document.querySelector('#video-stage');
let videoURL;
let draft;
let activeDialog;
let mediaReady;

function mediaDB(mode, value) {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('tt-studio-media',1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('files',mode==='get'?'readonly':'readwrite');
      const files = tx.objectStore('files');
      const operation = mode==='get' ? files.get('back-video') :
        mode==='delete' ? files.delete('back-video') : files.put(value,'back-video');
      tx.oncomplete = () => { db.close(); resolve(operation.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

function attachVideo(file) {
  closeBackVideo();
  if (videoURL) URL.revokeObjectURL(videoURL);
  videoURL = file ? URL.createObjectURL(file) : undefined;
  if (videoURL) video.src = videoURL;
  else video.removeAttribute('src');
  video.load();
}

function positionVideo(target, crop) {
  const width = target.videoWidth || 1;
  const top = Math.max(0, Math.min(Number(crop) || 0, (target.videoHeight || 1)-1));
  target.style.marginTop = -(top * target.parentElement.clientWidth / width)+'px';
}

export async function playBackVideo(uncropped = false) {
  if (!videoURL && mediaReady) await mediaReady;
  if (!videoURL) return false;
  stage.hidden = false;
  video.currentTime = 0;
  const size = () => positionVideo(video, uncropped ? 0 : config.settings.crop);
  video.onloadedmetadata = size;
  size();
  try { await video.play(); return true; }
  catch { closeBackVideo(); return false; }
}

export function closeBackVideo() {
  stage.hidden = true;
  video.pause();
}

video.addEventListener('ended', closeBackVideo);
video.addEventListener('error', closeBackVideo);
document.querySelector('#close-video').addEventListener('click',closeBackVideo);
window.addEventListener('resize',()=>{ if (!stage.hidden) positionVideo(video,config.settings.crop); });
document.addEventListener('visibilitychange',()=>{ if (document.hidden) closeBackVideo(); });
mediaReady = mediaDB('get').then(file=>{ if (file && !videoURL) attachVideo(file); }).catch(()=>{});

const fieldLabels = {
  stats:['Название','Значение','Изменение'], offers:['Название','Описание','Кнопка'],
  metrics:['Название','Значение','Изменение','Сравнение','Точки графика','Подписи оси'],
  posts:['Название','Просмотры','Дата','Превью'], types:['Слева','Справа','Процент'],
  recommendations:['Название','Лайки','Автор','Превью','Аватар'],
  counters:['Просмотры','Лайки','Комментарии','Репосты','Сохранения'],
};
const rowDefaults = {posts:['Новая публикация','0','','./assets/video.jpg'],traffic:['Источник',0],
  recommendations:['Новая рекомендация','0','','./assets/video.jpg',''],
  queries:['Запрос',0],comments:['Фраза',1],gender:['Группа',0],age:['Возраст',0],places:['Место',0]};
const imageFields = new Set(['thumbnail','retentionImage','likesImage']);
const pathParts = path => path.split('.');
const get = (root,path) => pathParts(path).reduce((item,key)=>item[key],root);
const write = (target,path,value) => {
  const keys = pathParts(path);
  const key = keys.pop();
  keys.reduce((item,part)=>item[part],target)[key]=value;
};

function input(path,label,value,kind) {
  if (kind==='image') return '<label class="image-field">'+esc(label)+
    (value?'<img src="'+esc(value)+'" alt="">':'')+
    '<input type="file" accept="image/*" data-image="'+path+'"></label>';
  const common = ' data-path="'+path+'" data-kind="'+kind+'"';
  return '<label>'+esc(label)+
    (kind==='number' ? '<input type="number" step="any"' +common+' value="'+esc(value)+'">' :
      '<input type="text"'+common+' value="'+esc(Array.isArray(value)?value.join(', '):value)+'">')+'</label>';
}

function fields(group,key,label) {
  const path = group+'.'+key;
  const val = get(draft,path);
  if (!Array.isArray(val)) return input(path,label,val,imageFields.has(key)?'image':typeof val);
  if (key.endsWith('Points')) return input(path,label,val,'points');
  const rows = val.map((row,i)=>{
    if (!Array.isArray(row)) return input(path+'.'+i,fieldLabels[key]?.[i] ?? label+' '+(i+1),row,typeof row);
    const cells = row.map((item,j)=>input(path+'.'+i+'.'+j,fieldLabels[key]?.[j] ?? (j?'Значение':'Название'),item,
      ((key==='posts' && j===3) || (key==='recommendations' && j>=3)) ? 'image' : key==='metrics' && j===4 ? 'points' :
        key==='metrics' && j===5 ? 'labels' : typeof item)).join('');
    return '<div class="edit-row">'+cells+
      (rowDefaults[key]?'<button type="button" class="quiet" data-remove="'+path+'" data-index="'+i+'">Удалить строку</button>':'')+'</div>';
  }).join('');
  return '<details class="edit-list"><summary>'+esc(label)+'</summary>'+rows+
    (rowDefaults[key]?'<button type="button" class="quiet" data-add="'+path+'">Добавить строку</button>':'')+'</details>';
}

function editorBody(openGroups = [], openLists = []) {
  activeDialog.innerHTML = '<header><h2>Настройки</h2><button data-close aria-label="Закрыть">×</button></header>'+
    '<div class="editor-scroll"><div class="editor-actions"><button type="button" data-export>Экспорт JSON</button>'+
    '<label class="upload-button">Импорт JSON<input type="file" accept=".json,application/json" data-import></label></div>'+
    Object.entries(editableGroups).map(([group,[title,keys]]) => '<details class="edit-group" data-group="'+group+'"'+
      (openGroups.includes(group)?' open':'')+'><summary>'+esc(title)+'</summary>'+
      keys.map(([key,label])=>fields(group,key,label)).join('')+'</details>').join('')+
    '<details class="edit-group" data-group="periods"'+(openGroups.includes('periods')?' open':'')+'><summary>Данные по периодам</summary>'+
    ranges.slice(1).map((range,i)=>{
      const index=i+1;
      const period=draft.periods[index];
      return '<details class="edit-list"><summary>'+esc(range)+'</summary>'+
        (period ? editableGroups.account[1].filter(([key])=>key!=='title').map(([key,label])=>fields('periods.'+index,key,label)).join('')+
          '<button class="quiet" type="button" data-reset-period="'+index+'">Использовать общие данные</button>' :
          '<button class="quiet" type="button" data-add-period="'+index+'">Настроить отдельно</button>')+'</details>';
    }).join('')+'</details>'+
    '<details class="edit-group" data-group="media"'+(openGroups.includes('media')?' open':'')+'><summary>Видео по стрелке «Назад»</summary>'+
    '<p class="caption">Видео хранится на этом устройстве. В JSON сохраняется обрезка, а сам ролик нужно выбрать отдельно.</p>'+
    '<label>Файл видео<input type="file" accept="video/*" data-video></label>'+
    '<p class="caption" id="video-name">'+esc(draft.settings.videoName || 'Видео не выбрано')+'</p>'+
    '<label>Срез сверху в пикселях исходного видео<input type="number" min="0" step="1" data-path="settings.crop" data-kind="number" value="'+
    esc(draft.settings.crop)+'"></label><div class="crop-preview"'+(videoURL?'':' hidden')+
    '><video playsinline muted preload="metadata"></video></div>'+
    '<button type="button" class="quiet" data-delete-video>Удалить локальное видео</button></details>'+
    '<details class="edit-group" data-group="view"'+(openGroups.includes('view')?' open':'')+'><summary>Интерфейс</summary>'+
    input('settings.loadingMs','Длительность загрузки, мс',draft.settings.loadingMs,'number')+
    '<label class="check"><input type="checkbox" data-status '+(draft.settings.statusBar?'checked':'')+'> Показывать время внутри приложения</label></details>'+
    '</div><footer><p role="status" id="editor-status"></p><button class="sheet-done" data-save>Сохранить</button></footer>';
  activeDialog.querySelectorAll('.edit-list').forEach(node=>{
    if (openLists.includes(node.querySelector('summary').textContent)) node.open=true;
  });
  refreshPreview();
}

function refreshPreview() {
  const preview = activeDialog.querySelector('.crop-preview');
  preview.hidden = !videoURL;
  if (!videoURL) return;
  const item = preview.querySelector('video');
  const update = () => positionVideo(item,draft.settings.crop);
  if (item.src !== videoURL) {
    item.src = videoURL;
    item.addEventListener('loadedmetadata',update,{once:true});
  }
  update();
}

function status(message) { activeDialog.querySelector('#editor-status').textContent=message; }
function reopen() {
  const scroll = activeDialog.querySelector('.editor-scroll').scrollTop;
  const groups = [...activeDialog.querySelectorAll('.edit-group[open]')].map(node=>node.dataset.group);
  const lists = [...activeDialog.querySelectorAll('.edit-list[open]')].map(node=>node.querySelector('summary').textContent);
  editorBody(groups,lists);
  activeDialog.querySelector('.editor-scroll').scrollTop=scroll;
}

function validate(inputData) {
  const validateValue = (value,schema) => {
    if (Array.isArray(schema)) {
      if (!Array.isArray(value) || value.length>100) return false;
      if (!schema.length) return true;
      if (Array.isArray(schema[0])) {
        return value.every((row,i) => Array.isArray(row) && row.length===schema[0].length &&
          row.every((cell,j)=>validateValue(cell,(schema[i]??schema[0])[j])));
      }
      return value.every((item,i)=>validateValue(item,schema[i]??schema[0]));
    }
    return typeof value === typeof schema && (typeof value !== 'number' || Number.isFinite(value));
  };
  if (!inputData || typeof inputData!=='object' || Array.isArray(inputData)) throw new Error('Неверный формат');
  const result = structuredClone(initial);
  for (const [group,fields] of Object.entries(result)) {
    for (const [key,schema] of Object.entries(fields)) {
      const value = inputData[group]?.[key];
      if (value === undefined) continue;
      if (!validateValue(value,schema) || (key==='metrics' && !value.length) ||
        (key==='queries' && !value.every(row=>Array.isArray(row)&&row.length===2&&typeof row[0]==='string'&&Number.isFinite(row[1])))) {
        throw new Error('Проверьте поле «'+key+'»');
      }
      fields[key]=value;
    }
  }
  for (let i=1;i<ranges.length;i++) {
    if (inputData.periods?.[i]) {
      result.periods[i]=validate({account:inputData.periods[i]}).account;
      delete result.periods[i].title;
    }
  }
  return result;
}

export function openEditor(dialog) {
  activeDialog=dialog;
  draft=structuredClone(config);
  dialog.className='editor';
  editorBody();
  dialog.showModal();
  dialog.querySelector('[data-group="media"]').addEventListener('toggle',refreshPreview);
  dialog.oninput=event=>{
    const target=event.target;
    if (target.hasAttribute('data-status')) draft.settings.statusBar=target.checked;
    if (!target.dataset.path) return;
    const value=target.value;
    const kind=target.dataset.kind;
    const parsed=kind==='number'? Number(value)||0 :
      kind==='points'? value.split(',').map(x=>Number(x.trim())||0) :
      kind==='labels'? value.split(', ').map(x=>x.trim()) : value;
    write(draft,target.dataset.path,parsed);
    if (target.dataset.path==='settings.crop') refreshPreview();
  };
  dialog.onchange=async event=>{
    const field=event.target;
    const file=field.files?.[0];
    if (!file) return;
    try {
      if (field.hasAttribute('data-import')) {
        const imported=JSON.parse(await file.text());
        draft=validate(imported.data ?? imported);
        draft.settings.videoName=config.settings.videoName;
        reopen(); status('Настройки загружены. Нажмите «Сохранить».');
      } else if (field.hasAttribute('data-video')) {
        await mediaDB('put',file);
        attachVideo(file);
        draft.settings.videoName=file.name;
        activeDialog.querySelector('#video-name').textContent=file.name;
        refreshPreview(); status('Видео сохранено на устройстве.');
      } else if (field.dataset.image) {
        const source=new FileReader();
        source.onload=()=>{
          write(draft,field.dataset.image,source.result);
          const label=field.closest('label');
          const previous=label.querySelector('img');
          if (previous) previous.src=source.result;
          status('Превью выбрано.');
        };
        source.readAsDataURL(file);
      }
    } catch (error) { status('Ошибка. '+error.message); }
  };
  dialog.onclick=async event=>{
    const button=event.target.closest('button');
    if (!button) return;
    try {
      if (button.hasAttribute('data-save')) {
        setConfig(validate(draft)); dialog.close(); render({keepScroll:true});
      } else if (button.hasAttribute('data-export')) {
        const exported={format:'tt-studio-config',version:1,data:validate(draft)};
        const url=URL.createObjectURL(new Blob([JSON.stringify(exported,null,2)],{type:'application/json'}));
        Object.assign(document.createElement('a'),{href:url,download:'tiktok-studio-settings.json'}).click();
        setTimeout(()=>URL.revokeObjectURL(url),2000);
      } else if (button.dataset.add) {
        const path=button.dataset.add;
        get(draft,path).push([...rowDefaults[pathParts(path).at(-1)]]);
        reopen();
      } else if (button.dataset.remove) {
        get(draft,button.dataset.remove).splice(Number(button.dataset.index),1);
        reopen();
      } else if (button.dataset.addPeriod) {
        draft.periods[button.dataset.addPeriod]=structuredClone(draft.account);
        reopen();
      } else if (button.dataset.resetPeriod) {
        delete draft.periods[button.dataset.resetPeriod];
        reopen();
      } else if (button.hasAttribute('data-delete-video')) {
        await mediaDB('delete');
        attachVideo(null); draft.settings.videoName=''; reopen(); status('Видео удалено.');
      }
    } catch (error) { status('Не удалось. '+error.message); }
  };
  dialog.addEventListener('close',()=>{
    dialog.onclick=null; dialog.onchange=null; dialog.oninput=null;
  },{once:true});
}

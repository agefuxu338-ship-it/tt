import { config, esc, render, setConfig } from './app.js';
import { editableGroups, initial, ranges, upgradeCurves } from './data.js';
import { accountPeriod, clockParts, dateAt, graphStart, headlineNumber, maxDays, parseWatchHours, rescaleValues } from './graphs.js';
import { getMedia, mediaReady, positionPresentation, positionVideo, saveMedia } from './media.js';

const mediaFields = [
  ['back','Видео по стрелке «Назад»','crop','videoName'],
  ['preview','Видео по нажатию на обложку','previewCrop','previewName'],
  ['presentation','Стартовое видео и сворачивание','presentationCrop','presentationName'],
  ['inline','Видео в графиках удержания и лайков','inlineCrop','inlineName'],
];
let draft;
let activeDialog;

const fieldLabels = {
  stats:['Название','Значение','Изменение'], offers:['Название','Описание','Кнопка'],
  metrics:['Название','Значение','Изменение','Сравнение','Значения по дням через запятую','Подписи оси (пусто — автоматически)'],
  posts:['Название','Просмотры','Дата','Превью'], types:['Слева','Справа','Процент'],
  recommendations:['Название','Лайки','Автор','Превью','Аватар'],
  counters:['Просмотры','Лайки','Комментарии','Репосты','Сохранения'],
};
const rowDefaults = {posts:['Новая публикация','0','','./assets/video.jpg'],traffic:['Источник',0],
  recommendations:['Новая рекомендация','0','','./assets/video.jpg',''],
  queries:['Запрос',0],comments:['Фраза',1],gender:['Группа',0],age:['Возраст',0],places:['Место',0]};
const imageFields = new Set(['thumbnail','retentionImage','likesImage']);
const galleryFields = new Set(['gallery','popular','academy']);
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
  if (kind==='hours') value=value.map(hours=>clockParts(hours).join(':'));
  const common = ' data-path="'+path+'" data-kind="'+kind+'"';
  return '<label>'+esc(label)+
    (kind==='number' ? '<input type="number" step="any"' +common+' value="'+esc(value)+'">' :
      '<input type="text"'+common+' value="'+esc(Array.isArray(value)?value.join(', '):value)+'">')+'</label>';
}

function calendarFields(group) {
  const data = get(draft,group);
  const hint = group==='video' ? 'Показатель в карточке относится ко всему видео.' : 'Сумма по дням обновляет значение карточки.';
  return '<label>Первый день графика<input type="date" data-start="'+group+'" value="'+esc(graphStart(data))+'"></label>'+
    '<label>Дней для всех показателей<input type="number" min="1" max="'+maxDays+'" step="1" data-days="'+group+'" value="'+data.metrics[0][4].length+'"></label>'+
    '<p class="caption">Новые дни начинаются с нуля. У каждого показателя можно задать свой ряд. '+hint+' Изменение итогового значения пропорционально меняет высоту точек.</p>';
}

function dayFields(group,series) {
  const list=activeDialog.querySelector('[data-series="'+series+'"]');
  if (!list?.open) return;
  const start=graphStart(get(draft,group));
  const hours=series==='video.metrics.1.4';
  list.querySelector('.daily-values').innerHTML=get(draft,series).map((value,index)=>{
    const date=esc(dateAt(start,index) || 'День '+(index+1));
    const attrs=hours ? 'type="text" placeholder="Ч:ММ:СС"' : 'type="number" min="0" step="any"';
    return '<label>'+date+'<input '+attrs+' data-day="'+series+'" data-index="'+index+'" value="'+
      (hours ? clockParts(value).join(':') : value)+'"></label>';
  }).join('');
}

function updateAccountTotal(group,index) {
  if (group==='video') return;
  const metric=get(draft,group).metrics[index];
  if (!metric[4].length || !metric[4].every(Number.isFinite)) return;
  const sum=metric[4].reduce((total,number)=>total+number,0);
  metric[1]=Number(index)===5 ? '$'+sum.toFixed(2) : sum.toLocaleString('en-US');
  const field=activeDialog.querySelector('[data-path="'+group+'.metrics.'+index+'.1"]');
  field.value=metric[1];
  field.defaultValue=metric[1];
}

function seriesText(field,values) {
  return values.map(value=>field.dataset.kind==='hours' && Number.isFinite(value) ? clockParts(value).join(':') : value).join(', ');
}

function syncMetric(group,index) {
  const key=group+'.metrics.'+index;
  const metric=get(draft,key);
  const points=activeDialog.querySelector('[data-path="'+key+'.4"]');
  const labels=activeDialog.querySelector('[data-path="'+key+'.5"]');
  if (points!==document.activeElement) points.value=seriesText(points,metric[4]);
  labels.value=metric[5].join(', ');
  activeDialog.querySelector('[data-days="'+group+'"]').value=get(draft,group).metrics[0][4].length;
  dayFields(group,key+'.4');
}

function fields(group,key,label) {
  if (key==='period') return '';
  const path = group+'.'+key;
  const val = get(draft,path);
  if (!Array.isArray(val)) return input(path,label,val,imageFields.has(key)?'image':typeof val);
  if (key.endsWith('Points')) return input(path,label,val,'points');
  const rows = val.map((row,i)=>{
    if (!Array.isArray(row)) return input(path+'.'+i,fieldLabels[key]?.[i] ?? label+' '+(i+1),row,typeof row);
    const cells = row.map((item,j)=>input(path+'.'+i+'.'+j,(path==='video.metrics' && i===1 && j===4) ? 'Время по дням через запятую (Ч:ММ:СС или часы)' : fieldLabels[key]?.[j] ?? (j?'Значение':'Название'),item,
      ((key==='posts' && j===3) || (key==='recommendations' && j>=3) || (galleryFields.has(key) && j===1)) ? 'image' : key==='metrics' && j===4 ? (group==='video' && i===1 ? 'hours' : 'points') :
        key==='metrics' && j===5 ? 'labels' : typeof item)+(key==='metrics' && j===4 ?
        '<details class="daily-editor" data-series="'+path+'.'+i+'.4" data-owner="'+group+'"><summary>Редактировать по датам</summary><div class="daily-values"></div></details>' : '')).join('');
    return '<div class="edit-row">'+cells+
      (rowDefaults[key]?'<button type="button" class="quiet" data-remove="'+path+'" data-index="'+i+'">Удалить строку</button>':'')+'</div>';
  }).join('');
  return '<details class="edit-list"><summary>'+esc(label)+'</summary>'+(key==='metrics'?calendarFields(group):'')+rows+
    (rowDefaults[key]?'<button type="button" class="quiet" data-add="'+path+'">Добавить строку</button>':'')+'</details>';
}

function mediaGroup([slot,title,crop],openGroups) {
  const presentation = slot==='presentation';
  const group = 'media-'+slot;
  return '<details class="edit-group" data-group="'+group+'" data-media="'+slot+'"'+(openGroups.includes(group)?' open':'')+'><summary>'+title+'</summary>'+
    (presentation ? '<p class="caption">При сворачивании видео встаёт на паузу и продолжается с того же места при возврате.</p>' : '<p class="caption">Файл сохраняется на этом устройстве. В JSON входит настройка обрезки. Для плавного старта на Redmi подойдёт MP4 (H.264, 720p, 30 fps).</p>')+
    (presentation?'<label class="upload-button">Выбрать видео':'<label>Файл видео')+'<input type="file" accept="video/*" data-video="'+slot+'"></label>'+
    '<p class="caption" data-video-name>'+esc(getMedia(slot)?.name || 'Видео не выбрано')+'</p>'+
    (presentation ? '<label class="check"><input type="checkbox" data-launch '+(draft.settings.playOnLaunch?'checked':'')+'> Запускать при открытии приложения</label>'+
      '<button type="button" class="sheet-done" data-present>Сохранить и запустить</button>' : '')+
    '<label>Срез сверху в пикселях исходного видео<input type="number" min="0" step="1" data-path="settings.'+crop+'" data-kind="number" value="'+
    esc(draft.settings[crop])+'"></label><div class="crop-preview" hidden><video playsinline muted preload="metadata"></video></div>'+
    '<button type="button" class="quiet" data-delete-video="'+slot+'">Удалить локальное видео</button></details>';
}

function editorBody(openGroups = ['media-presentation'], openLists = []) {
  activeDialog.innerHTML = '<header><h2>Настройки</h2><button data-close aria-label="Закрыть">×</button></header>'+
    '<div class="editor-scroll">'+mediaGroup(mediaFields.find(([slot])=>slot==='presentation'),openGroups)+
    '<div class="editor-actions"><button type="button" data-export>Экспорт JSON</button>'+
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
    mediaFields.filter(([slot])=>slot!=='presentation').map(field=>mediaGroup(field,openGroups)).join('')+
    '<details class="edit-group" data-group="view"'+(openGroups.includes('view')?' open':'')+'><summary>Интерфейс</summary>'+
    input('settings.loadingMs','Длительность загрузки, мс',draft.settings.loadingMs,'number')+
    '<label class="check"><input type="checkbox" data-status '+(draft.settings.statusBar?'checked':'')+'> Показывать время внутри приложения</label></details>'+
    '</div><footer><p role="status" id="editor-status"></p><button class="sheet-done" data-save>Сохранить</button></footer>';
  activeDialog.querySelectorAll('.edit-list').forEach(node=>{
    if (openLists.includes(node.querySelector('summary').textContent)) node.open=true;
  });
  activeDialog.querySelectorAll('[data-series]').forEach(list=>list.ontoggle=()=>{
    if (list.open) dayFields(list.dataset.owner,list.dataset.series);
  });
  for (const [slot] of mediaFields) {
    const group = activeDialog.querySelector('[data-media="'+slot+'"]');
    group.addEventListener('toggle',()=>refreshPreview(slot));
    if (group.open) refreshPreview(slot);
  }
}

function refreshPreview(slot) {
  const group = activeDialog.querySelector('[data-media="'+slot+'"]');
  if (!group || !activeDialog.open || !group.open) return;
  const preview = group.querySelector('.crop-preview');
  const media = getMedia(slot);
  group.querySelector('[data-video-name]').textContent = media?.name || 'Видео не выбрано';
  preview.hidden = !media;
  if (!media) return;
  const item = preview.querySelector('video');
  const [, , crop] = mediaFields.find(([key])=>key===slot);
  const update = () => {
    if (slot==='presentation') {
      preview.style.aspectRatio = innerWidth+' / '+innerHeight;
      positionPresentation(item,draft.settings[crop]);
    } else positionVideo(item,draft.settings[crop]);
  };
  if (item.src !== media.url) {
    item.src = media.url;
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
  const validateValue = (value,schema,maxItems = 100) => {
    if (Array.isArray(schema)) {
      if (!Array.isArray(value) || value.length>maxItems) return false;
      if (!schema.length) return true;
      if (Array.isArray(schema[0])) {
        return value.every((row,i) => Array.isArray(row) && row.length===schema[0].length &&
          row.every((cell,j)=>validateValue(cell,(schema[i]??schema[0])[j],j===4 && Array.isArray(cell) ? maxDays : 100)));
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
      if (!validateValue(value,schema,key.endsWith('Points') ? 3600 : 100) || (key==='metrics' && !value.length) ||
        (key==='queries' && !value.every(row=>Array.isArray(row)&&row.length===2&&typeof row[0]==='string'&&Number.isFinite(row[1])))) {
        throw new Error('Проверьте поле «'+key+'»');
      }
      if (key==='metrics' && value.some(metric=>!metric[4].length || metric[4].some(v=>v<0))) throw new Error('Для каждого графика нужно хотя бы одно неотрицательное значение.');
      if ((key.endsWith('Points') && (!value.length || value.some(n=>n<0 || n>100))) ||
          (['age','gender','places','traffic','queries','types'].includes(key) && value.some(row=>row.at(-1)<0 || row.at(-1)>100))) throw new Error('Проценты должны быть от 0 до 100.');
      if (key==='gender' && value.reduce((sum,row)=>sum+row[1],0)>100.000001) throw new Error('В разделе «Пол» сумма долей больше 100%.');
      if (key==='comments' && value.some(row=>row[1]<0)) throw new Error('Количество комментариев должно быть неотрицательным.');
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
  mediaReady.then(()=>{ if (dialog.open) mediaFields.forEach(([slot])=>refreshPreview(slot)); });
  dialog.oninput=event=>{
    const target=event.target;
    if (target.hasAttribute('data-launch')) draft.settings.playOnLaunch=target.checked;
    if (target.hasAttribute('data-status')) draft.settings.statusBar=target.checked;
    if (target.dataset.day) {
      get(draft,target.dataset.day)[Number(target.dataset.index)] = target.dataset.day==='video.metrics.1.4' ? parseWatchHours(target.value) : target.valueAsNumber;
      const metricPath=target.dataset.day.slice(0,-2);
      const [group,index]=metricPath.split('.metrics.');
      updateAccountTotal(group,index);
      write(draft,metricPath+'.5',[]);
      const points=dialog.querySelector('[data-path="'+target.dataset.day+'"]');
      points.value=seriesText(points,get(draft,target.dataset.day));
      dialog.querySelector('[data-path="'+metricPath+'.5"]').value='';
      return;
    }
    if (!target.dataset.path) return;
    const value=target.value;
    const kind=target.dataset.kind;
    const parsed=kind==='number'? Number(value)||0 :
      kind==='hours'? value.trim() ? value.split(',').map(parseWatchHours) : [] :
      kind==='points'? value.trim() ? value.split(',').map(x=>x.trim() ? Number(x.trim()) : NaN) : [] :
      kind==='labels'? value.split(/,\s+/).map(x=>x.trim()).filter(Boolean) : value;
    write(draft,target.dataset.path,parsed);
    if (target.closest('[data-media]')) refreshPreview(target.closest('[data-media]').dataset.media);
  };
  dialog.onchange=async event=>{
    const field=event.target;
    const group=field.dataset.start || field.dataset.days;
    if (group) {
      const data=get(draft,group);
      if (field.dataset.start) data.graphStart=field.value;
      else {
        const n=field.valueAsNumber;
        if (!Number.isInteger(n) || n<1 || n>maxDays) {
          field.value=data.metrics[0][4].length;
          status('Введите число дней от 1 до '+maxDays+'.');
          return;
        }
        if (group!=='video') data.graphStart=graphStart(data);
        for (const [index,metric] of data.metrics.entries()) {
          if (metric[4].length===n) continue;
          metric[4]=Array.from({length:n},(_,i)=>metric[4][i] ?? 0);
          metric[5]=[];
          updateAccountTotal(group,index);
        }
      }
      data.metrics.forEach((_,i)=>syncMetric(group,i));
      return;
    }
    const match=/^(.+)\.metrics\.(\d+)\.([14])$/.exec(field.dataset.path || '');
    if (match) {
      const [,owner,index,cell]=match;
      const data=get(draft,owner);
      const metric=data.metrics[index];
      if (cell==='1') {
        const integers = owner==='video' ? [0,4].includes(Number(index)) : Number(index)!==5;
        metric[4]=rescaleValues(metric[4],headlineNumber(field.defaultValue),headlineNumber(field.value),integers,owner!=='video' || [0,1,4].includes(Number(index)));
        if (owner==='video' && Number(index)===3) metric[4]=metric[4].map(n=>Math.min(n,100));
        field.defaultValue=field.value;
      } else if (owner!=='video') {
        data.graphStart=graphStart(data);
        updateAccountTotal(owner,index);
      }
      metric[5]=[];
      syncMetric(owner,index);
      return;
    }
    if (field.dataset.path==='video.likesPoints' || field.dataset.path==='video.duration') {
      const points=draft.video.likesPoints;
      const duration=Number.parseFloat(draft.video.duration.replace(',','.'));
      const peak=points.indexOf(Math.max(...points));
      if (peak>=0 && Number.isFinite(duration)) {
        const second=Math.round(Math.round(duration)*peak/Math.max(1,points.length-1));
        draft.video.highlightedAt=Math.floor(second/60)+':'+String(second%60).padStart(2,'0');
        dialog.querySelector('[data-path="video.highlightedAt"]').value=draft.video.highlightedAt;
      }
    }
    const file=field.files?.[0];
    if (!file) return;
    try {
      if (field.hasAttribute('data-import')) {
        const imported=JSON.parse(await file.text());
        draft=validate(upgradeCurves(imported.data ?? imported));
        for (const [slot,,,name] of mediaFields) draft.settings[name]=getMedia(slot)?.name ?? '';
        reopen(); status('Настройки загружены. Нажмите «Сохранить».');
      } else if (field.dataset.video) {
        const slot = field.dataset.video;
        const start = slot==='presentation' ? dialog.querySelector('[data-present]') : null;
        if (start) start.disabled = true;
        try { await saveMedia(slot,file); }
        finally { if (start) start.disabled = false; }
        const [,,,name] = mediaFields.find(([key])=>key===slot);
        draft.settings[name]=file.name;
        refreshPreview(slot); status('Видео сохранено на устройстве.');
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
      if (button.hasAttribute('data-present')) {
        await mediaReady;
        if (!getMedia('presentation')) { status('Сначала выберите видео для показа.'); return; }
        setConfig(validate(draft));
        dialog.close();
        document.dispatchEvent(new Event('tt-present'));
      } else if (button.hasAttribute('data-save')) {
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
        const index=Number(button.dataset.addPeriod);
        const period=structuredClone(accountPeriod(draft.account,draft.periods,index,parseInt(ranges[index],10)));
        for (const metric of period.metrics) metric[4]=metric[4].map(value=>value ?? 0);
        draft.periods[index]=period;
        reopen();
      } else if (button.dataset.resetPeriod) {
        delete draft.periods[button.dataset.resetPeriod];
        reopen();
      } else if (button.dataset.deleteVideo) {
        const slot = button.dataset.deleteVideo;
        await saveMedia(slot,null);
        const [,,,name] = mediaFields.find(([key])=>key===slot);
        draft.settings[name]=''; reopen(); status('Видео удалено.');
      }
    } catch (error) { status('Не удалось. '+error.message); }
  };
  dialog.addEventListener('close',()=>{
    dialog.onclick=null; dialog.onchange=null; dialog.oninput=null;
  },{once:true});
}

import { initial, accountTabs, videoTabs, ranges } from './data.js';
import { openEditor, playBackVideo, closeBackVideo } from './editor.js';
import './style.css';

const app = document.querySelector('#app');
const sheet = document.querySelector('#sheet');
const storageKey = 'tt-studio-config-v1';
export let config = structuredClone(initial);
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved) setConfig(saved, false);
} catch (error) {
  console.warn('Не удалось загрузить конфигурацию', error);
}

export function setConfig(next, persist = true) {
  const merged = structuredClone(initial);
  for (const group of Object.keys(merged)) {
    for (const key of Object.keys(merged[group])) {
      if (next[group] && Object.hasOwn(next[group], key)) merged[group][key] = next[group][key];
    }
  }
  merged.periods = next.periods ?? {};
  if (persist) localStorage.setItem(storageKey, JSON.stringify(merged));
  config = merged;
}

export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[char]);
const icon = (name, format = 'png') => '<img class="icon" alt="" src="./assets/' + name + '.' + format + '">';
const arrow = () => icon('studio-chevron');
const command = (action, text, cls = '', label = '') =>
  '<button type="button" class="' + cls + '" data-action="' + esc(action) + '"' +
  (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + text + '</button>';
const image = (src, alt, cls = '') => '<img class="' + cls + '" src="' + esc(src) + '" alt="' + esc(alt) + '">';
const heading = (name, info = true) => '<h2>' + esc(name) + (info ? command('info:' + name, icon('analytics-info'), 'info', 'О разделе «' + name + '»') : '') + '</h2>';
const card = (name, body, info = true) => '<section class="card">' + heading(name, info) + body + '</section>';
const tabs = (names, current, action, cls = 'tabs') =>
  '<div class="' + cls + '" role="group">' + names.map((name, i) => command(action + ':' + i, esc(name), i === current ? 'active' : '')).join('') + '</div>';
const caption = (text) => '<p class="caption">' + esc(text) + '</p>';
const percent = (n) => (Math.round(Number(n) * 10) / 10).toFixed(1) + '%';
const clamp = (n) => Math.min(100, Math.max(0, Number(n) || 0));
const state = {page:'studio', studio:0, account:1, video:1, range:0, rank:0, metric:0, loading:false, post:0, inspire:0};
const chartData = new WeakMap();
let transition;

function chart(values, labels, dates, cls = '') {
  const payload = esc(JSON.stringify({values, labels, dates}));
  return '<canvas class="chart ' + cls + '" data-chart="' + payload + '" aria-label="График показателя"></canvas>';
}

function renderChart(canvas, point = -1) {
  const { values, labels, dates } = chartData.get(canvas);
  if (!values.length) return;
  const ctx = canvas.getContext('2d');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.scale(ratio, ratio);
  const left = 5, right = width - 29, top = 14, bottom = height - 23;
  const axis = Number(String(labels[0] ?? '').replaceAll(',', '').replace(/[^0-9.]/g, '')) *
    (String(labels[0]).includes('K') ? 1000 : 1);
  const max = Math.max(axis || 0, ...values, 1);
  const points = values.map((value, i) => [
    left + (right-left) * i / Math.max(1, values.length-1),
    bottom - (bottom-top) * value / max,
  ]);
  ctx.font = '10px Roboto, Arial, sans-serif';
  ctx.fillStyle = '#888';
  ctx.strokeStyle = '#d7d7d7';
  labels.forEach((label, i) => {
    const y = top + (bottom-top) * i / (labels.length === 4 ? 3 : labels.length);
    ctx.setLineDash([1.5, 1.5]);
    ctx.beginPath(); ctx.moveTo(left,y); ctx.lineTo(right,y); ctx.stroke();
    ctx.fillText(label,right+4,y+3);
  });
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(left,bottom); ctx.lineTo(right,bottom); ctx.stroke();
  ctx.fillText(dates[0] ?? '',left,bottom+15);
  const end = dates[1] ?? '';
  ctx.fillText(end,right-ctx.measureText(end).width,bottom+15);
  const path = () => {
    ctx.beginPath();
    points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  };
  path();
  ctx.lineTo(right,bottom); ctx.lineTo(left,bottom); ctx.closePath();
  const fill = ctx.createLinearGradient(0,top,0,bottom);
  fill.addColorStop(0,'#c7e2f6'); fill.addColorStop(1,'#ffffff');
  ctx.fillStyle = fill; ctx.fill();
  path(); ctx.strokeStyle = '#0677d8'; ctx.stroke();
  if (values.length < 10) points.forEach(([x,y]) => {
    ctx.beginPath(); ctx.arc(x,y,1.8,0,Math.PI*2); ctx.fillStyle = 'white'; ctx.fill(); ctx.stroke();
  });
  if (point >= 0) {
    const [x,y] = points[point];
    ctx.strokeStyle = '#ababab'; ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(x,bottom); ctx.stroke();
    const label = String(values[point]);
    const box = Math.max(0, Math.min(width-49,x-22));
    ctx.fillStyle = '#242424'; ctx.fillRect(box,Math.max(1,y-26),44,19);
    ctx.fillStyle = '#fff'; ctx.fillText(label,box+7,Math.max(1,y-26)+13);
  }
}

function metrics(group) {
  const options = group.metrics;
  const current = options[state.metric] ?? options[0];
  const account = state.page === 'account';
  const grid = options.map(([name, value, delta, comparison], i) => command('metric:'+i,
    '<span class="metric-name">' + esc(name) + '</span><strong>' + esc(value) + '</strong>' +
    (account ? '<span class="change">' + (delta ? '<b>' + icon('analytics-up') + ' ' + esc(delta) + '</b> ' : '') +
      esc(comparison ? (delta ? '('+comparison+')' : comparison) : '−') + '</span>' : ''),
    'metric' + (i === state.metric ? ' selected' : '')
  )).join('');
  const dates = account ? group.period.split(/\s+-\s+/) : ['3 июл','9 июл'];
  return card('Основные метрики',
    caption(account ? group.period : 'Обновлено ' + group.updated) +
    '<div class="metrics">' + grid + '</div>' +
    chart(current[4], current[5], dates) +
    (!account && state.metric !== 0 ? '<div class="note">График показывает тренд данных за последние 7 дней после публикации.</div>' : '')
  );
}

function horizontal(rows, mode = 'percent') {
  return '<div class="rows">' + rows.map(([label, amount]) => {
    const line = '<span class="row-label"><span>' + esc(label) + '</span><span>' +
      (mode === 'count' ? esc(amount) + ' ›' : percent(amount)) +
      '</span></span><span class="track"><i style="width:' + (mode === 'count' ? (amount > 0 ? 100 : 0) : clamp(amount)) + '%"></i></span>';
    return mode === 'count' ? command('info:' + label,line,'bar-row') : '<div class="bar-row">' + line + '</div>';
  }).join('') + '</div>';
}

const sourceCards = (data) => card(state.page === 'video' ? 'Источники трафика' : 'Источник трафика', horizontal(data.traffic)) +
  card('Поисковые запросы', data.queries.length ? horizontal(data.queries) :
    caption('Сейчас у всех поисковых запросов низкий трафик. Данные появятся, когда хотя бы у 1 запроса будет достаточно трафика.')) +
  '<section class="card">' + command('info:Хотите больше трафика?', '<b>Хотите больше трафика?</b>' + arrow() +
    caption('Используйте функцию продвижения, чтобы увеличить просмотры.'), 'standalone') + '</section>';

function studio() {
  const {stats, offers, tools} = config.studio;
  if (state.studio) return card('Трансляция', caption('Начните трансляцию и отслеживайте её результаты.'), false);
  const statRows = stats.map(([label,value,delta]) => '<div><span>' + esc(label) + '</span><strong>' + esc(value) +
    '</strong><small>' + icon('studio-trend') + esc(delta) + ' <em>7 дн.</em></small></div>').join('');
  const toolsHTML = tools.map((label,i) => command('info:'+label,
    '<span>' + icon('studio-tool-' + i) + '</span>' + esc(label),'shortcut')).join('');
  return '<div class="studio-content"><section class="card">' +
    command('nav:account:1','<strong>Статистика</strong>' + arrow(),'standalone card-link') +
    command('nav:account:1',statRows,'stats') + '</section>' +
    '<section class="card">' + command('info:Монетизация','<strong>Монетизация</strong>' + arrow(),'standalone card-link') +
    '<div class="offers">' + offers.map(([label,description,cta],i) =>
      command('info:'+label, icon(i ? 'studio-offer-rocket' : 'studio-offer-gift') + '<strong>' + esc(label) + '</strong><span>' +
        esc(description) + '</span><b>' + esc(cta) + '</b>','offer')).join('') + '</div>' +
    '<div class="shortcuts">' + toolsHTML + '</div>' +
    command('info:Монетизация','Больше возможностей для зарабо…','earn') + '</section>' +
    '<section class="card">' + command('nav:account:0','<strong>Вдохновение</strong>' + arrow(),'standalone card-link') +
    tabs(['Публикации','Авторы','Поисковые запросы'],state.inspire,'inspire','pills studio-pills') +
    caption('Рекомендации') + command('nav:account:0',image('./assets/studio-inspiration.jpg','Рекомендации'),'inspire-preview') + '</section></div>';
}

const accountData = () => ({...config.account,...config.periods[state.range]});

function content() {
  const entries = accountData().posts.map((post,i) => ({post,i}));
  const numberOfViews = (entry) => Number(entry.post[1].replace(/[^0-9.]/g,''))||0;
  if (state.rank === 2) entries.sort((a,b)=>numberOfViews(b)-numberOfViews(a));
  if (state.rank === 1) entries.sort((a,b)=>b.i-a.i);
  const list = entries.map(({post:[name,views,date,src],i},rank) =>
    command('post:'+i, '<span class="rank">' + (rank+1) + '</span>' + image(src,'Превью публикации') +
      '<span class="post-copy"><b>' + esc(name) + '</b><span>Просмотров за послед. ' + esc(ranges[state.range]) +
      ': ' + esc(views) + '</span><small>Опубликовано ' + esc(date) + '</small></span>','post')).join('');
  return card('Ваши лучшие публикации',
    tabs(['Больше всего просмотров','Больше всего новых зрителей','Больше всего лайков'],state.rank,'rank','sort') + list);
}

function inspiration() {
  if (state.page === 'video') {
    const items = config.video.recommendations.map(([name,likes,author,src,avatar],i) =>
      command('info:'+name, '<span class="recommendation-rank">' +
        (i < 3 ? icon('inspiration-rank-'+i) : (i+1)) + '</span>' +
        image(src,'','recommendation-cover') +
        '<span class="recommendation-copy"><b>'+esc(name)+'</b><span>'+icon('inspiration-heart')+' '+esc(likes)+'</span>' +
        (author?'<span class="recommendation-author">'+(avatar?image(avatar,''):'')+esc(author)+'</span>':'')+'</span>',
        'recommendation')).join('');
    return '<section class="card video-inspiration">'+heading('Творческое вдохновение',false)+caption('Найдите свежую идею!')+
      tabs(['Популярные публикации','Похожие публикации'],state.inspire,'inspire','pills studio-pills')+
      caption('Публикуйте видео, похожие на эти, чтобы заработать популярность.')+
      '<div class="recommendations">'+items+'</div></section>';
  }
  return card('Творческое вдохновение',caption('Найдите свежие идеи') +
    tabs(['Популярные публикации','Последние публикации'],state.inspire,'inspire','pills') +
    caption('Публикуйте видео, похожие на эти, чтобы заработать популярность.') +
    config.account.posts.slice(0,4).map(([name,views,date,src],i) => command('post:'+i,
      image(src,'Превью публикации') + '<span class="post-copy"><b>'+esc(name)+'</b><small>'+esc(views)+'</small></span>','post')).join(''), false);
}

function viewers(data) {
  const halves = data.types.map(([left,right,amount]) =>
    '<div class="split"><span class="row-label"><span>'+clamp(amount)+'%</span><span>'+(100-clamp(amount))+
    '%</span></span><span class="track"><i style="width:'+clamp(amount)+'%"></i></span><span class="row-label"><span>'+
    esc(left)+'</span><span>'+esc(right)+'</span></span></div>').join('');
  const colors = ['#0076d7','#7fbae6','#c9e0f6'];
  const gender = data.gender.map(([label,amount],i) => '<div class="row-label"><span><i style="background:'+
    colors[i%colors.length]+'"></i> '+esc(label)+'</span><span>'+clamp(amount)+'%</span></div>').join('');
  return card('Всего зрителей','<strong class="big">'+esc(data.viewers)+'</strong><p class="change"><b>'+icon('analytics-up')+' '+
    esc(data.viewersChange)+'</b>  (в сравнении со вчерашним днем)</p>') +
    card('Типы зрителей',halves) +
    card('Пол','<canvas class="gender" data-gender="'+esc(JSON.stringify(data.gender.map(x=>Number(x[1]))))+
    '" aria-label="Распределение зрителей по полу"></canvas><div class="gender-legend">'+gender+'</div>',false) +
    card('Возраст',horizontal(data.age),false) + card('Места',horizontal(data.places));
}

function miniVideo(data, mode) {
  const retention = mode === 'retention';
  return '<div class="frame-preview">' + image(retention ? data.retentionImage : data.likesImage,'Кадр из видео') +
    (!retention ? command('clip',data.likesImage === initial.video.likesImage ? '' : icon('play', 'svg'),'play-clip','Воспроизвести видео') : '') +
    '</div>' + chart(retention ? data.retentionPoints : data.likesPoints,['100%','50%'],['',''],'mini-chart') +
    '<input class="scrub" type="range" min="0" max="113" value="'+(retention?113:0)+'" aria-label="Позиция видео">' +
    '<div class="row-label times"><span>'+ (retention ? '01:53 (0%)' : '00:00 (85%)') +'</span><span>01:53</span></div>';
}

function videoContent() {
  const data = config.video;
  if (state.video === 0) return inspiration();
  if (state.video === 2) return viewers(data);
  if (state.video === 3) return card('Самые частые слова в комментариях',horizontal(data.comments,'count')) +
    card('Лайки',caption('Большинство зрителей поставили лайк этому видео на отметке ' + data.highlightedAt +
      '. Узнайте, какой момент понравился зрителям.') + miniVideo(data,'likes'));
  return metrics(data) + card('Коэффициент удержания',
    '<p class="retention-copy">В среднем, зрители смотрели ваше видео на ' + esc(data.retention) + '.</p>' +
    caption('Большинство зрителей прекратили просмотр на отметке 0:02. Узнайте, с какого момента они потеряли интерес к вашему видео.') +
    miniVideo(data,'retention')) + sourceCards(data);
}

function videoHeader() {
  const {thumbnail,duration,posted,counters} = config.video;
  const selectedPost = state.post ? accountData().posts[state.post] : null;
  const defaultCover = !selectedPost && thumbnail === initial.video.thumbnail && duration === initial.video.duration;
  const poster = defaultCover ? './assets/video-reference.jpg' : selectedPost?.[3] ?? thumbnail;
  const stamp = defaultCover ? '' : '<span>'+esc(duration)+'</span>';
  return '<div class="video-head">' +
    command('clip',image(poster,'Превью видео')+stamp,'video-cover','Воспроизвести видео') +
    caption('Опубликовано '+(selectedPost?.[2] ?? posted)) +
    '<div class="counters">'+counters.map((n,i)=>'<div>'+image('./assets/counter-'+i+'.png','')+
      '<span>'+esc(n)+'</span></div>').join('')+'</div></div>';
}

function drawGender(canvas) {
  const values = JSON.parse(canvas.dataset.gender);
  const sum = values.reduce((a,b)=>a+b,0) || 1;
  const dpr = devicePixelRatio;
  canvas.width = 164 * dpr; canvas.height = 85 * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr,dpr);
  ctx.lineWidth = 28;
  let start = Math.PI;
  for (const [i,value] of values.entries()) {
    const end = start + Math.PI * value / sum;
    if (end > start + .014) {
      ctx.strokeStyle = ['#0076d7','#7fbae6','#c9e0f6'][i%3];
      ctx.beginPath(); ctx.arc(82,82,67,start,end-.014); ctx.stroke();
    }
    start = end;
  }
}

export function render({keepScroll = false} = {}) {
  const scale = innerWidth <= 480 ? innerWidth / 360 : 1;
  app.style.setProperty('--viewport-scale', scale);
  const old = app.querySelector('.scroll');
  const scroll = keepScroll ? old?.scrollTop ?? 0 : 0;
  const {page} = state;
  const studioPage = page === 'studio';
  const accountPage = page === 'account';
  const showRanges = accountPage && [1,2,3,4].includes(state.account);
  const shimmer = '<div class="skeleton" role="status" aria-label="Загрузка"><i></i><i></i><i></i></div>';
  const body = () => studioPage ? studio() : accountPage ?
    [inspiration,()=>metrics(accountData())+sourceCards(accountData()),content,()=>viewers(config.video),()=>viewers(config.video)][state.account]() :
    videoContent();
  const primaryTabs = studioPage ? ['Инструменты','Трансляция'] : accountPage ? accountTabs : videoTabs;
  const clock = new Intl.DateTimeFormat('ru',{hour:'2-digit',minute:'2-digit'}).format(new Date());
  app.innerHTML = (config.settings.statusBar ? '<div class="status-bar">'+clock+'</div>' : '') +
    '<header class="toolbar">' + command('back',icon(studioPage?'studio-back':'analytics-back'),'back','Назад') +
    '<h1>'+esc(config[page].title)+'</h1>' +
    (studioPage ? command('menu',icon('studio-settings'),'menu','Меню') : command('menu','','menu hidden-menu','Меню')) +
    '</header><div class="scroll"><div class="intro">'+(page==='video'?videoHeader():'')+'</div>' +
    '<div class="sticky">' + tabs(primaryTabs,state[page],'tab','tabs '+(studioPage?'studio-tabs':'')) + '</div>' +
    (showRanges ? tabs(ranges,state.range,'range','pills ranges') : '') +
    '<div class="body '+page+'">'+(state.loading?shimmer:body())+'</div></div>';
  app.querySelector('.scroll').scrollTop = scroll;
  const active = app.querySelector('.tabs .active');
  if (active && !studioPage) active.parentElement.scrollLeft = active.offsetLeft - active.parentElement.clientWidth * .36;
  for (const canvas of app.querySelectorAll('[data-chart]')) {
    chartData.set(canvas,JSON.parse(canvas.dataset.chart));
    renderChart(canvas);
    canvas.addEventListener('pointerdown', event => {
      const {values} = chartData.get(canvas);
      const p = Math.round((event.offsetX-5)/(canvas.clientWidth-34)*(values.length-1));
      renderChart(canvas,Math.max(0,Math.min(values.length-1,p)));
    });
  }
  app.querySelectorAll('[data-gender]').forEach(drawGender);
}

function load(next, keepScroll = false) {
  clearTimeout(transition);
  Object.assign(state,next,{loading:true});
  render({keepScroll});
  transition = setTimeout(() => {
    state.loading = false;
    render({keepScroll});
  },Math.min(2000,Math.max(0,Number(config.settings.loadingMs)||0)));
}

function navigate(page, tab = 1, post = 0) {
  history.pushState({page,tab,post},'','#'+page);
  load({page,[page]:tab,post,metric:0,inspire:0});
}

function info(text, description = '') {
  sheet.className = 'info-sheet';
  sheet.innerHTML = '<header><h2>'+esc(text)+'</h2><button data-close aria-label="Закрыть">×</button></header>'+
    (description ? caption(description) : '')+'<button class="sheet-done" data-close>Понятно</button>';
  if (!sheet.open) sheet.showModal();
}

app.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const [action,value,...rest] = button.dataset.action.split(':');
  const number = Number(value);
  switch (action) {
    case 'nav': navigate(value,Number(rest[0])); break;
    case 'post': navigate('video',1,number); break;
    case 'tab': load({[state.page]:number,metric:0,inspire:0},state.page==='video'); break;
    case 'range':
      load({range:number,metric:0},true);
      if (number === 4) info('Период','Подпись и показатели периода можно изменить в настройках.');
      break;
    case 'rank': state.rank=number; render({keepScroll:true}); break;
    case 'inspire': state.inspire=number; render({keepScroll:true}); break;
    case 'metric': state.metric=number; render({keepScroll:true}); break;
    case 'menu': openEditor(sheet); break;
    case 'info': info([value,...rest].join(':')); break;
    case 'clip':
      if (!(await playBackVideo(true))) info('Видео','Добавьте локальное видео в настройках.');
      break;
    case 'back':
      if (state.page !== 'studio') history.back();
      else if (!(await playBackVideo())) info('Видео','Добавьте видео для стрелки в настройках.');
      break;
  }
});
app.addEventListener('input', event => {
  if (!event.target.classList.contains('scrub')) return;
  const value = Number(event.target.value);
  event.target.nextElementSibling.firstElementChild.textContent = Math.floor(value/60)+':'+String(value%60).padStart(2,'0');
  const canvas = event.target.previousElementSibling;
  const points = chartData.get(canvas).values;
  renderChart(canvas, Math.round((points.length-1)*value/113));
});
let touch;
app.addEventListener('touchstart', event => {
  if (event.target.closest('button,input,canvas')) { touch=null; return; }
  const finger = event.changedTouches[0];
  touch = [finger.clientX,finger.clientY];
},{passive:true});
app.addEventListener('touchend', event => {
  if (!touch) return;
  const x = event.changedTouches[0].clientX - touch[0];
  const y = event.changedTouches[0].clientY - touch[1];
  touch = null;
  const limit = state.page==='studio' ? 1 : state.page==='video' ? 3 : 4;
  if (Math.abs(x)>62 && Math.abs(y)<38) {
    const tab = Math.max(0,Math.min(limit,state[state.page]+(x<0?1:-1)));
    if (tab!==state[state.page]) load({[state.page]:tab,metric:0,inspire:0},state.page==='video');
  }
},{passive:true});
sheet.addEventListener('click', event => {
  if (event.target.closest('[data-close]') || event.target === sheet) sheet.close();
});
window.addEventListener('popstate', event => {
  closeBackVideo();
  const {page,tab,post}=event.state ?? {page:'studio',tab:0,post:0};
  load({page,[page]:tab,post,metric:0});
});
window.addEventListener('resize',()=>render({keepScroll:true}));
history.replaceState({page:'studio',tab:0,post:0},'',location.pathname+location.search);
render();

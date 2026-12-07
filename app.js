import { startPresentation, stopPresentation, restorePresentation } from './presentation.js';
import { initial, accountTabs, videoTabs, ranges, upgradeCurves } from './data.js';
import { accountPeriod, axisNumber, dateAt, dayCount, formatPoint, metricData } from './graphs.js';
import { openEditor } from './editor.js';
import { closeMedia, getMedia, mediaReady, playMedia, positionPresentation, prepareMedia } from './media.js';

const app = document.querySelector('#app');
const sheet = document.querySelector('#sheet');
const storageKey = 'tt-studio-config-v1';
export let config = structuredClone(initial);
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved) setConfig(upgradeCurves(saved), false);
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
  // Older exports saved the previous default together with explicitly edited settings.
  if (!next.settings?.motionVersion && next.settings?.loadingMs === 280) {
    merged.settings.loadingMs = initial.settings.loadingMs;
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
// Native lettering at the Redmi reference resolution. Only use artwork on an exact text match.
const lettering = {
  title: {
    "TikTok Studio": [101.333, 12.333, 0],
    "Аналитика": [85.333, 11.333, 15],
    "Анализ видео": [110.333, 13.0, 29],
  },
  tab: {
    "Инструменты": [89.667, 12.667, 44],
    "Трансляция": [77.667, 12.667, 59],
    "Вдохновение": [88.333, 11.333, 74],
    "Обзор": [41.667, 13.667, 88],
    "Контент": [53.0, 10.0, 104],
    "Зрители": [55.333, 12.667, 116],
  },
  heading: {
    "Статистика": [90.667, 11.667, 131],
    "Монетизация": [106.333, 13.0, 145],
    "Вдохновение": [104.667, 13.0, 160],
    "Основные метрики": [153.333, 14.667, 175],
    "Источник трафика": [148.0, 15.0, 192],
    "Ваши лучшие публикации": [242.333, 18.0, 209],
    "Источники трафика": [158.333, 15.0, 229],
  },
  stat: {
    "Просмотры публикаций": [69.0, 27.0, 246],
    "итогового подписчика": [68.667, 24.0, 275],
    "Лайки": [36.0, 9.667, 301],
  },
  tool: {
    "Работа с Исполнителями": [67.0, 36.0, 313],
    "TikTok Shop for Seller": [60.333, 22.333, 351],
    "Программа игровых поощрений": [60.0, 37.667, 376],
    "Программа поощрений за эфиры": [60.0, 37.667, 416],
  },
  action: {
    "См. сведения": [90.0, 11.667, 456],
    "Подробнее": [74.0, 13.667, 470],
    "Больше возможностей для зарабо…": [258.667, 14.333, 486],
  },
  pill: {
    "Публикации": [77.0, 13.0, 503],
    "Авторы": [47.0, 12.0, 518],
  },
  period: {
    "7 дней": [40.667, 12.0, 532],
    "28 дней": [50.0, 11.667, 546],
    "60 дней": [49.667, 11.667, 560],
    "365 дней": [57.667, 11.667, 574],
  },
  metric: {
    "Просмотры профиля": [122.0, 11.667, 588],
    "Лайки": [36.0, 9.667, 602],
    "Комментарии": [80.0, 11.333, 614],
    "Репосты": [48.0, 9.0, 628],
    "Ожид. награды": [88.667, 11.333, 639],
    "Просмотры видео": [106.0, 11.333, 653],
    "Новые подписчики": [111.0, 10.333, 667],
  },
  offerTitle: {
    "Награды из эфиров": [86.0, 32.667, 680],
    "Суперподписка": [116.333, 13.667, 715],
  },
  offerCopy: {
    "Начните трансляцию, получайте Подарки …": [122.667, 27.0, 731],
    "Наладьте более тесную связь со зрителями с помощ…": [121.333, 43.333, 760],
  },
  caption: {
    "Рекомендации": [94.0, 11.0, 806],
  },
};

const analyticsInk = {
  "row": {
    "Россия": [41.333, 9.667, 0],
    "Украина": [51.333, 12.0, 12],
    "Беларусь": [56.0, 12.0, 26],
    "Соединенные Штаты": [128.0, 11.0, 40],
    "Казахстан": [60.333, 9.667, 53],
    "Германия": [58.333, 12.0, 65],
    "Соединенное Королевство": [165.667, 12.0, 79],
    "Польша": [46.667, 9.667, 93],
    "Литва": [36.333, 9.667, 105],
    "Латвия": [42.667, 9.667, 117],
    "Другое": [44.667, 12.0, 156],
    "Для вас": [47.333, 11.0, 143],
    "Поиск": [36.667, 9.667, 170],
    "Личный профиль": [105.333, 12.667, 182],
    "Подписки": [59.0, 11.0, 197],
    "Звук": [28.0, 12.0, 210],
    "чернобыль": [67.333, 12.667, 224],
    "припять": [48.667, 9.667, 239],
    "монстры припяти": [107.333, 9.667, 251],
    "чернобыль сейчас 2026": [148.0, 12.667, 263],
    "припять город чернобыль": [159.667, 12.667, 278],
    "18 - 24": [41.0, 9.667, 293],
    "25 - 34": [43.333, 9.667, 305],
    "35 - 44": [44.0, 9.667, 317],
    "45 - 54": [43.667, 9.667, 329],
    "55+": [22.667, 9.667, 341],
    "это судьба": [65.333, 12.667, 353],
    "это просто": [66.333, 9.667, 368],
    "час ночи": [52.667, 7.333, 380],
    "Новые зрители": [92.333, 12.0, 963],
    "Вернувшиеся зрители": [136.0, 12.0, 977],
    "Не подписчики": [92.0, 11.0, 991],
    "Подписчики": [73.667, 11.0, 1004]
  },
  "legend": {
    "Мужской": [57.667, 12.667, 390],
    "Женский": [57.333, 10.333, 405],
    "Другое": [45.667, 12.0, 418]
  },
  "heading": {
    "Места": [47.667, 11.333, 432],
    "Всего зрителей": [122.0, 15.667, 446],
    "Типы зрителей": [119.0, 15.667, 464],
    "Пол": [28.667, 11.667, 482],
    "Возраст": [63.333, 14.333, 496],
    "Поисковые запросы": [160.333, 14.667, 513],
    "Самые частые слова в комментариях": [178.0, 35.0, 530],
    "Лайки": [49.333, 12.667, 567],
    "Хотите больше трафика?": [174.667, 13.333, 582],
    "Другие": [57.333, 14.333, 598]
  },
  "caption": {
    "Другие — это зрители, чьи местоположения были недоступны или не вошли в топ-10.": [311.333, 35.667, 615],
    "Сейчас у всех поисковых запросов низкий трафик. Данные появятся, когда хотя бы у 1 запроса будет достаточно трафика.": [300.333, 43.0, 653],
    "Используйте функцию продвижения, чтобы увеличить просмотры.": [270.0, 29.667, 698],
    "Опубликовано 3 июл 2026, 17:03": [188.333, 11.667, 730],
    "Большинство зрителей поставили лайк этому видео на отметке 0:00. Узнайте, какой момент понравился зрителям.": [290.667, 46.0, 744]
  },
  "tab": {
    "Вовлеченность": [101.0, 10.0, 792]
  },
  "rank": {
    "Больше всего просмотров": [167.667, 12.0, 804]
  },
  "post": {
    "Припять — место, где история\nзамерла в апреле. Город, кото…": [215.333, 29.667, 818],
    "tg: lord_tre_putin #история\n#ссср #рок #историяизжизни…": [213.667, 30.333, 850],
    "Виктор Цой — человек,\nставший голосом целого поко…": [212.667, 29.667, 883],
    "Припять 1986 год СССР #lordtreputin #припять #ссср …": [210.0, 30.0, 915],
    "tg: lord_tre_putin #lordtreputin": [198.0, 13.333, 947]
  },
  "figure": {
    "306K": [47.333, 15.0, 1017],
    "26.7 с.": [60.667, 15.0, 1034],
    "25.11%": [66.333, 15.0, 1051],
    "870": [33.0, 15.0, 1068],
    "306.1K": [70.333, 16.333, 1085]
  },
  "amount": {
    "25.0%": [38.333, 9.667, 1104],
    "22.9%": [38.0, 9.667, 1116],
    "7.4%": [29.0, 9.667, 1128],
    "6.4%": [31.0, 9.667, 1140],
    "5.6%": [30.667, 9.667, 1152],
    "5.0%": [30.667, 9.667, 1164],
    "3.5%": [30.667, 9.667, 1176],
    "2.3%": [31.0, 9.667, 1188],
    "2.2%": [30.667, 9.667, 1200],
    "2.0%": [30.667, 9.667, 1212],
    "17.7%": [33.0, 9.667, 1224],
    "75.8%": [38.0, 9.667, 1236],
    "12.4%": [37.333, 9.667, 1248],
    "11.1%": [31.0, 9.667, 1260],
    "0.7%": [29.333, 9.667, 1272],
    "0.0%": [30.333, 9.667, 1284],
    "7.0%": [28.333, 9.667, 1296],
    "6.3%": [30.667, 9.667, 1308],
    "6.1%": [27.333, 9.667, 1320],
    "3.1%": [27.667, 9.667, 1332],
    "3.0%": [30.667, 9.667, 1344],
    "24.9%": [37.667, 9.667, 1356]
  }
};

const referenceInk = {
  "heading": {
    "Коэффициент удержания": [610, 45, 0]
  },
  "retention": {
    "В среднем, зрители смотрели ваше видео на 24%.": [866, 79, 47]
  },
  "body": {
    "Большинство зрителей прекратили просмотр на отметке 0:02. Узнайте, с какого момента они потеряли интерес к вашему видео.": [901, 138, 128]
  },
  "note": {
    "График показывает тренд данных за последние 7 дней после публикации.": [785, 73, 268]
  },
  "updated": {
    "Обновлено 06.12.2026.": [401, 29, 343]
  },
  "figure": {
    "306.4K": [212, 49, 374],
    "3156 ч.:51 мин.": [373, 39, 425],
    "306K": [142, 45, 1229],
    "3159 ч.:27 мин.": [372, 40, 1313],
    "26.7 с.": [182, 45, 1392],
    "25.11%": [200, 46, 1476],
    "871": [91, 45, 1557]
  },
  "counter": {
    "306K": [98, 29, 466],
    "8,111": [79, 36, 497],
    "110": [57, 29, 535],
    "383": [72, 29, 566],
    "1,189": [89, 36, 597]
  },
  "amount": {
    "75.7%": [109, 29, 635],
    "12.4%": [112, 29, 666],
    "11.2%": [103, 29, 697],
    "0.7%": [88, 29, 728],
    "0.0%": [91, 29, 759],
    "6.9%": [90, 29, 790],
    "6.3%": [93, 29, 821],
    "6.2%": [92, 29, 852],
    "3.1%": [83, 29, 883],
    "2.9%": [90, 29, 914]
  },
  "age": {
    "32%": [82, 29, 945],
    "34%": [84, 29, 976],
    "15%": [75, 29, 1007],
    "10%": [76, 29, 1038],
    "9%": [57, 29, 1069]
  },
  "gender": {
    "55%": [82, 29, 1100],
    "42%": [82, 29, 1131],
    "3%": [58, 29, 1162]
  },
  "metric": {
    "Просмотры видео": [319, 34, 1193],
    "Общее время просмотра": [388, 35, 1276],
    "Среднее время просмотра": [372, 35, 1355],
    "Просмотрели видео полностью": [381, 35, 1439],
    "Новые подписчики": [335, 31, 1524]
  }
};

function labelInk(role, text) {
  const tile=referenceInk[role]?.[text];
  if (tile) {
    const [w,h,y]=tile;
    return '<i class="native-label reference-ink" style="--ink-w:'+w/3+'px;--ink-h:'+h/3+'px;--ink-y:'+(-y/3)+'px">'+esc(text)+'</i>';
  }
  const analytics = analyticsInk[role]?.[text];
  const size = analytics ?? lettering[role]?.[text];
  if (!Array.isArray(size)) return esc(text);
  const [width,height,offset] = size;
  const symbol = (analytics ? 'analytics-' : 'studio-')+offset;
  return '<i class="native-label" style="--ink-w:'+width+'px;--ink-h:'+height+'px">'+esc(text)+
    '<svg aria-hidden="true" focusable="false"><use href="./assets/lettering.svg#'+symbol+'"></use></svg></i>';
}
const heading = (name, info = true) => '<h2>' + labelInk('heading',name) + (info ? command('info:' + name, icon('analytics-info'), 'info', 'О разделе «' + name + '»') : '') + '</h2>';
const card = (name, body, info = true) => '<section class="card">' + heading(name, info) + body + '</section>';
const tabLettering = {tab:'tab',range:'period',inspire:'pill',rank:'rank'};
const tabs = (names, current, action, cls = 'tabs') =>
  '<div class="' + cls + '" role="group">' + names.map((name, i) =>
    command(action + ':' + i, labelInk(tabLettering[action],name)+(action==='tab' && i===current?'<span class="tab-indicator"></span>':''), i === current ? 'active' : '')
  ).join('') + '</div>';
const caption = (text) => '<p class="caption">' + labelInk(referenceInk.body[text]?'body':'caption',text) + '</p>';
const percent = (n) => (Math.round(Number(n) * 10) / 10).toFixed(1) + '%';
const clamp = (n) => Math.min(100, Math.max(0, Number(n) || 0));
const state = {page:'studio', studio:0, account:1, video:1, range:0, rank:0, metric:0, loading:false, post:0, inspire:0};
const chartData = new WeakMap();
let transition;
let playerHistory = false;

function chart(values, labels, dates, cls = '', start = '', span = values.length-1, unit = 'count', autoCounts = false) {
  const payload = esc(JSON.stringify({values, labels, dates, start, span, unit, autoCounts}));
  return '<div class="chart-wrap '+cls+'"><canvas class="chart" data-chart="' + payload + '" aria-label="График показателя"></canvas>'+
    '<div class="chart-guide" hidden><span class="chart-hairline"></span><span class="chart-marker"></span>'+
    '<div class="chart-tip"><strong></strong><span></span></div></div></div>';
}

// Match positions along both polylines, keeping the corners of each shape when
// the two series have different numbers of days. X can change with the axis width.
function sampleLine(line, position) {
  const offset = position*(line.length-1);
  const a = line[Math.floor(offset)], b = line[Math.ceil(offset)];
  const t = offset-Math.floor(offset);
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
}

function renderChart(canvas, from = null, progress = 1) {
  const data = chartData.get(canvas);
  const { values, labels, dates } = data;
  if (!values.length) return;
  const ctx = canvas.getContext('2d');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = (devicePixelRatio || 1) * (canvas.getBoundingClientRect().width / width || 1);
  const pixelsX = Math.round(width*ratio), pixelsY = Math.round(height*ratio);
  if (canvas.width!==pixelsX || canvas.height!==pixelsY) {
    canvas.width=pixelsX;
    canvas.height=pixelsY;
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,width,height);
  ctx.font = '10px "TikTok Sans", sans-serif';
  const videoMetric = Boolean(canvas.closest('.video .card:has(.metrics)'));
  if (videoMetric) ctx.font = '400 10.25px "TikTok Sans", sans-serif';
  const displayLabels = data.autoCounts ? labels.map(label=>formatPoint(axisNumber(label),'count')) : labels;
  const axisWidth = Math.max(0,...displayLabels.map(label=>ctx.measureText(label).width));
  const timeline = canvas.closest('.timeline');
  const likes = canvas.parentElement.classList.contains('likes-chart');
  const left = timeline ? 9 : 5;
  const right = width - (timeline ? 36 : Math.max(15,axisWidth+10));
  const top = 14, bottom = height - (timeline ? 9 : 23);
  const topLabel = axisNumber(labels[0]) || 0;
  // A rounded '19K' label can stand for 19,695 when the lower tick is 6,565.
  const exactTick = axisNumber(labels[2]);
  const evenlySpaced = labels.length===3 && topLabel>0 && exactTick>0 &&
    /[KК]/i.test(labels[0]) && /[KК]/i.test(labels[1]) && !/[KMBКМ]/i.test(labels[2]) &&
    Math.abs(topLabel-exactTick*3)<1000 && Math.abs(axisNumber(labels[1])-exactTick*2)<1000;
  const max = Math.max(evenlySpaced ? exactTick*3 : topLabel,...values) || 1;
  const points = values.map((value, i) => value===null ? null : [
    left + (right-left) * i / Math.max(1, values.length-1),
    bottom - (bottom-top) * value / max,
  ]);
  const target = points.filter(Boolean);
  let drawn = target, markers = target;
  if (from?.length && target.length && progress<1) {
    const blend = position=>{
      const a=sampleLine(from,position), b=sampleLine(target,position);
      return [a[0]+(b[0]-a[0])*progress,a[1]+(b[1]-a[1])*progress];
    };
    const knots = (line)=>line.map((_,i)=>i/Math.max(1,line.length-1));
    const positions = [...new Set([...knots(from),...knots(target)])].sort((a,b)=>a-b);
    drawn = positions.map(blend);
    markers = knots(target).map(blend);
    let next=0;
    for (let i=0;i<points.length;i++) if (points[i]) points[i]=markers[next++];
  }
  data.line = drawn;
  const path = () => {
    ctx.beginPath();
    drawn.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    if (timeline && points.length===1) ctx.lineTo(right,drawn[0][1]);
  };
  if (!likes && drawn.length>1) {
    path();
    ctx.lineTo(drawn.at(-1)[0],bottom); ctx.lineTo(drawn[0][0],bottom); ctx.closePath();
    const fill = ctx.createLinearGradient(0,top,0,bottom);
    fill.addColorStop(0,'#c7e2f6'); fill.addColorStop(1,'#ffffff');
    ctx.fillStyle = fill; ctx.fill();
  }
  Object.assign(data,{points,top,bottom,left,right});
  ctx.fillStyle = '#888';
  ctx.strokeStyle = likes ? '#aaa' : '#d7d7d7';
  labels.forEach((label,i) => {
    const y = evenlySpaced ? top+(bottom-top)*i/3 : bottom - (bottom-top)*axisNumber(label)/max;
    ctx.setLineDash(likes ? [1.5,1.8] : [1.5,1.5]);
    ctx.beginPath(); ctx.moveTo(left,y); ctx.lineTo(right,y); ctx.stroke();
    const labelX = width-(videoMetric ? 5 : timeline ? 9 : 2)-ctx.measureText(displayLabels[i]).width;
    ctx.fillText(displayLabels[i],labelX,y+3);
  });
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(left,bottom); ctx.lineTo(right,bottom); ctx.stroke();
  ctx.fillText(dates[0] ?? '',left,bottom+15);
  const end = dates[1] ?? '';
  ctx.fillText(end,right-ctx.measureText(end).width,bottom+15);
  path(); ctx.strokeStyle = '#0677d8'; ctx.stroke();
  if (markers.length < 10 && !timeline) markers.forEach(([x,y]) => {
    ctx.beginPath(); ctx.arc(x,y,1.8,0,Math.PI*2); ctx.fillStyle = 'white'; ctx.fill(); ctx.stroke();
  });
}

function showChartPoint(canvas, index, details = true, time = null) {
  const data = chartData.get(canvas);
  const guide = canvas.nextElementSibling;
  const lower = Math.floor(index);
  const point = data?.points?.[lower];
  if (!point) { guide.hidden=true; return; }
  const next = data.points[lower+1] ?? point;
  const fraction = index-lower;
  const x = time ? data.left+(data.right-data.left)*time.progress : point[0]+(next[0]-point[0])*fraction;
  const y = point[1]+(next[1]-point[1])*fraction;
  guide.hidden = false;
  guide.style.setProperty('--point-x',x+'px');
  guide.style.setProperty('--point-y',y+'px');
  guide.style.setProperty('--line-top',data.top+'px');
  guide.style.setProperty('--line-height',(data.bottom-data.top)+'px');
  const tip = guide.querySelector('.chart-tip');
  tip.hidden = !details;
  if (!details) return;

  if (time) {
    tip.firstElementChild.textContent = time.label.replace(/^0(?=\d:)/,'');
    tip.lastElementChild.textContent = time.percent;
  } else {
    tip.firstElementChild.textContent = dateAt(data.start,Math.round(index*data.span/Math.max(1,data.values.length-1)));
    tip.lastElementChild.textContent = formatPoint(data.values[index],data.unit);
  }
  if (!time) {
    // Anchor the callout to the selected sample in plot coordinates.
    const gap = 12;
    const width = tip.offsetWidth, height = tip.offsetHeight;
    const left = x+gap+width<=data.right ? x+gap : x-gap-width;
    const top = y<(data.top+data.bottom)/2
      ? y+Math.max(gap,(data.bottom-y-height)/2)
      : y-gap-height;
    tip.style.left = Math.max(data.left,Math.min(data.right-width,left))+'px';
    tip.style.top = Math.max(data.top,Math.min(data.bottom-height,top))+'px';
    return;
  }
  const offset = canvas.clientWidth*.18;
  const tipX = x < canvas.clientWidth/2 ? x+offset : x-tip.offsetWidth-3;
  tip.style.left = Math.max(0,Math.min(canvas.clientWidth-tip.offsetWidth,tipX))+'px';
  tip.style.top = Math.max(data.top,Math.min(data.bottom-tip.offsetHeight+1,y-tip.offsetHeight*.68))+'px';
}

function bindChart(canvas) {
  chartData.set(canvas,JSON.parse(canvas.dataset.chart));
  renderChart(canvas);
  const wrapper = canvas.parentElement;
  const timeline = wrapper.closest('.timeline');
  let pointer;
  let pending;
  let frame;
  function update({clientX}) {
    const data = chartData.get(canvas);
    const rect = canvas.getBoundingClientRect();
    const logical = (clientX-rect.left)*canvas.clientWidth/rect.width;
    const fraction = Math.max(0,Math.min(1,(logical-data.left)/(data.right-data.left)));
    if (timeline) {
      const scrub=timeline.querySelector('.scrub');
      scrub.value=Number(scrub.max)*fraction;
      scrub.dispatchEvent(new Event('input',{bubbles:true}));
    } else {
      const index = Math.round(fraction*(data.values.length-1));
      if (data.selection===index) return;
      data.selection = index;
      showChartPoint(canvas,index);
    }
  }
  if (timeline) showChartPoint(canvas,0,false);
  canvas.addEventListener('pointerdown',event=>{
    if (pointer!==undefined) return;
    pointer=event.pointerId;
    timeline?.classList.add('scrubbing');
    canvas.setPointerCapture(pointer);
    update(event);
  });
  canvas.addEventListener('pointermove',event=>{
    if (event.pointerId!==pointer) return;
    pending=event;
    if (!frame) frame=requestAnimationFrame(()=>{
      frame=undefined;
      update(pending);
    });
  });
  function end(event) {
    if (event.pointerId!==pointer) return;
    pointer=undefined;
    cancelAnimationFrame(frame);
    frame=undefined;
    if (event.type==='pointerup') {
      update(event);
      if (timeline) timeline.querySelector('.scrub').dispatchEvent(new Event('change',{bubbles:true}));
    } else if (!timeline) {
      chartData.get(canvas).selection=null;
      canvas.nextElementSibling.hidden=true;
    }
    if (timeline) endScrub(timeline);
  }
  canvas.addEventListener('pointerup',end);
  canvas.addEventListener('pointercancel',end);
}

function currentSeries(group,metric) {
  const postDate = state.page==='video' && state.post ? accountData().posts[state.post]?.[2] : '';
  return metricData(group,metric,postDate);
}
function seriesNote(metric,series) {
  if (metric[4].length===7 && !config.video.graphStart) return 'График показывает тренд данных за последние 7 дней после публикации.';
  return series.dates[1] ? 'График показывает тренд данных за период '+dayCount(metric[4].length)+' ('+series.dates.join(' – ')+').' : 'Данные за '+series.dates[0]+'.';
}

function metrics(group) {
  const options = group.metrics;
  const current = options[state.metric] ?? options[0];
  const account = state.page === 'account';
  const grid = options.map(([name, value, delta, comparison], i) => command('metric:'+i,
    '<span class="metric-name">' + labelInk('metric',name) + '</span><strong>' + (account ? esc(value) : labelInk('figure',value)) + '</strong>' +
    (account ? '<span class="change">' + (delta ? '<b>' + icon('analytics-up') + ' ' + esc(delta) + '</b> ' : '') +
      '<span class="comparison">' + esc(comparison ? (delta ? '('+comparison+')' : comparison) : '−') + '</span></span>' : ''),
    'metric' + (i === state.metric ? ' selected' : '')
  )).join('');
  const series = currentSeries(group,current);
  return card('Основные метрики',
    (account ? caption(series.dates.filter(Boolean).join(' - ') || group.period) : '<p class="caption">'+labelInk('updated','Обновлено '+group.updated)+'</p>') +
    '<div class="metrics">' + grid + '</div>' +
    chart(series.values,series.labels,series.dates,'',series.start,series.span,series.unit,series.autoCounts) +
    (account ? '<button class="reward-details" data-action="info:Статистика наград"'+
      (state.metric===5?'':' hidden')+'>Посмотреть статистику наград</button>' : '') +
    (!account ? '<div class="note">'+labelInk('note',seriesNote(current,series))+'</div>' : '')
  );
}

function selectMetric(index, button) {
  if (state.metric===index) return;
  state.metric = index;
  const group = state.page==='account' ? accountData() : config.video;
  const metric = group.metrics[index];
  const card = button.closest('.card');
  const canvas = card.querySelector('[data-chart]');
  const data = chartData.get(canvas);
  card.querySelector('.metric.selected')?.classList.remove('selected');
  button.classList.add('selected');
  const rewardDetails = card.querySelector('.reward-details');
  if (rewardDetails) rewardDetails.hidden = index !== 5;
  canvas.nextElementSibling.hidden = true;
  const series = currentSeries(group,metric);
  canvas.dataset.chart = JSON.stringify(series);
  data.selection=null;
  cancelAnimationFrame(data.frame);
  const from = data.line;
  Object.assign(data,series);
  if (state.page==='account') card.querySelector('.caption').innerHTML=labelInk('caption',series.dates.filter(Boolean).join(' - ') || group.period);
  else card.querySelector('.note').innerHTML=labelInk('note',seriesNote(metric,series));
  if (reducedMotion.matches || !from?.length) { renderChart(canvas); return; }
  const start = performance.now();
  function draw(now) {
    if (!canvas.isConnected || canvas.closest('[inert]')) return;
    const t = Math.max(0,Math.min(1,(now-start)/280));
    renderChart(canvas,from,1-(1-t)**2);
    if (data.selection!=null) showChartPoint(canvas,data.selection);
    if (t<1) data.frame=requestAnimationFrame(draw);
  }
  draw(start);
}

function horizontal(rows, mode = 'percent') {
  const maxCount = mode==='count' ? Math.max(1,...rows.map(row=>row[1])) : 100;
  return '<div class="rows" data-bars="'+mode+'">' + rows.map(([label, amount]) => {
    const details = mode==='places' && ['Другие','Другое','Соединенные Штаты'].includes(label);
    const line = '<span class="row-label"><span>' + labelInk('row',label) + '</span><span>' +
      (mode === 'count' ? esc(amount) + icon('row-chevron') : (mode==='age'?labelInk('age',amount+'%'):labelInk('amount',percent(amount))) + (details?icon('row-chevron'):'')) +
      '</span></span><span class="track"><i style="width:' + clamp(100*amount/maxCount) + '%"></i></span>';
    if (details) return command('location:'+label,line,'bar-row location-row');
    return mode === 'count' ? command('info:' + label,line,'bar-row') : '<div class="bar-row">' + line + '</div>';
  }).join('') + '</div>';
}

const sourceCards = (data) => card(state.page === 'video' ? 'Источники трафика' : 'Источник трафика', horizontal(data.traffic)) +
  card('Поисковые запросы', data.queries.length ? horizontal(data.queries) :
    caption('Сейчас у всех поисковых запросов низкий трафик. Данные появятся, когда хотя бы у 1 запроса будет достаточно трафика.')) +
  '<section class="card">' + command('info:Хотите больше трафика?', '<b>'+labelInk('heading','Хотите больше трафика?')+'</b>' + arrow() +
    caption('Используйте функцию продвижения, чтобы увеличить просмотры.'), 'standalone') + '</section>';

function studioStats() {
  const statRows = config.studio.stats.map(([label,value,delta]) => '<div><span>' + labelInk('stat',label) + '</span><strong>' + esc(value) +
    '</strong><small>' + icon('studio-trend') + esc(delta) + ' <em>7 дн.</em></small></div>').join('');
  return '<section class="card">'+command('nav:account:1','<strong>'+labelInk('heading','Статистика')+'</strong>'+arrow(),'standalone card-link')+
    command('nav:account:1',statRows,'stats')+'</section>';
}

function studio() {
  const {offers, tools, gallery, popular, academy} = config.studio;
  if (state.studio) return card('Трансляция', caption('Начните трансляцию и отслеживайте её результаты.'), false);
  const toolsHTML = tools.map((label,i) => command('info:'+label,
    '<span>' + icon('studio-tool-' + i) + '</span>' + labelInk('tool',label),'shortcut')).join('');
  const tiles = (items,cls='') => '<div class="studio-gallery '+cls+'">'+items.map(([name,src]) =>
    command('info:'+name,image(src,'')+'<span>'+esc(name)+'</span>','gallery-card')).join('')+'</div>';
  const moreTools = ['Проверка акк…','Продвижение','Преимущества'].map((name,i)=>
    command('info:'+name,icon('studio-extra-'+i,'webp')+esc(name),'more-tool')).join('');
  return '<div class="studio-content">'+studioStats()+
    '<section class="card">' + command('info:Монетизация','<strong>'+labelInk('heading','Монетизация')+'</strong>' + arrow(),'standalone card-link') +
    '<div class="offers">' + offers.map(([label,description,cta],i) =>
      command('info:'+label, icon(i ? 'studio-offer-rocket' : 'studio-offer-gift') + '<strong>' + labelInk('offerTitle',label) + '</strong><span>' +
        labelInk('offerCopy',description) + '</span><b>' + labelInk('action',cta) + '</b>','offer')).join('') + '</div>' +
    '<div class="shortcuts">' + toolsHTML + '</div>' +
    command('info:Монетизация',labelInk('action','Больше возможностей для зарабо…'),'earn') + '</section>' +
    '<section class="card">' + command('nav:account:0','<strong>'+labelInk('heading','Вдохновение')+'</strong>' + arrow(),'standalone card-link') +
    tabs(['Публикации','Авторы','Поисковые запросы'],state.inspire,'inspire','pills studio-pills') +
    caption('Рекомендации') + tiles(gallery) + caption('Популярное') + tiles(popular)+
    command('nav:account:0','Больше идей для вдохновения','earn')+'</section>'+
    card('More Tools','<div class="more-tools">'+moreTools+'</div>',false)+
    '<section class="card">'+command('info:Академия авторов','<strong>Академия авторов</strong>'+arrow(),'standalone card-link')+
    tiles(academy,'academy-gallery')+'</section>'+
    command('info:Начать творить',icon('studio-create')+'Начать творить','create-video')+'</div>';
}

function rangeLabels() {
  return ranges.map((label,i)=>{
    const group=i===0 ? config.account : config.periods[i];
    return group?.graphStart ? dayCount(group.metrics[0][4].length) : label;
  });
}
const accountData = () => accountPeriod(config.account,config.periods,state.range,parseInt(ranges[state.range],10));

function content() {
  const entries = accountData().posts.map((post,i) => ({post,i}));
  const numberOfViews = (entry) => Number(entry.post[1].replace(/[^0-9.]/g,''))||0;
  if (state.rank === 2) entries.sort((a,b)=>numberOfViews(b)-numberOfViews(a));
  if (state.rank === 1) entries.sort((a,b)=>b.i-a.i);
  const list = entries.map(({post:[name,views,date,src],i},rank) =>
    command('post:'+i, '<span class="rank">' + (rank+1) + '</span>' + image(src,'Превью публикации') +
      '<span class="post-copy"><b>' + labelInk('post',name) + '</b><span>Просмотров за послед. ' + esc(rangeLabels()[state.range]) +
      ': ' + esc(views) + '</span><small>Опубликовано ' + esc(date) + '</small></span>','post')).join('');
  return card('Ваши лучшие публикации',
    tabs(['Больше всего просмотров','Больше всего новых зрителей','Больше всего лайков'],state.rank,'rank','sort') + list);
}

function inspiration() {
  if (state.page === 'video') {
    const items = config.video.recommendations.map(([name,likes,author,src,avatar],i) =>
      command('info:'+name, '<span class="recommendation-rank">' +
        (i < 5 ? icon('inspiration-rank-'+i) : (i+1)) + '</span>' +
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
    '<div class="split"><span class="row-label"><span>'+clamp(amount)+'%</span><span>'+(Number((100-clamp(amount)).toFixed(4)))+
    '%</span></span><span class="track"><i style="width:'+clamp(amount)+'%"></i></span><span class="row-label"><span>'+
    labelInk('row',left)+'</span><span>'+labelInk('row',right)+'</span></span></div>').join('');
  const colors = ['#0075dc','#7ebaec','#cde3f8'];
  const gender = data.gender.map(([label,amount],i)=>{
    const other = label==='Другое';
    const row = '<span><i class="gender-dot" style="background:'+colors[i%colors.length]+'"></i>'+labelInk('legend',label)+'</span><span>'+labelInk('gender',clamp(amount)+'%')+(other?icon('row-chevron'):'')+'</span>';
    return other ? command('info:Другое',row,'row-label') : '<div class="row-label">'+row+'</div>';
  }).join('');
  return card('Всего зрителей','<strong class="big">'+labelInk('figure',data.viewers)+'</strong>'+(data.viewersChange?'<p class="change"><b>'+icon('analytics-up')+' '+
    esc(data.viewersChange)+'</b>  (в сравнении со вчерашним днем)</p>':'')) +
    card('Типы зрителей',halves) +
    card('Пол','<canvas class="gender" data-gender="'+esc(JSON.stringify(data.gender.map(x=>Number(x[1]))))+
    '" aria-label="Распределение зрителей по полу"></canvas><div class="gender-legend">'+gender+'</div>',false) +
    card('Возраст',horizontal(data.age,'age'),false) + card('Места',horizontal(data.places,'places'));
}

function miniVideo(data, mode) {
  const retention = mode === 'retention';
  const poster = retention ? data.retentionImage : data.likesImage;
  const points = retention ? data.retentionPoints : data.likesPoints;
  const ceiling = retention ? 100 : Math.min(100,Math.max(20,Math.ceil(Math.max(0,...points)/20)*20));
  const duration = Math.max(1,Math.round(parseFloat(String(data.duration).replace(',','.')) || 113));
  return '<div class="timeline"><div class="frame-preview">' + image(poster==='./assets/likes.jpg'?'./assets/analytics-poster.webp':poster,'Кадр из видео') +
    '<video class="inline-video" playsinline disablepictureinpicture disableremoteplayback preload="metadata" hidden></video>' +
    command('inline',icon('inline-play'),'play-clip'+(poster===initial.video.likesImage?' poster-has-play':''),'Воспроизвести видео') +
    '</div>' + chart(points,[ceiling+'%',ceiling/2+'%'],['',''],retention?'mini-chart':'mini-chart likes-chart') +
    '<input class="scrub" type="range" min="0" step="any" max="'+duration+'" value="0" aria-label="Позиция видео">' +
    '<div class="row-label times"><span>00:00 ('+esc(points[0]??0)+'%)</span><span>'+timeLabel(Math.round(duration))+'</span></div></div>';
}

function videoContent() {
  const data = config.video;
  if (state.video === 0) return inspiration();
  if (state.video === 2) return viewers(data);
  if (state.video === 3) return card('Самые частые слова в комментариях',data.comments.length ? horizontal(data.comments,'count') : caption('Аналитические данные о самых часто используемых словах пока не готовы. Зайдите позже.')) +
    card('Лайки',caption('Большинство зрителей поставили лайк этому видео на отметке ' + data.highlightedAt +
      '. Узнайте, какой момент понравился зрителям.') + miniVideo(data,'likes'));
  return metrics(data) + card('Коэффициент удержания',
    '<p class="retention-copy">' + labelInk('retention','В среднем, зрители смотрели ваше видео на '+data.retention+'.') + '</p>' +
    caption('Большинство зрителей прекратили просмотр на отметке 0:02. Узнайте, с какого момента они потеряли интерес к вашему видео.') +
    miniVideo(data,'retention')) + sourceCards(data);
}

function pendingVideoHeader() {
  const block = cls=>'<i class="loading-block '+cls+'"></i>';
  const counters=config.video.counters.map(()=>'<div>'+block('counter-icon')+block('counter-number')+'</div>').join('');
  return '<div class="video-head pending-head" aria-hidden="true">'+block('cover-block')+
    block('date-block')+'<div class="counters">'+counters+'</div></div>';
}

function pendingMetrics(group,account) {
  const cells=group.metrics.map(()=>'<i class="loading-block"></i>').join('');
  const title=account ? '<i class="loading-block title-block"></i>' :
    heading('Основные метрики')+caption('Обновление в режиме реального времени.');
  return '<section class="card pending-metrics" aria-label="Загрузка основных метрик">'+title+
    '<div class="metrics">'+cells+'</div><i class="loading-block plot-block"></i></section>';
}

function videoHeader() {
  const {thumbnail,duration,posted,counters} = config.video;
  const selectedPost = state.post ? accountData().posts[state.post] : null;
  const poster = selectedPost?.[3] ?? thumbnail;
  const stockCover = poster==='./assets/video.jpg' && duration==='112.60 с.';
  const stamp = !stockCover && duration ? '<span>'+esc(duration)+'</span>' : '';
  return '<div class="video-head">' +
    command('clip',image(stockCover?'./assets/video-cover-native.webp':poster,'Превью видео')+stamp,'video-cover','Воспроизвести видео') +
    caption('Опубликовано '+(selectedPost?.[2] ?? posted)) +
    '<div class="counters">'+counters.map((n,i)=>'<div>'+image('./assets/counter-'+i+'.png','')+
      '<span>'+labelInk('counter',n)+'</span></div>').join('')+'</div></div>';
}

function drawGender(canvas) {
  const values = JSON.parse(canvas.dataset.gender);
  const sum = Math.max(100,values.reduce((a,b)=>a+b,0));
  const dpr = devicePixelRatio;
  canvas.width = 164 * dpr; canvas.height = 85 * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr,dpr);
  ctx.lineWidth = 28;
  ctx.strokeStyle='#e2e2e2';
  ctx.beginPath(); ctx.arc(82,82,67,Math.PI,2*Math.PI); ctx.stroke();
  const last = values.findLastIndex(value=>value>0);
  let start = Math.PI;
  for (const [i,value] of values.entries()) {
    const end = start + Math.PI * value / sum;
    if (end > start) {
      ctx.strokeStyle = ['#0075dc','#7ebaec','#cde3f8'][i%3];
      ctx.beginPath(); ctx.arc(82,82,67,start,end-(i===last ? 0 : Math.min(.014,(end-start)/4))); ctx.stroke();
    }
    start = end;
  }
}

const loadingDots = '<picture class="loading-dots" role="status" aria-label="Загрузка">'+
  '<source media="(prefers-reduced-motion: reduce)" srcset="./assets/studio-loading-still.png">'+
  '<img src="./assets/studio-loading.webp" alt=""></picture>';

function pageContent() {
  if (state.page === 'studio') return studio();
  if (state.page === 'video') return videoContent();
  if (state.account === 0) return inspiration();
  if (state.account === 1) return metrics(accountData()) + sourceCards(accountData());
  if (state.account === 2) return content();
  return viewers(config.video);
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export function render({keepScroll = false} = {}) {
  const scale = innerWidth <= 480 ? innerWidth / 360 : 1;
  document.documentElement.style.setProperty('--viewport-scale', scale);
  const old = app.querySelector('.scroll');
  const scroll = keepScroll ? old?.scrollTop ?? 0 : 0;
  const {page} = state;
  const studioPage = page === 'studio';
  const accountPage = page === 'account';
  const sectionPending = state.loading === 'section';
  const pendingPost = state.loading === 'post';
  const pendingOverview = state.loading === 'overview';
  const showRanges = !sectionPending && accountPage && state.account !== 0;
  const loader = pendingOverview ? pendingMetrics(accountData(),true) : pendingPost ? pendingMetrics(config.video,false) : state.loading === 'stats' ? '<div class="studio-loading-cards"><div>'+loadingDots+'</div></div>'+studioStats() : state.loading === 'cards'
    ? '<div class="studio-loading-cards">'+Array.from({length:3},()=>'<div>'+loadingDots+'</div>').join('')+'</div>'
    : '<div class="page-loading">'+loadingDots+'</div>';
  const primaryTabs = studioPage ? ['Инструменты','Трансляция'] : accountPage ? accountTabs : videoTabs;
  const clock = new Intl.DateTimeFormat('ru',{hour:'2-digit',minute:'2-digit'}).format(new Date());
  app.innerHTML = (config.settings.statusBar ? '<div class="status-bar">'+clock+'</div>' : '') +
    '<header class="toolbar">' + command('back',icon(studioPage?'studio-back':'analytics-back'),'back','Назад') +
    '<h1>'+labelInk('title',config[page].title)+'</h1>' +
    (studioPage ? command('menu',icon('studio-settings'),'menu','Меню') : command('menu','','menu hidden-menu','Меню')) +
    '</header><div class="scroll"><div class="intro">'+(pendingPost ? pendingVideoHeader() : page==='video' && !sectionPending ? videoHeader() : '')+'</div>' +
    (state.loading === 'opening' || sectionPending ? '' : '<div class="sticky"'+(pendingPost?' inert':'')+'>' + tabs(primaryTabs,state[page],'tab','tabs '+(studioPage?'studio-tabs':'')) + '</div>') +
    (pendingOverview ? '<div class="pending-range loading-block" aria-hidden="true"></div>' : showRanges ? tabs(rangeLabels(),state.range,'range','pills ranges') : '') +
    '<div class="panes"><div '+(pendingOverview?'aria-busy="true" ':pendingPost?'aria-busy="true" inert style="--skeleton-delay:'+entryDelay(.15)+'ms" ':'')+'class="body '+page+(state.loading?' loading-'+state.loading:'')+'">'+
    (state.loading?loader:pageContent())+'</div></div></div>';
  app.querySelector('.scroll').scrollTop = scroll;
  const active = app.querySelector('.tabs .active');
  if (active && !studioPage) positionTab(active,false);
  bindGraphics(app);
  prepareMedia(page==='video'?'preview':'back');
}

function bindGraphics(root) {
  root.querySelectorAll('[data-chart]').forEach(bindChart);
  root.querySelectorAll('[data-gender]').forEach(drawGender);
  if (!root.inert) mediaReady.then(()=>{
    const media=getMedia('inline');
    if (!media || !root.isConnected) return;
    root.querySelectorAll('.timeline').forEach(timeline=>inlinePlayer(timeline,media));
  });
}

function positionTab(button,smooth) {
  const row = button.parentElement;
  const scale = row.getBoundingClientRect().width/row.clientWidth;
  const offset = (button.getBoundingClientRect().left-row.getBoundingClientRect().left)/scale + row.scrollLeft;
  const left = state[state.page] < 2 ? 0 : offset + button.offsetWidth/2 - row.clientWidth/2;
  row.scrollTo({left,behavior:smooth && !reducedMotion.matches?'smooth':'instant'});
}

// Only the first visit to a dataset passes through the empty-value state.
// Returning from a post or switching back to an already read period stays warm.
const seenMetrics = new Set();
function revealMetrics(body) {
  if (state[state.page] !== 1 || !body.querySelector('.metrics')) return;
  const key = state.page==='account' ? 'account:'+state.range : 'video:'+state.post;
  if (seenMetrics.has(key)) return;
  seenMetrics.add(key);
  if (!reducedMotion.matches && config.settings.loadingMs>0) body.classList.add('metrics-entering');
}

function selectTab(tab, animateTab = true) {
  const page = state.page;
  const previous = state[page];
  if (tab===previous) return;
  clearTimeout(transition);
  const scroll = app.querySelector('.scroll');
  const collapsed = Math.min(scroll.scrollTop,app.querySelector('.intro').offsetHeight);
  const old = app.querySelector('.panes > .body');
  const oldY = old.getBoundingClientRect().top;
  const row = app.querySelector('.tabs');
  const active = row?.querySelector('.active');
  Object.assign(state,{[page]:tab,metric:0,inspire:0,loading:false});
  history.replaceState({...history.state,tab},'',location.href);
  if (!active || old.className.includes('loading-')) { render(); return; }

  const next = row.children[tab];
  const indicator = active.querySelector('.tab-indicator');
  const offset = active.offsetLeft - next.offsetLeft;
  const width = active.offsetWidth;
  active.classList.remove('active');
  next.classList.add('active');
  next.append(indicator);
  if (animateTab && !reducedMotion.matches) {
    indicator.getAnimations().forEach(animation=>animation.cancel());
    indicator.animate([
      {transform:'translateX('+offset+'px) scaleX('+width/next.offsetWidth+')'}, {transform:'none'},
    ],{duration:210,easing:'cubic-bezier(.2,0,.2,1)'});
  }
  positionTab(next,animateTab);
  const panes = old.parentElement;
  const rangesRow = app.querySelector('.ranges');
  if (page==='account' && tab===0) rangesRow?.remove();
  if (page==='account' && tab!==0 && !rangesRow) {
    panes.insertAdjacentHTML('beforebegin',tabs(rangeLabels(),state.range,'range','pills ranges'));
  }
  const body = document.createElement('div');
  body.className = 'body '+page;
  body.innerHTML = pageContent();
  panes.querySelector('.tab-outgoing')?.remove();
  old.querySelectorAll('.inline-video').forEach(video=>video.pause());
  old.replaceWith(body);
  scroll.scrollTop = collapsed;
  bindGraphics(body);
  revealMetrics(body);
  if (animateTab && !reducedMotion.matches) {
    const sign = Math.sign(tab-previous);
    // Keep the tab bar and post header stationary. Only the section beneath them moves.
    old.inert = true;
    old.setAttribute('aria-hidden','true');
    old.classList.add('tab-outgoing');
    panes.append(old);
    const scale = panes.getBoundingClientRect().width/panes.offsetWidth;
    old.style.top = (oldY-body.getBoundingClientRect().top)/scale+'px';
    const timing = {duration:190,easing:'cubic-bezier(.2,0,.2,1)'};
    old.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX('+(-sign*10)+'%)'}],timing)
      .finished.then(()=>old.remove(),()=>old.remove());
    body.animate([{opacity:0,transform:'translateX('+(sign*10)+'%)'},{opacity:1,transform:'none'}],timing);
  }
}

function navigate(page, tab = 1, post = 0) {
  const position = app.querySelector('.scroll').scrollTop;
  history.replaceState({...history.state,tab:state[state.page],position},'',location.href);
  history.pushState({page,tab,post},'','#'+page);
  showRoute({page,tab,post},'forward');
}

function entryDelay(fraction) {
  return Math.round(Math.min(15000,Math.max(0,Number(config.settings.loadingMs)||0))*fraction);
}

let finishTravel;
function showRoute({page,tab,post,position = 0},direction) {
  clearTimeout(transition);
  finishTravel?.();
  const animate = !reducedMotion.matches;
  let outgoing;
  if (animate) {
    const oldScroll = app.querySelector('.scroll');
    const previousPosition = oldScroll.scrollTop;
    outgoing = document.createElement('div');
    outgoing.className = 'route-outgoing';
    outgoing.inert = true;
    outgoing.setAttribute('aria-hidden','true');
    app.after(outgoing);
    outgoing.append(...app.childNodes);
    oldScroll.scrollTop = previousPosition;
    outgoing.querySelectorAll('video').forEach(player=>player.pause());
  }
  const openingPost = direction==='forward' && page==='video' && tab===1;
  const openingOverview = direction==='forward' && page==='account' && tab===1;
  const phase = openingOverview ? 'overview' : openingPost ? 'post' : 'section';
  const delay = direction==='forward' ? entryDelay(openingPost ? .72 : .19) : 0;
  Object.assign(state,{page,[page]:tab,post,metric:0,inspire:0,loading:delay ? phase : false});
  render();
  function showContent() {
    app.querySelector('.scroll').scrollTop = position;
    if (openingPost && delay) {
      app.querySelector('.body').classList.add('post-revealed');
      app.querySelector('.video-head')?.classList.add('post-cover-reveal');
    } else {
      const body=app.querySelector('.body');
      revealMetrics(body);
      if (openingOverview && delay) body.classList.add('overview-revealed');
    }
  }
  if (delay) {
    transition = setTimeout(()=>{
      state.loading = false;
      render();
      showContent();
      if (phase==='section' && !reducedMotion.matches) {
        app.querySelector('.scroll').animate([{opacity:0},{opacity:1}],{duration:160,easing:'ease-out'});
      }
    },delay);
  } else showContent();
  if (!outgoing) return;
  const sign = direction==='forward' ? 1 : -1;
  const timing = {duration:310,easing:'cubic-bezier(.42,0,.24,1)'};
  const travel = app.animate([{transform:'translateX('+sign*100+'%)'},{transform:'none'}],timing);
  const leave = outgoing.animate([{transform:'none'},{transform:'translateX('+(-sign*100)+'%)'}],timing);
  const finish = () => {
    if (finishTravel!==finish) return;
    finishTravel=undefined;
    outgoing.remove();
    leave.cancel();
    travel.cancel();
  };
  finishTravel=finish;
  travel.finished.then(finish,finish);
}

function openStudio() {
  const delay = Math.min(15000,Math.max(0,Number(config.settings.loadingMs)||0));
  if (!delay) { render(); return; }
  // Recording 36-22 first shows the toolbar, then the tab strip, then card loaders.
  const phases = [['opening',.19],['waiting',.32],['cards',.46],['stats',.03]];
  function show(index) {
    const phase = phases[index];
    state.loading = phase?.[0] ?? false;
    render();
    if (phase) transition = setTimeout(()=>show(index+1),delay*phase[1]);
    else {
      const feed = app.querySelector('.studio-content > section:nth-child(3)');
      if (feed) {
        feed.classList.add('feed-pending');
        transition = setTimeout(()=>feed.classList.remove('feed-pending'),delay*.38);
      }
    }
  }
  show(0);
}

async function openOverlay(slot) {
  if (!getMedia(slot)) await mediaReady;
  if (!getMedia(slot)) {
    info('Видео',slot==='back'?'Добавьте видео для стрелки в настройках.':'Добавьте видео по нажатию на обложку в настройках.');
    return;
  }
  if (playerHistory || !document.querySelector('#video-stage').hidden) return;
  pauseInlinePlayers();
  playerHistory = true;
  history.pushState({...history.state,player:true},'',location.href);
  const crop = slot==='back' ? config.settings.crop : config.settings.previewCrop;
  try { await playMedia(slot,crop,entryDelay(.18)); }
  catch {
    if (playerHistory) history.back();
    info('Видео','Не удалось воспроизвести файл. Попробуйте выбрать MP4 (H.264).');
  }
}

function timeLabel(seconds) {
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(Math.floor(seconds%60)).padStart(2,'0');
}

function updateTimeline(seek, seconds = Number(seek.value)) {
  const canvas = seek.previousElementSibling.querySelector('canvas');
  const points = chartData.get(canvas).values;
  const progress = Math.max(0,Math.min(1,seconds/Number(seek.max)));
  const index = progress*(points.length-1);
  const a = points[Math.floor(index)] ?? 0;
  const b = points[Math.ceil(index)] ?? a;
  const percent = Math.round(a+(b-a)*(index-Math.floor(index)))+'%';
  const label = timeLabel(progress===1 ? Math.round(seconds) : seconds);
  seek.nextElementSibling.firstElementChild.textContent = label+' ('+percent+')';
  seek.style.setProperty('--played',(progress*100)+'%');
  showChartPoint(canvas,index,seek.closest('.timeline').classList.contains('scrubbing'),{label,percent,progress});
}

function endScrub(timeline) {
  timeline.classList.remove('scrubbing');
  updateTimeline(timeline.querySelector('.scrub'));
}

const pendingSeek = new WeakMap();

function applySeek(video) {
  if (video.readyState < 1 || video.seeking || !Number.isFinite(video.duration) || !pendingSeek.has(video)) return;
  const time = pendingSeek.get(video) * video.duration;
  pendingSeek.delete(video);
  if (Math.abs(video.currentTime-time) > .0005) video.currentTime = time;
}

function inlinePlayer(timeline,media) {
  const button = timeline.querySelector('.play-clip');
  const video = timeline.querySelector('video');
  const seek = timeline.querySelector('.scrub');
  if (!video.src) {
    let frame;
    function sync() {
      if (timeline.classList.contains('scrubbing') || video.seeking || pendingSeek.has(video)) return;
      seek.value=video.currentTime;
      updateTimeline(seek,video.currentTime);
    }
    function tick() {
      if (!video.isConnected || video.paused || document.hidden) return;
      sync();
      frame=requestAnimationFrame(tick);
    }
    video.addEventListener('loadedmetadata',()=>{
      if (Number.isFinite(video.duration) && video.duration>0) {
        const fraction=Number(seek.value)/Number(seek.max);
        seek.max=video.duration;
        seek.value=fraction*video.duration;
        timeline.querySelector('.times').lastElementChild.textContent=timeLabel(Math.round(video.duration));
        applySeek(video);
        if (!video.seeking) sync();
      }
      positionPresentation(video,config.settings.inlineCrop);
    },{once:true});
    video.addEventListener('seeked',()=>{
      video.hidden=false;
      button.classList.remove('poster-has-play');
      applySeek(video);
      sync();
    });
    video.addEventListener('playing',()=>{
      if (!video.isConnected || video.closest('[inert]') || document.hidden) { video.pause(); return; }
      button.classList.remove('poster-has-play');
      video.hidden=false;
      button.classList.add('showing-video');
      button.setAttribute('aria-label','Пауза');
      cancelAnimationFrame(frame);
      tick();
    });
    video.addEventListener('pause',()=>{
      cancelAnimationFrame(frame);
      button.classList.remove('showing-video');
      button.setAttribute('aria-label','Воспроизвести видео');
      sync();
    });
    video.addEventListener('timeupdate',sync);
    video.src = media.url;
  }
  return video;
}

async function toggleInline(button) {
  await mediaReady;
  if (!button.isConnected) return;
  const media = getMedia('inline');
  if (!media) { info('Видео','Добавьте видео для графиков удержания и лайков в настройках.'); return; }
  const video = inlinePlayer(button.closest('.timeline'),media);
  if (!video.paused) { video.pause(); return; }
  try { await video.play(); }
  catch { if (button.isConnected) info('Видео','Не удалось воспроизвести файл в графике.'); }
}

function info(text, description = '') {
  sheet.className = 'info-sheet';
  sheet.innerHTML = '<header><h2>'+labelInk('heading',text)+'</h2><button data-close aria-label="Закрыть">'+icon('sheet-close')+'</button></header>'+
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
    case 'tab': selectTab(number); break;
    case 'range':
    case 'rank':
    case 'inspire': {
      if (state[action]!==number) {
        const row = button.parentElement;
        const rowScroll = row.scrollLeft;
        const previousButton = row.querySelector('.active');
        const previousLeft = previousButton?.offsetLeft;
        const previousWidth = previousButton?.offsetWidth;
        state[action]=number;
        if (action==='range') state.metric=0;
        const body = app.querySelector('.panes > .body');
        const scroll = body.closest('.scroll');
        const position = scroll.scrollTop;
        body.classList.remove('metrics-entering');
        body.querySelectorAll('video').forEach(player=>player.pause());
        body.innerHTML = pageContent();
        bindGraphics(body);
        const selected = app.querySelector('[data-action="'+action+':'+number+'"]');
        if (selected) {
          const group = selected.parentElement;
          group.querySelector('.active')?.classList.remove('active');
          selected.classList.add('active');
          group.scrollLeft=rowScroll;
          if (group.classList.contains('pills')) {
            if (previousButton && !reducedMotion.matches) {
              selected.style.setProperty('--from-left',(previousLeft-selected.offsetLeft)+'px');
              selected.style.setProperty('--from-width',previousWidth/selected.offsetWidth);
              selected.classList.add('pill-entering');
              selected.addEventListener('animationend',()=>selected.classList.remove('pill-entering'),{once:true});
            }
            const right = selected.offsetLeft+selected.offsetWidth;
            if (right>rowScroll+group.clientWidth || right-selected.offsetWidth<rowScroll) {
              group.scrollTo({left:right-selected.offsetWidth/2-group.clientWidth/2,behavior:reducedMotion.matches?'instant':'smooth'});
            }
          }
        }
        scroll.scrollTop=position;
        if (action==='range') revealMetrics(body);
        if (!reducedMotion.matches) body.animate([{opacity:.55},{opacity:1}],{duration:150,easing:'ease-out'});
      }
      if (action==='range' && number===4 && !config.periods[4]) info('Период','Подпись и показатели периода можно изменить в настройках.');
      break;
    }
    case 'metric': selectMetric(number,button); break;
    case 'menu': openEditor(sheet); break;
    case 'info': info([value,...rest].join(':')); break;
    case 'location':
      info(value==='Другое'?'Другие':value,value==='Соединенные Штаты'?'Доля зрителей из Соединенных Штатов.':
        'Другие — это зрители, чьи местоположения были недоступны или не вошли в топ-10.');
      sheet.classList.add('location-sheet');
      break;
    case 'clip': await openOverlay('preview'); break;
    case 'inline': await toggleInline(button); break;
    case 'back':
      if (state.page !== 'studio') history.back();
      else await openOverlay('back');
      break;
  }
});
app.addEventListener('input', event => {
  const seek = event.target;
  if (!seek.classList.contains('scrub')) return;
  updateTimeline(seek);
  const media = getMedia('inline');
  if (media) {
    const video = inlinePlayer(seek.closest('.timeline'),media);
    pendingSeek.set(video,Number(seek.value)/Number(seek.max));
    applySeek(video);
  }
});
app.addEventListener('pointerdown',event=>{
  if (event.target.matches('.scrub')) {
    event.target.setPointerCapture(event.pointerId);
    event.target.closest('.timeline').classList.add('scrubbing');
    updateTimeline(event.target);
  }
});
app.addEventListener('lostpointercapture',event=>{
  if (event.target.matches('.scrub')) endScrub(event.target.closest('.timeline'));
});
function pauseInlinePlayers() {
  app.querySelectorAll('.inline-video').forEach(video=>video.pause());
}
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) pauseInlinePlayers();
});
// Keep native vertical scrolling and horizontal carousels under the browser's control.
let swipe;
let suppressTapUntil = 0;
const nestedPan = 'input,video,canvas,.tabs,.pills,.sort,.studio-gallery,.offers,.frame-preview';
app.addEventListener('touchstart', event => {
  if (swipe || state.loading || event.touches.length !== 1 || !event.target.closest('.panes') ||
      event.target.closest(nestedPan)) return;
  const finger = event.touches[0];
  swipe = {x:finger.clientX,y:finger.clientY,start:performance.now(),offset:0};
},{passive:true});

function previewTab(gesture, direction) {
  const page = state.page;
  const tab = state[page] + direction;
  const count = page === 'studio' ? 2 : page === 'account' ? accountTabs.length : videoTabs.length;
  if (tab < 0 || tab >= count) return false;
  const body = app.querySelector('.panes > .body');
  const peer = document.createElement('div');
  peer.className = body.className+' swipe-peer';
  peer.inert = true;
  const previous = {...state};
  try {
    Object.assign(state,{[page]:tab,metric:0,inspire:0});
    peer.innerHTML = pageContent();
  } finally { Object.assign(state,previous); }
  body.after(peer);
  const scroll = body.closest('.scroll');
  const collapsed = Math.min(scroll.scrollTop,app.querySelector('.intro').offsetHeight);
  peer.style.top = (scroll.scrollTop-collapsed)+'px';
  bindGraphics(peer);
  const scale = Number(document.documentElement.style.getPropertyValue('--viewport-scale'));
  const current = app.querySelector('.tab-indicator');
  const next = app.querySelector('[data-action="tab:'+tab+'"]');
  Object.assign(gesture,{body,peer,direction,tab,width:body.offsetWidth,scale,current,next});
  return true;
}

function moveSwipe(g, offset) {
  g.offset = offset;
  g.body.style.transform = 'translateX('+offset+'px)';
  g.peer.style.transform = 'translateX('+(offset+g.direction*g.width)+'px)';
  const progress = Math.abs(offset)/g.width;
  const button = g.current.parentElement;
  g.current.style.transform = 'translateX('+(g.next.offsetLeft-button.offsetLeft)*progress+
    'px) scaleX('+(1+(g.next.offsetWidth/button.offsetWidth-1)*progress)+')';
}

app.addEventListener('touchmove',event=>{
  const g = swipe;
  if (!g || g.settling) return;
  const finger=event.touches[0];
  const dx=finger.clientX-g.x, dy=finger.clientY-g.y;
  if (!g.peer) {
    if (event.touches.length !== 1 || Math.abs(dy)>Math.abs(dx) && Math.abs(dy)>7) { swipe=null; return; }
    if (Math.abs(dx)<9) return;
    if (!previewTab(g,dx<0?1:-1)) { swipe=null; return; }
  }
  if (event.cancelable) event.preventDefault();
  moveSwipe(g,-g.direction*Math.max(0,Math.min(g.width,-g.direction*dx/g.scale)));
},{passive:false});

function settleSwipe(event) {
  const g=swipe;
  if (!g || g.settling) return;
  if (!g.peer) { swipe=null; return; }
  g.settling=true;
  const distance=Math.abs(g.offset);
  const commit=event.type==='touchend' && (distance>g.width*.26 ||
    (distance>25 && distance/Math.max(1,performance.now()-g.start)>.36));
  const duration=reducedMotion.matches?0:Math.round(100+110*(commit?1-distance/g.width:distance/g.width));
  for (const element of [g.body,g.peer,g.current]) element.style.transition='transform '+duration+'ms cubic-bezier(.2,0,.2,1)';
  moveSwipe(g,commit?-g.direction*g.width:0);
  suppressTapUntil=performance.now()+duration;
  setTimeout(()=>{
    swipe=null;
    suppressTapUntil=0;
    g.peer.remove();
    g.body.style.transform=g.current.style.transform='';
    g.body.style.transition=g.current.style.transition='';
    if (commit && g.body.isConnected) selectTab(g.tab,false);
  },duration);
}
app.addEventListener('touchend',settleSwipe,{passive:true});
app.addEventListener('touchcancel',settleSwipe,{passive:true});
app.addEventListener('click',event=>{
  if (performance.now()<suppressTapUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
},true);
sheet.addEventListener('click', event => {
  if (event.target.closest('[data-close]') || event.target === sheet) sheet.close();
});
let presenting = false;
document.addEventListener('tt-present',()=>{
  if (presenting) return;
  pauseInlinePlayers();
  clearTimeout(transition);
  const marker = {...history.state,presentation:true};
  if (history.state?.afterPresentation) history.replaceState(marker,'',location.href);
  else history.pushState(marker,'',location.href);
  presenting = true;
  startPresentation(config.settings.presentationCrop);
});
function endPresentation(error = false) {
  if (!presenting) return;
  presenting = false;
  stopPresentation();
  Object.assign(state,{page:'studio',studio:0,loading:false});
  history.replaceState({page:'studio',tab:0,post:0,afterPresentation:true},'',location.pathname+location.search);
  if (error) {
    render();
    info('Видео для сворачивания','Не удалось открыть видео. Выберите другой файл в настройках.');
  } else openStudio();
}
document.addEventListener('tt-presentation-end',()=>endPresentation());
document.addEventListener('tt-presentation-error',()=>endPresentation(true));
document.addEventListener('tt-video-close',()=>{ if (playerHistory) history.back(); });
window.addEventListener('popstate', event => {
  if (presenting) {
    presenting = false;
    stopPresentation();
    const previous = event.state ?? {page:'studio',tab:0,post:0};
    Object.assign(state,{page:previous.page,[previous.page]:previous.tab,post:previous.post,loading:false});
    render({keepScroll:true});
    return;
  }
  closeMedia();
  if (playerHistory) { playerHistory=false; return; }
  const previous = event.state ?? {page:'studio',tab:0,post:0};
  const depth = {studio:0,account:1,video:2};
  showRoute(previous,depth[previous.page]>depth[state.page]?'forward':'back');
});
let lastWidth = innerWidth;
window.addEventListener('resize',()=>{
  if (innerWidth===lastWidth) return;
  lastWidth=innerWidth;
  if (document.querySelector('#video-stage').hidden) render({keepScroll:true});
});
presenting = restorePresentation();
if (!presenting) {
  history.replaceState({page:'studio',tab:0,post:0},'',location.pathname+location.search);
  if (config.settings.playOnLaunch) {
    mediaReady.then(()=>{
      if (getMedia('presentation')) document.dispatchEvent(new Event('tt-present'));
      else openStudio();
    });
  } else openStudio();
}

if ('serviceWorker' in navigator && !import.meta.env?.DEV) {
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>{
      console.warn('Не удалось подготовить офлайн-режим',error);
    });
  });
}

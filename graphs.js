const months = ['янв','фев','мар','апр','май','июн','июл','авг','сент','окт','нояб','дек'];
const dayMs = 86400000;
export const maxDays = 366;
export function dayCount(n) {
  const forms = {one:'день',few:'дня',many:'дней',other:'дней'};
  return n+' '+forms[new Intl.PluralRules('ru').select(n)];
}

function parseDay(text, year = 2026) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const ru = /^(\d{1,2})\s+([а-яё]+)\.?(?:\s+(\d{4}))?/i.exec(text);
  if (!iso && !ru) return NaN;
  const month = iso ? Number(iso[2])-1 : months.findIndex(m=>ru[2].toLowerCase().startsWith(m.slice(0,3)));
  const day = Number(iso ? iso[3] : ru[1]);
  const result = Date.UTC(Number(iso ? iso[1] : ru[3] || year),month,day);
  return month>=0 && new Date(result).getUTCDate()===day && new Date(result).getUTCMonth()===month ? result : NaN;
}
export function graphStart(group, posted) {
  const fallback = parseDay(posted || group.posted || group.period || '');
  const explicit = parseDay(group.graphStart || '');
  const date = Number.isFinite(explicit) ? explicit : fallback;
  return Number.isFinite(date) ? new Date(date).toISOString().slice(0,10) : '';
}
function shiftDate(start,offset) {
  const ms=parseDay(start)+offset*dayMs;
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0,10) : '';
}

// Missing history has no plotted value. A separately configured period takes priority.
export function accountPeriod(account,overrides,index,days) {
  if (overrides[index]) return {...account,...overrides[index]};
  if (!index || !Number.isInteger(days)) return account;
  const offset=account.metrics[0][4].length-days;
  const start=shiftDate(graphStart(account),offset);
  const metrics=account.metrics.map(([name,total,delta,change,values,labels],i)=>{
    const series=Array.from({length:days},(_,n)=>values[n+offset] ?? null);
    if (offset>0 || offset+days<values.length) {
      const sum=series.reduce((acc,v)=>acc+(v ?? 0),0);
      total=i===5 ? '$'+sum.toFixed(2) : sum.toLocaleString('en-US');
      delta=''; change=''; labels=[];
    }
    return [name,total,delta,change,series,labels];
  });
  return {...account,graphStart:start,metrics};
}
export function dateAt(start,index) {
  const date = new Date(parseDay(start)+index*dayMs);
  return Number.isFinite(date.getTime()) ? date.getUTCDate()+' '+months[date.getUTCMonth()] : '';
}
export function axisNumber(label) {
  const text = String(label).replace(/[,\s]/g,'');
  const match = text.match(/^[$]?([\d.]+)([KMBКМ]?)/i);
  if (!match) return NaN;
  const factors = {K:1e3,'К':1e3,M:1e6,'М':1e6,B:1e9};
  return Number(match[1])*(factors[match[2].toUpperCase()] || 1);
}
const pointNumber = new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
const twoDigits = value=>String(value).padStart(2,'0');

export function clockParts(hours) {
  const total = Math.round(hours*3600);
  return [Math.floor(total/3600),twoDigits(Math.floor(total/60)%60),twoDigits(total%60)];
}
export function parseWatchHours(text) {
  const match = /^(\d+):([0-5]\d)(?::([0-5]\d))?$/.exec(text.trim());
  if (match) return (Number(match[1])*3600+Number(match[2])*60+Number(match[3] || 0))/3600;
  return /^\d+(?:[.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(',','.')) : NaN;
}
export function formatPoint(value,unit) {
  if (unit==='hours') {
    const [hours,minutes,seconds]=clockParts(value);
    return hours+' ч.:'+minutes+' мин.'+(seconds==='00' ? '' : ':'+seconds+' с.');
  }
  if (unit==='seconds') return pointNumber.format(value)+' с.';
  if (unit==='percent') return pointNumber.format(value)+'%';
  if (unit==='currency') return '$'+value.toFixed(2);
  for (const [scale,suffix] of [[1e9,'B'],[1e6,'M'],[1e3,'K']]) {
    if (value>=Math.max(1e4,scale)) return Math.floor(value/scale)+suffix;
  }
  return pointNumber.format(value);
}
export function metricData(group,metric,posted) {
  const [,,,,values,labels] = metric;
  const index = group.metrics.indexOf(metric);
  const unit = group.period!==undefined ? (index===5 ? 'currency' : 'count') :
    (['count','hours','seconds','percent','count'][index] ?? 'count');
  const peak = Math.max(0,...values);
  const start = graphStart(group,posted);
  let span=values.length-1;
  // Old backups could describe a longer calendar interval with fewer samples.
  if (!group.graphStart && group.period && group.period!=='29 нояб - 5 дек' && values.length>1 && start) {
    const endText=group.period.split(/\s+[-–—]\s+/)[1] || '';
    const begin=parseDay(start);
    const year=new Date(begin).getUTCFullYear();
    let end=parseDay(endText,year);
    if (end<begin) end=parseDay(endText,year+1);
    if (Number.isFinite(end) && end>=begin) span=(end-begin)/dayMs;
  }
  const dates = [dateAt(start,0),values.length>1 ? dateAt(start,span) : ''];
  // Preserve hand-set ticks from older backups when the scale still covers the data.
  if (labels.length && labels.every(label=>Number.isFinite(axisNumber(label))) && axisNumber(labels[0])>=peak && axisNumber(labels[0])>0) {
    return {start,dates,span,values,labels,unit,autoCounts:false};
  }
  const rawStep = (peak || 3)/3;
  const magnitude = 10**Math.floor(Math.log10(rawStep));
  let step = Math.ceil(rawStep/magnitude*10)/10*magnitude;
  if (values.every(value=>value===null || Number.isInteger(value))) step = Math.ceil(step);
  const ticks = [3,2,1].map(n=>{
    const value=Number((step*n).toPrecision(8));
    if (unit==='hours') return value.toLocaleString('en-US',{useGrouping:false,minimumFractionDigits:2,maximumFractionDigits:Math.min(12,Math.max(2,Math.ceil(-Math.log10(step))))});
    if (unit==='percent') return pointNumber.format(value)+'%';
    return value.toLocaleString('en-US',{maximumSignificantDigits:8});
  });
  if (unit==='hours') ticks.push('0.00');
  if (unit==='percent') ticks.push('0%');
  return {start,dates,span,values,labels:ticks,unit,autoCounts:unit==='count'};
}

export function headlineNumber(value) {
  const text = String(value).trim();
  if (text==='-' || text==='−') return 0;
  if (/ч\.|мин\./.test(text)) {
    const part = re=>Number(re.exec(text)?.[1]?.replace(',','.') || 0);
    return part(/([\d.,]+)\s*ч\./)+part(/([\d.,]+)\s*мин\./)/60+part(/([\d.,]+)\s*с\./)/3600;
  }
  const number = text.replace(/\s/g,'').replace(/^(?:\$|₽)/,'')
    .replace(/,(?=\d{3}(?:\D|$))/g,'').replace(',','.');
  return axisNumber(number);
}

export function rescaleValues(points,oldValue,newValue,integer,total = integer) {
  if (!Number.isFinite(newValue) || !Number.isFinite(oldValue) || oldValue===newValue) return points;
  if (oldValue===0 || points.every(value=>value===0)) {
    // There is no previous shape to preserve. Spread an integer total exactly across days.
    if (!total) return points.map(()=>newValue);
    const precision=integer ? 1 : 100;
    return points.map((_,i)=>(Math.round(newValue*precision*(i+1)/points.length)-
      Math.round(newValue*precision*i/points.length))/precision);
  }
  const ratio=newValue/oldValue;
  let sum=0;
  return points.map(value=>{
    if (!integer) return Number((value*ratio).toFixed(4));
    const previous=Math.round(sum*ratio);
    sum+=value;
    return Math.round(sum*ratio)-previous;
  });
}

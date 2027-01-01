// Indicative PM-only hourly assessment using revised EEA Air Quality Index bands.
// Official hourly PM measurements only. Meteorology provides context, not an AQI adjustment.
const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
export const names=['Добар','Прифатлив','Умерен','Лош','Многу лош','Исклучително лош'];
export const thresholds={pm10:[15,45,120,195,270],pm25:[5,15,50,90,140]};
export function pmBand(value,fine=false){if(!valid(value))return null;const i=thresholds[fine?'pm25':'pm10'].findIndex(max=>value<=max);return i<0?5:i;}
const H=3600000;
const hour=h=>String(h).padStart(2,'0')+':00';
const localClock=now=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Skopje',dateStyle:'short',timeStyle:'short',hourCycle:'h23'}).format(now).replace(' ','T');
const label=(d,h)=>d.split('-').reverse().join('.')+' · '+hour(h)+'–'+hour(h+1)+' ч.';
const wallTime=(d,h)=>Date.parse(d+'T00:00Z')+h*H;
const fmt=(v,n=1)=>typeof v==='number'&&Number.isFinite(v)?v.toFixed(n).replace('.',','):'—';
const messages=[
 ['Може да ги продолжите вообичаените активности на отворено, според достапните мерења.','Вообичаените активности се соодветни ако се чувствувате добро.'],
 ['Може да ги продолжите вообичаените активности на отворено.','Вообичаените активности се соодветни ако се чувствувате добро.'],
 ['Вообичаените активности на отворено може да продолжат.','Намалете го интензивниот напор на отворено ако имате симптоми.'],
 ['Ако имате кашлица, надразнети очи или грло, намалете го интензивниот напор на отворено.','Размислете за намалување на физичкиот напор на отворено, особено ако имате симптоми.'],
 ['При кашлица, надразнети очи или грло, намалете го интензивниот напор на отворено.','Намалете ги физичките активности на отворено, особено ако имате симптоми.'],
 ['Намалете ги физичките активности на отворено.','Избегнувајте физички активности на отворено.']
];
export function currentHealth(data,now=new Date()){
 const clock=localClock(now),wall=Date.parse(clock+'Z');
 const completed=Object.keys(data||{}).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)).sort().reverse().flatMap(d=>Array.from({length:24},(_,i)=>{const h=23-i;return {d,h,end:wallTime(d,h+1),p:data[d]?.h?.[h]||[],m:data[d]?.m?.[h]||[]}})).filter(r=>r.end<=wall);
 const recent=completed.find(r=>[0,2,3].some(k=>valid(r.p[k]))),weather=completed.find(r=>[0,4,6,7].some(k=>typeof r.m[k]==='number'&&Number.isFinite(r.m[k])));
 const age=recent?(wall-recent.end)/H:null,stale=age===null||age>3;
 const available=recent?[0,2,3].filter(k=>valid(recent.p[k])):[];
 const measures=available.map(k=>({k,station:k===0?'Битола 1':'Битола 2',pollutant:k===3?'PM₂,₅':'PM₁₀',value:recent.p[k],band:pmBand(recent.p[k],k===3)}));
 const worst=measures.reduce((a,b)=>!a||b.band>a.band?b:a,null);
 const band=stale?null:worst?.band??null;
 const metAge=weather?(wall-weather.end)/H:null,metFresh=metAge!==null&&metAge<=3;
 const m=weather?.m||[],canDisperse=valid(m[4])&&valid(m[6]),canInvert=Number.isFinite(m[0])&&Number.isFinite(m[7]),weak=canDisperse&&m[4]<2&&m[6]<200,inversion=canInvert&&m[7]-m[0]>=0.5;
 let metText='Нема доволно свежи моделски метеоролошки податоци за оценка на условите за разредување на загадувањето.';
 if(metFresh){const parts=[];if(Number.isFinite(m[0]))parts.push('температура '+fmt(m[0])+' °C');if(valid(m[4]))parts.push('ветер '+fmt(m[4])+' m/s');if(valid(m[6]))parts.push('висина на мешање '+fmt(m[6],0)+' m');metText=parts.length?'Моделски услови: '+parts.join(', ')+'.':'';metText+=' '+(weak?'Слабиот ветер и нискиот слој на мешање го отежнуваат разредувањето на загадувањето.':canDisperse?'Не се исполнети двата индикативни услови за слабо разредување (ветер под 2 m/s и мешање под 200 m).':'Недостига ветер или висина на мешање за целосна оцена.');if(inversion)metText+=' Можна температурна инверзија.';}
 const weatherCaution=metFresh&&(weak||inversion)?'Поради можност за задржување на загадувањето, проверете ги новите мерења пред подолг престој или вежбање на отворено.':'';
 const general=band===null?'Нема доволно свежи мерења за моментална препорака. Проверете ги најновите официјални податоци пред планирање на активности на отворено.':messages[band][0];
 const sensitive=band===null?'Особено внимателни нека бидат лицата со срцеви или белодробни заболувања. Доколку имате симптоми, намалете го напорот.':messages[band][1];
 return {band,status:band===null?'Нема свежа оцена':names[band],measures,worst,age,stale,partial:available.length<3,interval:recent?label(recent.d,recent.h):null,metInterval:weather?label(weather.d,weather.h):null,metFresh,metText,weatherCaution,general,sensitive};
}

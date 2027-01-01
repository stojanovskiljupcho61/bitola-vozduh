export const labels={
 PM10:'PM₁₀',PM25:'PM₂,₅',temperature_2m:'Температура (2 m)',relative_humidity_2m:'Релативна влажност',precipitation:'Врнежи',surface_pressure:'Притисок',wind_speed_10m:'Брзина на ветер',wind_direction_10m:'Правец на ветер',boundary_layer_height:'Висина на мешање',temperature_120m:'Температура (120 m)'
};
export function seriesState(s){
 if(s.latestStatus==='not_due')return ['neutral','Дневна вредност сè уште не доспеала'];
 if(s.latestStatus==='fresh')return s.missing>0?['warn','Ажурирано; има празнини во архивата']:s.errors?.length?['warn','Ажурирано по повторен обид']:['good','Ажурирано'];
 if(s.latestStatus==='retained')return ['warn','Зачуван последен валиден запис'];
 if(s.errors?.length)return ['bad','Грешка при повлекување'];
 if(s.available===0)return ['warn','Изворот не доставил вредности'];
 return ['warn','Последната вредност не е доставена'];
}
export function cycleState(summary,months,now=Date.now()){
 const age=(now-Date.parse(summary.checkedAt))/60000;
 if(!Number.isFinite(age)||age< -5)return ['bad','Не може да се потврди времето на ажурирање'];
 if(age>150)return ['bad','Ажурирањето е задоцнето повеќе од 150 минути'];
 if(age>90)return ['warn','Ажурирањето доцни повеќе од 90 минути'];
 if(age>60)return ['warn','Се чека следното часовно ажурирање'];
 if(months.some(m=>m.error||m.series?.some(s=>seriesState(s)[0]==='bad')))return ['bad','Забележана е грешка при повлекување'];
 if(months.some(m=>m.series?.some(s=>seriesState(s)[0]==='warn')))return ['warn','Повлекувањето работи; дел од податоците недостигаат'];
 return ['good','Повлекувањето е актуелно'];
}
const text=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e};
const clock=v=>v?new Date(v).toLocaleString('mk-MK',{timeZone:'Europe/Skopje',dateStyle:'short',timeStyle:'short'}):'—';
const interval=(s)=>s.lastAvailable?(s.aggregation==='daily'?s.lastAvailable:s.lastAvailable.replace('T',' ')+' (почеток на час)'):'—';
async function json(name){
 const r=await fetch('../archive/'+name+'?t='+Date.now(),{cache:'no-store'});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r.json();
}
export async function refresh(){
 const status=document.getElementById('sync-state'), details=document.getElementById('sync-detail'), table=document.getElementById('sync-months');
 try{
 const summary=await json('sync-status.json');
 if(!summary.months||!Number.isFinite(Date.parse(summary.checkedAt)))throw Error('Недостапен статус');
 const entries=await Promise.all(Object.keys(summary.months).sort().reverse().map(async month=>{
  if(summary.months[month].overall==='error')return {month,error:true};
  try{const m=await json('status-'+month+'.json');if(!Array.isArray(m.series)||m.checkedAt!==summary.months[month].checkedAt)throw Error('Несовпаѓање во објавата');return m;}catch{return {month,error:true};}
 }));
 const [cls,msg]=cycleState(summary,entries);
 status.className='badge '+cls;status.textContent=msg;
 details.textContent='Последна објавена проверка: '+clock(summary.checkedAt)+' (локално време). Статусот на оваа страница се проверува на 15 минути. Часовната задача се извршува независно од посетите.';
 const sections=entries.map(m=>{
  const section=text('section','','panel monitor-month');
  section.append(text('h3',m.month));
  if(m.error){section.append(text('p','Статусот за месецот не е достапен; ќе се провери повторно.','bad'));return section;}
  const wrapper=text('div','','table-scroll');
  const t=text('table',''); const head=text('thead',''), row=text('tr','');
  for(const h of ['Извор и параметар','Статус','Последен запис','Записи / очекувани','Празнини'])row.append(text('th',h));
  head.append(row);t.append(head);const body=text('tbody','');
  for(const s of m.series){
   const r=text('tr',''), [type,message]=seriesState(s);
   r.append(text('td',[s.source,s.station,labels[s.parameter]||s.parameter,s.aggregation==='daily'?'дневно':'часовно'].filter(Boolean).join(' · ')));
   r.append(text('td',message,'state '+type),text('td',interval(s)),text('td',s.available+' / '+s.expected),text('td',String(s.missing)));
   body.append(r);
  }
  t.append(body);wrapper.append(t);section.append(wrapper);return section;
 });
 table.replaceChildren(...sections);
 }catch{
 status.className='badge bad';status.textContent='Не може да се вчита статусот';
 details.textContent='Претходно прикажаните податоци не се потврда за тековната состојба. Следната проверка е за 15 минути.';
 }
}
if(typeof document!=='undefined'){refresh();setInterval(refresh,15*60*1000);}

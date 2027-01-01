'use client'
import React,{useState,useEffect,useRef} from 'react'
import {Wind,LayoutDashboard,ChartNoAxesCombined,Map,Files,Plus,MapPin,RefreshCw,FileDown,Copy,Check,CalendarDays,Activity,CloudSun,Download,Info} from 'lucide-react'
import {today,add,pretty,date,fmt,alarm,period,previous,analyse,particles,labels,units,note,analysisTitle} from './analysis'
import {Station,Weather,Notice,Meteo,Hourly,Limits,PMChart,Insight,DateBox,Tabs,Health,CurrentHealth} from './views'
import {healthFB} from './health'
import {sourceData,dailyPending} from './sources'
import {MapPanel,Entry} from './sensors'
import {localRecords,localSave,localRemove,asset} from './local'
import Forecast from './forecast'
const nav=['Преглед','Споредба','Мапа','Анализи','Прогноза (бета)']
const modes=['Ден','Недела','Месец']
const icons=[LayoutDashboard,ChartNoAxesCombined,Map,Files,CloudSun]
const rawArchive='https://raw.githubusercontent.com/stojanovskiljupcho61/bitola-vozduh/main/archive/'
const get=async(url,opts)=>{let r=await fetch(url,{signal:AbortSignal.timeout(8000),...opts});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
async function archiveJSON(file){
 const key=Math.floor(Date.now()/60000),url=rawArchive+file+'?v='+key
 for(let i=0;i<2;i++){try{return await get(url,{cache:'no-store'})}catch(e){if(e.message==='HTTP 404')break}}
 return get(asset('archive/'+file),{cache:'no-store'}).catch(()=>null)
}
const mergeCells=(newer,older,n)=>Array.from({length:n},(_,i)=>Number.isFinite(newer?.[i])?newer[i]:Number.isFinite(older?.[i])?older[i]:null)
const mergeDay=(old,v)=>({
 h:Array.from({length:24},(_,i)=>mergeCells(v?.h?.[i],old?.h?.[i],4)),
 d:mergeCells(v?.d,old?.d,4),
 m:Array.from({length:24},(_,i)=>mergeCells(v?.m?.[i],old?.m?.[i],8))
})
const mergeRows=(a,b)=>{const rows={...a};for(const [key,v] of Object.entries(b||{})){if(/^\d{4}-\d\d-\d\d$/.test(key))rows[key]=mergeDay(rows[key],v)}return rows}
function useSeries(months,tick){
 const [sources,set]=useState({}),[sync,setSync]=useState(null)
 useEffect(()=>{
  let stop=false
  archiveJSON('sync-status.json').then(r=>{if(!stop&&r?.schema===1)setSync(r)})
  months.split(',').forEach(async month=>{
   if(!month||month<'2004-01')return
   const apply=fn=>{if(!stop)set(old=>({...old,[month]:fn(old[month]||{})}))}
   apply(o=>({...o,busy:true}))
   const [saved,meta]=await Promise.all([archiveJSON(month+'.json'),archiveJSON('status-'+month+'.json')])
   const validMeta=meta?.schema===1&&meta.month===month&&Array.isArray(meta.series)?meta:null
   apply(o=>({...o,rows:mergeRows(o.rows,saved),meta:validMeta||o.meta}))
   const current=month===today().slice(0,7)
   const stale=!validMeta||Date.now()-Date.parse(validMeta.checkedAt)>150*60000
   let live=null
   // Use the server-updated archive; try the public upstream when the
   // archive is missing or the current-month scheduler has become stale.
   if(!saved||current&&stale)live=await sourceData(month,[true,true,true]).catch(()=>null)
   const pendingDaily=dailyPending(month,today())
   const issue=live?['часовни мерења','дневни средини','метеоролошки податоци'].filter((_,i)=>!live.status[i]&&!(i===1&&pendingDaily)):!saved?['архива']:current&&stale?['часовна синхронизација']:[]
   apply(o=>({...o,rows:mergeRows(mergeRows(o.rows,saved),live?.data),busy:false,at:live?.at||validMeta?.localTime,meta:validMeta||o.meta,issue,storedAt:validMeta?.checkedAt||o.storedAt}))
  })
  return ()=>{stop=true}
 },[months,tick])
 const vals=months.split(',').map(n=>sources[n]),metas=vals.map(v=>v?.meta).filter(Boolean)
 return {data:Object.assign({},...vals.map(x=>x?.rows)),busy:vals.some(v=>!v||v.busy),issue:[...new Set(vals.flatMap(v=>v?.issue||[]))].join(', '),at:vals.at(-1)?.at,storedAt:vals.at(-1)?.storedAt,metas,sync}
}
const statLabels={fresh:'Добиен',retained:'Зачувана претходна вредност',unavailable:'Недостапен',not_due:'Сè уште не доспеан'}
const metNames={temperature_2m:'Температура на 2 m',relative_humidity_2m:'Релативна влажност',precipitation:'Врнежи',surface_pressure:'Воздушен притисок',wind_speed_10m:'Брзина на ветер',wind_direction_10m:'Насока на ветер',boundary_layer_height:'Висина на мешање',temperature_120m:'Температура на 120 m'}
const localTime=value=>value?new Date(value).toLocaleString('mk-MK',{timeZone:'Europe/Skopje'}):'—'
function SyncStatus({meta,sync}){
 const recent=sync?.checkedAt&&Date.now()-Date.parse(sync.checkedAt)<150*60000
 const errors=sync&&Object.entries(sync.months||{}).filter(([,v])=>v.overall==='error')
 const failed=meta?.series?.filter(s=>s.latestStatus==='unavailable'||s.latestStatus==='retained')||[]
 return <article className="card sync-status"><div className="row wrap"><h2>Часовно автоматско ажурирање</h2><span className={'sync-label '+(recent?'':'warning')}>{recent?'Последна проверка: '+localTime(sync.checkedAt):sync?.checkedAt?'Последна проверка: '+localTime(sync.checkedAt)+' · задоцнета':'Сè уште нема потврдено автоматско ажурирање'}</span></div>
 <p>GitHub Actions · секој час, 24/7. Недостапните податоци не се заменуваат со нула; претходно валидните мерења се зачувуваат.</p>
 {errors?.length>0&&<p className="warn">Последниот обид не ја обновил архивата за: {errors.map(([m])=>m).join(', ')}.</p>}
 {meta&&<details><summary>Статус на параметрите · {meta.month} · {localTime(meta.checkedAt)}{failed.length?' · '+failed.length+' недостапни или задржани серии':''}</summary><div className="scroll"><table><thead><tr><th>Извор / параметар</th><th>Интервал</th><th>Последен статус</th><th>Последен достапен запис</th><th>Достапни / очекувани</th><th>Недостигаат</th><th>Обиди</th></tr></thead><tbody>{meta.series.map(s=><tr key={s.id}><td>{s.station?s.station.replace('BITOLA','Битола')+' · '+(s.parameter==='PM25'?'PM₂,₅':'PM₁₀'):metNames[s.parameter]||s.parameter}</td><td>{s.aggregation==='daily'?'Дневен':'Часовен'}</td><td className={s.latestStatus==='unavailable'||s.latestStatus==='retained'?'warn':''}>{statLabels[s.latestStatus]||'Непознат'}</td><td>{s.lastAvailable?.replace('T',' ')||'—'}</td><td>{s.available}/{s.expected}</td><td>{s.missing}</td><td>{s.attempts}</td></tr>)}</tbody></table></div><small>Статусот е од последното автоматско преземање за месецот, а не од секој поединечен датум. Open-Meteo е моделски извор.</small></details>}
 <small><a href={rawArchive+'sync-status.json'} target="_blank" rel="noreferrer">Евиденција на синхронизацијата (JSON)</a></small></article>
}
function Report({a,mode}){
 const [msg,set]=useState(''),[busy,wait]=useState(false),[file,setFile]=useState(null),ref=useRef()
 useEffect(()=>()=>{if(file?.url)URL.revokeObjectURL(file.url)},[file])
 async function save(type){
 wait(true);set('')
 try{const result=await (await import('./export')).download(a,type,mode);setFile(result);set('Извештајот е подготвен.')}catch(e){set(e?.message?.includes('PDF')?e.message:'Извозот не успеа. Обидете се повторно.')}finally{wait(false)}
 }
 async function copy(){
 try{await navigator.clipboard.writeText(ref.current.value);set('Текстот е копиран.')}catch{ref.current.select();set(document.execCommand('copy')?'Текстот е копиран.':'Копирајте го избраниот текст.')}
 }
 return <div className="pair"><article className="card"><div className="row wrap"><h2>{analysisTitle(mode)}</h2><small>{a.range}</small></div><p>{a.result}</p><p>{a.sum} {a.alertText} {a.peak}</p><div className="scroll"><table><thead><tr><th>Станица</th><th>Честички</th><th>Средина<br/>µg/m³</th><th>Макс. час.<br/>µg/m³</th><th>Опфат</th></tr></thead><tbody>{a.stats.map((s,i)=><tr key={i}><td>Битола {Math.floor(i/2)+1}</td><td>{particles[i%2]}</td><td>{fmt(s.avg,2)}</td><td>{fmt(s.max,2)}</td><td>{s.n}/{a.h.length} ч.</td></tr>)}</tbody></table></div>
 <p>{a.detail} {a.weather} {a.inversionText}</p><div className="flex"><button className="primary" disabled={busy} onClick={()=>save('pdf')}><FileDown/>Извези PDF</button><button className="secondary" disabled={busy} onClick={()=>save('docx')}><Download/>Word (.docx)</button></div>{file&&<p className="export-ready" role="status">Документот е подготвен. <a href={file.url} download={file.name}>Преземи {file.type==='pdf'?'PDF':'Word'}</a>{file.type==='pdf'&&<> · <a href={file.url} target="_blank" rel="noreferrer">Отвори PDF</a></>}</p>}</article>
 <article className="card fb"><h2>Објава за Facebook</h2><textarea aria-label="Текст за Facebook" ref={ref} defaultValue={a.fb.replace(/^Воздухот во Битола/,analysisTitle(mode))+'\n\n'+healthFB(a,mode)} key={mode+a.fb+healthFB(a,mode)}/><button className="secondary" onClick={copy}><Copy/>Копирај текст</button></article>
 {msg&&<button className="toast" onClick={()=>set('')} role="status">{msg} ×</button>}</div>
}
function Compare({a,b,mode,data}){
 return <><PMChart key={mode} a={a} other={b} day={mode===0}/><article className="card"><h2>Споредба на средните концентрации</h2><p className="muted">Промената е пресметана во однос на вториот период. Под секоја средина е прикажан бројот на денови со достапни дневни податоци.</p><div className="scroll"><table><thead><tr><th>Станица</th><th>Честички</th><th>{a.range}</th><th>{b.range}</th><th>Разлика (µg/m³)</th><th>Промена</th></tr></thead><tbody>{a.stats.map((s,k)=>{const t=b.stats[k],diff=s.nd&&t.nd?s.avg-t.avg:null;return <tr key={k}><td>Битола {Math.floor(k/2)+1}</td><td>{particles[k%2]}</td><td>{fmt(s.avg,2)}<br/><small>{s.nd}/{a.days.length} д.</small></td><td>{fmt(t.avg,2)}<br/><small>{t.nd}/{b.days.length} д.</small></td><td>{fmt(diff,2)}</td><td>{diff!==null&&t.avg?fmt(100*diff/t.avg,1)+' %':'—'}</td></tr>})}</tbody></table></div></article><Limits data={data} days={[...new Set([...a.days,...b.days])].sort()}/></>
}
export default function Page(){
 const [now,update]=useState(''),[day,pick]=useState(''),[screen,go]=useState(0),[mode,change]=useState(0),[other,second]=useState(''),[entry,show]=useState(false),[records,store]=useState([]),[error,warn]=useState(''),[tick,reload]=useState(0)
 useEffect(()=>{
  let last=today();function check(){const current=today();update(current);if(current!==last){const prior=last;pick(v=>v===prior?current:v);last=current}}
  check();const id=setInterval(()=>{check();reload(x=>x+1)},900000)
  store(localRecords())
  return ()=>clearInterval(id)
 },[])
 const max=now||today(),end=day||(screen===0||screen===2?max:add(max,-1)),periodMode=screen===1||screen===3?mode:0
 const d2=other||previous(end,periodMode)
 const days=period(end,periodMode),days2=period(d2,periodMode)
 const week=period(end,1)
 const all=[...(screen===0?week:days),...(screen===1?days2:[]),...(screen===0?[max,add(max,-1)]:[])]
 const months=[...new Set([...all,...all.map(d=>add(d,-1))].map(x=>x.slice(0,7)).filter(m=>m>='2004-01'))].sort().join(',')
 const {data,busy,issue,at,storedAt,metas,sync}=useSeries(months,tick)
 const a=analyse(data,days),b=analyse(data,days2)
 function navigate(i){go(i);change(0);second('');window.scrollTo(0,0)}
 function newDay(v){pick(v);second('')}
 async function save(obj){
 const r=localSave(obj)
 store(old=>[r,...old].sort((a,b)=>(b.day+b.time).localeCompare(a.day+a.time)));warn('');show(false);pick(r.day);navigate(2)
 }
 async function remove(r){if(!confirm('Да се избрише мерењето за '+r.name+' од '+r.time+' ч.?'))return
 try{localRemove(r.id);store(old=>old.filter(v=>v.id!==r.id))}catch{warn('Бришењето не успеа.')}}
 const open=()=>show(true)
 const meteo=()=>document.getElementById('meteo')?.scrollIntoView({behavior:'smooth'})
 return <><header><div className="shell head"><button className="brand" onClick={()=>{navigate(0);newDay(max)}}><Wind/><span>Воздух <em>Битола</em></span></button>
 <nav>{nav.map((x,i)=>{const Icon=icons[i];return <button key={x} aria-current={screen===i?'page':undefined} onClick={()=>navigate(i)}><Icon/>{x}</button>})}</nav><button className="primary entry" onClick={open}><Plus/>Внеси мерење</button></div></header>
 <main className="shell">
 <section className="hero"><div className="eyebrow"><MapPin/>Битола, Северна Македонија</div><h1>{['Квалитет на воздухот','Споредба на периоди','Мапа на станици','Анализи на квалитетот на воздухот','Прогноза (бета)'][screen]}</h1>
 <div className="flex">{screen!==4&&<DateBox day={end} max={max} onChange={newDay}/>}<button className="reset" disabled={busy} onClick={()=>reload(x=>x+1)} title="Освежи податоци" aria-label="Освежи податоци"><RefreshCw className={busy?'spin':''}/></button></div></section>
 {screen!==4&&!busy&&issue&&<div role="status" className="notice">Нема нова потврда за следните податоци — {issue}. Каде што има записи, се користат последните достапни архивирани податоци. <button className="link" onClick={()=>reload(v=>v+1)}>Обиди се повторно</button></div>}
 {(screen===1||screen===3)&&<div className="card row wrap control"><Tabs options={modes} value={mode} set={v=>{change(v);second('')}}/>{mode>0&&<div><b>{a.range}</b><br/><small>{mode===1?'Седум дена до избраниот датум':'Од почетокот на избраниот месец'}</small></div>}{screen===1&&<div><div className="flex wrap"><strong>Спореди со</strong><DateBox day={d2} max={max} onChange={second}/></div>{mode>0&&<small>{b.range}</small>}</div>}</div>}
 {screen===0&&<>
 <div className="trio"><Station a={a} s={0} status={alarm(data,end,0)}/><Station a={a} s={1} status={alarm(data,end,2)}/><Weather a={a} open={meteo}/></div>
 <CurrentHealth data={data} busy={busy}/>
 <div className="pair"><PMChart a={a}/><Insight a={a} open={()=>navigate(3)}/></div>
 {end!==max&&<Health a={a} mode={0}/>}<Notice/><Meteo a={a}/><Hourly a={a}/>
 <PMChart a={analyse(data,week)} day={false} title="Дневни средини · 7 дена"/><Limits data={data} days={week}/></>}
 {screen===1&&<><Compare data={data} a={a} b={b} mode={mode}/><Notice/></>}
 {screen===2&&<><MapPanel records={records.filter(v=>v.day===end)} a={a} open={open} remove={remove} error={error}/><Notice/></>}
 {screen===3&&<><Report key={mode+a.range} a={a} mode={mode}/><Health a={a} mode={mode}/><Notice/><Meteo a={a}/><Limits data={data} days={days}/></>}
 {screen===4&&<Forecast load={archiveJSON} tick={tick}/>}
 <SyncStatus meta={metas.find(m=>m.month===end.slice(0,7))} sync={sync}/><footer><div className="row wrap"><strong>Извори и методологија</strong><span>{busy?'Се проверуваат изворите…':at?'Проверка на изворите · '+date(at.slice(0,10))+' '+at.slice(-5):'Нема потврда за ажурирање'}</span></div>
 <p><a href="https://air.moepp.gov.mk/Pages/DataOverview" target="_blank">МЖСПП</a> · <a href="https://air.moepp.gov.mk/Pages/StationsDetail/38" target="_blank">Битола 1</a> · <a href="https://air.moepp.gov.mk/Pages/StationsDetail/39" target="_blank">Битола 2</a> · <a href="https://air.moepp.gov.mk/StaticSites/limit_target_values" target="_blank">Гранични вредности</a> · <a href="https://open-meteo.com/" target="_blank">Open-Meteo</a></p>
 <p>{storedAt?'Последно трајно зачувување на податоците: '+new Date(storedAt).toLocaleString('mk-MK',{timeZone:'Europe/Skopje'}):'Архивата се проверува при отворање и на секои 15 минути; последното трајно зачувување не е потврдено.'}</p><p>Дневните средини се преземаат од МЖСПП. Часовните ознаки на порталот се толкуваат како крај на интервалот, во локално време за Битола. При промена на часовникот, повторениот час може да се прикаже еднаш. Податоците се прелиминарни. Цртичката означува недостапен податок. Просеците од делумни серии не се користат за оценување на дневната граница. Податоците се проверуваат при отворање и на секои 15 минути додека страницата е отворена. При недостапен извор може да се прикажат претходно архивирани мерења. Трајната архива се обновува од официјалните извори; моделските метеоролошки податоци се означени одделно.</p></footer></main>
 {entry&&<Entry day={end} close={()=>show(false)} save={save} records={records}/>}</>
}

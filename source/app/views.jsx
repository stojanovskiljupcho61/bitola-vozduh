'use client'
import React,{useState} from 'react'
import {RadioTower,CheckCircle2,CloudSun,Thermometer,Wind,Droplets,CloudRain,Gauge,Layers,Info,TriangleAlert,Table2,ChartSpline,ClipboardList,ChevronDown,FileText,CalendarDays,ChevronLeft,ChevronRight,MapPin,Activity} from 'lucide-react'
import {ResponsiveContainer,AreaChart,Area,CartesianGrid,XAxis,YAxis,Tooltip,ReferenceLine} from 'recharts'
import {fmt,pretty,clock,add,particles,units,labels,note,correlations,inv,poor,intervals,alarm,date,blank,analysisTitle} from './analysis'
import {healthAnalysis,healthTitle,whoUrl,eeaUrl} from './health'
import {currentHealth,names as healthBands} from './current-health.mjs'
const icons=[Thermometer,Droplets,CloudRain,Gauge,Wind,null,Layers]
const colors=['#1675e6','#00a38e']
export function DateBox({day,onChange,max}){
 return <div className="datebox"><button aria-label="Претходен ден" disabled={day<='2004-01-01'} onClick={()=>onChange(add(day,-1))}><ChevronLeft/></button><label><CalendarDays/>{pretty(day)}<input aria-label="Избери датум" type="date" value={day} min="2004-01-01" max={max} onClick={e=>{try{e.target.showPicker()}catch{}}} onChange={e=>{if(e.target.value&&e.target.validity.valid)onChange(e.target.value)}}/></label><button aria-label="Следен ден" disabled={day>=max} onClick={()=>onChange(add(day,1))}><ChevronRight/></button></div>
}
export function Tabs({options,value,set}){
 return <div className="tabs">{options.map((x,i)=><button key={i} aria-pressed={i===value} onClick={()=>set(i)}>{x}</button>)}</div>
}
export function Station({a,s,status}){
 const k=s*2,item=a.stats[k]
 const active=item.avg!=null,isHigh=item.avg>50
 return <article className={'card station s'+s}>
 <div className="row"><div className="flex"><span className="radio"><RadioTower/></span><div><h2>Битола {s+1}</h2><small>{s?'Центар • Стрежево':'Метеоролошка станица'}</small></div></div>
 <span title="Оцена на дневната средина за PM₁₀ во однос на 50 µg/m³" className={'tag '+(active?isHigh?'red':'':'gray')}>{active?isHigh?<TriangleAlert/>:<CheckCircle2/>:null}{!active?item.n?'Делумен ден':'Нема оцена':isHigh?status:'Во граници'}</span></div>
 <div className="values">{[k,k+1].map((j,i)=>{let v=a.stats[j];return <div key={j}><div className="sub">{particles[i]} <small>µg/m³</small></div><b>{fmt(v.avg??v.part,2)}</b></div>})}</div>
 <div className="under"><span>{a.stats.slice(k,k+2).some(v=>v.nd===0&&v.n)?'Просек од достапни часови':'Дневни средини'}</span><span title="Број на достапни часовни мерења за PM₁₀ и PM₂,₅">{item.n}/24 ч. · {a.stats[k+1].n}/24 ч.</span></div>
 </article>
}
export function Weather({a,open}){
 return <article className="card weather"><div className="row"><div className="flex"><CloudSun size={26}/><h2>Метеоролошки услови</h2></div><button className="icon" onClick={open} aria-label="Детални метеоролошки податоци"><Info/></button></div>
 <div className="weatherGrid">{[0,4,1,3,2,6].map(i=>{const Icon=icons[i];return <div key={i}><Icon/><div><small>{i===6?'Мешање':labels[i]}</small><strong>{fmt(a.met[i],[1,3,6].includes(i)?0:1)} <small>{units[i]}</small></strong></div></div>})}</div>
 <div className="under"><span>Open-Meteo • модел</span><button className="link" onClick={open}>Корелации</button></div></article>
}
export function PMChart({a,other,day=true,title,keys=[0,2]}){
 const [pm,setPm]=useState(0),[table,setTable]=useState(false),[station,setStation]=useState(0)
 const compare=!!other
 let lines=compare?[a,other].map(v=>v.range):['Битола 1','Битола 2']
 const vals=v=>day?v.h:v.rows.map(r=>r.d)
 let rows=Array.from({length:Math.max(vals(a).length,other?vals(other).length:0)},(_,i)=>({
  label:day?clock(i):compare?''+(i+1):a.days[i].slice(-2)+'.'+a.days[i].slice(5,7),
  one:vals(a)[i]?.[keys[station]+pm]??null,two:vals(other||a)[i]?.[keys[compare?station:1]+pm]??null
 }))
 const any=rows.some(x=>x.one!=null||x.two!=null)
 return <article className="card chart"><div className="row wrap"><h2>{title||(day?'Часовни концентрации':'Дневни средини')}</h2><div className="flex">{compare&&<Tabs options={['Битола 1','Битола 2']} value={station} set={setStation}/>}<Tabs options={particles} value={pm} set={setPm}/><button title={table?'Прикажи графикон':'Прикажи табела'} className="icon view" onClick={()=>setTable(!table)}>{table?<ChartSpline/>:<Table2/>}</button></div></div>
 <div className="legend">{lines.map((t,i)=><span key={i}><i style={{background:colors[i]}}/>{t}</span>)}<small>µg/m³</small></div>
 {!any?<p className="empty">Нема достапни мерења за {particles[pm]}.</p>:table?<div className="scroll plot"><table><thead><tr><th>{day?'Почеток':compare?'Ден бр.':'Ден'}</th><th>{lines[0]}</th><th>{lines[1]}</th></tr></thead><tbody>{rows.map(x=><tr key={x.label}><td>{x.label}</td><td>{fmt(x.one,2)}</td><td>{fmt(x.two,2)}</td></tr>)}</tbody></table></div>:
 <div className="plot"><ResponsiveContainer width="100%" height="100%" minWidth={0}><AreaChart data={rows} margin={{top:10,bottom:3,left:0,right:16}}>
 <defs>{colors.map((c,i)=><linearGradient id={'shade'+i+day+compare} key={c} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity="0.21"/><stop offset="100%" stopColor={c} stopOpacity="0.015"/></linearGradient>)}</defs>
 <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#dbe4ec"/><XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={12} height={38} minTickGap={15} interval="preserveStartEnd" ticks={day?rows.filter((r,i)=>i%3===0||i===23).map(r=>r.label):undefined}/><YAxis width={38} tickLine={false} axisLine={false} tickMargin={9} domain={[0,'auto']}/>
 <Tooltip labelFormatter={v=>day?v+'–'+clock(parseInt(v)+1):compare?'Ден '+v:v} formatter={(v,n)=>[fmt(v,2)+' µg/m³',n]} contentStyle={{borderRadius:'12px',fontSize:'14px'}}/>
 {!pm&&!day&&<ReferenceLine y={50} ifOverflow="extendDomain" stroke="#d87925" strokeDasharray="6 4"/>}
 {['one','two'].map((id,i)=><Area key={id} name={lines[i]} type="monotone" dataKey={id} stroke={colors[i]} strokeWidth={2.7} fill={'url(#shade'+i+day+compare+')'} dot={{r:2.8,fill:'white',strokeWidth:1.8}} activeDot={{r:5}} isAnimationActive={false}/>)}
 </AreaChart></ResponsiveContainer></div>}
 <small className="caption">{day?'Часот го означува почетокот на мерниот интервал.':(compare?'Деновите се подредени од почетокот на секој период. ':'')+(!pm?'Испрекинатата линија ја означува дневната граница од 50 µg/m³.':'За PM₂,₅ се применува годишна граница.')}</small>
 </article>
}
export function Insight({a,open}){
 return <article className="card insight"><div className="flex"><ClipboardList/><h2>{analysisTitle(0)}</h2></div>
 {a.alertText&&<p className="warning">{a.alertText}</p>}
 <p>{a.sum}</p><p>{a.peak}</p>
 <div className="status"><Wind/><div><b>Слаба дисперзија</b><span>{a.nBad?a.bad+' од '+a.nBad+' ч.':'Нема оцена'}</span></div></div>
 <div className="status"><Layers/><div><b>Можна инверзија</b><span>{a.nInv?a.inversion+' од '+a.nInv+' ч.':'Нема оцена'}</span></div></div>
 <button className="secondary fill" onClick={open}><FileText/>Отвори анализа</button></article>
}
export function Notice(){return <div className="note"><Info/><div><strong>Битола 2 · </strong>{note}</div></div>}
export function Meteo({a}){
 const [station,setS]=useState(0),[pm,setP]=useState(0)
 return <article className="card" id="meteo"><div className="row wrap"><h2>Метеоролошка анализа</h2><div className="flex"><Tabs value={station} set={setS} options={['Битола 1','Битола 2']}/><Tabs value={pm} set={setP} options={particles}/></div></div>
 <p>{a.weather} {a.inversionText}</p>
 {a.days.length===1&&<div className="periods"><div><Wind/>Слаба дисперзија <b>{intervals(a.m,poor)||'—'}</b></div><div><Layers/>Можна инверзија <b>{intervals(a.m,inv)||'—'}</b></div></div>}
 <div className="cor">{correlations(a,station*2+pm).map(({i,r,n})=><div key={i}><small>{labels[i]}</small><b>r = {fmt(r,2)}</b><span>n = {n}</span></div>)}</div>
 <p className="muted">Пирсоновиот коефициент r ја опишува линеарната поврзаност на {particles[pm]} со секој параметар. Потребни се најмалку 6 часовни парови (n) со варијација во двете серии. Корелацијата не докажува причинска врска.</p>
 <details><summary>Како се оценуваат условите?</summary><p>Моделските податоци на Open-Meteo се за една точка во Битола. Слаба дисперзија означуваме при ветер под 2 m/s и висина на граничниот слој под 200 m. Висината на граничниот слој е приближна процена на висината на мешање. Можна приземна инверзија означуваме ако воздухот на 120 m е барем 0,5 °C потопол од оној на 2 m. Ова се работни критериуми. За потврда се потребни вертикални мерења.</p><p>Прикажани се просеци од достапните часови и збир за врнежите. За тековниот ден се користат само изминати часови. Моделските вредности на почетокот на часот се спаруваат со мерењата за тој интервал. За врнежите се користи збирот за соодветниот едночасовен интервал.</p></details>
 </article>
}
export function Hourly({a}){
 return <article className="card"><h2>Часовни податоци</h2><p className="muted">Концентрации во µg/m³ · локално време · „—“ означува недостапен податок.</p><div className="scroll"><table><thead><tr><th>Интервал</th>{[1,2].flatMap(i=>particles.map(p=><th key={i+p}>Битола {i}<br/>{p}</th>))}{labels.map((v,i)=><th key={i}>{v}<br/>{units[i]}</th>)}<th>Услови</th></tr></thead><tbody>{a.h.map((r,i)=><tr key={i}><td>{clock(i)}–{clock(i+1)}</td>{r.map((v,j)=><td key={j}>{fmt(v,2)}</td>)}{labels.map((_,j)=><td key={j}>{fmt(a.m[i][j],[1,5,6].includes(j)?0:1)}</td>)}<td className="warn">{[inv(a.m[i])?'Можна инверзија':'',poor(a.m[i])?'Слаба дисперзија':''].filter(Boolean).join(' · ')||'—'}</td></tr>)}</tbody></table></div></article>
}
export function Limits({data,days}){
 return <article className="card"><h2>Дневни средини и надминувања</h2><p className="muted">За PM₁₀ дневната граница е 50 µg/m³. За PM₂,₅ годишната граница е 25 µg/m³ и не се применува на поединечни денови.</p><div className="scroll"><table><thead><tr><th>Датум</th>{[1,2].flatMap(s=>[...particles,'Оцена за PM₁₀'].map(t=><th key={t+s}>Битола {s} · {t}</th>))}</tr></thead><tbody>{days.map(d=><tr key={d}><td>{date(d)}</td>{[0,2].map(k=><React.Fragment key={k}><td>{fmt(data[d]?.d[k],2)}</td><td>{fmt(data[d]?.d[k+1],2)}</td><td className={data[d]?.d[k]>50?'warning':''}>{alarm(data,d,k)}</td></React.Fragment>)}</tr>)}</tbody></table></div>
 <p className="muted">* Две последователни дневни средини на иста станица над 100 µg/m³ за информирање или над 150 µg/m³ за алармирање го исполнуваат бројчениот услов. Потребна е и прогноза за стабилна временска состојба. Проверете ги <a href="https://air.moepp.gov.mk/Pages/Announcements" target="_blank" rel="noreferrer">официјалните известувања на МЖСПП</a>.</p></article>
}

export function Health({a,mode=0}){
 const v=healthAnalysis(a,mode)
 const period=['Дневна','Неделна','Месечна'][mode]||'Периодична'
 return <article className="card health" id="health">
  <div className="row wrap"><div className="flex"><Activity aria-hidden="true"/><h2>{healthTitle}</h2></div><small>{period} оцена · {a.range}</small></div>
  <p>{v.summary}</p>
  <div className="scroll"><table><thead><tr><th>Мерна станица</th><th>Честички</th><th>Средина<br/>µg/m³</th><th>СЗО 24 ч.<br/>µg/m³</th><th>Дена над насоката<br/>од достапните</th>{mode>0&&<th>Најдолга низа<br/>дена</th>}<th>Опфат<br/>дена</th></tr></thead><tbody>{v.series.map(s=><tr key={s.k}><td>{s.station}</td><td>{s.pollutant}</td><td>{fmt(s.avg,2)}</td><td>{s.guide}</td><td className={s.above?'warning':''}>{s.nd?s.above+'/'+s.nd:'—'}</td>{mode>0&&<td>{s.nd?s.longest:'—'}</td>}<td>{s.nd}/{a.days.length}</td></tr>)}</tbody></table></div>
  <p className="muted">{v.coverage}</p>
  {mode>0&&<div className="health-peaks">{v.series.filter(s=>s.nd).map(s=><span key={s.k}>{s.station} · {s.pollutant}: највисока дневна средина <b>{fmt(s.max,2)} µg/m³</b> ({s.maxDate})</span>)}</div>}
  <p>{v.peakText}</p>
  <div className="health-note"><b>Здравствен ризик и препораки</b><p>{v.context}</p><p>{v.advice}</p></div>
  <p className="muted">{v.guidance}</p>
  <p className="muted">{v.limit}</p>
  <p className="muted">Извори: <a href={whoUrl} target="_blank" rel="noreferrer">СЗО (насоки 2021)</a> · <a href={eeaUrl} target="_blank" rel="noreferrer">ЕЕА (здравствени препораки)</a></p>
 </article>
}

export function CurrentHealth({data,busy}){
 const v=currentHealth(data);
 return <article className="card health current-health" id="health">
  <div className="row wrap"><div className="flex"><Activity aria-hidden="true"/><h2>Моментална здравствена препорака</h2></div><span className={'health-band band-'+(v.band??'unknown')}>{v.status}</span></div>
  <small>{busy&&!v.interval?'Се проверуваат мерењата…':v.interval?'Последен достапен мерен интервал: '+v.interval:'Нема достапен мерен интервал.'}{v.stale&&v.interval?' · застарени податоци':''}</small>
  {v.measures.length>0&&<div className="health-reading-grid">{v.measures.map(s=><div key={s.k} className="health-reading"><small>{s.station} · {s.pollutant}</small><strong>{fmt(s.value,1)} <small>µg/m³</small></strong><span className={'health-band band-'+s.band}>{healthBands[s.band]}</span></div>)}</div>}
  {v.worst&&!v.stale&&<p className="muted">Најнеповолна категорија според достапните часовни мерења: <b>{v.worst.station} · {v.worst.pollutant}</b>. {v.partial?'Нецелосни мерења за истиот час.':'Сите три достапни мерни серии за истиот час.'}</p>}
  <div className="health-advice-grid"><div className="health-advice"><b>За сите граѓани</b><p>{v.general}</p></div><div className="health-advice sensitive"><b>За чувствителни групи</b><p>{v.sensitive}</p><small>Деца и возрасни со респираторни проблеми, лица со срцеви заболувања; постарите лица нека бидат внимателни.</small></div></div>
  <div className="health-weather"><b>Метеоролошки услови</b>{v.metInterval&&v.metFresh&&<small> · {v.metInterval} (Open-Meteo)</small>}<p>{v.metText}{v.weatherCaution?' '+v.weatherCaution:''}</p></div>
  <p className="muted">Индикативна часовна оцена според <a href={eeaUrl} target="_blank" rel="noreferrer">категориите на ЕЕА</a> за PM₁₀ и PM₂,₅, не целосен AQI, законска оцена или индивидуална медицинска препорака. Други загадувачи не се вклучени; ниска категорија не гарантира отсуство на ризик. Метеорологијата помага при интерпретација, но не ја менува категоријата. Станиците не го претставуваат целиот град. Оцената се обновува со секое освежување на архивата, независно од избраниот датум.</p>
 </article>
}

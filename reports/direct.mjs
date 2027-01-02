const modes={'Ден':'daily','Недела':'weekly','Месец':'monthly'};
const endpoint=new URL('./manifest.json',import.meta.url);
let manifest=null;
const ready=()=>fetch(endpoint+'?v='+Math.floor(Date.now()/60000),{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(x=>{manifest=x.files||{};update()}).catch(()=>{});
const selected=()=>{
 const day=document.querySelector('input[aria-label="Избери датум"]')?.value;
 const mode=modes[document.querySelector('.tabs button[aria-pressed="true"]')?.textContent.trim()];
 return /^\d{4}-\d{2}-\d{2}$/.test(day||'')&&mode?{day,mode}:null;
};
function button(name){return [...document.querySelectorAll('button')].find(b=>b.textContent.trim()===name)}
function urlFor(sel,ext){return new URL(sel.day+'/'+sel.mode+'.'+ext,endpoint).href}
function update(){
 const pdf=button('Извези PDF'),word=button('Word (.docx)'),sel=selected(),old=document.getElementById('direct-downloads');
 if(!pdf||!word||!sel){old?.remove();return}
 const entry=manifest?.[sel.day]?.[sel.mode],key=sel.day+'|'+sel.mode+'|'+(entry?.updatedAt||'pending');
 if(old?.dataset.key===key)return;
 old?.remove();
 const block=document.createElement('div');block.id='direct-downloads';block.dataset.key=key;block.style.marginTop='10px';block.style.fontSize='14px';
 if(entry){
  const label=document.createElement('p');label.textContent='Директни датотеки (HTTPS) · '+entry.range+' · '+new Date(entry.updatedAt).toLocaleString('mk-MK',{timeZone:'Europe/Skopje'});block.append(label);
  for(const [ext,title] of [['pdf','Отвори / преземи PDF'],['docx','Преземи Word']]){
   const a=document.createElement('a');a.href=urlFor(sel,ext);a.textContent=title;a.style.cssText='display:inline-block;border:1px solid #c9d7e0;border-radius:8px;padding:8px 12px;margin-right:8px;margin-bottom:6px;font-weight:600;color:#14636e';block.append(a)
  }
 }else{
  const label=document.createElement('small');label.textContent='Директната датотека за овој период се подготвува. Ако сте во Facebook и преземањето не работи, изберете „Отвори во надворешен прелистувач“.';block.append(label)
 }
 pdf.parentElement.after(block);
}
document.addEventListener('click',e=>{
 const b=e.target.closest?.('button');if(!b)return;
 const ext=b.textContent.trim()==='Извези PDF'?'pdf':b.textContent.trim()==='Word (.docx)'?'docx':null;
 const sel=selected();if(!ext||!sel||!manifest?.[sel.day]?.[sel.mode])return;
 e.preventDefault();e.stopImmediatePropagation();location.assign(urlFor(sel,ext));
},true);
let scheduled=false;new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;update()})}).observe(document.getElementById('root'),{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed','value']});
ready();setInterval(ready,15*60*1000);

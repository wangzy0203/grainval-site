'use strict';
(()=>{
 const one=s=>document.querySelector(s),many=s=>Array.from(document.querySelectorAll(s));
 if(location.protocol==='file:')for(const a of many('a[href]')){
  if(a.protocol==='file:'&&a.pathname.endsWith('/'))a.pathname+='index.html';
 }
 if(!one('#story')){
  const menu=one('#menu'),nav=one('#nav');
  menu.hidden=false;
  const toggle=open=>{
   menu.setAttribute('aria-expanded',open);
   menu.setAttribute('aria-label',open?'Close menu':'Open menu');
   nav.classList.toggle('open',open)
  };
  menu.onclick=()=>toggle(!nav.classList.contains('open'));
  document.addEventListener('click',event=>{if(!menu.contains(event.target))toggle(false)});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav.classList.contains('open')){toggle(false);menu.focus()}});
 }
 const qcQuote=one('.qc-quote[href="#inquiry"]');
 if(qcQuote)qcQuote.addEventListener('click',event=>{
  const target=one('#prepared:not([hidden])')||one('#inquiry');
  if(!target)return;
  event.preventDefault();
  target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});
  if(target.id==='inquiry')one('#selection')?.focus({preventScroll:true});
  else target.focus({preventScroll:true});
 });
})();

(()=>{
 const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
 const params=new URLSearchParams(location.search);
 if(q('#filters')){
  const scenarios=all('.scenarios button'),crops=all('.cropfilters button');
  const param=(items,key)=>items.find(b=>b.value===params.get(key)||b.textContent.toLowerCase()===params.get(key)?.toLowerCase())?.value||'';
  let scenario=param(scenarios,'scenario'),crop=param(crops,'crop');
  function filter(update){
   for(const b of scenarios)b.setAttribute('aria-pressed',b.value===scenario);
   for(const b of crops)b.setAttribute('aria-pressed',b.value===crop);
   for(const el of all('[data-scenario]'))el.hidden=!!(scenario&&scenario!==el.dataset.scenario||crop&&!el.dataset.crops.includes(crop));
   for(const section of all('.filtered'))section.hidden=!section.querySelector('[data-scenario]:not([hidden])');
   q('#empty').hidden=!!q('[data-scenario]:not([hidden])');
   q('#clear').hidden=!scenario&&!crop;
   if(update&&location.protocol!=='file:'){
    const url=new URL(location.href);
    for(const [key,val] of Object.entries({scenario,crop:crop&&crops[Number(crop)].textContent})){
     if(val)url.searchParams.set(key,val);else url.searchParams.delete(key);
    }
    url.hash='';
    history.replaceState(null,'',url);
   }
  }
  scenarios.forEach(b=>b.onclick=()=>{scenario=b.value;filter(true)});
  crops.forEach(b=>b.onclick=()=>{crop=b.value;filter(true)});
  q('#clear').onclick=()=>{scenario=crop='';filter(true);scenarios[0].focus({preventScroll:true})};
  filter(false);
 }
 const thumbs=all('.thumbs button');
 for(const button of thumbs)button.onclick=()=>{
  const photo=q('#mainimage');
  photo.width=button.dataset.width;
  photo.height=button.dataset.height;
  if(button.dataset.alt)photo.alt=button.dataset.alt;
  photo.src=button.dataset.img;
  for(const item of thumbs)item.setAttribute('aria-pressed',button===item);
 };
 const form=q('#inquiry');
 if(!form)return;
 const value=k=>(params.get(k)||'').trim().slice(0,220);
 const crop=q('#crop'),raw=value('crop'),out=value('output');
 q('#selection').value=['model','solution','topic'].map(value).filter(Boolean).join(' · ');
 if(raw){
  const match=Array.from(crop.options).find(o=>o.value&&o.value.toLowerCase()===raw.toLowerCase());
  const known=/^pulses|lentil/i.test(raw)?'Pulses / Lentils':/sunflower|pumpkin/i.test(raw)?'Sunflower / Pumpkin Seeds':'Other / Multiple';
  crop.value=match?.value||known;
  if(!match&&known==='Other / Multiple')q('#notes').value='Raw crop · '+raw;
 }
 if(out)q('#notes').value=[q('#notes').value,'Input & Output · '+out].filter(Boolean).join('\n');
 const preview=q('#prepared'),text=q('pre'),copy=q('#copy');
 function show(ready){
  form.hidden=ready;preview.hidden=!ready;
  (ready?preview:q('#selection')).focus({preventScroll:true});
  form.parentElement.scrollIntoView({block:'start'});
 }
 form.onsubmit=event=>{
  event.preventDefault();
  const valid=q('#name').value.trim()||q('#reply').value.trim();
  q('#invalid').hidden=!!valid;
  if(!valid){q('#name').focus();return}
  const rows=all('#inquiry label').map(label=>{
   const v=label.querySelector('input,select,textarea').value.trim();
   return v?label.firstChild.textContent+' · '+v:'';
  }).filter(Boolean);
  text.textContent=rows.join('\n');
  const subject=['GRAINVAL','Inquiry',q('#selection').value.trim()].filter(Boolean).join(' · ');
  q('#email').href='mailto:sales@grainval.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(rows.join('\r\n'));
  q('#whatsapp').href='https://wa.me/8617503996333?text='+encodeURIComponent(text.textContent);
  copy.textContent='Copy summary';
  show(true)
 };
 form.oninput=()=>{q('#invalid').hidden=true};
 q('#modify').onclick=()=>show(false);
 copy.setAttribute('aria-live','polite');
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(text.textContent)}
  catch{
   const range=document.createRange(),sel=getSelection();range.selectNodeContents(text);
   sel.removeAllRanges();sel.addRange(range);
   if(!document.execCommand('copy'))return;
   sel.removeAllRanges()
  }
  copy.textContent='Copied'
 };
})();

'use strict';
(()=>{
 const one=s=>document.querySelector(s),many=s=>Array.from(document.querySelectorAll(s));
 if(location.protocol==='file:')for(const a of many('a[href]')){
  if(a.protocol==='file:'&&a.pathname.endsWith('/'))a.pathname+='index.html';
 }
 if(!one('#story')){
  const menu=one('#menu'),nav=one('#nav');
  if(menu&&nav){
   menu.hidden=false;
   const toggle=open=>{
    menu.setAttribute('aria-expanded',open);
    menu.setAttribute('aria-label',open?(menu.dataset.closeLabel||'Close menu'):(menu.dataset.openLabel||'Open menu'));
    nav.classList.toggle('open',open)
   };
   menu.onclick=()=>toggle(!nav.classList.contains('open'));
   document.addEventListener('click',event=>{if(!menu.contains(event.target))toggle(false)});
   document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav.classList.contains('open')){toggle(false);menu.focus()}});
  }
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
  const match=Array.from(crop.options).find(o=>(o.value&&o.value.toLowerCase()===raw.toLowerCase())||(o.dataset.crop&&o.dataset.crop.toLowerCase()===raw.toLowerCase()));
  const fallbackKey=/^pulses|lentil/i.test(raw)?'Pulses / Lentils':/sunflower|pumpkin/i.test(raw)?'Sunflower / Pumpkin Seeds':'Other / Multiple';
  const fallbackOpt=Array.from(crop.options).find(o=>o.value===fallbackKey||o.dataset.crop===fallbackKey);
  crop.value=match?.value||fallbackOpt?.value||'';
  if(!match&&fallbackKey==='Other / Multiple')q('#notes').value='Raw crop · '+raw;
 }
 if(out)q('#notes').value=[q('#notes').value,'Input & Output · '+out].filter(Boolean).join('\n');

 const preview=q('#prepared'),text=q('#prepared pre'),copy=q('#copy');
 const invalid=q('#invalid'),statusBox=q('#inquiry-status'),heading=q('#prepared h2');
 const submitBtn=form.querySelector('button[type="submit"], button:not([type])');
 const defaultBtnHTML=submitBtn?submitBtn.innerHTML:'';
 const lang=(document.documentElement.lang||'en').toLowerCase();

 function show(ready){
  form.hidden=ready;preview.hidden=!ready;
  (ready?preview:q('#selection')).focus({preventScroll:true});
  form.parentElement.scrollIntoView({block:'start'});
 }

 function buildFallbackLinks(rows,summary){
  text.textContent=summary;
  const subject=[form.dataset.subjectPrefix||'GRAINVAL · Inquiry',q('#selection').value.trim()].filter(Boolean).join(' · ');
  q('#email').href='mailto:sales@grainval.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(rows.join('\r\n'));
  q('#whatsapp').href='https://wa.me/8617503996333?text='+encodeURIComponent(summary);
  copy.textContent=copy.dataset.copy||'Copy summary';
 }

 function showFallback(rows,summary,reasonText){
  buildFallbackLinks(rows,summary);
  if(heading)heading.textContent=preview.dataset.fallbackHeading||heading.textContent;
  if(statusBox){
   statusBox.className='inquiry-status is-fallback';
   statusBox.textContent=reasonText||preview.dataset.fallbackMsg||'Direct submission is unavailable right now. Use Email, WhatsApp, or Copy summary below.';
   statusBox.hidden=false;
  }
  show(true);
 }

 form.onsubmit=async event=>{
  event.preventDefault();
  const replyVal=(q('#reply')?.value||'').trim();
  if(replyVal.length<3){
   invalid.textContent=invalid.dataset.defaultMsg||invalid.textContent;
   invalid.hidden=false;
   q('#reply').focus();
   return;
  }
  invalid.hidden=true;
  const rows=all('#inquiry label:not(.hp-field)').map(label=>{
   const ctrl=label.querySelector('input,select,textarea');
   const v=ctrl?ctrl.value.trim():'';
   return v?label.firstChild.textContent+' · '+v:'';
  }).filter(Boolean);
  const summary=rows.join('\n');

  if(location.protocol!=='http:'&&location.protocol!=='https:'){
   showFallback(rows,summary);
   return;
  }

  const payload={
   lang,
   page_url:location.origin+location.pathname,
   selection:(q('#selection')?.value||'').trim(),
   crop:(q('#crop')?.value||'').trim(),
   capacity:(q('#capacity')?.value||'').trim(),
   power:(q('#power')?.value||'').trim(),
   destination:(q('#destination')?.value||'').trim(),
   name:(q('#name')?.value||'').trim(),
   reply:replyVal,
   notes:(q('#notes')?.value||'').trim(),
   website_hp:(q('#website_hp')?.value||'').trim()
  };

  if(submitBtn){
   submitBtn.disabled=true;
   submitBtn.textContent=form.dataset.sendingLabel||'Sending inquiry...';
  }
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),12000);
  try{
   const resp=await fetch('/api/inquiry.php',{
    method:'POST',
    headers:{'Content-Type':'application/json','Accept':'application/json'},
    body:JSON.stringify(payload),
    signal:ctrl.signal
   });
   let data=null;
   try{data=await resp.json();}catch{}
   if(resp.ok&&data&&data.ok){
    buildFallbackLinks(rows,summary);
    if(heading)heading.textContent=preview.dataset.successHeading||'Inquiry received';
    if(statusBox){
     const tpl=preview.dataset.successMsg||'Your inquiry has been recorded under reference {id}.';
     statusBox.className='inquiry-status is-success';
     statusBox.textContent=data.id?tpl.replace('{id}',data.id):(data.message||tpl);
     statusBox.hidden=false;
    }
    if(typeof window.gvTrack==='function'){
     window.gvTrack('form_submit',{form_id:'inquiry',crop_selected:payload.crop||'unspecified'});
     window.gvTrack('generate_lead',{form_id:'inquiry',crop_selected:payload.crop||'unspecified'});
    }
    show(true);
   }else if(resp.status===422||resp.status===429){
    invalid.textContent=(data&&data.message)||(resp.status===429?(form.dataset.rateLimitMsg||'Too many submissions. Please wait 15 minutes.'):invalid.dataset.defaultMsg);
    invalid.hidden=false;
    q('#reply').focus();
   }else{
    showFallback(rows,summary);
   }
  }catch{
   showFallback(rows,summary);
  }finally{
   clearTimeout(timer);
   if(submitBtn){
    submitBtn.disabled=false;
    submitBtn.innerHTML=defaultBtnHTML;
   }
  }
 };

 form.oninput=()=>{invalid.hidden=true};
 q('#modify').onclick=()=>{if(statusBox)statusBox.hidden=true;show(false)};
 copy.setAttribute('aria-live','polite');
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(text.textContent)}
  catch{
   const range=document.createRange(),sel=getSelection();range.selectNodeContents(text);
   sel.removeAllRanges();sel.addRange(range);
   if(!document.execCommand('copy'))return;
   sel.removeAllRanges()
  }
  copy.textContent=copy.dataset.copied||'Copied'
 };
})();

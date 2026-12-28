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
 for(const link of many('a[href="#inquiry"]'))link.addEventListener('click',event=>{
  const target=one('#prepared:not([hidden])')||one('#inquiry');
  if(!target)return;
  event.preventDefault();
  target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});
  if(target.id==='inquiry')one('#name')?.focus({preventScroll:true});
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

 const fields=form.elements;
 const email=fields.email,phone=fields.whatsapp;
 const hint=q('#contact-hint'),defaultHint=hint.textContent;
 const preview=q('#prepared'),invalid=q('#invalid'),statusBox=q('#inquiry-status');
 const submitBtn=form.querySelector('[type="submit"]'),label=submitBtn.querySelector('span');
 const defaultLabel=label.textContent;
 const copy=q('#copy'),text=q('#prepared pre');
 const online=/^https?:$/.test(location.protocol);

 // Page context is never copied into the buyer's message or analytics.
 function inferProduct(){
  for(const key of ['model','product','solution','topic']){
   const value=params.get(key)?.trim();
   if(value&&!/[\x00-\x1f\x7f]/.test(value))return value.slice(0,160);
  }
  if(document.referrer&&online){
   const ref=new URL(document.referrer);
   if(ref.origin===location.origin)return ref.pathname.match(/\/products\/(gv-[a-z0-9-]+)\/?$/i)?.[1].toUpperCase()||'';
  }
  return '';
 }
 fields.page_url.value=online?location.origin+location.pathname:q('link[rel="canonical"]').href;
 fields.page_lang.value=document.documentElement.lang||'en';
 fields.inferred_product.value=inferProduct();
 fields.form_loaded_at.value=Date.now();

 function show(ready){
  form.hidden=ready;preview.hidden=!ready;
  (ready?preview:fields.namedItem('name')).focus({preventScroll:true});
  form.parentElement.scrollIntoView({block:'start'});
 }

 function showResult(ok,id){
  const heading=q('#prepared h2');
  heading.hidden=ok&&!preview.dataset.successHeading;
  heading.textContent=(ok?preview.dataset.successHeading:preview.dataset.fallbackHeading)||'';
  statusBox.className='inquiry-status '+(ok?'is-success':'is-fallback');
  statusBox.textContent=ok?preview.dataset.successMsg.replace('{id}',id):preview.dataset.fallbackMsg;
  statusBox.hidden=false;
  const mail=q('#fallback-email'),wa=q('#fallback-whatsapp');
  for(const el of [text,copy,mail,wa])el.hidden=ok;
  if(ok){
   text.textContent='';
   mail.removeAttribute('href');
   wa.removeAttribute('href');
  }else{
   const rows=all('#inquiry label:not(.hp-field)').map(item=>{
    const value=item.querySelector('input,textarea').value.trim();
    return value?item.firstChild.textContent+' · '+value:'';
   }).filter(Boolean);
   text.textContent=rows.join('\n');
   const subject=[form.dataset.subjectPrefix,fields.inferred_product.value].filter(Boolean).join(' · ');
   mail.href='mailto:sales@grainval.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(rows.join('\r\n'));
   wa.href='https://wa.me/8617503996333?text='+encodeURIComponent(text.textContent);
   copy.textContent=copy.dataset.copy;
  }
  show(true);
 }

 function contactError(badEmail,badPhone){
  hint.textContent=hint.dataset.error;
  hint.classList.add('error');
  if(badEmail)email.setAttribute('aria-invalid','true');
  if(badPhone)phone.setAttribute('aria-invalid','true');
  (badEmail?email:phone).focus();
 }

 form.oninput=()=>{
  invalid.hidden=true;
  hint.textContent=defaultHint;
  hint.classList.remove('error');
  for(const field of [email,phone])field.removeAttribute('aria-invalid');
 };

 form.onsubmit=async event=>{
  event.preventDefault();
  if(submitBtn.disabled)return;
  invalid.hidden=true;
  const address=email.value.trim(),number=phone.value.replace(/[\u00a0\u202f]/g,' ').trim();
  const missing=!address&&!number;
  const badEmail=missing||!!address&&(
   !email.validity.valid||!/^.{1,64}@[^@]+\.[a-z][a-z0-9-]*$/i.test(address)||/^\.|\.\.|\.@/.test(address)
  );
  const badPhone=missing||!!number&&(!/^\+?[0-9 ().\/-]+$/.test(number)||number.replace(/\D/g,'').length<6);
  if(badEmail||badPhone){
   contactError(badEmail,badPhone);
   return;
  }
  if(!online){
   showResult(false);
   return;
  }
  const payload=Object.fromEntries(new FormData(form));
  submitBtn.disabled=true;
  label.textContent=form.dataset.sendingLabel;
  let trackLead=false;
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),12000);
  try{
   const resp=await fetch(form.action,{
    method:'POST',
    headers:{'Content-Type':'application/json','Accept':'application/json'},
    body:JSON.stringify(payload),
    signal:ctrl.signal
   });
   const data=await resp.json().catch(()=>null);
   const fast=resp.status===422&&(data?.code==='fast_submit'||data?.message===form.dataset.retryMsg);
   if(resp.status===200&&data?.ok===true){
    showResult(true,data.id);
    trackLead=!payload.website_hp;
   }else if(resp.status===429||fast){
    invalid.textContent=resp.status===429?form.dataset.rateLimitMsg:form.dataset.retryMsg;
    invalid.lang='en';
    invalid.hidden=false;
    invalid.focus({preventScroll:true});
    invalid.scrollIntoView({block:'center'});
    if(resp.status===422&&Number.isSafeInteger(data.server_time_ms)){
     // Restore a missing or future timestamp without resetting an ordinary retry.
     const loaded=fields.form_loaded_at.value;
     if(!/^[1-9]\d{12}$/.test(loaded)||Number(loaded)>data.server_time_ms){
      fields.form_loaded_at.value=data.server_time_ms;
     }
    }
   }else if(resp.status===422){
    contactError(!!address,!!number);
   }else{
    showResult(false);
   }
  }catch{
   showResult(false);
  }finally{
   clearTimeout(timer);
   submitBtn.disabled=false;
   label.textContent=defaultLabel;
  }
  if(trackLead&&typeof window.gvTrack==='function'){
   window.gvTrack('form_submit',{form_id:'inquiry'});
   window.gvTrack('generate_lead',{form_id:'inquiry'});
  }
 };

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
  copy.textContent=copy.dataset.copied||'Copied'
 };
})();

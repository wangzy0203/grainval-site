(()=>{
 const story=$('#story'),machine=$('#machine'),canvas=$('#gl'),intro=$('#intro'),process=$('#process'),tools=$('#tools'),detail=$('#detail'),nodes=$('#nodes');
 const stages=[
 ['Intake & Destoning','Removes light impurities and heavy stones before paddy enters the husker.',[968,556,75],[962,607,25,-.137,.22,256]],
 ['Rubber-Roll Husking','Differential elastic rolls remove paddy husks with lower breakage than conventional iron-roll mills.',[649,658,133],[674,662,27,.146,.17,191]],
 ['Paddy Separation','Gravity paddy separator returns unhusked grains automatically to the husker for consistent brown-rice feed.',[431,416,111],[444,405,35,-.14,.49,341]],
 ['Jet-Air Whitening','High-pressure airflow cools the milling chamber, discharges fine bran cleanly, and improves head-rice finish.',[369,803,185],[388,821,118,.139,.12,320]]
 ];
 const references=[
  [475,1048,'GV-RM15T intake hopper and destoning unit'],
  [366,790,'GV-RM15T rubber-roll husker and controls'],
  [554,456,'GV-RM15T gravity paddy separator'],
  [627,805,'GV-RM15T jet-air rice whitener']
 ];
 const menu=$('#menu'),mobile=matchMedia('(max-width:759px)');
 $('#hero').classList.add('interactive');
 $('#explore').hidden=menu.hidden=false;
 function toggle(v){$('#nav').classList.toggle('open',v);menu.setAttribute('aria-expanded',v);menu.setAttribute('aria-label',v?'Close menu':'Open menu')}
 menu.onclick=()=>toggle(!$('#nav').classList.contains('open'));
 document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
 let render=null,fall=false,p=0,hover=-1,index=-1,mode=0,playing=!reduced.matches,section=0,time=0,cut=0,heat=[0,0,0,0],cam=null;
 let yaw=0,shift=0,start,tap,returnTo,reframe,pending=0,last=0,prior='';
 const startView=[811,545,0,.127,.115,1380],clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
 const getP=()=>clamp(scrollY/story.offsetHeight);
 const request=()=>{if(!pending)pending=requestAnimationFrame(frame)};
 const samplesRow=all('#grain button'),play=$('#play'),reset=$('#reset');
 function syncPlay(){
  play.textContent=playing?'Pause':'Play';
  play.hidden=mode!==1||!reduced.matches
 }
 function rotate(x=0,y=0){
  yaw=x;shift=y;
  reset.hidden=fall||Math.max(Math.abs(yaw),Math.abs(shift))<=.015;
  request()
 }
 const scrollToStage=i=>{
  hover=-1;window.scrollTo({top:Math.ceil(story.offsetHeight*[.36,.55,.74,1][i]),behavior:reduced.matches?'instant':'smooth'})
 }
 $('#explore').onclick=()=>{keyboardStep=0;scrollToStage(0);request()};
 let keyboardStep=-1;
 for(let i=0;i<4;i++){
  for(let target of [$('#steps'),nodes]){
   const button=document.createElement('button');
   if(target===nodes){button.textContent='0'+(i+1);button.setAttribute('aria-label','Stage 0'+(i+1))}
   else button.innerHTML='<small>0'+(i+1)+'</small>'+stages[i][0]+icon('plus');
   button.onclick=()=>inspect(i,button);
   button.onpointerenter=e=>{if(e.pointerType==='mouse'){hover=i;request()}};
   button.onpointerleave=()=>{hover=-1;request()};
   button.onfocus=()=>{if(button.matches(':focus-visible')){hover=i;request()}};
   button.onblur=()=>{hover=-1;request()};
   target.append(button)
  }
 }
 const steps=all('#steps button'),pins=all('#nodes button');
 samplesRow.forEach((el,i)=>el.onclick=()=>{hover=-1;scrollToStage([0,1,3][i])});
 reset.onclick=()=>{rotate();focus(canvas)};
 play.onclick=()=>{playing=!playing;syncPlay();request()};
 function isolate(v){
  for(let el of all('header,main>section:not(#hero),footer'))el.inert=v;
  document.documentElement.classList.toggle('lock',v);
  detail.hidden=!v;if(v)story.setAttribute('aria-modal','true');else story.removeAttribute('aria-modal');
  if(v){story.setAttribute('role','dialog');story.setAttribute('aria-labelledby','title')}
  else{story.removeAttribute('role');story.removeAttribute('aria-labelledby')}
 }
 function inspect(i,el){
  if(index<0){
   returnTo={el,y:scrollY,p};
   reframe?.cancel();story.classList.remove('returning');
   isolate(true);intro.inert=process.inert=true;nodes.hidden=true;
   machine.style.removeProperty('top');machine.style.removeProperty('height');tools.style.removeProperty('bottom')
  }
  index=i;hover=-1;$('#title').textContent=stages[i][0];$('#description').textContent=stages[i][1];$('#index').textContent='Stage 0'+(i+1);
  mode=fall?2:1;section=i+1;time=0;playing=!reduced.matches;
  story.classList.toggle('section',!fall);story.classList.toggle('photo',fall);
  const reference=$('#reference');
  reference.hidden=!fall;
  if(fall){
   [reference.width,reference.height,reference.alt]=references[i];
   reference.src=img('stage'+section)
  }
  $('#disclosure').textContent=fall?'3D preview unavailable in this browser. Showing reference photo.':'Internal view is a schematic illustration, not a CAD drawing.';
  canvas.tabIndex=fall?-1:0;syncPlay();rotate();if(el)focus($('#back'))
 }
 function leave(){
  if(index<0)return;
  const from=canvas.getBoundingClientRect();
  // Keep the last section selected while its cover slides back into place.
  index=-1;mode=0;hover=-1;start=tap=null;playing=!reduced.matches;
  isolate(false);story.classList.remove('section','photo');
  $('#reference').hidden=true;canvas.tabIndex=fall?-1:0;
  p=returnTo.p;window.scrollTo({top:returnTo.y,behavior:'instant'});
  layout(true);syncPlay();rotate();focus(returnTo.el);
  if(!fall&&!reduced.matches){
   // Match the two canvas centres and the renderer's uniform projection scale.
   const to=canvas.getBoundingClientRect(),size=r=>Math.min(r.width,r.height/.84);
   const dx=from.x-to.x+(from.width-to.width)/2,dy=from.y-to.y+(from.height-to.height)/2;
   reframe=canvas.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+size(from)/size(to)+')'},{transform:'none'}],
    {duration:300,easing:'cubic-bezier(.22,1,.36,1)'});
   story.classList.add('returning')
  }
 }
 $('#back').onclick=leave;
 const next=n=>inspect((index+n+4)%4);
 all('#pager button').forEach((b,i)=>b.onclick=()=>next(i?1:-1));
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
   if(index>=0)leave();
   else if($('#nav').classList.contains('open')){toggle(false);focus(menu)}
  }
  if(e.key==='Tab'&&index>=0){
   const list=all('#story button,#gl').filter(b=>b.tabIndex>=0&&!b.disabled&&b.checkVisibility()&&getComputedStyle(b).visibility==='visible'&&!b.closest('[inert]'));
   if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();focus(list.at(-1))}
   if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();focus(list[0])}
  }
  if(!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key))return;
  const n=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
  if(index>=0){e.preventDefault();next(n)}
  else if(steps.includes(e.target)||pins.includes(e.target)){
   e.preventDefault();let j=((steps.indexOf(e.target)+1||pins.indexOf(e.target)+1)+n+3)%4;focus(steps[j]);scrollToStage(j)
  }else if(e.target===canvas){e.preventDefault();rotate(clamp(yaw+n*.12,-.52,.52),shift)}
 });
 const protectedTarget=el=>el.closest('button,a,input,#info h2,#info p,#disclosure,#index');
 const distance=(e,s)=>Math.hypot(e.clientX-s.x,e.clientY-s.y);
 story.onpointerdown=e=>{
  tap=null;
  if(!e.isPrimary||e.button)return;
  const point={x:e.clientX,y:e.clientY,id:e.pointerId};
  if(index>=0&&!protectedTarget(e.target)&&!window.getSelection().toString())tap=point;
  if(!fall&&machine.contains(e.target))start={...point,yaw,shift}
 };
 window.addEventListener('pointermove',e=>{
  if(tap?.id===e.pointerId&&distance(e,tap)>6)tap=null;
  if(start?.id!==e.pointerId)return;
  const x=e.clientX-start.x,y=e.clientY-start.y,touch=e.pointerType==='touch';
  if(!start.drag){
   if(distance(e,start)<=6||touch&&Math.abs(y)>Math.abs(x))return;
   start.drag=true;machine.setPointerCapture(e.pointerId)
  }
  rotate(clamp(start.yaw-x*1.72/machine.clientWidth,-.56,.56),
   touch?start.shift:clamp(start.shift+y/machine.clientHeight*.53,-.12,.27))
 });
 window.addEventListener('pointercancel',()=>{start=tap=null});
 window.addEventListener('pointerup',e=>{
  if(start?.id===e.pointerId)start=null;
  if(tap?.id===e.pointerId)tap.ready=distance(e,tap)<=6&&!protectedTarget(e.target)
 });
 // Consume the native click before restoring the controls underneath a touch.
 story.onclick=e=>{
  const close=tap?.ready&&index>=0&&!protectedTarget(e.target)&&!window.getSelection().toString();
  tap=null;if(close)leave()
 };
 function layout(force=false){
  const act=p>=.235,phase=clamp((p-.05)/.176);
  if(index>=0)return;
  intro.style.opacity=1-clamp((p-.02)/.145);process.style.opacity=clamp((p-.13)/.103);
  intro.inert=act;process.inert=!act;process.classList.toggle('hiddenProcess',p<=.13);
  const narrow=mobile.matches;
  if(narrow){
   const height=story.offsetHeight,bottom=height-process.offsetTop,room=height-bottom-54;
   let small=innerHeight<=720;
   machine.style.top=mix(height*.22,0,phase)+'px';
   machine.style.height=mix(height*(small?.46:.5),room,phase)+'px';
   tools.style.bottom=mix(height*(small?.221:.195),bottom+5,phase)+'px'
  }else{machine.style.top=machine.style.height=tools.style.bottom=''}
  let k=hover>=0?hover:p<.46?0:p<.65?1:p<.855?2:3;
  let code=[act,k,narrow,fall].join();
  if(prior!==code||force){
   prior=code;nodes.hidden=!act;
   steps.forEach((b,i)=>{for(let el of [b,pins[i]])el.classList.toggle('on',k===i)});
   samplesRow.forEach((el,i)=>{press(el,i===(k===0?0:k===3?2:1));if(act&&!el.firstChild.src)el.firstChild.src=img(el.firstChild.dataset.src)});
  }
  if(act&&keyboardStep>=0){focus(steps[keyboardStep]);keyboardStep=-1}
  return act?k:-1
 }
 function place(project,w,h){
  const off=[[61,-18],[50,13],[-37,-43],[-51,20]],used=[];
  function occluded(pos){
   let [cx,cy,cz,a,b]=cam;
   const dirs=[cx+5300*Math.sin(a)*Math.cos(b),cy-5300*Math.sin(b),cz+5300*Math.cos(a)*Math.cos(b)].map((t,j)=>t-pos[j]);
   return [[287,684,-70,499,980,178],[592,740,-50,759,914,120],[849,445,88,866,980,103],[1054,445,88,1072,980,103],[1123,152,-93,1171,889,65],[653,224,-115,735,539,-39],[297,359,-42,564,477,78],[602,579,-12,730,714,96]].some(bounds=>{
    let near=.002,far=1;
    for(let k=0;k<3;k++){
     const lo=(bounds[k]-pos[k])/dirs[k],hi=(bounds[k+3]-pos[k])/dirs[k];
     near=Math.max(near,Math.min(lo,hi));far=Math.min(far,Math.max(lo,hi));
    }
    return near<far
   })
  }
  pins.forEach((el,i)=>{
   let [x,y]=project(stages[i][2]);
   const f=Math.min(w/750,h/620,1.6),[dx,dy]=off[i];
   let u=clamp(x+dx*f,23,w-23),v=clamp(y+dy*f,23,h-23);
   for(let [a,b] of used)if(Math.abs(u-a)<46&&Math.abs(v-b)<46)u=clamp(a+(a>w/2?-47:47),23,w-23);
   used.push([u,v]);el.style.left=u+'px';el.style.top=v+'px';
   el.style.setProperty('--length',Math.hypot(y-v,x-u)+'px');el.style.setProperty('--angle',Math.atan2(y-v,x-u)+'rad');
   el.classList.toggle('far',occluded(stages[i][2]))
  })
 }
 function frame(now){
  pending=0;if(index<0&&scrollY>story.offsetHeight*2+4)return;
  let dt=clamp((now-last)/1000,.001,.085);last=now;
  const opened=index>=0;
  let moving=false;
  function smooth(a,b,speed=12){
   if(reducedMotion||Math.abs(a-b)<.001)return b;
   moving=true;return mix(a,b,1-Math.exp(-dt*speed))
  }
  if(!opened)p=smooth(p,getP(),18);
  const k=opened?index:layout();
  let active=k>=0,amount=clamp((p-.1)/.3);
  if(opened&&mode===2)return;
  cut=smooth(cut,mode===1?1:0,8);
  if(!opened&&cut<.15)story.classList.remove('returning');
  let target=opened?stages[index][3].slice():startView.slice();
  if(!opened){
   target[3]-=.34*amount+.122*Math.sin(Math.PI*p);
   target[4]+=.073*amount;
   target[5]+=amount*38
  }
  target[3]+=yaw;target[4]+=shift;
  if(opened&&mobile.matches&&machine.clientHeight>machine.clientWidth){
   target[5]*=[.94,.93,.96,.92][index]
  }
  if(!opened){target[5]+=Math.abs(yaw)*156+Math.abs(shift)*302}
  if(!cam)cam=target;
  cam=target.map((x,i)=>smooth(cam[i],x,start?.drag?26:opened?9:11));
  heat=heat.map((v,i)=>smooth(v,active&&i===k?1:0,10));
  const w=machine.clientWidth,h=machine.clientHeight;
  let animate=playing&&(mode===1||(!opened&&active))&&!fall;
  if(animate)time+=dt;
  if(render){
   let proj=render(w,h,cam,heat,cut>0?section:0,cut,time,!opened&&active?1:0,opened?1:cut);
   if(!opened&&active)place(proj,w,h);
   machine.classList.add('live')
  }else if(fall&&active&&!opened){
   const s=Math.min(w/1500,h/1125);
   place(([x,y])=>[w/2+(x-750)*s,h/2+(y-562)*s],w,h)
  }
  
  if((animate||moving)&&!pending)pending=requestAnimationFrame(frame)
 }
 function fallback(){
  fall=true;render=null;machine.classList.remove('live');
  const poster=$('#poster');
  [poster.width,poster.height]=productSizes[1];
  poster.src=img(1);
  reset.hidden=true;canvas.tabIndex=-1;
  $('#notice').textContent='3D preview unavailable in this browser. Showing reference photo.';
  if(index>=0)inspect(index);request()
 }
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
 let reducedMotion;
 reduced.onchange=()=>{
  reducedMotion=reduced.matches;
  if(reducedMotion)reframe?.cancel();
  playing=!reducedMotion;
  $('#notice').textContent=fall?'3D preview unavailable in this browser. Showing reference photo.':reduced.matches?'Reduced motion is on.':'';
  syncPlay();request()
 };
 window.addEventListener('resize',request);window.addEventListener('scroll',request,{passive:true});
 p=getP();reduced.onchange();
 const script=src=>new Promise((ok,fail)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=fail;document.head.append(s)});
 async function boot(){
  if(!canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true}))return fallback();
  await Promise.all(['mill.js','light.js','view.js'].map(script));
  render=await studio(canvas);if(!render)return fallback();request()
 }
 if(location.hash==='#process')window.addEventListener('load',()=>requestAnimationFrame(()=>{
  window.scrollTo(0,Math.ceil(story.offsetHeight*.36));
  p=getP();layout(true);inspect(0,steps[0]);request()
 }),{once:true});
 $('#poster').decode().catch(()=>{}).then(()=>requestAnimationFrame(()=>boot().catch(e=>{console.warn(e);fallback()})))
})();

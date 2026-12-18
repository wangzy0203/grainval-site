'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const icon=(name,cls='')=>'<svg aria-hidden="true" class="'+cls+'"><use href="#'+name+'"/></svg>';
const arrow=icon('arrow'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
const img=k=>'media/'+k+'.webp', photo=(k,alt='')=>'<img src="'+img(k)+'" alt="'+alt+'">';
const data={
 2:['GV-DR12','Standard Low-Temp Batch Dryer','Paddy drying','Paddy','Dried paddy','Commercial rice mill & cooperative drying tower','Low-Temperature Mixed-Flow Drying','Alternating air ducts and a top tempering zone equalize internal grain moisture to reduce kernel fissuring.'],
 1:['GV-RM15T','Compact Combined Rice Mill Plant','Rice milling','Paddy','White rice','Pre-cleaning, destoning, rubber-roll husking, paddy separation & single-pass jet-air whitening','Closed-Loop Paddy Separation','Gravity paddy separator returns unhusked grains automatically to the husker for consistent brown-rice feed.'],
 9:['GV-FM25T','Steel-Frame Compact Flour Mill Plant','Wheat flour','Wheat','Wheat flour','Two-Deck Steel-Frame Flour Plants','Pneumatic Conveying Cyclones & Roller-Mill Gallery','Self-supporting steel platform eliminates multi-story concrete buildings.'],
 8:['GV-MG20T','Compact Auto Maize Milling Plant','Maize flour','Maize','Maize flour','Fine white maize flour & bran','Dry Degermination Maize Lines','Removes outer bran and black hilum cleanly before milling and multi-stage sifting, producing clean white super-grade maize flour and uniform grits without water soaking.'],
 11:['GV-MG05','Maize Peeler & Grits Mill','Maize grits','Maize','Coarse grits','Large grits, fine grits & flour','Dry Degermination Maize Lines','Removes outer bran and black hilum cleanly before milling and multi-stage sifting, producing clean white super-grade maize flour and uniform grits without water soaking.'],
 17:['GV-SHP25','Commercial Peanut Cleaning & Shelling Unit','Peanut shelling','Peanuts','Peanut kernels','Destoning + dual-stage shelling & grading','Peanut shelling','Integrated destoning, primary shelling, and return-shelling for low kernel breakage.'],
 18:['GV-SHB1','Dry Pulse & Lentil Peeling Machine','Pulse peeling','Pulses','Peeled lentils','Dry emery peeling + negative-pressure aspiration','Pulse peeling','Emery-roll dry peeling with negative-pressure hull suction for lentils, peas, and soybeans.'],
 16:['GV-SHC1','Sunflower & Pumpkin Seed Dehulling Unit','Seed dehulling','Sunflower & pumpkin seeds','Seed dehulling','Impact dehulling + air & vibrating separation','Seed dehulling','Screw feeding, impact dehulling, air-suction hull removal, and vibrating kernel recycling.'],
 20:['GV-CLG5','Gravity Seed & Grain Separator','Grain grading','Seeds, pulses & specialty grains','Grain grading','Multi-zone bottom air density stratification','Grain grading','Multi-zone bottom airflow stratifies seeds and pulses to reject damaged or shriveled kernels.']
};
const scenarios=[
 ['Rice Milling & Paddy Drying',[1,2],'Paddy','Dried paddy · White rice'],
 ['Maize Milling, Grits & Wheat Flour',[8,9,11],'Maize · Wheat','Maize grits · Maize flour · Wheat flour'],
 ['Peanuts, Pulses & Specialty Grain Dehulling & Grading',[17,18,16,20],'Peanuts · Pulses','Peanut kernels · Peeled lentils']
];
const crops={Paddy:[['rice',1],['paddy',2]],Maize:[['coarse',11],['fine',11,'Fine grits'],['maize',8]],Wheat:[['wheat',9]],Peanuts:[['peanut',17]],Pulses:[['lentil',18]]};
let browse=1,choice=null,output='',crop='Paddy';
const focus=el=>el.focus({preventScroll:true}), press=(el,v)=>el.setAttribute('aria-pressed',v);
function go(s){const el=$(s);focus(el);el.scrollIntoView({behavior:reduced.matches?'instant':'smooth'})}
const lazy=new IntersectionObserver(events=>events.forEach(({target,isIntersecting})=>{
 if(isIntersecting){const a=new Image();a.alt=target.dataset.alt||'';a.src=img(target.dataset.img);target.replaceWith(a);lazy.unobserve(target)}
}),{rootMargin:'120px'});
function observe(){
 all('img[data-img]').forEach(el=>{
  const slot=document.createElement('span');slot.className='pending';
  slot.dataset.img=el.dataset.img;slot.dataset.alt=el.alt;el.replaceWith(slot);lazy.observe(slot)
 })
}
const lines=['rice-milling','maize-wheat-milling','peanuts-pulses-cleaning'];
$('#scenes').innerHTML=scenarios.map(([name,ids,raw,result],i)=>
 '<div><a href="solutions/'+lines[i]+'/" class="scene"><span class="image"><img data-img="scene'+i+'" alt=""></span><span><small>0'+(i+1)+ ' '+['Paddy','Maize · Wheat','Grain Cleaning'][i]+'</small>'+icon('arrow','ne')+'<b>'+name+'</b><em>'+raw+' → '+result+'</em><i>'+(i===1?'GV-MG20T · GV-FM25T · GV-MG05':ids.slice(0,2).map(n=>data[n][0]).join(' · '))+'</i></span></a><a class="more" href="products/?scenario='+lines[i]+'">Products '+arrow+'</a></div>').join('');
$('#groups').innerHTML=scenarios.map(([name,ids],i)=>
 '<details open><summary><small>0'+(i+1)+'</small>'+name+'</summary>'+ids.map(n=>'<button class="option" data-num="'+n+'"><small>'+data[n][0]+'</small>'+data[n][2]+'</button>').join('')+'</details>').join('');
all('.option').forEach(el=>el.onclick=()=>{
 choose(+el.dataset.num);
 if(innerWidth<760)go('#product')
});
function product(n){
 const [id,name,,raw,res,config,process,description]=data[n];
 $('#plate').innerHTML='<img data-img="'+n+'" alt="'+name+'">' ;
 $('#spec').innerHTML='<small>'+id+'</small><h3>'+name+'</h3>'+raw+' → '+(choice?output:res)+'<p>'+config+'</p><details><summary>'+process+'</summary><p>'+description+'</p></details>'+'<a class="btn" href="contact/?'+new URLSearchParams({model:id,output:output||res,crop:raw})+'">Get a quote '+arrow+'</a> <a class="more" href="products/'+id.toLowerCase()+'/">View details '+arrow+'</a>';
 
 observe();
}
function choose(n,custom){

 if(choice!==n)$('#capacity').value='';
 choice=n;
 output=n?custom||data[n][4]:'';
 all('.option').forEach(el=>{
  const match=+el.dataset.num===n;press(el,match);
  if(match)el.parentNode.open=true
 });
 if(n)crop=crops[data[n][3]]?data[n][3]:null;
 product(n||browse);samples();inquiry();
 for(const a of all('.selected-quote,header .quote,footer a[href*="contact/"]'))a.href=$('#spec .btn').href;
 if(location.protocol==='file:') for(const a of all('a[href]'))if(a.protocol==='file:'&&a.pathname.endsWith('/'))a.pathname+='index.html';
}
$('#crops').innerHTML=Object.keys(crops).map(c=>'<button>'+c+'</button>').join('');
all('#crops button').forEach(el=>el.onclick=()=>{
 if(crop!==el.textContent){crop=el.textContent;browse=crops[crop][0][1];choose(browse)}
});
function samples(){
 all('#crops button').forEach(el=>press(el,crop===el.textContent));
 const list=crops[crop]||[];
 $('#samples').innerHTML=list.map(([key,n,label=data[n][4]])=>'<button aria-pressed="'+(choice===n&&label===output)+'"><img alt="" data-img="'+key+'">'+label+'</button>').join('');
 all('#samples button').forEach((el,i)=>el.onclick=()=>{
  choose(list[i][1],list[i][2]);focus(all('#samples button')[i])
 });
 $('#match').innerHTML=choice?'<div><small>'+data[choice][0]+'</small>'+data[choice][1]+'</div><a href="#product" class="btn">Configuration '+arrow+'</a>':'';
 observe();
}
function edit(){$('form').hidden=false;$('#preview').hidden=true}
function inquiry(){
 edit();
 $('#summary').innerHTML=choice?'<div><small>'+data[choice][0]+'</small>'+data[choice][3]+' → '+output+'</div><a href="#equipment">Change selection</a>':'<span>No machine selected</span><a href="#finder">Find a machine</a>';
}
$('form').onsubmit=e=>{
 e.preventDefault();
 const detail=choice?data[choice][0]+' · '+data[choice][1]+'\n'+data[choice][3]+' → '+output:'No machine selected';
 $('#preview p').textContent=detail+'\nTarget capacity · '+($('#capacity').value.trim()||'—')+'\nProject location · '+($('#location').value.trim()||'—');
 $('form').hidden=true;$('#preview').hidden=false;focus($('#preview'));
};
$('#edit').onclick=()=>{edit();focus($('#capacity'))};
choose(1);


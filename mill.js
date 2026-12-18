// World coordinates follow the front elevation, in image-relative units. +Z faces the operator.
function riceMill(){
 const Q=[],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,f)=>a.map(t=>t*f),sub=(a,b)=>add(a,mul(b,-1)),len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const pi=Math.PI,X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0];
 const W=0,D=1,G=2,S=3,B=4,A=5,M=6,K=7,V=8,L=9,R=10,T=11,U=12,F=13,H=14;
 let motion=0,stage=0,translation=O,rot=p=>p;
 function group(o,angle,build,axis=Z){
  const old=rot,base=translation,c=Math.cos(angle),s=Math.sin(angle);
  translation=add(base,rot(o));rot=p=>old(add(add(mul(p,c),mul(cross(axis,p),s)),mul(axis,dot(axis,p)*(1-c))));
  build();rot=old;translation=base
 }
 const point=p=>add(translation,rot(p));
 function face(a,b,c,d,m=W,n=null,uv=null){
  const auto=unit(cross(sub(b,a),sub(d,a)));
  let normal=n||auto;
  if(!Array.isArray(normal[0]))normal=Array(4).fill(normal);
  Q.push({p:[a,b,c,d].map(point),n:normal.map(rot),m,stage,motion,uv});
 }
 // Folded steel panels, with small chamfers on all twelve edges.
 function box(x,y,z,w,h,d,m=W,r=1.5){
  const o=[x,y,z],s=[w/2,h/2,d/2],axes=[X,Y,Z];
  r=Math.min(r,...s.map(v=>v*.65));
  for(let i=0;i<3;i++){
   let j=(i+1)%3,k=(i+2)%3;
   for(let a of [-1,1]){
    const n=mul(axes[i],a),p=(u,v,e=0)=>add(o,add(mul(n,s[i]-e),add(mul(axes[j],u),mul(axes[k],v))));
    let u=s[j]-r,v=s[k]-r;
    face(p(-u,-v),p(u,-v),p(u,v),p(-u,v),m,n);
    if(r)for(let b of [-1,1]){
     const nb=mul(axes[j],b),n1=unit(add(n,mul(nb,.23))),n2=unit(add(nb,mul(n,.23)));
     face(p(b*u,-v),p(b*u,v),p(b*s[j],v,r),p(b*s[j],-v,r),m,[n1,n1,n2,n2]);
     if(i===0)for(let e of [-1,1]){
      let t=p(b*u,e*v),l=p(b*s[j],e*v,r),g=p(b*u,e*s[k],r);
      face(t,l,g,g,m,unit([a,b,e]))
     }
    }
   }
  }
 }
 function tube(a,b,r,m=W,r2=r,N=32,caps=true){
  const axis=unit(sub(b,a)),i=unit(cross(axis,Math.abs(axis[2])<.8?Z:X)),j=cross(axis,i);
  const radial=t=>add(mul(i,Math.cos(t)),mul(j,Math.sin(t)));
  for(let k=0;k<N;k++){
   const u=radial(k*2*pi/N),v=radial((k+1)*2*pi/N),p=add(a,mul(u,r)),q=add(a,mul(v,r)),s=add(b,mul(v,r2)),t=add(b,mul(u,r2)),off=mul(axis,(r-r2)/len(sub(b,a)));
   const n=unit(add(u,off)),l=unit(add(v,off));
   face(p,q,s,t,m,N<10?unit(add(n,l)):[n,l,l,n]);
   if(caps){face(p,q,a,a,m,mul(axis,-1));face(s,t,b,b,m,axis)}
  }
 }
 const cyl=(x,y,z,r,h,m=W,r2=r,N=56)=>tube([x,y-h/2,z],[x,y+h/2,z],r,m,r2,N);
 const disc=(x,y,z,r,d,m=S,N=36)=>tube([x,y,z-d/2],[x,y,z+d/2],r,m,r,N);
 function pipe(ps,r,m=W){
  for(let j=1;j<ps.length;j++){
   const a=ps[j-1],b=ps[j],n=unit(sub(b,a));
   tube(a,b,r,m);
   for(let p of [a,b])tube(add(p,mul(n,-1.6)),add(p,mul(n,1.6)),r+1.65,m)
  }
 }
 function bolt(x,y,z,r=2.7,m=S){
  disc(x,y,z+.6,r*1.25,1.2,A,10);disc(x,y,z+2.25,r,2.9,m,6)
 }
 function corners(x,y,z,w,h,r=2.6){for(let a of [-1,1])for(let b of [-1,1])bolt(x+a*w/2,y+b*h/2,z,r)}
 function rod(a,b,w,d,m=W){
  const v=sub(b,a);
  group(mul(add(a,b),.5),Math.atan2(v[1],v[0]),()=>box(0,0,0,len(v),w,d,m))
 }
 // Rounded access doors and belt covers, extruded on Z.
 function cover(x,y,z,w,h,d,r,m){
  const loop=[];
  for(let i=0;i<4;i++)for(let j=0;j<=6;j++){
   let t=i*pi/2+j*pi/12,u=Math.cos(t),v=Math.sin(t);
   loop.push([x+(i===0||i===3?1:-1)*(w/2-r)+u*r,y+(i<2?1:-1)*(h/2-r)+v*r,[u,v,0]])
  }
  const e=Math.min(1.8,d*.3);
  for(let i=0;i<loop.length;i++){
   let [a,b,n]=loop[i],[c,l,t]=loop[(i+1)%loop.length],p=[a,b,z+d/2-e],q=[c,l,z+d/2-e],u=add(p,[-e*n[0],-e*n[1],e]),v=add(q,[-e*t[0],-e*t[1],e]);
   face([a,b,z-d/2],[c,l,z-d/2],q,p,m,[n,t,t,n]);
   face(p,q,v,u,m,[n,t,Z,Z]);face(u,v,[x,y,z+d/2],[x,y,z+d/2],m,Z);
   face([a,b,z-d/2],[c,l,z-d/2],[x,y,z-d/2],[x,y,z-d/2],m,[0,0,-1])
  }
 }
 function rim(x,y,z,w,d,h,m=W,s=5){
  for(let a of [-1,1]){
   box(x+a*(w-s)/2,y,z,s,h,d,m,.7);
   box(x,y,z+a*(d-s)/2,w-s*2,h,s,m,.7)
  }
 }
 function hopper(x,y,z,w,d,xx,yy,zz,ww,dd,m=W,lip=G){
  const ring=(x,y,z,w,d)=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([a,b])=>[x+a*w/2,y,z+b*d/2]);
  const top=ring(x,y,z,w,d),bot=ring(xx,yy,zz,ww,dd);
  for(let i=0;i<4;i++){
   let j=(i+1)%4,t=top[i],p=top[j],u=bot[j],v=bot[i];
   face(t,p,u,v,m);
   tube(t,v,1.55,m,1.55,8)
  }
  rim(x,y,z,w+5,d+5,9,lip,8);
  box(xx,yy,zz,ww,4,dd,B,0);rim(xx,yy,zz,ww+5,dd+5,6,m)
 }
 function decal(x,y,z,w,h,m){
  face([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],m,Z,[[0,0],[1,0],[1,1],[0,1]])
 }
 function plate(x,y,z,w,h){
  box(x,y,z,w,h,2,S,.6);
  decal(x,y,z+1.12,w-3,h-3,T);corners(x,y,z+1,w-4,h-4,1.15)
 }
 const P=15,J=16,E=17,I=18,C=19,SS=20,MX=21,OK=22,BLACK=23,DK=24;
 const both=[-1,1],tau=pi*2;
 const move=(id,f)=>{let save=motion;motion=id;f();motion=save}
 function sweep(path,r,m,N=32,ref=Z){
  let last,dir;
  for(let i=0;i<path.length;i++){
   let p=path[i],a=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)]));
   if(i&&i<path.length-1)a=unit(add(unit(sub(p,path[i-1])),unit(sub(path[i+1],p))));
   let u=unit(cross(a,ref)),v=cross(u,a);ref=v;
   let ring=Array.from({length:N},(_,j)=>{let n=add(mul(u,Math.cos(tau*j/N)),mul(v,Math.sin(tau*j/N)));return [add(p,mul(n,r)),n]});
   if(last)for(let k=0;k<N;k++){
    let l=(k+1)%N;
    face(last[k][0],last[l][0],ring[l][0],ring[k][0],m,[last[k][1],last[l][1],ring[l][1],ring[k][1]])
   }
   last=ring
  }
 }
 function curve(ps,r,m=W,n=10,ref=Z){
  let a=[ps[0]];
  for(let k=1;k<ps.length-1;k++){
   const p=ps[k],s=sub(ps[k-1],p),t=sub(ps[k+1],p),d=Math.min(len(s)*.46,len(t)*.46,2*r);
   for(let i=0;i<=n;i++)a.push(add(p,add(mul(unit(s),d*(1-i/n)**2),mul(unit(t),d*(i/n)**2))))
  }
  a.push(ps.at(-1));sweep(a,r,m,32,ref);
  for(let i of [0,a.length-1]){
   let p=a[i],v=unit(sub(a[i?i-1:1],p));
   for(let k of [0,6])tube(add(p,mul(v,k)),add(p,mul(v,k+2)),r+1.4,m)
  }
 }
 function ring(x,y,z,r,w,m=S,N=48){
  sweep(Array.from({length:N+1},(_,k)=>[x+r*Math.cos(tau*k/N),y+r*Math.sin(tau*k/N),z]),w,m,10)
 }
 function ball(x,y,z,r,m=K){
  for(let k=-5;k<5;k++){
   const f=(i,j)=>[Math.cos(i*pi/10)*Math.cos(j*pi/8),Math.sin(i*pi/10),Math.cos(i*pi/10)*Math.sin(j*pi/8)];
   for(let j=0;j<16;j++){let a=[f(k,j),f(k+1,j),f(k+1,j+1),f(k,j+1)];face(...a.map(u=>add([x,y,z],mul(u,r))),m,a)}
  }
 }
 function handle(x,y,z,dx,dy,dz,r=5){
  disc(x,y,z,4,4,A);tube([x,y,z],[x+dx,y+dy,z+dz],1.55,S,1.55,12);ball(x+dx,y+dy,z+dz,r)
 }
 function foot(x,y,z,w,d,m=D){
  box(x,y-2,z,w,4,d,m,.7);
  for(let i of both){let a=x+i*(w/2-5);cyl(a,y-4,z,3,1,K,3,12);cyl(a,y-5.2,z,2,2,S,2,6)}
 }
 function bearing(x,y,z,r){
  for(let [k,b,m] of [[0,1,A],[1,.88,S],[2,.67,D],[3,.53,S]])disc(x,y,z+k,r*b,2,m,20);
  bolt(x,y,z+4,r*.38)
 }
 function motor(x,y,z,r,h,m=DK){
  group([x,y,z],0,()=>{
   cyl(0,0,0,r*.88,h,m);
   for(let j=0;j<26;j++)group(O,tau*j/26,()=>box(r*.94,0,0,r*.18,h*.9,1.65,m,.48),Y)
   cyl(0,-h*.58,0,r*1.07,.28*h,m);
   cyl(0,-h*.775,0,r*.84,.11*h,m,r*1.07);
   cyl(0,h*.49,0,r*1.1,.12*h,m)
   box(-r*.7,0,r*.86,r,.64*h,r*.68,m,2);
   box(-r*.7,0,r*1.22,r*.96,.61*h,3,D);
   corners(-r*.7,0,r*1.22+1.6,r*.75,.44*h,1.25);
   for(let i of both){box(i*r*.72,h*.53,0,r*.7,4,r*1.6,D);cyl(i*r*.87,h*.46,r*.6,3,5,S,3,6)}
  })
 }
 function elevator(x,z,y,w,single){
  let h=980-y-85;
  for(let u of [-58,58]){
   let t=z+u;
   box(x,980-h/2,t,w,h,52,W,2);
   for(let k of [y+102,600,898]){
    box(x,k,t,w+8,5,60,W,.6);box(x,k+1,t,w+8.1,.65,60.1,A,0);
    for(let b of both)cyl(x+b*(w/2+1),k-3.5,t+19,2,4,S,2,6)
   }
   if(u>0){
    for(let k of [505,772]){
     cover(x,k,t+26,w*.53,54,3,2,W);
     box(x,k,t+28,w*.39,43,1,A,.2);box(x,k,t+28.65,w*.32,40,.6,K,.1);
     corners(x,k,t+27.6,w*.45,48,1)
    }
   }
  }
  group([x,y+77,z],pi/2,()=>{
   cover(0,0,0,185,150,w+4,70,W);
   box(0,20,0,184,42,w+5,W);
   for(let s of both){cover(0,0,s*(w/2+2),182,146,3,68,W);bearing(0,-9,s*(w/2+5),16)}
   cover(-5,45,-w/2-21,151,218,18,69,D);
   box(-5,102,-w/2-21,151,105,18,D);
   for(let s of both){bolt(s*62,127,-w/2-30,3);box(s*56,144,-w/2-20,8,15,10,D)}
  },Y);
  box(x,y+110,z,w+10,4,193,W);box(x,y+110,z+97,w*.95,2,1,A);
  box(x,y+57,z+94,12,13,2,W);bolt(x,y+57,z+95,2);
  box(x-w/2-21,(y+980)/2,z,9,808-y,61,K);
  box(x,933,z,w+8,94,178,D);foot(x,980,z,w+26,183)
  if(single){
   for(let a of both){
    cyl(x+a*15,910,z+92,1.75,90,S,1.75,10);
    for(let y of [875,883,930])cyl(x+a*15,y,z+92,4,4,D,4,6)
   }
  }
 }
 stage=1;
 elevator(1147,-20,61,46,true);
 box(1070,451,47,214,4,8,S);box(1177,451,47,7,11,9,D);bolt(1177,451,52);
 for(let z of [-108,94]){
  for(let x of [855,1063]){
   box(x,712,z,17,527,18,D);
   foot(x,980,z,32,29);
   box(x,948,z,18,50,19,D);bolt(x,957,z+10);
   rod([x,502,z],[x+(x<900?42:-42),461,z],8,10,D)
  }
  for(let y of [458,829,970])box(959,y,z,219,17,17,D);
  for(let x of [855,1063])for(let y of [458,829,970])bolt(x,y,z+9,2.6)
 }
 for(let x of [855,1063])for(let y of [458,819,970])box(x,y,-7,16,16,202,D)
 rod([937,965,-107],[965,824,-107],16,17,D);
 box(1010,925,-104,60,85,9,D);
 for(let x of [995,1023])cover(x,924,-98,4,20,2,2,K);
 // feed boot and welded hopper
 box(1137,946,223,44,62,312,D);foot(1137,980,222,51,324);
 hopper(1221,835,236,235,301,1137,915,225,52,172,D);
 hopper(1137,919,225,51,167,1139,962,151,35,86,W,W);
 rim(1221,839,236,239,306,5,G,5);
 for(let k of [0,1]){
  let x=1123+k*9,z=205+k*19;
  cyl(x,826,z,1.5,88,S,1.5,10);ball(x,782+k*11,z,5);box(x,840,z,9,6,11,S)
 }
 // suction column & destoner
 motor(950,282,-31,26,57);
 for(let [y,r,h,m,r2=r] of [[349,97,58,W],[317.5,98,7,G],[380,98,7,G],[386.2,96,4,A],[404,61,31,W,45],[433,45,29,W],[457,51,18,D],[494,45,57,W]]){
  cyl(959,y,-17,r,h,m,r2,72)
 }
 box(999,349,-97,104,58,41,W);box(1036,349,-97,4,64,56,A);for(let y of [388,446,467,520]){cyl(959,y,-17,y===388?65:50,3,S);for(let i=0;i<10;i++)cyl(959+Math.sin(i*tau/10)*47,y-2,-17+Math.cos(i*tau/10)*47,2,5,S,2,6)}
 box(909,493,7,12,22,20,W);handle(907,493,18,-11,1,10,4);
 curve([[1147,175,66],[1147,219,66],[994,356,75],[993,388,75]],13);
 curve([[980,444,-63],[1083,444,-79],[1145,560,-72]],10,K);
 for(let k=0;k<47;k++){
  let p=k<20?[983+k*4.6,444,-67]:[1075+(k-20)*2.43,444+(k-20)*4.25,-72];
  tube(p,add(p,k<20?[2,0,0]:[1.15,2,0]),11.6,DK,11.6,14)
 }
 box(965,621,-84,144,192,13,W);
 for(let x of [876,1045]){box(x,556,-4,36,8,19,D);bolt(x,556,6)}
 for(let x of [906,1015]){box(x,720,2,14,12,113,D);bolt(x,720,60)}
 for(let a of both)box(965+a*75,623,0,6,188,168,W);
 move(-1,()=>{
  rim(970,522,3,158,181,11,G);box(970,548,91,158,44,5,W);
  hopper(970,571,2,156,177,956,634,-21,135,129,W,W);
  box(957,671,48,146,78,8,W);box(957,708,55,137,5,10,A)
  group([930,631,84],-.15,()=>{box(0,0,0,187,12,55,W);for(let a of both)box(0,-6,a*27,187,22,2,W)})
  box(963,699,79,33,43,39,W);box(963,681,100,26,5,3,W)
  for(let x of [898,1030])for(let y of [537,559,656,697])bolt(x,y,96-(y>600?44:0),2)
 });
 for(let z of [77,-68]){
  for(let i of both){
   rod([958,697,z],[958+i*79,714,z],11,19,D);
   box(958+i*72,744,z,9,62,11,D);
   bolt(958+i*72,724,z+6);
   let x=958+i*34;
   rod([x-i*5,726,z],[x,820,z],13,17,D);
   rod([x-i*4,731,z+10],[x+5,779,z+10],10,6,DK);
   bearing(x,776,z+15,10);bearing(x-i*4,741,z+15,7)
  }
  box(958,801,z,172,13,15,D);tube([865,785,z],[1051,785,z],6,S);
  for(let x of [875,1041])bearing(x,787,z+9,10)
 }
 group([1061,791,-11],pi/2,()=>cover(0,0,0,136,191,19,66,D),Y);
 motor(960,754,-33,34,68);
 // galvanized cyclone, rolled seams, segmented elbows
 stage=3;
 for(let [y,h,a,b] of [[385,86,51,51],[452,48,51,43],[499,46,43,36],[561,78,36,22],[658,116,22,9]]){
  cyl(758,y,-235,a,h,M,b,72);
  cyl(758,y-h/2,-235,a+2,3,S,a+2,72);
  cyl(758,y-h/2+4,-235,a+.9,1.5,M,a+.9,72);
  tube([758,y-h/2,-235+a],[758,y+h/2,-235+b],1,A,1,8)
 }
 curve([[479,397,-63],[479,347,-85],[542,347,-96],[736,370,-188],[758,370,-220]],15,M,12,Y)
 tube([505,348,-91],[511,348,-92],18,S);
 curve([[758,709,-235],[735,764,-212],[668,828,-170]],10,M);
 // Twin lift, independent ducts & supporting cantilever
 elevator(699,-132,121,61,false);
 box(477,312,-128,237,34,50,W);
 for(let x of [368,408,524,589])bolt(x,317,-102,2.5);
 rod([360,299,-127],[340,365,-127],32,46,W);
 curve([[682,236,-37],[561,269,-38],[559,298,-71]],10,W);
 box(480,526,-132,304,14,60,W);
 for(let x of [341,496]){
  box(x,565,-58,19,67,112,W);
  box(x,589,-57,36,5,120,A);
  for(let d of both)bolt(x+d*5,552,-1,2);
 }
 tube([341,517,-16],[341,517,3],14,W);
 box(439,563,-49,61,54,89,D);
 for(let x of [344,503]){
  box(x,545,-93,51,55,51,W);
  rod([x,519,0],[x+8,461,0],15,23,A);
  bearing(x,515,18,13);bearing(x+7,471,18,10);
  tube([x,514,4],[x,514,-95],13,A)
 }
 group([438,515,-10],pi/2,()=>cover(0,0,0,136,128,61,48,D),Y);
 disc(455,516,60,43,8,D);bearing(455,516,66,24);
 for(let x of [395,507]){box(x,490,103,38,21,32,W);rod([x,498,105],[x+20,543,105],24,31,W);box(x+20,552,104,25,18,31,W)}
 group([439,420,34],.286,()=>{
   box(0,-10,-79,249,76,5,W);
   for(let s of both){
    box(123*s,-9,0,7,81,163,W);
    for(let k=0;k<6;k++)box(s*127,-25+k*9,0,2,4,145,A,.7)
   }
   move(-1,()=>{
    group([0,-33,1],-.22,()=>{
     box(0,0,0,246,5,149,SS);
     for(let x of [-114,114])box(x,-4,0,6,8,151,A)
    },X)
    box(0,1,82,249,80,6,W);
    for(let y of [-38,39])box(0,y,85,250,3,3,W,.6)
    box(-22,-21,85,93,2.7,1,K,.3);plate(-94,17,86,45,31);
    box(52,-7,86,29,47,2,A);
    for(let i=0;i<5;i++)box(52,-24+i*8,87,24,5,1.4,D,.3);
    corners(52,-7,87,25,42,1.4);
    box(95,-16,86,31,3,2,K);handle(101,-16,87,11,0,8);
    for(let x of [-118,-54,26,78,119])for(let y of [-32,32])bolt(x,y,85,1.8);
    for(let x of [-32,80])box(x,42,67,45,5,43,W)
   })
 })
 group([590,505,88],.5,()=>{box(0,0,0,110,16,49,W);for(let i of both)box(0,-8,i*24,110,32,3,W);bolt(-45,-11,27)})
 // Husking rolls, valves, hand wheel and console
 stage=2;
 curve([[367,636,-7],[560,563,-10],[675,519,-29]],12);
 for(let i of both){
  let x=704+i*14,u=674+i*14;
  curve([[x,244,-35],[x,266,-35],[u,450,94],[u,490,94]],10.7,W);
  box(u,500,94,29,47,28,W);box(u,480,94,30,4,30,W);
  handle(u,498,109,i*6,9,18,4.5)
 }
 box(684,514,20,116,51,100,W);rim(684,488,20,124,110,6,W);
 for(let y of [492,522]){box(684,y,71,128,4,5,A);for(let x of [630,664,705,741])bolt(x,y,74,2)}
 handle(726,489,74,-7,11,14,4);
 hopper(691,542,21,181,164,691,597,6,54,62,G,G);rim(691,549,21,184,167,13,G);rim(691,539,21,186,169,3,G);
 box(690,610,0,72,21,84,W);rim(691,601,2,69,82,4,S);
 move(-1,()=>handle(689,616,43,0,8,11,5));
 for(let x of [613,732])box(x,680,-25,12,213,67,W);
 box(675,586,-47,141,5,47,W);
 box(679,609,43,56,7,5,W);
 box(677,666,-54,124,138,10,W);
 group([599,701,1],pi/2,()=>cover(0,0,0,157,159,21,54,D),Y);
 move(-1,()=>{
  for(let x of [621,698]){
   group([x,670,19],pi/2,()=>cover(0,0,0,149,113,46,49,W),Y);
   box(x,683,76,48,78,38,W);box(x,720,63,53,7,72,A);
   for(let i of both){box(x+i*23,677,67,4,89,66,W);for(let y of [641,705])bolt(x+i*18,y,96,2.6)}
   for(let y of [644,652,660,668,676,684])box(x,y,96,40,3,3,W,.6);
   bearing(x,671,98,14)
  }
  box(651,688,56,33,46,62,D);
  disc(649,658,98,13,53,A);disc(649,658,125,10,5,S);
  ring(649,658,130,21,2.8,S,64);ring(649,658,129,18,1,A,48);
  for(let i=0;i<4;i++)group([649,658,129],pi*i/2+.57,()=>box(13,0,0,14,4,4,S),Z);
  bearing(649,658,130,8);handle(633,646,131,-2,-1,16,4);
  curve([[675,660,95],[680,665,122],[685,675,122],[684,692,123],[690,698,127]],2.5,S,5);
  ball(690,698,127,4,W)
 })
 box(676,846,26,167,142,161,W);
 box(676,749,15,167,55,141,W);
 box(676,780,113,167,6,28,W);
 for(let i of both){box(676+i*76,746,89,11,55,20,W);bolt(676+i*76,738,100)}
 for(let s of both){
  box(676+s*72,946,26,14,67,161,W);foot(676+s*72,980,26,23,181,W);
  box(676,957,26+s*68,146,14,13,W)
 }
 box(676,848,108,152,119,3,D,.4);box(676,848,110,150,117,4,W);
 for(let y of [801,894]){box(602,y,113,7,17,2,A);cyl(602,y,115,2,17,S,2,12)}
 bearing(743,849,112,4);box(743,849,119,1,4,1,K,0)
 rod([749,742,-8],[830,716,-8],20,60,W);
 group([676,753,123],.47,()=>{
  box(0,0,-15,167,59,32,W);cover(0,0,2,148,52,2,3,DK);box(0,23,3,146,4,1,G,.2);
  corners(0,0,3,140,45,1.3);
  for(let x of [-46,-14,18]){
   cover(x,-9,4,24,21,4,2,D);
   box(x,-9,6,21,18,1,A,.2);
   decal(x,-9,6.6,20,17,P)
  }
  for(let x of [-60,-40,-20,0,20,40,60,49]){
   let y=x===49?-9:10;
   disc(x,y,4,5.7,2,S,20);disc(x,y,6,4.75,3,K,20);
   disc(x,y,8,3.85,2,x===49?R:x===0?L:K,20);
   if(x!==0&&x!==49)rod([x-2,y+2,9],[x+2,y-2,9],1,1,S)
   if(x!==49)box(x,18,4,9,2,1,W,0)
  }
 },X)
 // whitening chamber
 stage=4;
 box(397,789,-62,214,380,76,W);
 for(let i of both){
  box(393+i*108,835,77,7,290,194,W);
  foot(393+i*108,980,77,34,208,W)
 }
 box(393,944,75,210,71,201,W);
 box(393,720,77,214,64,191,W);
 box(393,816,3,214,204,31,W);
 box(284,784,67,10,64,85,W);
 box(393,685,72,213,6,193,W);
 for(let x of [301,483]){box(x,893,35,16,36,19,A);bolt(x,885,47)}
 move(-1,()=>{
  box(393,831,176,217,297,5,W,1.3);
 for(let x of [298,487]){box(x,976,177,15,5,9,W);bolt(x,975,183,1.8)}
  cover(363,815,179,115,190,4,17,A);
  cover(363,815,181,112,187,4,16,K);
  cover(363,815,183,108,183,3,14,D);
  cover(363,816,185,96,169,2,10,DK);
  cover(363,813,186,94,164,2,9,D);
  for(let x of [327,399]){
   bearing(x,746,187,5);cyl(x,755,194,2.25,15,S,1.4,16);
   box(x,745,194,11,3,4,S)
  }
  bolt(445,716,179,4,K);
  for(let x of [296,489])for(let y of [692,968])bolt(x,y,179,1.6)
 })
 box(435,616,56,239,48,173,W);
 rim(435,591,56,244,175,7,W);box(435,594,56,224,2,157,W);
 decal(435,615,143,181,39,H);
 box(416,661,62,109,56,154,W);decal(416,650,140,84,19,U);
 group([338,654,158],.45,()=>{box(0,0,0,53,31,37,W);box(0,16,0,48,2,32,K)},X)
 hopper(527,639,14,88,104,539,701,0,28,42,W,W);
 group([530,816,34],pi/2,()=>{
  cover(0,0,0,218,232,48,47,D);
  cover(0,0,24,210,225,4,46,DK);bearing(0,-45,27,21)
 },Y)
 group([269,791,74],-.96,()=>{
  box(0,0,0,78,9,63,W);
  for(let i of both)box(0,-9,i*31,78,22,2,W)
  bolt(25,-9,33)
 });
 stage=0;face([-280,980,-970],[1920,980,-970],[1920,980,1000],[-280,980,1000],F,[0,-1,0]);
 const exterior=Q.length;
 // Animated teaching sections. Motion IDs are evaluated in the vertex shader.
 stage=1;
 move(1,()=>{
   box(965,615,-52,141,158,9,D);
   for(let x of [893,1036])box(x,615,15,5,161,132,A);
   for(let y of [546,689])box(965,y,-42,140,7,8,S);
   for(let x of [904,1026]){cyl(x,665,25,6,44,D);for(let k=0;k<6;k++)cyl(x,648+k*6,25,8,3,S)}
   for(let x of [906,1023])bearing(x,678,78,10)
 })
 move(2,()=>group([965,617,22],-.19,()=>{
   group(O,-.25,()=>{box(0,0,0,137,7,115,SS);for(let i of both)box(0,1,i*56,141,13,4,S);for(let x=-60;x<=60;x+=24)bolt(x,0,59,2);box(0,6,59,140,2,1,G)},X)
   for(let x of [-51,51])rod([x,6,40],[x-7,41,40],5,5,A);
 }))
 stage=2;
 move(1,()=>{
  box(674,666,-35,115,116,9,D);
  hopper(674,605,10,82,68,674,625,10,19,45,W,A);
  for(let i of both){rod([675+i*52,686,11],[675+i*21,717,11],4,63,A);box(675+i*54,654,-8,5,71,52,S)}
 })
 for(let i of both)move(i<0?3:4,()=>{
  let x=674+i*24;
  disc(x,657,17,23,78,BLACK,64);disc(x,657,56,22,2,K,64);
  ring(x,657,57,17,.9,A);disc(x,657,58,14,4,S);
  for(let j=0;j<6;j++)group([x,657,60],j*pi/3,()=>{disc(10,0,0,2.6,1,D,12);bolt(10,0,.5,1.5)})
  bearing(x,657,61,6);box(x,637,57,2,4,2,G,.2)
 })
 stage=3;
 move(1,()=>group([439,420,34],.286,()=>{
   for(let x of [-104,104]){rod([x,-22,48],[x-7,29,48],8,8,D);bearing(x-7,29,53,7)}
   box(0,30,-6,227,5,104,DK)
 }))
 move(5,()=>group([439,415,35],.286,()=>{
  for(let y of [-20,4,28])group([0,y,0],-.23,()=>{
   box(0,0,0,222,4,138,SS);box(0,1,69,225,5,4,S);box(0,2,72,225,1,1,G,0);
   for(let i of both){box(109*i,-4,0,4,9,134,A);bolt(105*i,1,71,1.8)}
  },X)
 }))
 stage=4;
 move(1,()=>{
  box(393,829,44,199,146,13,D);
  for(let x of [305,481]){
   tube([x-5,818,109],[x+5,818,109],52,S,52,64);
   tube([x-2,818,109],[x+2,818,109],54,A,54,64);
   for(let j of [-1,1])bolt(x,818+j*24,155)
  }
  group([393,818,109],pi/2,()=>{
   for(let i=0;i<48;i++){
    let f=(k,z)=>[49*Math.cos(k*tau/64),49*Math.sin(k*tau/64),z],n=k=>unit(f(k,0));
    face(f(i-24,-85),f(i-23,-85),f(i-23,85),f(i-24,85),MX,[n(i-24),n(i-23),n(i-23),n(i-24)])
   }
  },Y)
  for(let k of both)box(393,818+k*35,144,169,4,5,S);
  for(let x of [312,473])for(let k of both)bolt(x,818+k*35,147)
  hopper(452,767,115,49,59,452,784,115,25,35,S,A)
 })
 move(6,()=>{
  tube([305,818,109],[481,818,109],28,E,28,72);
  for(let i=0;i<6;i++)group([393,818,109],tau*i/6,()=>{
   box(-18,28,0,110,5,6,S);for(let j=-65;j<31;j+=10)cyl(j,30,0,1.6,2,K,1.6,10)
  },X);
  for(let i of both)sweep(Array.from({length:70},(_,k)=>[431+k*.64,818+31*Math.sin(k*.19+i*pi/2),109+31*Math.cos(k*.19+i*pi/2)]),3,A,8,X)
 })
 let size=4096,rows={},height=0;
 for(let i=0;i<exterior;i++){
  let q=Q[i],[a,b,c,d]=q.p;
  let density=q.m===F?.47:.93;
  let w=1+Math.round(Math.max(len(sub(b,a)),len(sub(c,d)))*density+.0001);
  let h=1+Math.round(Math.max(len(sub(d,a)),len(sub(c,b)))*density+.0001);
  if(q.p[2].every((x,j)=>x===d[j]))w=Math.min(w,8);
  Object.assign(q,{w,h})
 }
 let dx=0,dy=0;
 for(let q of Q.slice(0,exterior).sort((a,b)=>b.h-a.h)){
  if(dx+q.w>size){dx=0;dy=height}
  q.x=dx;q.y=dy;dx+=q.w;height=Math.max(height,dy+q.h)
 }
 return {Q,size,height,exterior}
}

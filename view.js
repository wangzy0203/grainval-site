async function studio(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});
 if(!gl)return null;
 const light=new Image();light.src=window.irradiance;
 const shared=`
 uniform mat3 view;
 uniform vec3 center;
 uniform vec2 scale;
 uniform float time,cut,section;
 vec4 project(vec3 p){
  vec3 a=view*(p-center);
  return vec4(a.xy*scale,-a.z/2200.,1.-a.z/5300.);
 }`;
 function program(v,f){
  const p=gl.createProgram();
  for(let [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+shared+src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s)
  }
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p
 }
 const model=program(`
 layout(location=0) in vec3 xyz;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec3 tag;
 layout(location=3) in vec2 atlas;
 layout(location=4) in vec2 tex;
 out vec3 N,P,base;
 out vec2 uv,st;
 flat out vec3 kind;
 mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
  kind=tag;N=normal;P=base=xyz;uv=atlas;st=tex;
  int a=int(tag.z);
  if((a>0 && (tag.y!=section||cut<=0.))||(a==-1&&tag.y==section&&cut>=1.)){gl_Position=vec4(3,3,3,1);return;}
  if(a==-1&&tag.y==section){P.z+=cut*75.;P.y-=cut*25.;}
  if(a==2) P.xy+=vec2(2.*sin(time*24.),1.5*cos(time*24.));
  if(a==5) P.xy+=vec2(4.,1.2)*sin(time*13.);
  if(a==3||a==4){
   vec2 c=vec2(a==3?650.:698.,657.);
   mat2 r=spin((a==3?4.5:-6.7)*time);P.xy=r*(P.xy-c)+c;N.xy=r*N.xy;
  }
  if(a==6){
   vec2 c=vec2(818.,109.);mat2 r=spin(time*5.);P.yz=r*(P.yz-c)+c;N.yz=r*N.yz;
  }
  gl_Position=project(P);
 }`,`
 in vec3 P,N,base;
 in vec2 uv,st;
 flat in vec3 kind;
 uniform vec3 eye;
 uniform sampler2D ao,signs;
 uniform vec4 heat;
 uniform float focus;
 out vec4 color;
 float sat(float a){return clamp(a,0.,1.);}
 float rnd(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float grain(vec2 p){vec2 i=floor(p),b=smoothstep(vec2(0),vec2(1),fract(p));return mix(mix(rnd(i),rnd(i+vec2(1,0)),b.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),b.x),b.y);}
 vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 vec3 fresnel(vec3 F,float v){return F+(1.-F)*pow(1.-sat(v),5.);}
 vec3 ggx(vec3 n,vec3 v,vec3 l,float r,vec3 F){
  vec3 h=normalize(v+l);float nh=sat(dot(n,h)),nv=sat(dot(n,v)),nl=sat(dot(n,l));
  float a=r*r,b=a*a,d=nh*nh*(b-1.)+1.,k=(r+1.)*(r+1.)*.125;
  return fresnel(F,dot(v,h))*b*nl/(12.566*d*d*(nv*(1.-k)+k)*(nl*(1.-k)+k));
 }
 float panel(float x,float width,float b){return 1.-smoothstep(width-b,width+b,abs(x));}
 vec3 room(vec3 r,float blur){
  float b=.02+blur*blur*.52;
  float x=atan(r.x,r.z),y=r.y;
  vec3 sky=mix(vec3(.49,.47,.43),vec3(.32,.37,.44),smoothstep(-.1,.35,-y));
  sky*=.19+.81*smoothstep(.03,.38,abs(y+.05));
  sky+=vec3(3.5,3.38,3.12)*panel(x+.92,.38,b)*panel(y+.16,.63,b);
  sky+=vec3(2.8,3.,3.5)*panel(x-1.24,.18,b)*panel(y+.18,.75,b);
  sky+=vec3(3.)*smoothstep(.67-b,.73+b,-y)+vec3(1.8)*panel(y+.4,.11,b)*panel(x,.61,b);
  sky+=vec3(1.7,1.89,2.3)*panel(abs(x)-2.54,.26,b);
  return sky;
 }
 void main(){
  int id=int(kind.x);
  float shadow=texture(ao,uv).r;
  if(id==13){
   float a=sat((1.-shadow)*.66)*(1.-smoothstep(.31,.49,max(abs(st.x-.5),abs(st.y-.5))))*(1.-focus);
   color=vec4(vec3(.12,.11,.09)*a,a);return;
  }
  vec3 v=normalize(eye-P),n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  float sel=kind.y==section?1.:0.;
  float opacity=1.;
  if(kind.z<0.)opacity=1.-smoothstep(0.,.83,cut*sel);
  if(kind.z>0.){shadow=.85;opacity=smoothstep(.1,.69,cut);}
  if(sel==0.)opacity*=1.-smoothstep(.27,.95,cut);
  if(opacity<1.&&rnd(gl_FragCoord.xy)>=opacity)discard;
  vec2 surface=base.xy+base.z*vec2(.56,.75);
  float fleck=rnd(floor(surface*4.))-.5;
  float brush=grain(vec2(surface.x*.25,base.y*7.+base.z*.013))-.5;
  float r=.41,metal=0.;
  vec3 paint=vec3(.79,.755,.672);
  if(id==1||id==24){paint=id==1?vec3(.021,.026,.035):vec3(.04,.052,.067);r=.51;metal=.37;}
  if(id==2){paint=vec3(.60,.242,.009);r=.30;metal=.13;}
  if(id==3||id==5||id==6||id==20||id==21||id==17){
   metal=.82;r=id==3?.23:id==6?.32:.39;
   paint=vec3(.54,.59,.65)*(id==5?.6:1.);
   paint*=1.+.19*brush+.08*fleck;
   if(id==6){
    float spangle=grain(surface*.83)*.4+grain(surface*.35)*.6-.5;
    paint*=1.08+.36*spangle;n=normalize(n+vec3(spangle*.066,brush*.06,0.));
   }
   if(id==17){paint*=.47+.33*fleck;r=.69;}
   if(id==20||id==21){
    vec2 a=id==20?vec2(base.x*.96+base.y*.28,base.z):vec2(base.x,atan(base.y-818.,base.z-109.)*49.);
    vec2 cell=a/vec2(4.,3.);float d=length(fwidth(cell));cell.x+=.5*mod(floor(cell.y),2.);
    vec2 h=fract(cell)-.5;
    float pit=1.-smoothstep(.21,.34,length(h));
    if(id==21&&pit>.53)discard;
    paint*=mix(1.-.91*pit+1.5*h.y*panel(length(h)-.31,.08,.05),.65,smoothstep(.35,1.,d));r=.5;
   }
  }
  if(id==12||id==14||id==15)shadow=.91; if(id==4||id==7||id==23){paint=id==23?vec3(.056,.052,.046):vec3(.008,.010,.014);r=id==23?.68:.33;}
  if(id==9||id==10){paint=id==9?vec3(.02,.53,.25):vec3(1.,.135,.012);r=.2;}
  if(id==11||id==12||id==14||id==15){
   float row=id==14?0.:id==12?1.:id==11?2.:3.;
   vec4 text=texture(signs,vec2(st.x,(st.y+row)*.25));
   if(text.a<.4)discard;
   paint=pow(text.rgb,vec3(2.2));metal=id==11?.55:0.;r=id==15?.36:.43;
  }
  float hot=heat[int(kind.y)-1],dim=dot(heat,vec4(1.))-hot;
  vec3 key=normalize(vec3(-.58,-.74,.51)),edge=normalize(vec3(.87,-.44,-.53));
  vec3 F=mix(vec3(.04),paint,metal);
  float nv=sat(dot(n,v)),nl=sat(dot(n,key));
  vec3 reflection=room(reflect(-v,n),r);
  float irradiance=(.34-.21*n.y+.085*n.z+.62*nl+.29*sat(dot(n,edge)));
  float ambient=.084+.916*pow(shadow,1.35);
  vec3 energy=paint*(1.-metal)*irradiance*1.45*(1.+.035*fleck);
  energy+=ggx(n,v,key,r,F)*1.22+ggx(n,v,edge,r,F)*1.65;
  energy+=reflection*fresnel(F,nv)*(.79-.3*r);
  energy*=ambient;
  energy+=hot*vec3(1.,.69,.27)*(.18*paint+.27*pow(1.-nv,3.)+.15*sat(dot(n,edge)))*shadow;
  energy*=mix(1.,.26,cut*(kind.z>0.?0.:1.));
  if(kind.z>0.){
    float contact=1.;
    if(section==1.)contact=.49+.51*smoothstep(0.,20.,73.-abs(P.x-965.));
    if(section==2.)contact=.41+.59*smoothstep(0.,12.,abs(P.x-674.));
    if(section==3.)contact=.53+.47*smoothstep(0.,35.,P.z+25.);
    if(section==4.)contact=.42+.58*smoothstep(0.,32.,80.-abs(P.x-393.));
    energy=(energy+vec3(.017,.014,.010)*(.3+sat(n.y)))*contact;
   }
  vec3 col=pow(film(energy),vec3(.4545));
  col=mix(col,vec3(dot(col,vec3(.25,.65,.10))),dim*.37)*(1.-dim*.19);
  color=vec4(col,1.);
 }`);
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.useProgram(model);
 const {Q,size,height,exterior}=riceMill();
 const buf=new Float32Array(Q.length*52),idx=new Uint32Array(Q.length*6);
 let at=0;
 Q.forEach(({p,n,x=0,y=0,w=1,h=1,m,stage,motion},i)=>{
  for(let j=0;j<4;j++){
   const u=+(j===1||j===2),v=+(j>=2);
   buf.set(p[j],at);buf.set(n[j],at+3);at+=6;
   buf[at++]=m;buf[at++]=stage;buf[at++]=motion;
   buf[at++]=(x+.5+u*(w-1))/size;buf[at++]=(y+.5+v*(h-1))/height;buf[at++]=u;buf[at++]=v
  }
  let q=i*4;idx.set([q,q+1,q+2,q,q+2,q+3],i*6)
 })
 for(let [type,b] of [[gl.ARRAY_BUFFER,buf],[gl.ELEMENT_ARRAY_BUFFER,idx]]){gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,b,gl.STATIC_DRAW)}
 let offset=0;
 ;[3,3,3,2,2].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,52,offset);offset+=n*4});
 const labels=document.createElement('canvas');labels.width=1024;labels.height=1024;
 const c=labels.getContext('2d');
 function mark(x,y,w,h){
  c.save();c.translate(x,y);c.scale(w/456,h/94);c.translate(-24,-33);
  for(const [d,color] of window.mark){c.fillStyle=color;c.fill(new Path2D(d),'evenodd')}
  c.restore()
 }
 mark(1,18,1021,220);
 c.fillStyle='#14171b';c.font='bold 197px Arial';c.fillText('GV-RM15T',12,459,1000);
 c.fillStyle='#b1b3b4';c.fillRect(0,512,1024,256);mark(36,525,730,50);
 c.fillStyle='#262627';for(let y=590;y<760;y+=21)c.fillRect(31,y,962,3);
 for(let x of [32,184,590,722,990])c.fillRect(x,590,3,169);
 c.save();c.translate(512,963);c.scale(4,1);
 c.fillStyle='#f4f2ee';c.fillRect(-128,-195,256,256);
 for(let i=-15;i<=15;i++){
  c.save();c.rotate(i*.044);c.fillStyle=i>10?'#bf3821':'#171717';c.fillRect(-1.75,-153,3.5,i%5?17:32);c.restore()
 }
 c.fillStyle="#15171c";c.rotate(-.26);c.fillRect(-3,-142,6,145);c.beginPath();c.arc(0,0,11,0,Math.PI*2);c.fill();c.restore();
 c.fillStyle='#fff4';c.beginPath();c.moveTo(0,770);c.lineTo(670,770);c.lineTo(210,1000);c.lineTo(0,1000);c.fill();
 await light.decode();if(height!==light.height)throw Error('Light map '+height+' / '+light.height);
 for(let [i,src,key] of [[0,light,'ao'],[1,labels,'signs']]){
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
  if(i)gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,i?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  gl.uniform1i(gl.getUniformLocation(model,key),i)
 }
 const particles=program(`
 layout(location=0) in vec3 point;
 layout(location=1) in vec3 info;
 uniform float ratio;
 out float angle,material;
 void main(){gl_Position=project(point);gl_PointSize=info.z*ratio/gl_Position.w;angle=info.x;material=info.y;}
 `,`
 in float angle,material;
 uniform float alpha;
 out vec4 color;
 void main(){
  vec2 d=(gl_PointCoord-.5)*2.;d=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*d;
  float r=length(d*vec2(1.,material==4.?5.:1.91));
  vec3 tint=material==0.?vec3(1.,.70,.16):material==1.?vec3(.9,.54,.23):material==2.?vec3(1.,.98,.93):material==3.?vec3(.33,.31,.29):vec3(.69,.92,1.);
  float a=(1.-smoothstep(.64,1.,r))*alpha;
  if(material==4.)a*=.69-.23*d.x;
  color=vec4((tint*(.92-.38*d.y)+.07)*a,a);
 }`);
 const stream=gl.createVertexArray();gl.bindVertexArray(stream);
 const floats=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,floats);
 for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i)}
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const points=new Float32Array(18000);
 function draw(w,h,[cx,cy,cz,yaw,pitch,span],heat,stage,cut,time,flow,focus,ratio){
  const a=Math.cos(yaw),b=Math.sin(yaw),t=Math.cos(pitch),u=Math.sin(pitch),mat=[a,u*b,t*b,0,t,-u,-b,u*a,t*a],center=[cx,cy,cz];
  const s=Math.min(w/span,h/(span*.84));
  const px=ratio||Math.min(Math.max(1.6,devicePixelRatio),2.6,Math.sqrt(2740000/(w*h)));
  if(canvas.width!==Math.round(w*px)||canvas.height!==Math.round(h*px)){canvas.width=Math.round(w*px);canvas.height=Math.round(h*px)}
  gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  function use(p,va){
   gl.useProgram(p);gl.bindVertexArray(va);let loc=k=>gl.getUniformLocation(p,k);
   gl.uniformMatrix3fv(loc('view'),false,mat);gl.uniform3fv(loc('center'),center);gl.uniform2f(loc('scale'),2*s/w,-2*s/h);
   gl.uniform1f(loc('cut'),cut);gl.uniform1f(loc('section'),stage);gl.uniform1f(loc('time'),time);return loc
  }
  let loc=use(model,vao);
  gl.uniform3fv(loc('eye'),center.map((v,i)=>v+mat[3*i+2]*5300));
  gl.uniform4fv(loc('heat'),heat);gl.uniform1f(loc('focus'),focus);
  gl.drawElements(gl.TRIANGLES,(cut>0?idx.length:exterior*6),gl.UNSIGNED_INT,0);
  if(flow>0||cut>.1){
   let n=0;
   const lane=(path,count,speed,color,rad,jitter=0)=>{
    if(!cut){
     const ext=[path[0]];
     for(let i=1;i<path.length-1;i++){
      const c=path[i],a=path[i-1],b=path[i+1];
      for(let j=0;j<=7;j++){
       let u=j/7;
       ext.push(c.map((v,k)=>v+.125*((a[k]-v)*(1-u)**2+(b[k]-v)*u*u)))
      }
     }
     ext.push(path.at(-1));path=ext
    }
    let dist=[0];for(let i=1;i<path.length;i++)dist.push(dist[i-1]+Math.hypot(...path[i].map((x,k)=>x-path[i-1][k])));
    for(let j=0;j<count;j++){
     let r=(j/count+time*speed)%1*dist.at(-1),k=1;while(r>dist[k])k++;
     let p=path[k-1],q=path[k],f=(r-dist[k-1])/(dist[k]-dist[k-1]);
     for(let i=0;i<3;i++)points[n++]=p[i]+(q[i]-p[i])*f+jitter*Math.sin(j*66.73+i*20.346+f*.36+j*j*.95)*(i===2?2:.65);
     points[n++]=Math.atan2(q[1]-p[1],q[0]-p[0])+Math.sin(j*23)*jitter*.088;
     points[n++]=color;points[n++]=rad
    }
   }
   if(cut>.1)paths[stage](lane);
   else paths[0](lane);
   loc=use(particles,stream);gl.bindBuffer(gl.ARRAY_BUFFER,floats);
   gl.bufferData(gl.ARRAY_BUFFER,points.subarray(0,n),gl.DYNAMIC_DRAW);
   gl.uniform1f(loc('ratio'),px*(cut>.1?s:Math.max(.52,s)));
   gl.depthMask(false);
   for(let [test,opacity] of [[gl.GREATER,cut>.1?.15:.57],[gl.LEQUAL,1]]){
    gl.depthFunc(test);gl.uniform1f(loc('alpha'),opacity*(cut>.1?cut:flow));gl.drawArrays(gl.POINTS,0,n/6)
   }
   gl.depthMask(true);gl.depthFunc(gl.LESS)
  }
  return ([x,y,z])=>{
   x-=cx;y-=cy;z-=cz;let k=s/(1-(t*b*x-u*y+t*a*z)/5300);
   return [w/2+k*(a*x-b*z),h/2+k*(u*b*x+t*y+u*a*z)]
  }
 }
 return draw
}
const paths=[
 l=>{
  l([[1240,810,228],[1147,912,66],[1147,236,42],[1142,211,48],[997,351,70],[967,391,14],[963,595,60]],108,.18,0,12,2);
  l([[963,595,60],[865,642,94],[707,717,-72],[705,242,-38],[684,450,94],[683,562,47],[674,660,64]],90,.17,0,12,2);
  l([[674,660,64],[694,718,-118],[684,245,-72],[568,276,-45],[540,362,24],[529,414,63]],75,.2,1,11,1);
  l([[529,414,63],[343,365,37],[387,464,60],[413,570,76],[395,686,79],[393,816,125],[269,788,94],[225,859,111]],74,.21,2,12,2);
  l([[512,438,105],[575,495,118],[640,537,130],[675,545,94],[675,589,63]],19,.56,0,10)
 },
 l=>{
  l([[970,529,52],[965,608,52],[902,622,62],[875,648,92]],71,.42,0,5.3,9);
  l([[970,612,56],[1021,601,60],[1030,680,76]],23,.49,3,6,4);
  for(let x=918;x<=1014;x+=21)l([[x,646,58],[x-8,590,44],[x+4,522,25]],10,.58,4,10,3)
 },
 l=>{
  l([[674,598,27],[674,657,39]],26,.63,0,4.1,3);
  l([[674,658,38],[673,683,41],[676,725,47]],29,.71,1,4,5);
  l([[674,674,53],[691,685,53],[724,669,62],[735,621,85]],24,.62,0,4.5,5);
  for(let k=0;k<3;k++)l([[630,687+k*5,67],[696,689+k*4,67],[737,650+k*7,87]],8,.82,4,7)
 },
 l=>{
  l([[535,399,19],[427,366,9],[332,336,3],[328,403,32]],95,.3,1,5,10);
  l([[352,365,87],[460,396,85],[542,423,77],[587,494,99]],70,.34,0,5.7,9)
 },
 l=>{
  l([[452,745,116],[451,789,125],[416,801,146]],36,.54,1,5,5);
  l([[419,801,146],[384,825,151],[315,837,148],[281,808,136],[238,847,106]],72,.38,2,6.2,9);
  for(let k=0;k<6;k++)l([[342+k*18,829,145],[324+k*19,865,159],[326+k*19,893,144]],6,.77,4,10,3);
  l([[425,834,145],[398,867,155],[345,905,162]],46,.61,1,3,10)
 }
]
window.mark=[["M46 34.24L62.64 34.24L62.64 43.08L44.96 68.04L44.96 91.96L62.64 116.92L62.64 125.76L46 125.76L26.24 106L26.24 54Z", "#1C1F23"], ["M81.36 34.24L98 34.24L117.76 54L117.76 106L98 125.76L81.36 125.76L81.36 116.92L99.04 91.96L99.04 68.04L81.36 43.08Z", "#1C1F23"], ["M72 46.72L89.16 80L72 113.28L54.84 80Z", "#C89216"], ["M148.96 52L171.92 52 180.88 60.96 180.88 68.35 170.13 68.35 170.13 64.54 167.44 61.86 153.44 61.86 150.75 64.54 150.75 95.46 153.44 98.14 167.44 98.14 170.13 95.46 170.13 85.38 159.71 85.38 159.71 76.19 180.88 76.19 180.88 99.04 171.92 108 148.96 108 140 99.04 140 60.96ZM188.94 52L220.08 52 228.59 60.51 228.59 76.42 220.53 84.48 218.51 84.48 229.49 108 217.62 108 207.76 85.15 199.7 85.15 199.7 108 188.94 108ZM199.7 61.86L215.15 61.86 217.84 64.54 217.84 73.06 215.15 75.74 199.7 75.74ZM250.43 52L262.98 52 278.54 108 267.01 108 263.98 96.35 249.42 96.35 246.4 108 234.86 108ZM256.7 64.32L251.66 86.94 261.74 86.94ZM285.71 52L296.46 52 296.46 108 285.71 108ZM305.87 52L317.3 52 336 86.5 336 52 346.75 52 346.75 108 335.33 108 316.62 73.5 316.62 108 305.87 108ZM352.8 52L364.34 52 374.64 92.77 384.94 52 396.48 52 380.91 108 368.37 108ZM408.91 52L421.46 52 437.02 108 425.49 108 422.46 96.35 407.9 96.35 404.88 108 393.34 108ZM415.18 64.32L410.14 86.94 420.22 86.94ZM443.97 52L454.72 52 454.72 97.92 477.57 97.92 477.57 108 443.97 108Z", "#1C1F23"]];
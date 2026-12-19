(function(){
'use strict';
const $=id=>document.getElementById(id), W=OrbitWorld;
const colors=['#68e6d3','#ffbd5b','#fc7fa7','#9aa4ff','#a5ed79','#ef946e','#74c1ff','#db9cf6'];
const canvas=$('gameCanvas'),ctx=canvas.getContext('2d',{alpha:false});
let running=false,room=null,self=null,token=null,snap=null,received=0,last=null,raf=0,yaw=0,pitch=.46,keys=new Set(),counts={jump:0,dive:0,punch:0},joystick={x:0,z:0},slideTouch=false,sending=false,lastSend=0,display=new Map(),camera=null,grabNotice=0,drag=null,joyId=null,paused=false,finishedShown=false,frame=0,lastFrame=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t;
const V=(x,y,z)=>({x,y,z}), sub=(a,b)=>V(a.x-b.x,a.y-b.y,a.z-b.z),dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,cross=(a,b)=>V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x),norm=a=>{let l=Math.hypot(a.x,a.y,a.z)||1;return V(a.x/l,a.y/l,a.z/l);};
function resize(){const d=Math.min(devicePixelRatio||1,1.65),w=Math.max(1,Math.floor(canvas.clientWidth*d)),h=Math.max(1,Math.floor(canvas.clientHeight*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}}
let faces=[],basis,screenW,screenH,focal;
const shades=new Map();
function shade(hex,k){const c=hex+':'+k;if(shades.has(c))return shades.get(c);let n=parseInt(hex.slice(1),16),v='#'+[n>>16&255,n>>8&255,n&255].map(i=>clamp(Math.round(i*k),0,255).toString(16).padStart(2,'0')).join('');shades.set(c,v);return v;}
function transform(v){let d=sub(v,basis.eye);return V(dot(d,basis.right),dot(d,basis.up),dot(d,basis.forward));}
function project(v){return {x:screenW/2+v.x*focal/v.z,y:screenH*.53-v.y*focal/v.z};}
function poly(vertices,color,stroke=null,always=false){
 let p=vertices.map(transform),n=0.15,clipped=[];
 for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length],ai=a.z>=n,bi=b.z>=n;if(ai)clipped.push(a);if(ai!==bi){let k=(n-a.z)/(b.z-a.z);clipped.push(V(lerp(a.x,b.x,k),lerp(a.y,b.y,k),n));}}
 if(clipped.length<3)return;let pts=clipped.map(project);
 if(pts.every(p=>p.x<0)||pts.every(p=>p.x>screenW)||pts.every(p=>p.y<0)||pts.every(p=>p.y>screenH))return;
 let depth=clipped.reduce((s,v)=>s+v.z,0)/clipped.length;faces.push({pts,color,stroke,depth:always?200:depth});
}
function box(x,y,z,w,h,d,c,rot=0,outline=false){let ca=Math.cos(rot),sa=Math.sin(rot);let at=(a,b,e)=>V(x+a*ca+e*sa,y+b,z-a*sa+e*ca);
 let a=at(-w/2,-h/2,-d/2),b=at(w/2,-h/2,-d/2),f=at(w/2,-h/2,d/2),g=at(-w/2,-h/2,d/2),A=at(-w/2,h/2,-d/2),B=at(w/2,h/2,-d/2),F=at(w/2,h/2,d/2),G=at(-w/2,h/2,d/2);
 let e=outline?'#dcefff35':null;
 const eyeX=(basis.eye.x-x)*ca-(basis.eye.z-z)*sa,eyeZ=(basis.eye.x-x)*sa+(basis.eye.z-z)*ca;
 if(basis.eye.y>=y+h/2){let nx=outline?Math.max(1,Math.ceil(w/1.35)):1,nz=outline?Math.max(1,Math.ceil(d/1.35)):1;for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){let x1=-w/2+i*w/nx,x2=x1+w/nx,z1=-d/2+j*d/nz,z2=z1+d/nz;poly([at(x1,h/2,z1),at(x1,h/2,z2),at(x2,h/2,z2),at(x2,h/2,z1)],shade(c,1.12+((i+j)%2)*.035),outline?'#dcefff23':null);}}
 if(eyeZ<-d/2)poly([a,b,B,A],shade(c,.78),e);if(eyeX>w/2)poly([b,f,F,B],shade(c,.88),e);if(eyeZ>d/2)poly([f,g,G,F],shade(c,.64),e);if(eyeX<-w/2)poly([g,a,A,G],shade(c,.96),e);if(basis.eye.y<y-h/2)poly([a,g,f,b],shade(c,.58),e);
}
function lowpoly(x,y,z,r,h,c,rot=0){let a=[],b=[],n=8;for(let i=0;i<n;i++){let t=i/n*Math.PI*2+rot;a.push(V(x+Math.sin(t)*r,y-h*.33,z+Math.cos(t)*r));b.push(V(x+Math.sin(t)*r*.9,y+h*.25,z+Math.cos(t)*r*.9));}let top=V(x,y+h*.52,z),bottom=V(x,y-h*.55,z);for(let i=0;i<n;i++){let j=(i+1)%n,k=.82+.2*Math.sin(i/n*Math.PI*2+.7);poly([a[i],a[j],b[j],b[i]],shade(c,k));poly([b[i],b[j],top],shade(c,k*1.14));poly([a[j],a[i],bottom],shade(c,k*.8));}}
function marker(b){let y=b.y+.014,x=b.x,z=b.z,w=b.w*.46,d=b.d*.46;
 if(b.finish){for(let i=0;i<8;i++)for(let j=0;j<6;j++){let dx=w*2/8,dz=d*2/6,xx=x-w+i*dx,zz=z-d+j*dz;poly([V(xx,y,zz),V(xx+dx,y,zz),V(xx+dx,y,zz+dz),V(xx,y,zz+dz)],(i+j)%2===0?'#e5ffef':'#22998c');}}
 else{for(let i=0;i<Math.ceil(w*2);i++){let dx=w*2/Math.ceil(w*2),xx=x-w+i*dx;poly([V(xx,y,z+d-.22),V(xx+dx,y,z+d-.22),V(xx+dx,y,z+d),V(xx,y,z+d)],'#73ffdf');}poly([V(x-.45,y+.01,z-.2),V(x+.45,y+.01,z-.2),V(x,y+.01,z+.6)],'#d6fffc');}}
function avatar(p,t){const c=colors[p.color%colors.length];let a=p.angle,dx=Math.sin(a),dz=Math.cos(a),rx=Math.cos(a),rz=-Math.sin(a),moving=!p.ground?0:Math.min(1,p.speed/2),stride=Math.sin(t*13+p.color)*.105*moving;
 let crouch=!!(p.slide||p.dive),bodyY=p.y+(crouch?.31:.57),headY=p.y+(crouch?.48:1.04);
 let shift=crouch?.32:0;
 if(p.ground)poly([V(p.x-.33,p.y+.009,p.z-.36),V(p.x+.33,p.y+.009,p.z-.36),V(p.x+.33,p.y+.009,p.z+.36),V(p.x-.33,p.y+.009,p.z+.36)],'#18233786');
 if(crouch)box(p.x-dx*shift,bodyY,p.z-dz*shift,.50,.28,.72,c,a);else lowpoly(p.x,bodyY,p.z,.30,.56,c,a);
 lowpoly(p.x+dx*shift,headY,p.z+dz*shift,.28,.48,c,a);
 let eyeX=p.x+dx*(shift+.235),eyeZ=p.z+dz*(shift+.235);
 box(eyeX,headY+.025,eyeZ,.27,.11,.08,'#18283c',a);
 box(eyeX+rx*.065,headY+.03,eyeZ+rz*.065,.035,.035,.092,'#bdfbff',a);
 for(const side of [-1,1]){let off=side*.19,delta=side*stride;if(!crouch)box(p.x+rx*off+dx*delta,p.y+.16,p.z+rz*off+dz*delta,.17,.28,.23,shade(c,.64),a);let punch=p.punch>0&&side===1?.40:0;box(p.x+rx*side*.32+dx*punch,bodyY+.02,p.z+rz*side*.32+dz*punch,.19,.26,punch?.40:.22,shade(c,.88),a);}
}
function draw(now){if(!running)return;resize();screenW=canvas.width;screenH=canvas.height;focal=Math.min(screenW,screenH)*.97;const dt=Math.min(.06,(now-lastFrame)/1000||.016);lastFrame=now;let s=snap;if(!s){ctx.fillStyle='#111f32';ctx.fillRect(0,0,screenW,screenH);ctx.fillStyle='white';ctx.font='20px system-ui';ctx.textAlign='center';ctx.fillText('Loading course…',screenW/2,screenH/2);raf=requestAnimationFrame(draw);return;}
 const t=s.t+Math.min(.10,(now-received)/1000),spec=W.maps[s.key];
 for(const p of s.players){let q=display.get(p.id);if(!q||Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)>4||q.alive!==p.alive){q={...p,speed:0};display.set(p.id,q);}else{let oldX=q.x,oldZ=q.z,k=1-Math.exp(-dt*20),ang=Math.atan2(Math.sin(p.angle-q.angle),Math.cos(p.angle-q.angle));Object.assign(q,p,{x:lerp(q.x,p.x,k),y:lerp(q.y,p.y,k),z:lerp(q.z,p.z,k),angle:q.angle+ang*k});q.speed=Math.hypot(q.x-oldX,q.z-oldZ)/Math.max(dt,.001);}}
 let local=display.get(self.id);let target=local?.alive&&!local?.finished?local:[...display.values()].find(p=>p.alive&&!p.finished)||local;
 if(!target)target={x:0,y:0,z:0};let distance=7.6,desired=V(target.x-Math.sin(yaw)*distance*Math.cos(pitch),target.y+1.15+distance*Math.sin(pitch),target.z-Math.cos(yaw)*distance*Math.cos(pitch));if(!camera||Math.hypot(camera.x-desired.x,camera.y-desired.y,camera.z-desired.z)>10)camera=desired;else{let k=1-Math.exp(-dt*13);camera=V(lerp(camera.x,desired.x,k),lerp(camera.y,desired.y,k),lerp(camera.z,desired.z,k));}
 let look=V(target.x+Math.sin(yaw)*1.8,target.y+.75,target.z+Math.cos(yaw)*1.8),forward=norm(sub(look,camera)),right=norm(cross(V(0,1,0),forward)),up=norm(cross(forward,right));basis={eye:camera,forward,right,up};
 let gradient=ctx.createLinearGradient(0,0,0,screenH);gradient.addColorStop(0,spec.sky);gradient.addColorStop(.8,spec.fog);gradient.addColorStop(1,spec.floor);ctx.fillStyle=gradient;ctx.fillRect(0,0,screenW,screenH);
 // Distant stars and clouds are original procedural scenery.
 ctx.fillStyle='#ffffff45';for(let i=0;i<55;i++){let x=((i*197.27+yaw*110)%screenW+screenW)%screenW,y=((i*71.37)% (screenH*.55));ctx.fillRect(x,y,1.4+(i%3)*.55,1.4+(i%3)*.55);}
 faces=[];const world=W.layout(s.key,t,s.broken);
 if(s.key==='lava'){let y=-3.3;poly([V(-85,y,-85),V(85,y,-85),V(85,y,160),V(-85,y,160)],'#a43c36',null,true);for(let j=0;j<14;j++)for(let i=0;i<8;i++){let x=(i-4)*9,z=j*7-15;poly([V(x,y+.01,z),V(x+5,y+.01,z+1),V(x+7,y+.01,z+2),V(x+2,y+.01,z+2.2)],j%2?'#e9613c':'#f88742',null,true);}}
 if(s.key==='lava'){for(let i=0;i<9;i++){let x=(i%2?1:-1)*(22+(i%3)*8),z=5+i*10,h=4+(i%4)*2;let color=i%2?'#703547':'#813b42';poly([V(x-6,-3.3,z-6),V(x+6,-3.3,z-6),V(x,h,z)],color);poly([V(x+6,-3.3,z-6),V(x+6,-3.3,z+6),V(x,h,z)],'#572d3d');poly([V(x-6,-3.3,z+6),V(x-6,-3.3,z-6),V(x,h,z)],'#943f48');}}
 if(s.key==='tower'){for(let i=0;i<7;i++){let x=(i%2?1:-1)*(12+i%3*6),z=i*8+9;box(x,3,z,3.8,14+i*2,3.8,'#35566b',0);}}
 for(const b of world.platforms){box(b.x,b.y-b.h/2,b.z,b.w,b.h,b.d,b.color,0,true);if(b.checkpoint!=null||b.finish)marker(b);else if(!b.wall&&!b.tile){poly([V(b.x-b.w*.40,b.y+.006,b.z-b.d*.40),V(b.x+b.w*.40,b.y+.006,b.z-b.d*.40),V(b.x+b.w*.40,b.y+.006,b.z-b.d*.34),V(b.x-b.w*.40,b.y+.006,b.z-b.d*.34)],'#ffffff38');}}
 for(const h of world.hazards){box(h.x,h.y,h.z,h.w,h.h,h.d,h.color,0,true);if(h.type==='laser'){box(h.x,h.y,h.z,h.w*.96,h.h*.27,h.d*1.03,'#ffb4bc');}else if(h.type==='gate'){box(h.x,h.y+.38,h.z,h.w*.75,.10,h.d+.03,'#e1cfff');}}
 for(const p of display.values())if(p.alive&&!p.finished)avatar(p,t);
 faces.sort((a,b)=>b.depth-a.depth);ctx.lineJoin='round';for(const f of faces){ctx.beginPath();f.pts.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();ctx.fillStyle=f.color;ctx.fill();if(f.stroke){ctx.strokeStyle=f.stroke;ctx.lineWidth=.9;ctx.stroke();}}
 for(const p of display.values()){if(!p.alive||p.finished)continue;let v=transform(V(p.x,p.y+1.47,p.z));if(v.z<.3||v.z>28)continue;let point=project(v);ctx.textAlign='center';ctx.font='bold '+Math.max(11,Math.min(19,focal/v.z*.13))+'px system-ui';ctx.strokeStyle='#101925';ctx.lineWidth=3;ctx.strokeText(p.id===self.id?'YOU':p.name,point.x,point.y);ctx.fillStyle=p.id===self.id?'#92ffe4':'white';ctx.fillText(p.id===self.id?'YOU':p.name,point.x,point.y);}
 if(local){$('diveCharge').style.width=(1-clamp(local.diveCD/.5,0,1))*100+'%';$('punchCharge').style.width=(1-clamp(local.punchCD/.75,0,1))*100+'%';$('gameNotice').textContent=s.done?'':local.grab>0?'LEDGE GRAB — JUMP TO CLIMB':local.finished?'FINISHED — waiting for others':!local.alive?'ELIMINATED — spectating':local.stun>0?'STUNNED':'';}
 if(now-lastSend>=50){lastSend=now;send();}
 raf=requestAnimationFrame(draw);
}
function send(){if(!running||sending||!snap||snap.done)return;let x=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+joystick.x,z=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0)+joystick.z;if(paused){x=z=0;}let l=Math.hypot(x,z);if(l>1){x/=l;z/=l;}let mx=x*Math.cos(yaw)+z*Math.sin(yaw),mz=z*Math.cos(yaw)-x*Math.sin(yaw);sending=true;fetch('/api/input',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,x:mx,z:mz,...counts,slide:!paused&&(keys.has('shift')||slideTouch)})}).catch(()=>{}).finally(()=>{sending=false;});}
function actions(key){if(key===' '||key==='spacebar')return'jump';if(key==='e')return'dive';if(key==='f')return'punch';}
window.addEventListener('keydown',e=>{if(!running)return;let k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','e','f','shift','escape'].includes(k))e.preventDefault();if(k==='escape'&&!e.repeat){menu(!paused);return;}if(!paused&&!keys.has(k)){let a=actions(k);if(a)counts[a]++;}keys.add(k);});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();joystick={x:0,z:0};slideTouch=false;});
canvas.addEventListener('pointerdown',e=>{if(!running||paused)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;yaw+=(e.clientX-drag.x)*.007;pitch=clamp(pitch+(e.clientY-drag.y)*.003,.18,.78);drag.x=e.clientX;drag.y=e.clientY;});for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>drag=null);
function joy(e){let b=$('joystick').getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width*.36),z=-(e.clientY-b.top-b.height/2)/(b.height*.36),l=Math.hypot(x,z);if(l>1){x/=l;z/=l;}joystick={x,z};$('stick').style.transform='translate('+x*b.width*.29+'px,'+(-z*b.width*.29)+'px)';}
$('joystick').addEventListener('pointerdown',e=>{joyId=e.pointerId;$('joystick').setPointerCapture(e.pointerId);joy(e);});$('joystick').addEventListener('pointermove',e=>{if(e.pointerId===joyId)joy(e);});for(let ev of ['pointerup','pointercancel','lostpointercapture'])$('joystick').addEventListener(ev,e=>{if(e.pointerId!==joyId)return;joyId=null;joystick={x:0,z:0};$('stick').style.transform='';});
document.querySelectorAll('[data-control]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);let a=b.dataset.control;if(a==='slide'){slideTouch=true;b.classList.add('held');}else counts[a]++;});for(let ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>{if(b.dataset.control==='slide'){slideTouch=false;b.classList.remove('held');}});});
function menu(v){paused=v;keys.clear();joystick={x:0,z:0};slideTouch=false;$('gamePause').hidden=!v;}
$('gameMenu').onclick=()=>menu(true);$('resumeGame').onclick=()=>menu(false);
function start(r,me,secret){stop();running=true;room=r;self=me;token=secret;snap=null;camera=null;lastFrame=performance.now();yaw=0;pitch=.46;counts={jump:0,dive:0,punch:0};finishedShown=false;paused=false;$('results').hidden=true;$('gamePause').hidden=true;$('hostBack').hidden=r.host!==me.id;$('gameMap').textContent=W.maps[r.map].name;$('gameMode').textContent=W.maps[r.map].mode.toUpperCase();raf=requestAnimationFrame(draw);}
function stop(){running=false;if(raf)cancelAnimationFrame(raf);raf=0;keys.clear();joystick={x:0,z:0};slideTouch=false;display.clear();snap=null;camera=null;drag=null;joyId=null;paused=false;}
function snapshot(s){if(!running)return;snap=s;received=performance.now();let me=s.players.find(p=>p.id===self.id);let n=Math.floor(s.t);$('gameTime').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');$('statLabel').textContent=W.maps[s.key].mode==='race'?'FALLS':'ALIVE';$('gameStat').textContent=W.maps[s.key].mode==='race'?(me?.deaths||0):s.players.filter(p=>p.alive&&!p.finished).length;
 if(frame++%5===0||s.done){let rows=s.players.map(p=>{let d=document.createElement('div'),i=document.createElement('i'),b=document.createElement('b');i.style.background=colors[p.color%colors.length];d.append(i,document.createTextNode(p.name));b.textContent=p.finished?'FIN':!p.alive?'OUT':W.maps[s.key].mode==='race'?'CP '+p.progress:'IN';d.append(b);return d;});$('gameRoster').replaceChildren(...rows);}
 if(s.done&&!finishedShown){finishedShown=true;menu(false);$('results').hidden=false;$('resultBack').hidden=room.host!==self.id;$('waitHost').textContent=room.host===self.id?'Choose another course in the lobby.':'Waiting for the host to return the room.';$('resultList').replaceChildren(...s.results.map((r,i)=>{let d=document.createElement('div');d.className='result-row';let n=document.createElement('span'),name=document.createElement('strong'),meta=document.createElement('small');n.textContent='#'+(i+1);name.textContent=r.name;meta.textContent=r.status+' · '+r.time.toFixed(1)+'s';d.append(n,name,meta);return d;}));}
}
window.OrbitGame={start,stop,snapshot,host:(r)=>{room=r;$('hostBack').hidden=r.host!==self?.id;$('resultBack').hidden=r.host!==self?.id;$('waitHost').textContent=r.host===self?.id?'Choose another course in the lobby.':'Waiting for the host to return the room.';}};
})();

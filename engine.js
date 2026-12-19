'use strict';
const W=require('./public/world');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const num=(n,a,b)=>Number.isFinite(n)?clamp(n,a,b):0;
const DT=1/40,R=.27;
function newMatch(key, roster, now=Date.now()){
 const m={key,started:now,t:0,players:{},broken:{},results:[],done:false,endedAt:null};
 roster.forEach((v,i)=>{const s=W.spawn(key,i);m.players[v.id]={id:v.id,name:v.name,color:i,x:s.x,y:s.y,z:s.z,vx:0,vy:0,vz:0,angle:0,ground:true,platform:key==='survivor'?null:key==='dash'?'arena':'start',checkpoint:{...s},progress:0,deaths:0,alive:true,finished:false,finishTime:null,slide:0,dive:0,punch:0,stun:0,grab:0,grabTarget:null,airDive:true,coyote:.12,jumpBuffer:0,wallCD:0,diveCD:0,punchCD:0,inv:1,last:{jump:0,dive:0,punch:0},input:{x:0,z:0,jump:0,dive:0,punch:0,slide:false},inputAt:now};});
 return m;
}
function input(m,id,b,now=Date.now()){
 const p=m.players[id];if(!p||m.done)return;
 let x=num(b.x,-1,1),z=num(b.z,-1,1),mag=Math.hypot(x,z);if(mag>1){x/=mag;z/=mag;}
 const counter=v=>Number.isSafeInteger(v)&&v>=0&&v<1e9?v:0;
 p.input={x,z,jump:counter(b.jump),dive:counter(b.dive),punch:counter(b.punch),slide:b.slide===true};p.inputAt=now;
}
function overlap(p,b,pad=R){return Math.abs(p.x-b.x)<b.w/2+pad&&Math.abs(p.z-b.z)<b.d/2+pad;}
function eliminate(m,p){if(!p.alive)return;p.alive=false;p.finishTime=m.t;m.results.push({id:p.id,name:p.name,time:m.t,status:'eliminated',deaths:p.deaths});}
function respawn(m,p){p.deaths++;if(W.maps[m.key].mode==='survival'){eliminate(m,p);return;}Object.assign(p,p.checkpoint,{vx:0,vy:0,vz:0,ground:true,platform:null,airDive:true,dive:0,slide:0,grab:0,grabTarget:null,stun:0,inv:.9,coyote:.12});}
function remove(m,id){let p=m?.players[id];if(!p)return;if(p.alive&&!p.finished)eliminate(m,p);p.disconnected=true;}
function step(m,dt=DT,now=Date.now()){
 if(m.done)return;m.t+=dt;
 let world=W.layout(m.key,m.t,m.broken),prevWorld=W.layout(m.key,Math.max(0,m.t-dt),m.broken),spec=W.maps[m.key];
 let active=Object.values(m.players).filter(p=>p.alive&&!p.finished);
 for(const p of active){
  const u=p.input, fresh=now-p.inputAt<400, mx=fresh?u.x:0,mz=fresh?u.z:0,mag=Math.hypot(mx,mz);
  const jump=u.jump!==p.last.jump,dive=u.dive!==p.last.dive,punch=u.punch!==p.last.punch;p.last={jump:u.jump,dive:u.dive,punch:u.punch};
  for(let k of ['slide','dive','punch','stun','grab','wallCD','diveCD','punchCD','inv','coyote','jumpBuffer'])p[k]=Math.max(0,p[k]-dt);
  if(jump)p.jumpBuffer=.14;
  if(mag>.08&&p.stun===0){p.angle=Math.atan2(mx,mz);}
  if(p.grabTarget){if(p.grab>0){
    p.vx=p.vz=p.vy=0;
    if(p.jumpBuffer>0){const b=p.grabTarget;p.x=clamp(p.x,b.x-b.w*.35,b.x+b.w*.35);p.z=clamp(p.z,b.z-b.d*.35,b.z+b.d*.35);p.y=b.y+.05;p.vy=5.8;p.grab=0;p.grabTarget=null;p.jumpBuffer=0;p.airDive=true;p.ground=false;}
    else continue;
   }else{p.grabTarget=null;p.vy=-3;}}
  if(p.ground){p.coyote=.13;p.airDive=true;}
  if(p.jumpBuffer>0&&p.stun===0&&(p.ground||p.coyote>0)){p.vy=8.5;p.ground=false;p.coyote=0;p.jumpBuffer=0;p.slide=0;p.platform=null;}
  else if(p.jumpBuffer>0&&!p.ground&&p.wallCD===0&&p.stun===0){
   const b=world.platforms.find(b=>p.y+1>b.y-b.h&&p.y<b.y+.1&&overlap(p,b,.42));
   if(b){let dx=p.x-b.x,dz=p.z-b.z,l=Math.hypot(dx,dz)||1;p.vx=dx/l*5.5;p.vz=dz/l*5.5;p.vy=8.1;p.wallCD=.4;p.jumpBuffer=0;p.airDive=true;}
  }
  if(dive&&!p.ground&&p.airDive&&p.diveCD===0&&p.stun===0){p.airDive=false;p.dive=.34;p.diveCD=.5;p.vx=Math.sin(p.angle)*11.8;p.vz=Math.cos(p.angle)*11.8;p.vy=Math.max(p.vy,1.1);}
  if(fresh&&u.slide&&p.ground&&p.stun===0&&mag>.05){if(p.slide===0)p.slide=.22;}
  if(punch&&p.punchCD===0&&p.stun===0){p.punch=.25;p.punchCD=.75;for(const target of active){if(target===p||target.inv>0)continue;let dx=target.x-p.x,dz=target.z-p.z,dist=Math.hypot(dx,dz);if(dist<1.75&&Math.abs(target.y-p.y)<1.1&&(dist<.25||(dx*Math.sin(p.angle)+dz*Math.cos(p.angle))/dist>-.18)){let strength=(target.dive>0||p.dive>0)?13:8.6;target.vx=dx/(dist||1)*strength;target.vz=dz/(dist||1)*strength;target.vy=4.5;target.ground=false;target.platform=null;target.stun=.38;target.grab=0;target.grabTarget=null;}}}
  if(p.dive===0&&p.stun===0){let speed=p.slide>0?9.5:6.6,accel=p.ground?17:6.7;let k=Math.min(1,dt*accel);p.vx+=(mx*speed-p.vx)*k;p.vz+=(mz*speed-p.vz)*k;}
  if(p.ground&&p.platform){let b=world.platforms.find(b=>b.id===p.platform),old=prevWorld.platforms.find(b=>b.id===p.platform);if(b&&old){p.x+=b.x-old.x;p.z+=b.z-old.z;}}
  const ox=p.x,oz=p.z,oy=p.y;p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=22*dt;p.y+=p.vy*dt;p.ground=false;p.platform=null;
  // top landings, including swept vertical collision
  const support=world.platforms.filter(b=>p.vy<=0&&oy>=b.y-.05&&p.y<=b.y+.03&&overlap(p,b,.16)).sort((a,b)=>b.y-a.y)[0];
  if(support){p.y=support.y;p.vy=0;p.ground=true;p.platform=support.id;p.airDive=true;if(p.dive>0){p.slide=.2;p.dive=0;}
   if(support.tile&&m.broken[support.id]===undefined)m.broken[support.id]=m.t+2.1;
   if(support.checkpoint!=null&&support.checkpoint>p.progress){p.progress=support.checkpoint;p.checkpoint={x:support.x,y:support.y+.02,z:support.z};p.inv=.6;}
   if(support.finish){p.finished=true;p.finishTime=m.t;m.results.push({id:p.id,name:p.name,time:m.t,status:'finished',deaths:p.deaths});continue;}
  }
  // sides and ledge grab. Narrow margin intentionally demands precision.
  if(!p.ground){for(const b of world.platforms){
    if(oy>b.y+.15||p.y+1.0<=b.y-b.h||p.y>=b.y-.05||!overlap(p,b,R))continue;
    const wasOutside=Math.abs(ox-b.x)>=b.w/2+R*.8||Math.abs(oz-b.z)>=b.d/2+R*.8;
    if(wasOutside&&p.y>b.y-.82&&p.vy<=1.5&&p.stun===0&&(p.dive>0||mag>.4)&&!b.wall){p.grab=.48;p.grabTarget={x:b.x,z:b.z,y:b.y,w:b.w,d:b.d};p.y=b.y-.69;p.vx=p.vz=p.vy=0;p.dive=0;break;}
    if(wasOutside){if(Math.abs(ox-b.x)-b.w/2>Math.abs(oz-b.z)-b.d/2){p.x=ox;p.vx=0;}else{p.z=oz;p.vz=0;}}
   }}
  for(const h of world.hazards){if(p.inv>0||!overlap(p,h,.19))continue;let ph=p.slide>0?.48:p.dive>0?.60:1.0;if(p.y+ph<=h.y-h.h/2||p.y>=h.y+h.h/2)continue;
   if(h.type==='laser'){respawn(m,p);break;}
   if(h.type==='gate'){p.vz=-(h.speed||5)*1.22;p.vy=1.8;p.stun=.25;p.inv=.35;p.ground=false;}else{p.vx=(p.x<h.x?-1:1)*9;p.vz=-2;p.vy=3.7;p.stun=.4;p.inv=.5;p.ground=false;}
  }
  if(p.y< (spec.mode==='race'?Math.max(-7,p.checkpoint.y-12):-5)||Math.abs(p.x)>100||Math.abs(p.z)>180)respawn(m,p);
 }
 active=Object.values(m.players).filter(p=>p.alive&&!p.finished&&!p.disconnected);
 if(spec.mode==='survival'&&(active.length===0||(Object.keys(m.players).length>1&&active.length===1))){if(active.length){let p=active[0];p.finished=true;p.finishTime=m.t;m.results.push({id:p.id,name:p.name,time:m.t,status:'survived',deaths:p.deaths});}end(m);}
 else if(m.t>=spec.limit||active.length===0){for(let p of active)m.results.push({id:p.id,name:p.name,time:m.t,status:spec.mode==='survival'?'survived':'time out',deaths:p.deaths,progress:p.progress});end(m);}
}
function end(m){m.done=true;m.endedAt=m.t;m.results.sort((a,b)=>{let win=x=>x.status==='finished'||x.status==='survived'?1:0;return win(b)-win(a)||(a.status==='finished'&&b.status==='finished'?a.time-b.time:a.status==='eliminated'&&b.status==='eliminated'?b.time-a.time:(b.progress||0)-(a.progress||0));});}
function view(m){return {key:m.key,t:+m.t.toFixed(3),done:m.done,broken:m.broken,results:m.results,players:Object.values(m.players).map(p=>({id:p.id,name:p.name,color:p.color,x:p.x,y:p.y,z:p.z,angle:p.angle,alive:p.alive,finished:p.finished,slide:p.slide,dive:p.dive,punch:p.punch,grab:p.grab,ground:p.ground,stun:p.stun,deaths:p.deaths,progress:p.progress,punchCD:p.punchCD,diveCD:p.diveCD}))};}
module.exports={newMatch,input,step,view,remove,DT};

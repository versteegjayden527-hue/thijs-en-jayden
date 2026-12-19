(function(root,factory){if(typeof module==='object')module.exports=factory();else root.OrbitWorld=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const maps={
 lava:{name:'Lava Rush',mode:'race',description:'Cross unstable islands, pendulum sweepers and narrow bridges above molten rock.',sky:'#351d38',fog:'#e66d44',floor:'#e4552c',accent:'#ffb347',limit:150},
 dash:{name:'Rift Gauntlet',mode:'survival',description:'Read the incoming gates. Leap, dive or slide through narrow openings as the arena accelerates.',sky:'#151531',fog:'#653fa2',floor:'#41225e',accent:'#b184ff',limit:100},
 tower:{name:'Sky Tower',mode:'race',description:'Climb a rising spiral of tiny platforms, wall-kick between fins, and time your final jumps.',sky:'#153453',fog:'#76b6d2',floor:'#327c99',accent:'#77e9ff',limit:175},
 survivor:{name:'Last Survivor',mode:'survival',description:'Every step weakens the floor. Keep moving, punch rivals and survive the collapsing islands.',sky:'#122e35',fog:'#387c78',floor:'#21534f',accent:'#70ffbf',limit:100}
};
const box=(id,x,y,z,w,d,h=1,color='#33576f',extra={})=>({id,x,y,z,w,d,h,color,...extra});
const start=(y=0)=>box('start',0,y,0,9,7,1,'#345e76',{checkpoint:0});
function layout(key,t=0,broken={}){
 let a=[], hazards=[], rings=[], finish=null;
 if(key==='lava'){
  a.push(start());
  const xs=[0,2.1,-.8,-2.5,0,2.6,.6,-2.4,-.9,1.8,0,-1.7,1,0];
  for(let i=0;i<xs.length;i++){
   let moving=[2,5,8,11].includes(i), x=xs[i]+(moving?Math.sin(t*1.35+i)*1.3:0);
   let z=6.4+i*4.25,y=[3,7,10].includes(i)?0.65:0;
   a.push(box('is'+i,x,y,z,i%4===3?4.7:3.0,i%5===1?2.45:3.1,.85,i%4===3?'#367d83':'#89604d',{checkpoint:i%4===3?i+1:null,moving}));
   if([3,6,9,12].includes(i))hazards.push({id:'sweep'+i,x:x+Math.sin(t*(1.9+i*.07)+i)*2.6,y:y+.8,z,w:1.05,d:2.7,h:1.5,color:'#ff5f4c',type:'sweep'});
  }
  finish=box('finish',0,0,66.1,8,6,1.1,'#1ea88d',{finish:true,checkpoint:15});a.push(finish);
 }else if(key==='tower'){
  a.push(start());
  let x=0,z=3.3,y=0;
  let dirs=[[0,1],[1,0],[0,1],[-1,0]];
  for(let i=0;i<23;i++){
   let q=dirs[Math.floor(i/3)%4], side=i%3===2?3.7:3.25;x+=q[0]*side;z+=q[1]*side;y+=i%5===4?.65:1.03;
   let moving=i%6===4;let mx=x+(moving?Math.sin(t*1.4+i)*.75:0);
   a.push(box('st'+i,mx,y,z,i%5===4?4.0:2.75,i%5===4?4.0:2.75,.65,i%5===4?'#427f95':'#496c9b',{checkpoint:i%5===4?i+1:null,moving}));
   if([6,12,18].includes(i))a.push(box('fin'+i,x+1.9,y+2.2,z,.36,2.8,3.8,'#38536c',{wall:true}));
   if([8,15,20].includes(i))hazards.push({id:'orb'+i,x:x+Math.sin(t*2+i)*1.1,y:y+.55,z:z+.25,w:.6,d:.6,h:1,color:'#f86cb5',type:'sweep'});
  }
  finish=box('finish',x,y+1,z+4,5,5,1,'#1ea88d',{finish:true,checkpoint:24});a.push(finish);
 }else if(key==='dash'){
  a.push(box('arena',0,0,0,13,16,1.2,'#345373'));
  // Deterministic gate schedule, with independent increasing speed per gate.
  for(let i=0;i<42;i++){
   const spawn=i*4.35; if(t<spawn)continue;
   const v=3.55+Math.min(i*.12,3.7), z=12-(t-spawn)*v;
   if(z<-13||z>12)continue;
   const gap=(i*3+1)%5;for(let lane=0;lane<5;lane++){
    const x=(lane-2)*2.6;
    if(lane===gap){if(i%3===1)hazards.push({id:'beam'+i,x,y:1.0,z,w:2.6,d:.5,h:.48,color:'#ff557b',type:'laser'});else if(i%3===2)hazards.push({id:'bar'+i,x,y:.38,z,w:2.6,d:.5,h:.48,color:'#fda85b',type:'laser'});continue;}
    hazards.push({id:'gate'+i+'-'+lane,x,y:1.15,z,w:2.53,d:.64,h:2.3,color:i%2?'#956ce0':'#4c94d3',type:'gate',speed:v});
   }
  }
  if(t>26){let z=6*Math.sin(t*.6);hazards.push({id:'sidebeam',x:0,y:.23,z,w:13,d:.27,h:.35,color:'#ff406b',type:'laser'});}
 }else{
  const size=7, step=1.7;
  for(let iz=0;iz<size;iz++)for(let ix=0;ix<size;ix++){
   let id='tile'+ix+'-'+iz,x=(ix-3)*step,z=(iz-3)*step,ring=Math.max(Math.abs(ix-3),Math.abs(iz-3));
   let globalFall=ring===3?24: ring===2?47:ring===1?72:105;
   let deadline=Math.min(broken[id]??Infinity,globalFall);
   if(t>=deadline)continue;
   const warning=deadline-t<1.6;
   a.push(box(id,x,0,z,1.62,1.62,.55,warning?'#e98b52':((ix+iz)%2?'#377d78':'#408e85'),{tile:true,warning}));
  }
 }
 return {platforms:a,hazards,finish};
}
function spawn(key,index=0){const s=key==='survivor'?2.9:key==='dash'?3.2:2; const angle=index*Math.PI/4;return{x:Math.cos(angle)*s,z:Math.sin(angle)*s*(key==='survivor'?1:.45),y:0};}
return {maps,layout,spawn};
});

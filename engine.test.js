const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine'),W=require('./public/world');
const roster=[{id:'one',name:'One'},{id:'two',name:'Two'}];
const make=k=>E.newMatch(k,roster,0);
function sim(m,n,cmd,id='one'){for(let i=0;i<n;i++){if(cmd)E.input(m,id,cmd,Math.round(m.t*1000));E.step(m,E.DT,Math.round(m.t*1000));}}
test('four original maps: deterministic animated geometry and unique modes',()=>{
 for(const key of Object.keys(W.maps)){
  let a=W.layout(key,8.5,{}),b=W.layout(key,8.5,{});assert.deepEqual(a,b);assert.ok(a.platforms.length>0);
  assert.ok(a.platforms.every(p=>Number.isFinite(p.x+p.y+p.z+p.w+p.d+p.h)));
  if(key!=='survivor')assert.ok(W.layout(key,20,{}).hazards.length>0);
  if(W.maps[key].mode==='race')assert.ok(a.finish);
 }
 assert.notDeepEqual(W.layout('lava',1).platforms,W.layout('lava',2).platforms);
 assert.notDeepEqual(W.layout('dash',1).hazards,W.layout('dash',2).hazards);
});
test('movement, jump, air dive and slide use authoritative physics',()=>{
 const m=make('lava'),p=m.players.one;
 sim(m,8,{x:0,z:1});assert.ok(p.z>.5);
 sim(m,4,{x:0,z:1,jump:1});assert.ok(p.y>.5&&!p.ground);
 sim(m,2,{x:0,z:1,jump:1,dive:1});assert.ok(p.dive>0&&p.vz>10);
 const n=make('lava'),q=n.players.one;sim(n,10,{x:0,z:1,slide:true});assert.ok(q.slide>0&&q.vz>7);
});
test('wall kick and recoverable ledge grab',()=>{
 const m=make('lava'),p=m.players.one;
 Object.assign(p,{x:1.72,z:6.4,y:-.32,ground:false,platform:null,coyote:0,vy:-.8});
 sim(m,1,{x:-1,z:0,jump:1});assert.ok(p.wallCD>0&&p.vy>5);
 const n=make('lava'),q=n.players.one;
 Object.assign(q,{x:1.79,z:6.4,y:-.35,vx:-7,vy:-2,ground:false,platform:null,coyote:0,dive:.3});
 sim(n,1,{x:-1,z:0});assert.ok(q.grab>0,'ledge grab detected');
 sim(n,1,{jump:1});assert.ok(q.y>=0&&q.vy>0,'jump mantles the ledge');
});
test('punch hits other player and a diving target gets stronger knockback',()=>{
 function hit(diving){let m=make('lava'),p=m.players.one,q=m.players.two;Object.assign(p,{x:0,y:0,z:0,inv:0,angle:0});Object.assign(q,{x:0,y:0,z:1.2,inv:0,dive:diving?.3:0});sim(m,1,{punch:1});assert.ok(q.stun>0);return Math.hypot(q.vx,q.vz);}
 assert.ok(hit(true)>hit(false));
});
test('race fall restores checkpoint and finish creates results',()=>{
 let m=make('lava'),p=m.players.one;
 Object.assign(p,{y:-20,checkpoint:{x:1,y:0,z:3},ground:false,platform:null});sim(m,1);assert.equal(p.deaths,1);assert.equal(p.z,3);
 let f=W.layout('lava',0).finish;Object.assign(p,{x:f.x,z:f.z,y:f.y+.02,vy:-2,ground:false,platform:null});sim(m,1);assert.equal(p.finished,true);assert.equal(m.results[0].status,'finished');
 E.remove(m,'two');sim(m,1);assert.equal(m.done,true);
});
test('survival floor weakens, falls eliminate, remaining player wins',()=>{
 let m=make('survivor');Object.assign(m.players.one,{x:0,z:0,y:0});sim(m,1);assert.ok(m.broken['tile3-3']>0);assert.ok(!W.layout('survivor',3,m.broken).platforms.some(p=>p.id==='tile3-3'));
 Object.assign(m.players.two,{y:-9,ground:false,platform:null});sim(m,1);assert.equal(m.done,true);assert.equal(m.results[0].id,'one');assert.equal(m.results[0].status,'survived');
});
test('single-player practice does not auto-finish survival',()=>{let m=E.newMatch('dash',[roster[0]],0);sim(m,20);assert.equal(m.done,false);});
test('all maps sustain continuous simulation without invalid coordinates',()=>{
 for(let key of Object.keys(W.maps)){let m=make(key);for(let i=0;i<1400&&!m.done;i++){E.input(m,'one',{x:Math.sin(i*.07),z:Math.cos(i*.04),jump:Math.floor(i/45),dive:Math.floor(i/66),punch:Math.floor(i/36),slide:i%80<15},m.t*1000);E.step(m,E.DT,m.t*1000);for(const p of Object.values(m.players))assert.ok(Number.isFinite(p.x+p.y+p.z));}}
});

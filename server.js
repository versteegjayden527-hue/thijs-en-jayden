const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const Engine=require('./engine');
const {maps}=require('./public/world');
const {randomBytes} = require('node:crypto');
const rooms = new Map(), players = new Map(), streams = new Map(), sessions = new Map();
const token = () => randomBytes(24).toString('hex');
const code = () => randomBytes(4).toString('hex').slice(0,6).toUpperCase();
const clean = (x,n) => String(x??'').trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,n);
function playerView(p){return {id:p.id,name:p.name,ready:p.ready};}
function roomView(r){return {code:r.code,name:r.name,private:r.private,capacity:r.capacity,host:r.host,phase:r.phase,startAt:r.startAt,map:r.map,players:r.members.map(id=>playerView(players.get(id)))};}
function state(p){return {self:playerView(p),room:p.room&&rooms.has(p.room)?roomView(rooms.get(p.room)):null,rooms:[...rooms.values()].filter(r=>!r.private&&r.phase==='lobby').map(r=>({code:r.code,name:r.name,count:r.members.length,capacity:r.capacity})),online:players.size};}
function broadcast(){for(const [id,res] of streams){const p=players.get(id);if(p&&!res.destroyed)res.write('data: '+JSON.stringify(state(p))+'\n\n');}}
function leave(p){const r=rooms.get(p.room);if(r?.match)Engine.remove(r.match,p.id);p.room=null;p.ready=false;if(!r)return;r.members=r.members.filter(id=>id!==p.id);if(!r.members.length)rooms.delete(r.code);else {if(r.host===p.id)r.host=r.members[0];if(r.phase==='countdown'){r.phase='lobby';r.startAt=null;}}}
function roomOf(p){const r=rooms.get(p.room);if(!r)throw Error('Join a room first.');return r;}
function fail(res,msg,status=400){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify({error:msg}));}
function json(res,data){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
async function body(req){let s='';for await(const chunk of req){s+=chunk;if(s.length>8192)throw Error('Request too large.');}return JSON.parse(s||'{}');}
const assets={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/app.js':'app.js','/world.js':'world.js','/game.js':'game.js','/game.css':'game.css'};
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');const route=u.pathname;
 if(req.method==='GET'&&assets[route]){const f=assets[route];res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'public',f)));}
 if(req.method==='GET'&&route==='/api/events'){
  const p=players.get(sessions.get(u.searchParams.get('token')));if(!p)return fail(res,'Session expired.',401);
  const old=streams.get(p.id);if(old)old.end();p.seen=Date.now();res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});streams.set(p.id,res);res.write('retry: 1500\n\n');broadcast();const r=rooms.get(p.room);if(r?.match)res.write('event: game\ndata: '+JSON.stringify(Engine.view(r.match))+'\n\n');req.on('close',()=>{if(streams.get(p.id)===res){streams.delete(p.id);p.seen=Date.now();}});return;
 }
 if(req.method!=='POST'||!route.startsWith('/api/'))return fail(res,'Not found.',404);
 const b=await body(req);
 if(route==='/api/connect'){
  const name=clean(b.name,22);if(!name)return fail(res,'Enter your player name.');
  if(players.size>=1000)return fail(res,'Server is full.',503);
  const id=randomBytes(12).toString('hex'), secret=token();const p={id,secret,name,ready:false,room:null,seen:Date.now()};players.set(id,p);sessions.set(secret,id);json(res,{token:secret,state:state(p)});broadcast();return;
 }
 const p=players.get(sessions.get(b.token));if(!p)return fail(res,'Session expired.',401);p.seen=Date.now();
 if(route==='/api/state')return json(res,state(p));
 if(route==='/api/input'){const r=roomOf(p);if(r.phase!=='match'||!r.match)return fail(res,'Match not running.',409);Engine.input(r.match,p.id,b);return json(res,{ok:true});}
 switch(route){
  case '/api/create':{if(p.room)throw Error('Leave your current room first.');let c=code();while(rooms.has(c))c=code();const r={code:c,name:clean(b.name,32)||p.name+'\'s Room',capacity:[2,4,6,8].includes(+b.capacity)?+b.capacity:4,private:!!b.private,host:p.id,members:[p.id],phase:'lobby',startAt:null,map:Object.hasOwn(maps,b.map)?b.map:'lava',match:null};rooms.set(c,r);p.room=c;p.ready=false;break;}
  case '/api/join':{if(p.room)throw Error('Leave your current room first.');const r=rooms.get(clean(b.code,6).toUpperCase());if(!r)throw Error('Room not found.');if(r.phase!=='lobby')throw Error('Match already started.');if(r.members.length>=r.capacity)throw Error('Room is full.');r.members.push(p.id);p.room=r.code;p.ready=false;break;}
  case '/api/leave':leave(p);break;
  case '/api/map':{const r=roomOf(p);if(r.host!==p.id||r.phase!=='lobby'||!Object.hasOwn(maps,b.map))throw Error('Host can select a map in the lobby.');r.map=b.map;r.members.forEach(id=>players.get(id).ready=false);break;}
  case '/api/ready':{const r=roomOf(p);if(r.phase!=='lobby')throw Error('Match already starting.');p.ready=!p.ready;break;}
  case '/api/start':{const r=roomOf(p);if(r.host!==p.id)throw Error('Only the host can start.');if(r.phase!=='lobby'||r.members.length<1||!r.members.every(id=>players.get(id).ready))throw Error('All players must be ready.');r.phase='countdown';r.startAt=Date.now()+5000;break;}
  case '/api/back':{const r=roomOf(p);if(r.host!==p.id||r.phase!=='match')throw Error('Only the host can return everyone to the lobby.');r.phase='lobby';r.startAt=null;r.match=null;r.members.forEach(id=>players.get(id).ready=false);break;}
  case '/api/kick':{const r=roomOf(p);if(r.host!==p.id||r.phase!=='lobby')throw Error('Only the host can remove players in the lobby.');const target=players.get(b.player);if(!target||target.id===p.id||target.room!==r.code)throw Error('Player not found.');leave(target);break;}
  default:return fail(res,'Not found.',404);
 }
 json(res,state(p));broadcast();
}catch(e){if(!res.headersSent)fail(res,e.message||'Something went wrong.');else res.end();}});
let tick=0;
const physics=setInterval(()=>{tick++;const now=Date.now();for(const r of rooms.values()){if(r.phase!=='match'||!r.match)continue;Engine.step(r.match,Engine.DT,now);if(tick%2===0){const data='event: game\ndata: '+JSON.stringify(Engine.view(r.match))+'\n\n';for(const id of r.members){const res=streams.get(id);if(res&&!res.destroyed&&!res.writableNeedDrain)res.write(data);}}}},25);physics.unref();
const timer=setInterval(()=>{let changed=false;const now=Date.now();for(const r of rooms.values())if(r.phase==='countdown'&&now>=r.startAt){r.phase='match';r.match=Engine.newMatch(r.map,r.members.map(id=>players.get(id)),now);changed=true;}for(const [id,p] of players){const s=streams.get(id);if(s&&!s.destroyed){s.write(': heartbeat\n\n');p.seen=now;}else if(now-p.seen>20000){leave(p);players.delete(id);sessions.delete(p.secret);streams.delete(id);changed=true;}}if(changed)broadcast();},1000);timer.unref();
server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Lobby running on port '+server.address().port));

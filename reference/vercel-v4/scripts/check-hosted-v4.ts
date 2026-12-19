import assert from 'node:assert/strict';
import fs from 'node:fs';
import { io } from 'socket.io-client';
process.on('uncaughtException', error => { console.error('Hosted check failed:', error.message); process.exit(1); });
const base=process.argv[2];
if(!base?.startsWith('https://')) throw Error('Supply the hosted HTTPS URL');
const checks:string[]=[];
for(const file of ['/','/assets/generated/maps/arena.json','/assets/generated/maps/training.json','/assets/generated/characters/amara-v2.webp']) {
  const response=await fetch(base+file);assert.equal(response.status,200,`${file}: ${response.status}`);
  if(file==='/') assert((await response.text()).includes('root'),'App HTML missing');
  else if(file.endsWith('.json')) assert((await response.json()).map,'Map manifest missing');
}
checks.push('App, both world manifests and character art load over HTTPS');
const socket=io(base,{path:'/api/game',transports:['websocket'],reconnection:false,timeout:20000});
try{
  await new Promise<void>((resolve,reject)=>{socket.once('connect',()=>resolve());socket.once('connect_error',reject);});
  const call=(event:string,payload:unknown={}):Promise<any>=>new Promise((resolve,reject)=>socket.timeout(15000).emit(event,payload,(error:Error|null,response:unknown)=>error?reject(error):resolve(response)));
  const result=await call('hello',{userId:'hosting-check-'+Date.now(),name:'Deployment check'});
  assert(result.profile?.id,'Game server did not create a guest profile');
  assert(result.team?.team?.assignmentSource==='demo-rule','Hosted demo team assignment missing');
  assert(!result.error,result.error);
  const room=await call('room:join',{room:'arena'});assert(!room.error,room.error);assert(Number.isFinite(room.x));
  checks.push('Secure WebSocket connects, guest profile and demo team are created, Arena room join succeeds');
  fs.mkdirSync('art-work/deployment-v4',{recursive:true});
  fs.writeFileSync('art-work/deployment-v4/verification.json',JSON.stringify({url:base,at:new Date().toISOString(),checks,limitations:['Temporary per-instance save; no durable shared database','Offline Autopilot depends on the instance remaining active','Full browser visual verification still required']},null,2));
  console.log(JSON.stringify({passed:checks},null,2));
}finally{socket.disconnect();}

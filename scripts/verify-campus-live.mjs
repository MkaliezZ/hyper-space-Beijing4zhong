import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {baseRoot,projectRoot} from '../src/base.mjs';
import {campusPlaces} from '../public/campus-places.js';
if(process.env.HD_M1_TEST_FIXTURE!=='1')throw Error('Isolated fixture deployment required');
const {config,login,api,until}=await import(pathToFileURL(join(baseRoot,'tests/m1-helpers.mjs')));
assert.equal(config.schools.length,1);assert.equal(config.schools[0].schoolId,'sizhong');assert.equal(config.schools[0].spaceId,'sizhong-beijing');
const geometry=JSON.parse(await readFile(join(projectRoot,'data/campus.json'),'utf8'));
const placeIds=campusPlaces(geometry).map(place=>place.id).sort();
const checks=[],run=randomUUID().slice(0,8),org='sizhong-qa-'+run;
const out=process.env.SIZHONG_NATIVE_EVIDENCE||'/runtime/evidence/sizhong-native-'+run;
await mkdir(out,{recursive:true});
const {default:pg}=await import(pathToFileURL(join(baseRoot,'node_modules/pg/lib/index.js')));
const pool=new pg.Pool({connectionString:config.databaseUrl});
const [owner,a,b,peer]=await Promise.all(['moda','alice','bob','shared'].map(login));
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r.data));return r.data;};
const get=async(u,p)=>ok(await api(u,p));
const post=async(u,p,v)=>ok(await api(u,p,{requestId:randomUUID(),...v}));
const check=async(name,fn)=>{await fn();checks.push({name,status:'PASS'});console.log('PASS '+name);};
const school='/m1/schools/sizhong',organization=school+'/organizations/'+org;
const knowledgeRoot='/knowledge-admin/schools/sizhong';
const qaDocumentId='sizhong-qa-public-'+run;
let saved,inventory,publicVersion,postId,period,originalDocuments,restoreNeeded=false;
async function publishDocuments(documents){
  const result=await post(owner,knowledgeRoot+'/documents',{expectedVersion:publicVersion,confirmed:true,documents});
  publicVersion=result.version;
}
async function waitForIndex(){
  await until(async()=>{
    const status=await get(owner,knowledgeRoot+'/status');
    return status.sources.some(source=>source.kind==='knowledge-index'&&source.current&&source.indexed_revision===publicVersion);
  },30000);
}
async function restoreDocuments(){
  await publishDocuments(originalDocuments);
  restoreNeeded=false;
  await waitForIndex();
  const restored=await get(owner,knowledgeRoot+'/documents');
  assert.deepEqual(restored.documents,originalDocuments);
}
try{
 await check('actual 北京四中 identity and outsider rejection; explicit invitation joins the school',async()=>{
  assert.equal((await api(b,'/network/schools/sizhong/bootstrap')).status,403);
  assert.equal((await api(b,'/api/avatar')).status,403);
  if(!a.schools.some(s=>s.school_id==='sizhong')){
    const invite=await post(owner,school+'/invitations',{email:'alice@m0.invalid',role:'student'});
    ok(await api(a,'/m1/invitations/accept',{token:invite.token}));
  }
  assert.equal((await api(a,'/m0/schools/north/avatar')).status,404);
  const me=await get(a,'/m0/me');assert.deepEqual(me.schools.map(s=>s.school_id),['sizhong']);
  assert(me.extensions.includes('community')&&me.extensions.includes('m2'));
 });
 await check('owner-only organizations, last-owner protection and complete Sizhong place catalog',async()=>{
  assert.equal((await api(a,school+'/organizations',{requestId:randomUUID(),orgId:org,name:'Denied',kind:'student'})).status,403);
  await post(owner,school+'/organizations',{orgId:org,name:'虚构 北京四中 自动联调 '+run,kind:'student'});
  const invite=await post(owner,organization+'/invitations',{email:'alice@m0.invalid',role:'member'});
  ok(await api(a,'/m1/invitations/accept',{token:invite.token}));
  const peerInvite=await post(owner,organization+'/invitations',{email:'shared@m0.invalid',role:'member'});
  ok(await api(peer,'/m1/invitations/accept',{token:peerInvite.token}));
  const members=await get(owner,school+'/members'),m=members.members.find(x=>x.user_id===owner.userId);
  assert(m,'owner membership');
  assert.equal((await api(owner,school+'/members',{requestId:randomUUID(),userId:m.user_id,role:'student',active:true,expectedRevision:m.revision})).status,409);
  const network=await get(a,'/network/schools/sizhong/bootstrap');assert.deepEqual(network.places.map(place=>place.entityId).sort(),placeIds);
  assert(network.places.every(p=>p.sceneId==='sizhong-outdoors'));assert(network.places.some(p=>p.entityId==='honeycomb-classrooms'));
 });
 await check('Nakama private messages require consent and reject non-participant owner access',async()=>{
  const croot='/contacts/schools/sizhong';
  const input={kind:'dm',orgId:org,peerId:peer.userId};
  assert.equal((await api(a,school+'/chat',{requestId:randomUUID(),...input})).status,403);
  const state=await get(a,croot+'/state?peerId='+peer.userId+'&org='+org);
  const request=await post(a,croot+'/requests',{expectedRevision:state.revision,peerId:peer.userId,orgId:org});
  assert.equal((await api(a,croot+'/requests/'+request.contactId+'/accept',{requestId:randomUUID(),expectedRevision:request.revision})).status,403);
  await post(peer,croot+'/requests/'+request.contactId+'/accept',{expectedRevision:request.revision});
  const conversation=await post(a,school+'/chat',input),path=school+'/chat/'+conversation.conversationId+'/messages';
  const body={requestId:randomUUID(),action:'send',text:'真实 Nakama 北京四中 隔离通信 '+run};
  const message=ok(await api(a,path,body));assert.deepEqual(ok(await api(a,path,body)),message);
  assert((await get(peer,path)).items.some(m=>m.text===body.text));
  assert.equal((await api(owner,path)).status,403);assert.equal((await api(b,path)).status,403);
 });
 await check('北京四中 avatar saves under authenticated identity; refresh/login restore and CAS',async()=>{
  const avatar=await get(a,'/api/avatar');
  assert.equal(avatar.catalog.generator,'sizhong-pixel-1.0.0');
  saved=await post(a,'/api/avatar',{expectedRevision:avatar.profile?.revision||0,displayName:'北京四中隔离测试访客',recipe:avatar.catalog.presets[1].recipe});
  assert.equal(saved.recipe.generatorVersion,avatar.catalog.generator);
  assert.equal((await get(await login('alice'),'/api/avatar')).profile.modelHash,saved.modelHash);
  assert.equal((await api(a,'/api/avatar',{requestId:randomUUID(),expectedRevision:avatar.profile?.revision||0,displayName:'冲突',recipe:avatar.catalog.defaultRecipe})).status,409);
  assert.equal((await get(owner,'/api/avatar')).profile,null);
 });
 await check('backpack and non-destructive stamp require actual outdoor arrival and preserve idempotency',async()=>{
  inventory=await get(a,'/m2/schools/sizhong/inventory');
  if(!inventory.starterClaimed)inventory=await post(a,'/m2/schools/sizhong/inventory/starter',{expectedRevision:inventory.revision});
  inventory=await post(a,'/m2/schools/sizhong/inventory/equip',{expectedRevision:inventory.revision,itemId:'stamp-book',equipped:true});
  const payload={requestId:randomUUID(),expectedRevision:inventory.revision,itemId:'stamp-book',action:'stamp',sceneId:'sizhong-outdoors',entityId:'honeycomb-classrooms'};
  const denied=await api(a,'/m2/schools/sizhong/inventory/use',payload);assert.equal(denied.status,409);assert.equal(denied.data.error.code,'tool_arrival_required');
  await post(a,'/api/move/stop',{});
  const move=await post(a,'/api/move',{toId:'main-gate'});
  await until(async()=>{const state=await get(a,'/api/me');return Math.hypot(...state.position.map((v,i)=>v-move.path.at(-1).point[i]))<.01;},30000);
  payload.entityId='main-gate';payload.requestId=randomUUID();
  const first=ok(await api(a,'/m2/schools/sizhong/inventory/use',payload));
  const replay=ok(await api(a,'/m2/schools/sizhong/inventory/use',payload));assert.deepEqual(replay,first);
 });
 await check('native forum moderation, reviewed history and private school visibility',async()=>{
  const {exampleRules}=await import(pathToFileURL(join(baseRoot,'src/platform/campus-ledger.mjs')));
  const rule=structuredClone(exampleRules);rule.version='sizhong-qa-'+run;rule.rules.forum_published={points:5,dayCap:10};
  const imported=await post(owner,'/ledger/schools/sizhong/rules',{document:rule});
  await post(owner,'/ledger/schools/sizhong/rules/'+rule.version+'/approve',{expectedRevision:imported.revision,reason:'虚构联调规则审核'});
  period=await post(owner,'/ledger/schools/sizhong/periods',{period:'sizhong-qa-'+run,orgId:org,semester:'qa-'+run,label:'虚构 北京四中 自动验收时期',ruleVersion:rule.version,startsAt:new Date(Date.now()-60000).toISOString(),endsAt:new Date(Date.now()+3600000).toISOString()});
  await post(owner,'/ledger/schools/sizhong/periods/'+period.period+'/activate',{expectedRevision:period.revision,reason:'隔离测试明确启用',acknowledgeExample:true});
  const forum=organization+'/forum';
  const submission={requestId:randomUUID(),action:'submit',title:'北京四中 历史索引验收 '+run,content:'紫杉迎新志愿地图：虚构的后端联调帖子。'};
  const draft=await until(async()=>{
    const readiness=await get(a,'/m0/schools/sizhong/forum/posting-state');
    if(readiness.retryAfterMs>0){
      await new Promise(resolve=>setTimeout(resolve,Math.min(readiness.retryAfterMs+100,30000)));
      return false;
    }
    const result=await api(a,forum,submission);
    if(result.status===429&&result.data?.error?.code==='upstream_post_rate_limited'){
      await new Promise(resolve=>setTimeout(resolve,2000));
      return false;
    }
    return ok(result);
  },60000);
  postId=draft.id;
  assert.equal((await api(a,forum,{requestId:randomUUID(),action:'approve',id:postId})).status,403);
  const published=await post(owner,forum,{action:'approve',id:postId});
  await until(async()=>{const s=await get(owner,'/knowledge-admin/schools/sizhong/status');return s.sources.some(x=>x.kind==='forum-index'&&x.source_id===postId&&x.current&&x.indexed_revision===published.revision);},30000);
  const found=ok(await api(a,'/history-index/schools/sizhong/search',{query:'紫杉迎新志愿地图',orgId:org,includeHistory:true}));assert(found.items.some(x=>x.sourceId===postId));
  assert.equal((await api(b,'/history-index/schools/sizhong/search',{query:'紫杉迎新志愿地图',orgId:org,includeHistory:true})).status,403);
  const gate=await fetch(config.schools[0].forumUrl+'/api/categories');assert.equal(gate.status,401);
 });
 await check('reviewed native forum event reconciles to exactly one five-point contribution',async()=>{
  const score=async()=>(await pool.query('SELECT coalesce(sum(delta),0)::int score,count(*)::int entries FROM hd_contributions WHERE school_id=$1 AND user_id=$2 AND scope_id=$3 AND period=$4',['sizhong',a.userId,org,period.period])).rows[0];
  await until(async()=>{const s=await score();return s.score===5&&s.entries===1;},15000);
  await post(owner,school+'/reconcile',{});
  assert.deepEqual(await score(),{score:5,entries:1});
 });
 await check('reviewed public snapshot runs actual pg-boss and ONNX/pgvector indexing',async()=>{
  const snapshot=await get(owner,knowledgeRoot+'/documents');
  originalDocuments=snapshot.documents;
  publicVersion=snapshot.version;
  const publicTest={id:qaDocumentId,title:'青杉导览测试卡',body:'青杉导览测试卡的颜色是紫色。',published:true};
  const privateTest={id:'sizhong-qa-private-'+run,title:'未发布原件',body:'PRIVATE_MARKER_'+run,published:false};
  await publishDocuments([...originalDocuments,publicTest,privateTest]);
  restoreNeeded=true;
  await waitForIndex();
  const current=await get(owner,knowledgeRoot+'/documents');
  assert.deepEqual(current.documents.map(d=>d.id).sort(),[...originalDocuments.map(d=>d.id),qaDocumentId].sort());
  assert(!JSON.stringify(current.documents).includes(privateTest.body));
  const answer=ok(await api(a,'/api/reception',{message:'青杉导览测试卡是什么颜色？',messageId:randomUUID()}));
  assert(JSON.stringify(answer).includes(qaDocumentId),'live reception must cite indexed document');
 });
 await check('withdrawal restores the published school collection and removes the test source from real reception',async()=>{
  await restoreDocuments();
  const answer=ok(await api(a,'/api/reception',{message:'青杉导览测试卡是什么颜色？',messageId:randomUUID()}));
  assert(!JSON.stringify(answer).includes(qaDocumentId));
 });
 const result={at:new Date().toISOString(),status:'PASS',environment:'local WSL Ubuntu native Docker services',school:'sizhong',space:'sizhong-beijing',fixtureOnly:true,checks,avatarModelHash:saved.modelHash,org,postId,boundaries:['Not official 北京四中 accounts or policy','No external merchant fulfillment or production SMTP/TLS acceptance','Existing packages and visitor data not migrated']};
 await writeFile(join(out,'result.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({status:'PASS',checks:checks.length,evidence:out}));
}catch(error){await writeFile(join(out,'failure.json'),JSON.stringify({at:new Date().toISOString(),checks,error:error.message},null,2)+'\n',{flag:'wx'});throw error;}
finally{try{if(restoreNeeded)await restoreDocuments();}finally{await pool.end();}}

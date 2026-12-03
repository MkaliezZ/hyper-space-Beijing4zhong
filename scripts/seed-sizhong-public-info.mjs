// Publish the reviewed public source pack through the existing owner API.
// Only the fresh fictional preview/acceptance instance is supported by this helper.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {baseRoot,projectRoot} from '../src/base.mjs';
if(process.env.HD_M1_TEST_FIXTURE!=='1')throw Error('Explicit isolated fixture required');
const {config,login,api,until}=await import(pathToFileURL(join(baseRoot,'tests/m1-helpers.mjs')));
assert.equal(config.schools[0].schoolId,'sizhong');
const owner=await login('moda'),root='/knowledge-admin/schools/sizhong';
const current=await api(owner,root+'/status');assert.equal(current.status,200);
const {knowledge}=JSON.parse(await readFile(join(projectRoot,'data/reception.json'),'utf8'));
const documents=knowledge.map(({keywords,...row})=>({...row,...(row.entityId?{sceneId:'sizhong-outdoors'}:{})}));
let version=current.data.publicVersion;
if(version===0) {
  const published=await api(owner,root+'/documents',{requestId:crypto.randomUUID(),expectedVersion:0,confirmed:true,documents});
  assert.equal(published.status,200,JSON.stringify(published.data));
  version=published.data.version;
}
await until(async()=>{const s=await api(owner,root+'/status');return s.data.sources.some(x=>x.kind==='knowledge-index'&&x.current&&x.indexed_revision>=version);},90000);
console.log(JSON.stringify({status:'PASS',school:'sizhong',publicVersion:version,publishedNow:current.data.publicVersion===0,provider:'knowledge'}));

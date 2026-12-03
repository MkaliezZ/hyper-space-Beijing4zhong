import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {baseRoot} from '../src/base.mjs';
if(process.env.HD_M1_TEST_FIXTURE!=='1')throw Error('Explicit isolated fixture deployment required');
const stamp=JSON.parse(await readFile('/runtime/initialized.json','utf8'));
const config=JSON.parse(await readFile(process.env.HD_M0_CONFIG,'utf8'));
if(!stamp.fixtureOnly||!stamp.schoolDefinitionsHash||config.schools.length!==1||config.schools[0].schoolId!=='sizhong'||config.schools[0].spaceId!=='sizhong-beijing')throw Error('Dedicated Sizhong fixture required');
const {openPlatform}=await import(pathToFileURL(join(baseRoot,'src/platform/db.mjs')));
const database=await openPlatform(config.databaseUrl,{m1:true});
let assigned;
try {
  const result=await database.pool.query("SELECT 1 FROM hd_memberships WHERE school_id=$1 AND role='owner' AND active LIMIT 1",['sizhong']);
  assigned=result.rowCount>0;
} finally { await database.close(); }
// Only the documented first-owner bootstrap can grant ownership. Ordinary members
// join through the real invitation APIs during verification.
if(!assigned){
  const p=spawn(process.execPath,['/app/tools/m1-bootstrap-owner.mjs','--school','sizhong','--username','moda'],{stdio:'inherit',env:process.env});
  const code=await new Promise((r,j)=>{p.once('error',j);p.once('exit',r);});
  if(code!==0)throw Error('Fixture owner bootstrap failed; existing memberships preserved');
}
console.log('Local Sizhong fixture operator ready.');

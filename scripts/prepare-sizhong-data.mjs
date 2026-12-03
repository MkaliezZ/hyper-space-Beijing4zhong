import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {projectRoot,protocol} from '../src/base.mjs';
import {bounds,boundary,buildings as specs,outdoor,pathLines,school,sources,sportField,courts} from '../data/sizhong-design.mjs';
import {schoolArchitecture,rectangle} from '../public/sizhong-architecture.js';
import {createCampusWalking} from '../public/campus-walking.js';

async function save(path,value){
  const dest=join(projectRoot,path);
  await mkdir(dirname(dest),{recursive:true});
  await writeFile(dest,typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');
}
const buildings=specs.map(spec=>{
  const {id,name,category,center:[x,z],size:[w,d],kind,height,floors,description,source}=spec;
  const architecture=schoolArchitecture(spec);
  return {id,name,category,description,code:'B'+String(specs.indexOf(spec)+1).padStart(2,'0'),
    sourceObjectId:id,labelSource:source,rings:[rectangle(x-w/2,z-d/2,w,d).map(([px,pz])=>{const a=spec.angle||0;return [x+(px-x)*Math.cos(a)-(pz-z)*Math.sin(a),z+(px-x)*Math.sin(a)+(pz-z)*Math.cos(a)];})],centroid:[x,z],baseY:0,
    height:Math.max(...architecture.parts.map(p=>p.eave+(p.rise||0)+Math.abs(p.slope?.[0]||0)/2)),
    heightStatus:'artistic estimate',geometryStatus:'game-composed school illustration',
    schoolProfile:{family:'school',architectureKind:kind,window:'regular',floors,roof:0},architecture};
});
const paths=pathLines.map((line,i)=>({id:'sizhong-path-'+i,kind:i===0?'road':'sidewalk',points:line.map(([x,z])=>[x,0,z])}));
const nodes=[],edges=[],landmarks=[];
const campus={format:'hyper-dimension.geo-campus/v1',id:school.spaceId,version:'1.0.0',name:school.name,
  crs:'LOCAL-SIZHONG-GAME',axes:{x:'east',z:'south',y:'up',unit:'illustrative metre'},
  originEastingNorthing:[0,0],bounds,
  terrain:{width:2,height:2,bounds,referenceElevation:0,heights:[0,0,0,0],sourceResolutionMetres:null,displayGridMetres:null,verticalExaggeration:1,status:'flat illustrated ground'},
  buildings,paths,graph:{nodes,edges},landmarks,sources,school,walkableAreas:[boundary],waterAreas:[],bridges:[],
  zones:[{kind:'school-grounds',ring:boundary}],scenery:{sportField,courts},
  assumptions:['老校门取材于校方1928—1985年照片，六角教室取材于公开建筑图示。','地图把不同时期的校园元素编排在同一条游览线上。楼距、楼高、道路、庭院和种植均按游戏尺度绘制。']};
const walking=createCampusWalking(campus);
function addNode(x,z){
  if(!walking.allowed(x,z))throw Error('Unwalkable node '+x+','+z);
  let id=nodes.findIndex(q=>q[0]===x&&q[2]===z);
  if(id===-1){id=nodes.length;nodes.push([x,walking.height(x,z),z]);}
  return id;
}
const categories={student:'校园生活',culture:'人文与艺术',sport:'体育与运动',learning:'学习空间',landscape:'庭院风景'};
for(const spec of [...specs,...outdoor]){
  const building=buildings.find(b=>b.id===spec.id);
  landmarks.push({id:spec.id,name:spec.name,nameZh:'',category:spec.category,subtitle:categories[spec.category],
    description:spec.description,sourceIds:[spec.source,'school-official'].filter((v,i,a)=>a.indexOf(v)===i),
    point:[spec.center[0],0,spec.center[1]],arrivalNode:addNode(...spec.entry),positionSource:'game-composed',
    ...(building?{buildingId:spec.id,heightStatus:building.heightStatus}:{})});
}
// Visibility links keep each arrival on the shared walking graph. Roads may cross
// between authored control points, so join nearby, mutually visible nodes too.
for(const line of pathLines)for(const [x,z] of line)if(walking.allowed(x,z))addNode(x,z);
for(let a=0;a<nodes.length;a++)for(let b=a+1;b<nodes.length;b++){
  const d=Math.hypot(nodes[a][0]-nodes[b][0],nodes[a][2]-nodes[b][2]);
  if(d<=63&&walking.segmentClear(nodes[a],nodes[b]))edges.push([a,b,d]);
}
const connected=new Set([0]);
for(let last=-1;last!==connected.size;){
  last=connected.size;
  for(const [a,b] of edges)if(connected.has(a)||connected.has(b)){connected.add(a);connected.add(b);}
}
if(connected.size!==nodes.length)throw Error('Disconnected campus graph');
campus.geometryHash=protocol.digest(campus);
await save('data/campus.json',campus);
await save('public/place-copy.js','// Generated from the Beijing No. 4 school scene.\nexport const PLACE_COPY='+JSON.stringify(Object.fromEntries(landmarks.map(p=>[p.id,p.description])),null,2)+';\n');
const knowledge=landmarks.map(p=>({id:'sizhong-'+p.id,title:p.name,body:p.description,keywords:[p.name,p.id,p.subtitle,'四中',...(p.id==='honeycomb-classrooms'?['六边形','六角形','蜂窝教室','蜂窝教学楼','蜂窝']:[])],published:true,revision:1,sourceLabel:sources.find(s=>s.id===p.sourceIds[0]).title,entityId:p.id}));
knowledge.push({id:'sizhong-school',title:'北京四中高中部与校址',body:school.fullName+'始建于1907年，初名顺天中学堂。高中部地址为'+school.address+'。这段漫游沿着历史校门、六角教室、教学庭院和运动空间展开。',keywords:['北京四中','学校','历史','地址','高中部','顺天中学堂','创办','哪一年','建校','始建','校史','校址'],published:true,revision:1,sourceLabel:sources[0].title});
await save('data/reception.json',{format:'sizhong.reception-binding/v1',knowledge,agents:[{agentId:'sizhong-reception',name:'北京四中空间接待',description:'北京四中资料与校园导览',skills:['space.information','sizhong.campus.route']}]});
await save('data/space.json',{schema:'hyper-dimension.geo-campus/v1',spaceId:school.spaceId,name:school.name,geometry:'campus.json',reception:'reception.json',geometryHash:campus.geometryHash,host:'北京四中高中部校园'});
await save('deploy/schools.json',[{schoolId:school.id,spaceId:school.spaceId,name:school.name}]);

const trees=[];
function plant(x,z,kind='ginkgo'){
  if(!walking.allowed(x,z)||landmarks.some(p=>Math.hypot(p.point[0]-x,p.point[2]-z)<3))return;
  if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<3.1))return;
  const index=trees.length,tall=kind==='conifer',height=(tall?9:7.0)+(index%5)*.3;
  trees.push({id:'sizhong-tree-'+index,point:[x,z],x,z,kind,crownWidth:(tall?4.5:6.1)+(index%3)*.35,height,species:kind==='ginkgo'?'银杏':tall?'常绿乔木':'庭荫乔木',positionStatus:'illustrated planting',dimensionsStatus:'estimated'});
}
for(let x=-105;x<=103;x+=9){plant(x,-94,'conifer');plant(x,97,x%3?'broadleaf':'ginkgo');}
for(let z=-86;z<89;z+=10){plant(-115,z,'broadleaf');plant(115,z,'conifer');}
for(let z=-50;z<=58;z+=10){plant(-36,z,'ginkgo');plant(-24,z,'ginkgo');}
for(let z=-52;z<=27;z+=11)plant(37,z,'broadleaf');
for(let x=-101;x<25;x+=10){plant(x,-53,'broadleaf');if(x<0)plant(x,37,'ginkgo');}
for(const [x,z] of [[-103,33],[-101,39],[-72,34],[-67,40],[-53,26],[-45,24],[-50,-32],[-51,-17],[-64,-35],[-78,-23],[-6,6],[2,10],[13,3],[17,17],[11,40],[20,36],[-54,56],[1,55],[23,54],[107,62],[44,89]])plant(x,z);
await save('public/campus-landscape-data.js','export const LANDSCAPE_SOURCE='+JSON.stringify({geometryHash:campus.geometryHash,trees,benches:[],sources:[sources[0]]})+';\n');
const files=[];
for(const path of ['data/campus.json','data/reception.json','data/space.json','data/sizhong-design.mjs','public/place-copy.js','public/sizhong-architecture.js','public/campus-landscape-data.js']){
  const bytes=await readFile(join(projectRoot,path));files.push({path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
await save('DATA-MANIFEST.json',{format:'sizhong.data-manifest/v1',version:campus.version,geometryHash:campus.geometryHash,files});
console.log(JSON.stringify({school:school.spaceId,buildings:buildings.length,landmarks:landmarks.length,trees:trees.length,graphNodes:nodes.length,graphEdges:edges.length,geometryHash:campus.geometryHash}));


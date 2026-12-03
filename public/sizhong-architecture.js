// School landmarks are assembled from the same dimensional solids that the
// original Haidian baker and collision engine consume. Feet, eaves and UVs are metres.
export const rectangle=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d],[x,z]];
export function schoolArchitecture(spec) {
  const {kind,center:[cx,cz],size:[w,d],height:h,floors}=spec;
  const parts=[];
  const angle=spec.angle||0,cos=Math.cos(angle),sin=Math.sin(angle);
  const world=(u,v)=>{const dx=(u-.5)*w,dz=(v-.5)*d;return [cx+dx*cos-dz*sin,cz+dx*sin+dz*cos];};
  function prism(poly,bottom,eave,material,opt={}) {
    const ring=poly.map(([u,v])=>world(u,v));
    parts.push({id:spec.id+'-'+parts.length,shape:'prism',rings:[[...ring,ring[0]]],bottom,eave,
      material,roof:'flat',rise:0,window:'none',floors,bay:3.25,solid:bottom<1.15,...opt});
  }
  function box(u,v,u1,v1,b,t,mat,opt) {
    prism([[u,v],[u1,v],[u1,v1],[u,v1]],b,t,mat,opt);
  }
  const body=(u,v,u1,v1,b,t,mat,opt={})=>box(u,v,u1,v1,b,t,mat,{window:'regular',roofMaterial:'zinc',...opt});
  function entry(u,v,width=.3) {
    box(u-width/2,v-.03,u+width/2,v+.055,0,3.0,'glass',{window:'curtain',bay:1.4,floors:1,role:'vestibule'});
    box(u-width/2-.035,v-.025,u+width/2+.035,v+.11,3.0,3.32,'limestone',{role:'entrance-canopy'});
    for(const p of [u-width/2-.01,u+width/2+.01])box(p-.009,v+.075,p+.009,v+.105,0,3.03,'ivory');
  }
  function blade(u,v,u1,v1,t) { box(u,v,u1,v1,0,t,'ivory',{role:'vertical-fin'}); }
  function stripe(u,v,u1,v1,y,material='ivory') {box(u,v,u1,v1,y,y+.20,material);}
  function stairs(u,v,u1,v1,reverse=false) {
    for(let i=0;i<3;i++){
      const a=v+(v1-v)*i/3,b=v+(v1-v)*(i+1)/3;
      box(u,a,u1,b,0,.14*(reverse?i+1:3-i),'limestone',{role:'step',solid:false});
    }
  }
  if(kind==='gate') {
    // Three actual holes: each keystone strip is supported above the curved
    // soffit. At ground level only the four piers are solid.
    const piers=[[0,.084],[.219,.337],[.663,.781],[.916,1]];
    for(const [a,b] of piers) {
      const inner=a>.1&&b<.9,top=inner?15.4:6.15;
      box(a,.11,b,.89,0,top,'gate-brick',{role:'gate-pier'});
      box(a-.008,.03,b+.008,.97,0,1.05,'limestone',{role:'plinth'});
      if(inner)for(const y of [2.5,4.1,5.7,7.3,8.9,10.5,12.1,13.7])box(a-.004,.075,b+.004,.925,y,y+.19,'gate-trim');
    }
    for(const [a,b,spring,rise,crown] of [[.084,.219,2.5,2.2,6.15],[.337,.663,4.7,5.15,15.35],[.781,.916,2.5,2.2,6.15]]){
      const count=22;
      for(let n=0;n<count;n++){
        const t=(n+.5)/count,lo=spring+rise*Math.sqrt(1-(2*t-1)**2);
        const x=a+(b-a)*n/count,x1=a+(b-a)*(n+1)/count;
        box(x,.16,x1,.84,lo,crown,'gate-brick',{role:'arch-spandrel',solid:false});
        const central=crown>10,stone=central?.86:.55;
        box(x,.08,x1,.96,lo,lo+stone,n%3===0?'limestone':'arch-stone',{role:'arch-stone',solid:false});
        if(n===10||n===11)box(x,.04,x1,1.02,lo-.14,lo+stone+.27,'limestone',{role:'keystone',solid:false});
        if(central&&n%3===1&&lo>spring+.75)box(x,.39,x+.008,.50,spring,lo+.04,'wrought-iron',{role:'fanlight',solid:false});
      }
    }
    for(const [a,b,y] of [[0,.235,6.15],[.765,1,6.15],[.215,.785,15.35]]) {
      box(a-.009,.02,b+.009,.98,y,y+.32,'arch-stone');
      box(a-.024,-.065,b+.024,1.065,y+.32,y+.65,'limestone');
      box(a-.01,-.012,b+.01,1.012,y+.65,y+1.15,'gate-brick');
      box(a-.017,-.04,b+.017,1.04,y+1.15,y+1.4,'gate-trim');
    }
    box(.337,.38,.663,.51,4.62,4.83,'wrought-iron',{role:'fanlight-rail',solid:false});
    box(.30,.845,.70,.965,11.36,14.3,'school-plaque',{role:'school-name'});
  } else if(kind==='honeycomb') {
    body(.025,.03,.975,.38,0,h-.95,'warm-brick',{window:'ribbon',role:'classroom-spine'});
    const cells=5;
    for(let i=0;i<cells;i++){
      const u0=.008+i*.198,u1=u0+.192,uc=(u0+u1)/2;
      const poly=[[uc,.13],[u1,.35],[u1,.74],[uc,.988],[u0,.74],[u0,.35]];
      prism(poly,0,h,'warm-brick',{window:'classroom',roofMaterial:'copper-roof',role:'hexagonal-classroom'});
      prism(poly,h-.22,h+.16,'ivory',{roofMaterial:'copper-roof',role:'hexagon-coping'});
      const upper=poly.map(([u,v])=>[uc+(u-uc)*.83,.56+(v-.56)*.82]);
      prism(upper,h+.16,h+.27,'copper-roof',{role:'standing-seam-roof'});
      for(let f=1;f<floors;f++)prism(poly,f*h/floors-.18,f*h/floors+.08,'ivory',{role:'sill-band'});
    }
  } else if(kind==='court-wing') {
    body(0,0,1,.42,0,h,'warm-brick');
    body(0,.40,.27,1,0,h,'warm-brick');
    body(.73,.40,1,1,0,h,'warm-brick');
    box(.27,.34,.73,.55,h*.62,h*.62+.5,'ivory',{role:'gallery-roof'});
    for(let j=0;j<4;j++)blade(.28+j*.13,.5,.292+j*.13,.535,h*.62);
    for(const [u,u1] of [[0,.27],[.73,1]])stripe(u,.96,u1,1.01,h-.44);
    entry(.5,.42,.24);
  } else if(kind==='library') {
    body(.18,0,1,.84,0,h,'buff-tile',{window:'regular'});
    prism([[0,.28],[.12,.07],[.36,.07],[.48,.28],[.48,.83],[.36,1],[.12,1],[0,.83]],
      0,h-.65,'glass',{window:'curtain',bay:3.2,roofMaterial:'zinc',role:'reading-bay'});
    for(const f of [1,2])stripe(.18,.80,1,.855,f*(h/3),'ivory');
    for(let j=0;j<5;j++)blade(.51+j*.10,.829,.517+j*.10,.875,h);
    entry(.68,.84,.25);
  } else if(kind==='laboratory') {
    body(.16,.03,1,.87,0,h-.9,'ivory',{window:'ribbon'});
    body(0,.17,.22,.96,0,h+1,'warm-brick',{window:'slot',bay:2.8,role:'stair-tower'});
    for(let j=1;j<4;j++)stripe(.20,.84,1.007,.9,j*(h-.9)/4,'terra');
    box(.39,.16,.77,.58,h-.9,h+.75,'zinc',{role:'plant-room'});
    for(let j=0;j<3;j++)box(.44+j*.1,.25,.48+j*.1,.4,h+.75,h+1.30,'steel',{role:'vent'});
    entry(.52,.87,.24);
  } else if(kind==='auditorium') {
    body(.06,.02,.94,.81,0,h-3,'warm-brick',{roof:'gable',rise:3,roofMaterial:'oxide-roof',window:'slot'});
    body(.12,.77,.88,1,0,5,'buff-tile',{window:'curtain',roofMaterial:'oxide-roof',floors:1});
    box(.08,.87,.92,1.13,4.8,5.30,'ivory',{role:'portico'});
    for(let j=0;j<5;j++)blade(.13+j*.18,1.058,.152+j*.18,1.09,4.83);
    stairs(.11,1.12,.89,1.22);
  } else if(kind==='historic-house'){
    box(-.035,-.04,1.035,1.15,0,.59,'limestone',{role:'platform',solid:false});
    body(.01,.02,.99,.82,.58,4.23,'gate-brick',{window:'none',roof:'gable',rise:2.46,roofMaterial:'grey-tile'});
    box(0,.404,1,.441,6.64,6.88,'gate-trim',{role:'ridge'});
    for(const u of [.08,.38,.69]){
      box(u,.821,u+.227,.849,1.14,3.64,'wood',{role:'wood-frame'});
      box(u+.012,.849,u+.215,.862,1.30,3.45,'studio-glass',{role:'wooden-window'});
      for(let n=1;n<5;n++)box(u+n*.044,.86,u+n*.044+.009,.875,1.30,3.45,'wood');
      for(const y of [1.44,2.34,2.94])box(u+.012,.862,u+.215,.875,y,y+.09,'wood');
    }
    for(const u of [.035,.345,.65,.944])box(u,.91,u+.018,.98,.59,3.9,'wood');
    box(.0,.81,1,1.04,3.72,3.87,'grey-tile',{slope:[0,-.58]});
    stairs(.33,1.15,.67,1.34);
  } else if(kind==='art-studio') {
    body(.02,.03,.96,.91,0,h-.95,'buff-tile',{window:'ribbon'});
    for(let j=0;j<4;j++)box(.06+j*.225,.13,.23+j*.225,.83,h-.98,h,'glass',{window:'curtain',slope:[1.1,0],roofMaterial:'studio-glass',role:'northlight'});
    box(.06,.89,.94,1.07,2.9,3.18,'oxide-roof',{role:'veranda'});
    for(let j=0;j<4;j++)blade(.08+j*.28,1.025,.09+j*.28,1.06,2.9);
  } else if(kind==='dining') {
    body(0,.04,.95,.96,0,h,'buff-tile',{window:'regular'});
    box(.12,0,.84,.13,0,3.9,'glass',{window:'curtain'});
    for(let j=0;j<6;j++)box(.08+j*.13,-.15,.21+j*.13,.09,3.32,3.6,j%2?'ivory':'terra',{role:'striped-awning',slope:[0,.5]});
    box(.55,.30,.91,.72,h,h+1.4,'zinc',{role:'ventilation'});
  } else if(kind==='gym'||kind==='pool') {
    const pool=kind==='pool',eave=h-(pool?2.1:3.8);
    body(0,.04,1,.94,0,eave,pool?'sea-tile':'warm-brick',{roof:'gable',rise:h-eave,roofMaterial:pool?'sea-roof':'zinc',window:'sport',floors:1});
    for(let j=0;j<7;j++){
      const u=.05+j*.145;
      blade(u,.915,u+.018,.985,eave+.1);
      if(pool)box(u,.39,u+.066,.62,h-.4,h+.10,'studio-glass',{role:'skylight'});
    }
    if(pool)body(.09,-.08,.64,.12,0,4.0,'glass',{window:'curtain',floors:1,role:'pool-lobby'});
    else entry(.5,.94,.24);
  }
  return {version:'sizhong-solids-1',kind,frame:{angle,width:w,depth:d},parts,
    collisionParts:parts.filter(p=>p.solid).map(p=>p.rings),
    walkSurfaces:parts.filter(p=>p.role==='step').map(p=>({rings:p.rings,height:p.eave})),
    review:[{source:spec.source}],confidence:['gate','honeycomb'].includes(kind)?'documented-feature':'illustrated-school-facility'};
}


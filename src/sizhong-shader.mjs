import {pixelHash} from '../public/pixel-raster.js';
const colors={
  'arch-stone':[185,175,151],'grey-tile':[88,96,91],'wrought-iron':[56,64,60],'gate-brick':[117,120,113],'gate-trim':[159,156,143],limestone:[202,195,172],ivory:[224,214,185],
  'warm-brick':[167,108,81],'buff-tile':[205,180,141],'sea-tile':[145,178,166],terra:[176,99,70],
  'oxide-roof':[154,86,68],'copper-roof':[101,137,125],zinc:[128,145,145],'sea-roof':[104,153,151],
  'studio-glass':[138,182,179],steel:[111,133,133],wood:[153,110,69],white:[238,230,207],
  'flag-red':[194,61,53],orange:[215,126,68],graphite:[73,89,88]
};
const nameplate=['0400004008','041fe7f828','7f92a00128','4492a3f0ae','4492a21068','7f9c61e028','0410239028','041fe48a2e','00102041c8','0000000000'].map(v=>BigInt('0x'+v));
const fract=v=>v-Math.floor(v);
function shade(color,light,variation=0){
  const channel=i=>Math.max(0,Math.min(255,Math.round(color[i]*light+variation)));
  return (channel(0)|channel(1)<<8|channel(2)<<16|255<<24)>>>0;
}
export function createSizhongShader(){
  return (u,v,face)=>{
    const m=face.material,P=face.profile,n=face.normal,roof=face.kind==='roof';
    const light=roof?.99+.09*Math.abs(n[1])-.15*Math.max(0,n[2]):.83+.18*Math.max(0,-n[0]*.9+n[2]*.28);
    const noise=(pixelHash(Math.floor(u*3),Math.floor(v*3),37)%7-3)*.56;
    if(m==='school-plaque'){
      if(face.edgeSeed===2){
        const width=face.edgeLength,tx=1-(u-Math.min(...face.uv.map(p=>p[0])))/width,ty=(P.wallHeight-v)/(P.wallHeight-P.base);
        const x=Math.floor((tx-.04)/.92*40),y=Math.floor((ty-.09)/.82*10);
        if(x>=0&&x<40&&y>=0&&y<10&&(nameplate[y]&(1n<<BigInt(x))))return shade([122,48,43],light);
      }
      return shade([240,223,181],light);
    }
    const base=colors[m]||[181,174,153];
    if(roof){
      const seam=['grey-tile','oxide-roof','copper-roof','zinc','sea-roof','studio-glass'].includes(m)&&fract(u/1.0)<.13;
      const join=m==='studio-glass'&&fract(v/1.5)<.08;
      return shade(base,light*(seam||join?.85:1),noise);
    }
    const height=v-P.base,floor=P.floorHeight||3.5,bay=P.bay||3.25,s=fract((u+.25)/bay),level=fract(height/floor);
    let window=false;
    if(m==='glass'||P.window==='curtain')window=height>.18;
    if(P.window==='regular'||P.window==='classroom')window=level>(P.window==='classroom'?.24:.30)&&level<.85&&s>.12&&s<.89;
    if(P.window==='ribbon')window=level>.28&&level<.80;
    if(P.window==='sport')window=level>.55&&level<.86;
    if(P.window==='slot')window=level>.18&&level<.88&&s>.38&&s<.65;
    if(window){
      const frame=fract(s*2)<.045||Math.abs(level-.64)<.025||(m==='glass'&&fract(height/2)<.055);
      if(frame)return shade([200,207,185],light);
      const refl=fract(s*.8+level*.4+.07*Math.floor(u/bay))>.75;
      return shade(refl?[127,169,168]:[72+14*level,112+17*level,125+14*level],light,noise);
    }
    const brick=m==='gate-brick'||m==='warm-brick',tile=m==='buff-tile'||m==='sea-tile';
    const row=brick?(m==='gate-brick'?.36:.28):.65;
    const seam=(brick||tile)&&(fract(v/row)<.055||fract((u+(brick?Math.floor(v/row)%2*.35:0))/(brick?.72:1.15))<.038);
    if(seam)return shade(base,light*.85,noise);
    if(P.window!=='none'&&height<.55)return shade([152,150,133],light);
    if(P.window!=='none'&&level>.92)return shade([211,199,169],light);
    return shade(base,light,noise);
  };
}


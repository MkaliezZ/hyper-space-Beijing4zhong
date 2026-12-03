import { pixelAvatar as renderBody, PIXEL_FRAME } from './pixel-avatar-v3.js';
import { PixelRaster, rgba, tint } from './pixel-raster.js';

export { PIXEL_FRAME };
export const PIXEL_AVATAR_VERSION = 'sizhong-pixel-1.0.0';
const reflected = { west: 'east', southwest: 'southeast', northwest: 'northeast' };
const paper = '#eee9d9', ink = '#273645', trim = '#fff9e9', crimson = '#ad3346';

// A small held object is lit from upper left, with a darker side plane and contact edge.
// Coordinates are relative to the far hand so the near hand remains free to wave.
function equipment(image, accessory, x, y, side) {
  const box = (a, b, w, h, color) => image.rect(x + a, y + b, w, h, color);
  const line = (a, b, c, d, color) => image.line(x + a, y + b, x + c, y + d, color);
  const poly = (points, color) => image.polygon(points.map(([a,b]) => [x+a,y+b]), color);
  if (accessory === 'accessory-fieldbook' || accessory === 'accessory-sketchboard') {
    const drawing = accessory === 'accessory-sketchboard';
    const w = side ? 5 : drawing ? 11 : 8;
    const h = drawing ? 13 : 10;
    poly([[0,2],[w-2,0],[w,1],[w,h-1],[2,h+2],[0,h+1]], drawing ? '#745743' : '#274a53');
    poly([[1,3],[w-2,1],[w-2,h-2],[1,h]], drawing ? '#c5a16c' : '#508488');
    line(2,h,w-2,h-2,paper);
    if (drawing) {
      poly([[2,4],[w-3,3],[w-3,h-3],[2,h-1]], paper);
      box(3,2,Math.max(1,w-6),2,'#785e50');
      line(3,h-3,w-4,6,'#759493');
    } else {
      line(2,4,w-4,3,'#c4d4ae');
      box(w-4,h-2,1,3,'#c44e47');
    }
  } else if (accessory === 'accessory-basketball') {
    image.ellipse(x+5,y+5,6,6,'#674038');
    image.ellipse(x+5,y+4,5,5,'#cf733e');
    box(3,0,4,1,'#f0af68'); box(1,2,2,3,'#e99c53');
    line(0,4,10,6,'#804829'); line(5,-1,5,9,'#8c512f');
    line(2,0,3,3,'#915130'); line(3,6,1,8,'#915130');
    box(8,7,2,2,'#a45b34');
  } else if (accessory === 'accessory-camera') {
    const w=side?8:12;
    box(0,2,w,7,ink); box(1,2,w-2,5,'#556872');
    box(2,0,4,3,'#374753'); box(3,0,2,1,'#809696');
    box(1,3,w-2,1,'#b6c5bd'); box(w-3,2,2,1,'#ecdcaa');
    image.ellipse(x+Math.floor(w/2),y+6,3,3,'#24343e');
    image.ellipse(x+Math.floor(w/2),y+5,2,2,'#62878e'); box(4,4,1,1,trim);
  } else if (accessory === 'accessory-guideflag') {
    box(6,-12,1,24,'#665442'); box(7,-12,1,24,'#ad9469');
    poly([[7,-12],[-1,-11],[1,-8],[-1,-6],[7,-7]],crimson);
    line(3,-10,5,-10,'#e9ac8f');
  } else if (accessory === 'accessory-cards') {
    poly([[0,2],[4,0],[7,8],[3,10]],'#a14a4e');
    poly([[2,1],[6,0],[8,9],[4,10]],paper);
    poly([[6,0],[11,1],[9,10],[5,9]],'#2d4753');
    poly([[6,1],[10,2],[8,9],[6,8]],'#f1e8cf');
    box(7,3,2,2,crimson); box(6,6,1,1,crimson);
  }
}

// Light catches the left cheek, crown and sleeve; the opposite plane falls into shade.
// Work inside the original color clusters to keep eyes, glasses and the outlines crisp.
function shadePlanes(image, recipe, skin, y0, side) {
  const {hair,top,bottom}=recipe.colors;
  const planes=[
    [hair,4,33,side?24:30,.21,-.17],
    [skin,10,32,side?30:29,.16,-.17],
    [top,35,51,side?24:28,.22,-.21],
    [bottom,50,60,side?24:28,.16,-.16],
  ];
  for (const [base,y1,y2,edge,light,dark] of planes) {
    const fill=rgba(base),lit=rgba(tint(base,light)),shaded=rgba(tint(base,dark));
    for(let y=y1;y<=y2;y++) for(let x=7;x<39;x++) {
      const i=(y+y0)*image.width+x;
      if(image.pixels[i]!==fill) continue;
      const bevel=y<y1+3?2:y>=y2-3?-1:0;
      if(x>=edge+bevel) image.pixels[i]=shaded;
      else if((y<y1+4 && x<edge-2) || (x<edge-11 && y<y2-4)) image.pixels[i]=lit;
    }
  }
}

export function pixelAvatar(recipe, skins, {direction='south', action='idle', frame=0}={}) {
  const canonical = reflected[direction] || direction;
  const image = renderBody(recipe, skins, {direction:canonical,action,frame});
  const side=canonical==='east', front3=canonical==='southeast';
  const rear=canonical==='north'||canonical==='northeast';
  const stance=(recipe.height==='short'?3:recipe.height==='tall'?-2:0)+(action==='walk'&&frame%2?1:0);
  const y=stance, x=side?28:front3?26:24, top=recipe.colors.top;
  const box=(dx,dy,w,h,color)=>image.rect(dx,dy+y,w,h,color);
  const line=(a,b,c,d,color)=>image.line(a,b+y,c,d+y,color);
  const poly=(points,color)=>image.polygon(points.map(([a,b])=>[a,b+y]),color);
  const topId=recipe.parts.top;
  shadePlanes(image,recipe,skins[recipe.skin],stance,side);
  if(side){
    // The original front-facing brass buttons project beyond the side of narrow coats.
    const edge=recipe.parts.body==='body-athletic'?32:recipe.parts.body==='body-slim'?30:31;
    if(['top-varsity','top-cardigan','top-tee','top-vest','top-polo'].includes(topId))
      image.rect(edge,35+y,8,13,0);
  }
  // Keep the shoulder, folded collar and chest patch distinct at map scale.
  if (!rear) {
    if (topId==='top-varsity'||topId==='top-cardigan'||topId==='top-vest') {
      poly([[x-4,34],[x,36],[x+3,34],[x+1,42],[x-1,42]],paper);
      line(x-5,35,x-1,42,tint(top,.27));
      if(!side) line(x+4,35,x+1,42,tint(top,-.27));
      box(x,37,1,4,crimson);
      if(!side) box(x-1,38,2,3,crimson);
    } else if(topId==='top-polo'||topId==='top-tee') {
      line(x-4,35,x-1,37,ink);
      if(!side) line(x,37,x+3,35,ink);
      line(side?25:15,37,side?26:17,40,ink);
    } else {
      line(side?26:16,37,side?26:18,44,trim);
    }
    if(!side) {
      const badgeX=front3?30:28;
      box(badgeX,40,3,3,crimson); box(badgeX+1,43,1,1,crimson);
      box(badgeX+1,41,1,1,trim);
    }
  } else if(topId==='top-polo'||topId==='top-tee'||topId==='top-hoodie') {
    line(17,36,21,38,topId==='top-hoodie'?trim:ink);
    line(21,38,29,38,topId==='top-hoodie'?trim:ink);
  }
  const step=action==='walk'?[0,2,0,-2][((frame%4)+4)%4]:0;
  equipment(image,recipe.parts.accessory,side?14:front3||canonical==='northeast'?8:5,43+y-step,side);
  if (!reflected[direction]) return image;
  const flipped=new PixelRaster(PIXEL_FRAME.width,PIXEL_FRAME.height);
  flipped.blit(image,0,0,true);
  return flipped;
}

export function pixelPartPreview(recipe, skins, slot) {
  const regions={body:[3,0,41,64],hair:[5,0,38,43],top:[8,31,32,22],bottom:[10,47,28,13],shoes:[12,54,25,10],glasses:[9,13,31,16],accessory:[2,0,44,62]};
  const [x,y,w,h]=regions[slot]||regions.body;
  const direction=slot==='accessory'&&recipe.parts.accessory==='accessory-backpack'?'north':'south';
  const image=pixelAvatar(recipe,skins,{direction}), preview=new PixelRaster(64,64);
  const scale=Math.max(1,Math.min(4,Math.floor(56/Math.max(w,h))));
  const left=Math.floor((64-w*scale)/2), top=Math.floor((64-h*scale)/2);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const pixel=image.pixels[(y+j)*image.width+x+i];
    if(pixel>>>24) preview.rect(left+i*scale,top+j*scale,scale,scale,pixel);
  }
  return preview;
}

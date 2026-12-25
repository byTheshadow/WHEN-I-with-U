import React, { useEffect, useId, useState } from 'react';

let cachedTexture;
function makeTexture() {
  if (cachedTexture) return cachedTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let seed = 7413;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  ctx.save();
  ctx.beginPath(); ctx.arc(160, 160, 157, 0, Math.PI * 2); ctx.clip();
  const base = ctx.createRadialGradient(115, 95, 10, 160, 160, 170);
  base.addColorStop(0, '#e8edf5'); base.addColorStop(0.65, '#c4cfde'); base.addColorStop(1, '#8294ac');
  ctx.fillStyle = base; ctx.fillRect(0, 0, 320, 320);
  const seas = [[.32,.33,.18],[.48,.27,.13],[.67,.38,.16],[.72,.58,.10],[.43,.57,.11]];
  for (const [x,y,r] of seas) {
    for (let i=0;i<25;i++) {
      const cx=(x+(random()-.5)*r*1.5)*320, cy=(y+(random()-.5)*r*1.5)*320;
      const radius=r*320*(.25+random()*.45);
      const g=ctx.createRadialGradient(cx,cy,0,cx,cy,radius);
      g.addColorStop(0,'rgba(72,88,109,.18)'); g.addColorStop(1,'rgba(72,88,109,0)');
      ctx.fillStyle=g; ctx.fillRect(cx-radius,cy-radius,radius*2,radius*2);
    }
  }
  for (let i=0;i<105;i++) {
    const x=random()*320, y=random()*320, r=1+Math.pow(random(),3)*14;
    const g=ctx.createRadialGradient(x-r*.22,y-r*.25,0,x,y,r);
    g.addColorStop(0,'rgba(88,101,122,.26)'); g.addColorStop(.68,'rgba(100,115,135,.18)');
    g.addColorStop(.84,'rgba(242,246,255,.42)'); g.addColorStop(1,'rgba(180,194,213,0)');
    ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2);
    if(r>3) {
      ctx.beginPath();ctx.arc(x,y,r*.83,Math.PI*.95,Math.PI*1.9);
      ctx.strokeStyle='rgba(245,248,255,.38)';ctx.lineWidth=.8;ctx.stroke();
      ctx.beginPath();ctx.arc(x,y,r*.68,0,Math.PI*.9);
      ctx.strokeStyle='rgba(65,81,105,.22)';ctx.lineWidth=.7;ctx.stroke();
    }
  }
  ctx.restore();
  const pixels=ctx.getImageData(0,0,320,320);
  for(let i=0;i<pixels.data.length;i+=4) {
    if(!pixels.data[i+3]) continue;
    const grain=(random()-.5)*19;
    for(let c=0;c<3;c++) pixels.data[i+c]=Math.max(0,Math.min(255,pixels.data[i+c]+grain));
  }
  ctx.putImageData(pixels,0,0);
  cachedTexture = canvas.toDataURL('image/png');
  return cachedTexture;
}

// Orthographic, north-up artistic view of the illuminated hemisphere.
export function litPath(angle) {
  const rad = angle * Math.PI / 180;
  const side = angle <= 180 ? 1 : -1;
  const terminator = Math.cos(rad);
  const points = [];
  for (let i=0;i<=64;i++) {
    const y=-1+2*i/64, x=Math.sqrt(Math.max(0,1-y*y))*side;
    points.push([50+47*x,50+47*y]);
  }
  for (let i=64;i>=0;i--) {
    const y=-1+2*i/64, x=Math.sqrt(Math.max(0,1-y*y))*side*terminator;
    points.push([50+47*x,50+47*y]);
  }
  return points.map(([x,y],i) => (i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ')+' Z';
}

export default function MoonSurface({ angle, small = false, simple = false }) {
  const id = useId().replace(/:/g, '');
  const [texture, setTexture] = useState(() => cachedTexture || null);
  useEffect(() => { if (!small && !simple) setTexture(makeTexture()); }, [small, simple]);
  return <svg className={small ? 'mv-mini-moon' : 'mv-moon-surface'} viewBox="0 0 100 100" aria-hidden="true">
    <defs><clipPath id={id}><path d={litPath(angle)} /></clipPath></defs>
    <circle cx="50" cy="50" r="47" fill="#26374e" />
    {texture && !small && !simple && <image href={texture} x="0" y="0" width="100" height="100" opacity=".10"/>}
    <g clipPath={'url(#'+id+')'}>
      <circle cx="50" cy="50" r="47" fill="#d5dfed" />
      {texture && !small && !simple && <image href={texture} x="0" y="0" width="100" height="100" />}
    </g>
  </svg>;
}
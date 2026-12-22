import React, { useEffect, useRef, useState } from 'react';
import book from './assets/bookshop.svg';
import gazebo from './assets/gazebo-construction.svg';
import garden from './assets/garden.svg';
import ferry from './assets/ferry.svg';
import hill from './assets/hill.svg';
import finishedGazebo from './assets/gazebo-finished.svg';
import cottage from './assets/lakeside-cottage.svg';
import tree from './assets/tree-sage.svg';
import tall from './assets/tree-tall.svg';
import shrub from './assets/shrub.svg';
import flowers from './assets/wildflowers.svg';

const positions = { cottage: [126, 214], book: [204, 133], gazebo: [273, 215],
  garden: [325, 153], ferry: [65, 193], hill: [263, 75] };
const trees = [[10,73],[29,76],[48,73],[68,80],[87,72],[108,76],[130,68],[151,64],
  [274,68],[295,72],[317,65],[341,73],[365,69],[385,79],[375,230],[354,225],[15,298],[39,292]];
const plants = [[8,260],[25,273],[45,260],[72,280],[100,250],[147,265],[174,242],
  [306,158],[331,173],[354,190],[378,211],[359,242],[331,265],[289,273],[230,252],[206,227],[151,126],[168,110],[253,86],[306,88]];
const statusNames = { complete: '已完成', building: '施工中', available: '待修建', vacant: '空地' };

export default function TownMap({ world, onPlace }) {
  const [selected, setSelected] = useState(null);
  const trigger = useRef(null);
  const closeButton = useRef(null);
  useEffect(() => {
    if (!selected) return;
    closeButton.current?.focus();
    const handleKey = event => {
      if (event.key === 'Escape') { event.preventDefault(); setSelected(null); }
      if (event.key === 'Tab') { event.preventDefault(); closeButton.current?.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      trigger.current?.focus();
    };
  }, [selected]);
  const locations = world.locations;
  const place = selected && selected;
  const select = (id, element) => { trigger.current = element; setSelected(id); onPlace?.(id); };
  const image = (src, x, y, size, key) => <image key={key} href={src} x={x-size/2} y={y-size*.7} width={size} height={size} />;
  const names = { cottage:'湖畔小屋', book:'旧书店', gazebo:'湖边木亭', garden:'旧花圃', ferry:'旧渡口', hill:'山坡观景台' };
  return <section className="town-map-section">
    <svg className="town-map" viewBox="0 0 390 310" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="小镇地图">
      <defs>
        <pattern id="townRipples" width="31" height="21" patternUnits="userSpaceOnUse"><path d="M2 5q5-2 11 0m6 11q4-2 9 0" stroke="#c7d2b6" strokeWidth="1" fill="none"/></pattern>
        <filter id="townTooth"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/></filter>
      </defs>
      <rect width="390" height="310" fill={world.terrain === 'meadow' ? '#b6bb91' : '#a4af8a'} />
      <path d="M0 0H390V73Q347 65 309 84T230 77Q180 57 137 82T58 86Q27 79 0 95Z" fill="#788b68"/>
      <path d="M0 0H390V51Q350 48 311 63T230 56Q180 37 141 64T62 67Q28 59 0 75Z" fill="#899b74"/>
      <path d="M0 0H390V30Q344 28 303 45T228 37Q176 20 135 46T62 48Q30 45 0 55Z" fill="#9aab81"/>
      <path d="M0 101Q40 79 73 100T126 131Q158 148 142 179T91 220Q49 245 0 239Z" fill="#798768"/>
      <path d="M0 97Q40 75 74 96T127 127Q159 145 140 175T90 216Q49 241 0 234Z" fill="#b4a67e"/>
      <path d="M0 94Q39 73 75 92T127 123Q155 140 136 171T87 211Q46 235 0 230Z" fill="#d1c39a"/>
      <path d="M0 101Q38 80 70 100T119 130Q145 145 128 168T82 204Q43 226 0 220Z" fill="#668a80"/>
      <path d="M0 98Q38 77 70 97T119 127Q145 142 128 165T82 201Q43 223 0 217Z" fill="#82a097"/>
      <path d="M0 98Q38 77 70 97T119 127Q145 142 128 165T82 201Q43 223 0 217Z" fill="url(#townRipples)"/>
      <path d="M57 250Q102 228 144 200T207 162Q239 132 279 122T374 106" stroke="#9b8c67" strokeWidth="16" fill="none" strokeLinecap="round"/>
      <path d="M57 246Q102 224 144 196T207 158Q239 128 279 118T374 102" stroke="#d1bf94" strokeWidth="14" fill="none" strokeLinecap="round"/>
      <path d="M184 172q28 17 76 46" stroke="#d1bf94" strokeWidth="7" fill="none"/>
      {(world.terrain === 'woodland' ? [...trees,...trees.slice(0,8).map(([x,y])=>[x+190,y+23])] : trees).map(([x,y],i)=>image(i%4===0?tall:tree,x,y,43+(i%3)*4,'t'+i))}
      {plants.map(([x,y],i)=>image(i%3===0?flowers:shrub,x,y,18+(i%3)*3,'p'+i))}
      {Object.entries(positions).filter(([id])=>locations[id] && locations[id].status !== 'hidden').map(([id,[x,y]])=>{
        const status=locations[id].status;
        const src=status==='building'?gazebo:id==='cottage'?cottage:id==='book'?book:id==='gazebo'?finishedGazebo:id==='garden'?garden:id==='ferry'?ferry:hill;
        const size=id==='book'?118:id==='cottage'?69:78;
        return <g key={id} className={"town-map-place town-place-" + status + (locations[id].completedTurn === world.turn ? " town-just-completed" : "")} role="button" tabIndex="0" aria-label={names[id]+' '+statusNames[status]} onClick={e=>select(id, e.currentTarget)}
          onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(id, e.currentTarget);}}}>
          {status==='vacant' || status==='available' ? <path d={'M'+(x-22)+' '+y+'l24 11 23-13-24-10z'} fill="#c4ad80" stroke="#8b7656"/> : image(src,x,y,size,id)}
          <rect x={x-38} y={y+11} width="76" height="17" rx="1" fill="#eee0bd" stroke="#aa936f" strokeWidth=".8"/>
          <text x={x} y={y+23} textAnchor="middle" fontSize="10" fill="#594632">{names[id]}</text>
          <rect x={x-26} y={y-24} width="52" height="52" fill="transparent" />
        </g>;
      })}
      <rect width="390" height="310" filter="url(#townTooth)" opacity=".06" pointerEvents="none" style={{mixBlendMode:'multiply'}}/>
    </svg>
    <div className="town-map-caption"><span>图 01 · {world.terrain==='woodland'?'林间湖畔':world.terrain==='meadow'?'草甸湖畔':'湖畔地貌'}</span><span>点选地点查看</span></div>
    {place && <div className="town-place-sheet" role="dialog" aria-modal="true" aria-label="地点故事" onClick={()=>setSelected(null)}>
      <section onClick={e=>e.stopPropagation()}><button ref={closeButton} className="town-close" onClick={()=>setSelected(null)}>关闭</button>
      <small>{statusNames[locations[place].status]}</small><h2>{names[place]}</h2>
      <p>{locations[place].status==='building'?'工程正在进行，还需 '+(world.projects.find(p=>p.target===place)?.remaining||1)+' 回合。':
        locations[place].status==='complete'?'这处地点已可以使用，故事会继续在这里发生。':'这里还留着建设或修复的空间。'}</p></section>
    </div>}
  </section>;
}

import React from 'react';
import { PHASES } from './moonAstronomy';
import MoonSurface from './MoonSurface';

export default function MoonGallery() {
  return <section><div className="mv-page-intro"><h2>月亮的八种模样</h2><p>沿着月相变化，认识盈亏之间的月面。</p></div><div className="mv-gallery">{PHASES.map((p,i)=><article className="mv-panel" key={p.name}>
    <MoonSurface angle={i*45}/><div><h2>{p.name}</h2><p>{p.description}</p></div>
  </article>)}</div></section>;
}
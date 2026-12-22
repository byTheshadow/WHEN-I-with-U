import React, { useEffect, useRef, useState } from 'react';
import { FLOWERS, FLOWER_BY_ID, TAGS } from './bouquetData.js';

export default function BouquetDictionary({ unlocked, onClose }) {
  const [selected, setSelected] = useState(null);
  const dialog = useRef(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const f = selected && FLOWER_BY_ID[selected];
  return <dialog ref={dialog} className="sb-dialog" onCancel={onClose}>
    <header><h2>花语辞典</h2><button onClick={onClose} aria-label="关闭辞典">关闭</button></header>
    <p>已解锁 {unlocked.length} / {FLOWERS.length}</p>
    {f ? <section className="sb-dictionary-detail">
      <button onClick={() => setSelected(null)}>返回目录</button>
      <img src={f.image} alt={f.name}/><h3>{f.name} · <i>{f.en}</i></h3>
      <p><i>{f.latin}</i></p><p>历史花语 · {f.meaning}</p><p>{f.story}</p>
      <p>来源 <a href={f.source} target="_blank" rel="noreferrer">Kate Greenaway，《Language of Flowers》</a></p>
      {f.id === 'rosemary' && <p><a href="https://www.rhs.org.uk/education-learning/libraries-at-rhs/articles/the-language-of-flowers" target="_blank" rel="noreferrer">莎士比亚与花语 · RHS</a></p>}
      {f.id === 'wallflower' && <p><a href="https://thamemuseum.org/object-of-the-month-march-2022" target="_blank" rel="noreferrer">花语日历 · Thame Museum</a></p>}
      <p><a href={f.botanySource} target="_blank" rel="noreferrer">植物学名称 · Kew POWO</a></p>
      <p>游戏标签 · {TAGS[f.tag]}（原创判分标签）</p>
    </section> : <div className="sb-dictionary-grid">{FLOWERS.map((flower, i) =>
      <button key={flower.id} disabled={!unlocked.includes(flower.id)} onClick={() => setSelected(flower.id)}>
        {unlocked.includes(flower.id) ? <><img src={flower.image} alt=""/>{flower.name}</> : <>编号 {String(i + 1).padStart(2, '0')}<small>尚未揭晓</small></>}
      </button>)}</div>}
  </dialog>;
}
import { optimizedStaticImageUrl } from '../../../utils/optimizedStaticImage';
import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Search, Sparkles } from 'lucide-react';
import { ABEBE_APPEARANCE_OPTIONS } from './abebeAppearanceCatalog';
import { getAbebePlushAsset } from './abebeConstants';
import './abebeWardrobe.css';

const AbebeWardrobePage = ({ characterName, doll, onBack, onSelect }) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const selectedId = doll?.appearanceAssetId || getAbebePlushAsset(doll?.kind, doll?.fabric);

  const visibleOptions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return ABEBE_APPEARANCE_OPTIONS.filter((item) => {
      const matchesFilter = filter === 'all' || item.kind === filter;
      const matchesQuery = !normalized || `${item.label}${item.search || ''}${item.note}`.toLowerCase().includes(normalized);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query]);

  return (
    <div className="abebe-wardrobe-root">
      <header className="abebe-wardrobe-header">
        <button type="button" className="abebe-wardrobe-back" onClick={onBack} aria-label="返回阿贝贝">
          <ArrowLeft size={18} />
        </button>
        <div>
          <span className="abebe-wardrobe-kicker">{characterName}的阿贝贝</span>
          <h1>棉花云玩偶铺</h1>
        </div>
        <div className="abebe-wardrobe-header-mark"><Sparkles size={16} /></div>
      </header>

      <main className="abebe-wardrobe-scroll">
        <section className="abebe-wardrobe-sign">
          <div className="abebe-wardrobe-awning" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <p className="abebe-wardrobe-eyebrow">今日橱窗 · 可随时换装</p>
          <h2>挑一只现在想陪着你的它</h2>
          <p>换的是外观，不会重置伴生天数、档案或独处记录。</p>
          <div className="abebe-wardrobe-current">
            <span>当前外观</span>
            <b>{ABEBE_APPEARANCE_OPTIONS.find((item) => item.asset === selectedId)?.label || '默认成品图'}</b>
          </div>
        </section>

        <div className="abebe-wardrobe-toolbar">
          <div className="abebe-wardrobe-search">
            <Search size={15} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜一搜颜色或名字" aria-label="搜索玩偶外观" />
          </div>
          <div className="abebe-wardrobe-filters" role="tablist" aria-label="玩偶类型">
            {[['all', '全部'], ['hedgehog', '刺猬'], ['cat', '猫咪'], ['bear', '小熊'], ['bunny', '小兔']].map(([id, label]) => (
              <button key={id} type="button" className={filter === id ? 'is-active' : ''} onClick={() => setFilter(id)} role="tab" aria-selected={filter === id}>{label}</button>
            ))}
          </div>
        </div>

        <section className="abebe-wardrobe-window" aria-label="阿贝贝外观列表">
          <div className="abebe-wardrobe-lights" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
          <div className="abebe-wardrobe-grid">
            {visibleOptions.map((item) => {
              const active = item.asset === selectedId;
              return (
                <button key={item.id} type="button" className={`abebe-doll-card ${active ? 'is-selected' : ''}`} onClick={() => onSelect(item)} aria-pressed={active}>
                  <span className="abebe-doll-photo" style={{ '--doll-tone': item.tone }}>
                    <img src={optimizedStaticImageUrl(item.asset)} alt={item.label} loading="lazy" decoding="async" />
                    {active && <span className="abebe-doll-selected"><Check size={14} /></span>}
                  </span>
                  <span className="abebe-doll-copy"><b>{item.label}</b><small>{item.note}</small></span>
                </button>
              );
            })}
          </div>
          {visibleOptions.length === 0 && <p className="abebe-wardrobe-empty">没有找到这只外观，换个关键词试试看。</p>}
          <div className="abebe-wardrobe-floor" aria-hidden="true" />
        </section>
      </main>
    </div>
  );
};

export default AbebeWardrobePage;

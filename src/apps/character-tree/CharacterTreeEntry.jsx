import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useCharacterTreeSeason } from './characterTreeSeason';

export default function CharacterTreeEntry({ onOpen }) {
  const available = useCharacterTreeSeason();
  if (!available) return null;
  return <button type="button" className="character-tree-entry" onClick={onOpen}>
    <span className="character-tree-entry__glow"><span>✦</span><span>⋆</span><span>✧</span></span>
    <span><small>WINTER KEEPSAKE · NEW</small><strong>字符圣诞树</strong><em>把你们说过的话，挂成一棵树。</em></span>
    <span className="character-tree-entry__cta"><Sparkles size={15} />打开 <ArrowRight size={15} /></span>
  </button>;
}

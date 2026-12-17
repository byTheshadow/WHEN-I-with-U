import React, { useEffect, useId, useState } from 'react';
import { ChevronDown, Snowflake } from 'lucide-react';
import { getEventPhase } from '../christmas/christmasConstants';
import { useCharacterTreeSeason } from '../character-tree/characterTreeSeason';
import './ChristmasHubSection.css';

const STORAGE_KEY = 'hub.christmas.collapsed';

function readCollapsed() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function ChristmasHubSection({ children }) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [phase, setPhase] = useState(() => getEventPhase());
  const treeAvailable = useCharacterTreeSeason();
  const contentId = useId();

  useEffect(() => {
    const refresh = () => setPhase(getEventPhase());
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // The section remains usable when storage is unavailable.
    }
  };

  if (phase === 'before-start' && !treeAvailable) return null;

  return (
    <section className="hub-christmas-section" aria-label="圣诞活动">
      <button
        type="button"
        className="hub-christmas-section__toggle"
        aria-expanded={!collapsed}
        aria-controls={contentId}
        onClick={toggle}
      >
        <span className="hub-christmas-section__title"><Snowflake size={18} aria-hidden="true" /> 圣诞活动</span>
        <span className="hub-christmas-section__action">{collapsed ? '展开' : '收起'} <ChevronDown size={16} aria-hidden="true" /></span>
      </button>
      <div id={contentId} className="hub-christmas-section__entries" hidden={collapsed}>
        {children}
      </div>
    </section>
  );
}
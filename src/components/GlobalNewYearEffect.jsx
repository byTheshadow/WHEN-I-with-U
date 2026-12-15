import React, { useMemo } from 'react';
import './global-new-year-effect.css';
import {
  getNewYearAtmosphereEnabled,
  getNewYearAtmosphereIntroSeen,
  markNewYearAtmosphereIntroSeen,
  NEW_YEAR_ATMOSPHERE_CHANGE_EVENT,
} from '../services/newYearAtmosphereService';

const seeded = (seed) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

const buildFogBanks = (layer, count) => Array.from({ length: count }, (_, index) => {
  const seed = index + (layer === 'back' ? 31 : 71);

  return {
    id: `${layer}-${index}`,
    left: -18 + seeded(seed) * 76,
    top: layer === 'back'
      ? 25 + seeded(seed + 1) * 32
      : 57 + seeded(seed + 1) * 27,
    scale: 0.78 + seeded(seed + 2) * 0.58,
    duration: 34 + seeded(seed + 3) * 24,
    delay: -seeded(seed + 4) * 40,
    opacity: layer === 'back'
      ? 0.42 + seeded(seed + 5) * 0.22
      : 0.38 + seeded(seed + 5) * 0.2,
  };
});

const buildRibbons = (count) => Array.from({ length: count }, (_, index) => {
  const seed = index + 101;

  return {
    id: `ribbon-${index}`,
    left: 4 + seeded(seed) * 92,
    height: 120 + seeded(seed + 1) * 170,
    width: 5 + seeded(seed + 2) * 7,
    duration: 25 + seeded(seed + 3) * 18,
    delay: -seeded(seed + 4) * 35,
    drift: -80 + seeded(seed + 5) * 160,
    rotate: -24 + seeded(seed + 6) * 48,
    hue: index % 5,
  };
});

const buildDust = (count) => Array.from({ length: count }, (_, index) => {
  const seed = index + 211;

  return {
    id: `dust-${index}`,
    left: 3 + seeded(seed) * 94,
    top: 8 + seeded(seed + 1) * 82,
    size: 1.5 + seeded(seed + 2) * 3.5,
    opacity: 0.16 + seeded(seed + 3) * 0.24,
    duration: 7 + seeded(seed + 4) * 9,
    delay: -seeded(seed + 5) * 12,
  };
});

const INTRO_DURATION_MS = 2000;

const GlobalNewYearEffect = ({ active = false }) => {
  const [enabled, setEnabled] = React.useState(true);
  const [introSeen, setIntroSeen] = React.useState(true);
  const [showIntro, setShowIntro] = React.useState(false);
  const fogBanks = useMemo(() => ({
    back: buildFogBanks('back', 4),
    front: buildFogBanks('front', 4),
  }), []);
  const ribbons = useMemo(() => buildRibbons(7), []);
  const dust = useMemo(() => buildDust(24), []);

  React.useEffect(() => {
    let mounted = true;

    const refresh = async () => {
      const [savedEnabled, savedIntroSeen] = await Promise.all([
        getNewYearAtmosphereEnabled(),
        getNewYearAtmosphereIntroSeen(),
      ]);

      if (!mounted) return;
      setEnabled(savedEnabled);
      setIntroSeen(savedIntroSeen);
    };

    const handleChange = (event) => {
      const nextEnabled = Boolean(event.detail?.enabled);
      setEnabled(nextEnabled);
      if (!nextEnabled) setShowIntro(false);
    };

    void refresh();
    window.addEventListener(NEW_YEAR_ATMOSPHERE_CHANGE_EVENT, handleChange);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      mounted = false;
      window.removeEventListener(NEW_YEAR_ATMOSPHERE_CHANGE_EVENT, handleChange);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  React.useEffect(() => {
    if (!active || !enabled || introSeen || showIntro) return undefined;

    setShowIntro(true);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const introTimer = window.setTimeout(async () => {
      setShowIntro(false);
      setIntroSeen(true);
      try {
        await markNewYearAtmosphereIntroSeen();
      } catch (error) {
        console.warn('New Year atmosphere intro state could not be saved:', error);
      }
    }, reducedMotion ? 700 : INTRO_DURATION_MS);

    return () => window.clearTimeout(introTimer);
  }, [active, enabled, introSeen, showIntro]);

  const skipIntro = async () => {
    setShowIntro(false);
    setIntroSeen(true);
    try {
      await markNewYearAtmosphereIntroSeen();
    } catch (error) {
      console.warn('New Year atmosphere intro state could not be saved:', error);
    }
  };

  if (!active || !enabled) return null;

  return (
    <div
      className={`global-new-year${showIntro ? ' global-new-year--intro' : ''}`}
      aria-hidden={showIntro ? undefined : true}
    >
      {showIntro && (
        <>
          <div className="global-new-year__intro-backdrop" />
          <div className="global-new-year__intro-title">
            <h1>
              <span>Happy</span>
              <span>New Year</span>
            </h1>
            <p>2027</p>
          </div>
          <button
            type="button"
            className="global-new-year__intro-skip"
            onClick={skipIntro}
            aria-label="跳过新年特效"
          >
            跳过
          </button>
        </>
      )}
      <div className="global-new-year__wash" />

      <div className="global-new-year__fog global-new-year__fog--back">
        {fogBanks.back.map((bank) => (
          <span
            key={bank.id}
            className="global-new-year__fog-bank"
            style={{
              left: `${bank.left}%`,
              top: `${bank.top}%`,
              opacity: bank.opacity,
              '--ny-fog-scale': bank.scale,
              '--ny-fog-duration': `${bank.duration}s`,
              '--ny-fog-delay': `${bank.delay}s`,
            }}
          />
        ))}
      </div>

      <div className="global-new-year__ribbons">
        {ribbons.map((ribbon) => (
          <span
            key={ribbon.id}
            className={`global-new-year__ribbon global-new-year__ribbon--${ribbon.hue}`}
            style={{
              left: `${ribbon.left}%`,
              height: `${ribbon.height}px`,
              width: `${ribbon.width}px`,
              '--ny-ribbon-duration': `${ribbon.duration}s`,
              '--ny-ribbon-delay': `${ribbon.delay}s`,
              '--ny-ribbon-drift': `${ribbon.drift}px`,
              '--ny-ribbon-rotate': `${ribbon.rotate}deg`,
            }}
          />
        ))}
      </div>

      <div className="global-new-year__dust">
        {dust.map((particle) => (
          <span
            key={particle.id}
            className="global-new-year__dust-particle"
            style={{
              left: `${particle.left}%`,
              top: `${particle.top}%`,
              width: `${particle.size}px`,
              height: `${particle.size}px`,
              opacity: particle.opacity,
              '--ny-dust-duration': `${particle.duration}s`,
              '--ny-dust-delay': `${particle.delay}s`,
            }}
          />
        ))}
      </div>

      <div className="global-new-year__fog global-new-year__fog--front">
        {fogBanks.front.map((bank) => (
          <span
            key={bank.id}
            className="global-new-year__fog-bank"
            style={{
              left: `${bank.left}%`,
              top: `${bank.top}%`,
              opacity: bank.opacity,
              '--ny-fog-scale': bank.scale,
              '--ny-fog-duration': `${bank.duration}s`,
              '--ny-fog-delay': `${bank.delay}s`,
            }}
          />
        ))}
      </div>

      <div className="global-new-year__vignette" />
      <div className="global-new-year__grain" />
    </div>
  );
};

export default GlobalNewYearEffect;

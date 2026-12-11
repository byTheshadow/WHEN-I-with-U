import React, { useEffect, useMemo, useState } from 'react';
import './global-snow-effect.css';
import {
  getWinterAtmosphereEnabled,
  isWinterAtmosphereSeason,
  WINTER_ATMOSPHERE_CHANGE_EVENT,
} from '../services/winterAtmosphereService';

const FLAKE_PATH = 'M24 3v42M6 13.5l36 21M6 34.5l36-21M15 8l9 5 9-5M15 40l9-5 9 5M8 24l9-5v10l-9-5M40 24l-9-5v10l9-5';

const seeded = (seed) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

const buildParticles = (count, layer) => Array.from({ length: count }, (_, index) => {
  const seed = index + (layer === 'near' ? 101 : 7);
  const size = layer === 'near' ? 10 + seeded(seed) * 13 : 4 + seeded(seed) * 8;

  return {
    id: `${layer}-${index}`,
    type: index % 4 === 0 ? 'flake' : 'dot',
    left: 2 + seeded(seed + 1) * 96,
    size,
    opacity: layer === 'near' ? 0.52 + seeded(seed + 2) * 0.32 : 0.28 + seeded(seed + 2) * 0.35,
    duration: layer === 'near' ? 15 + seeded(seed + 3) * 11 : 19 + seeded(seed + 3) * 15,
    delay: -seeded(seed + 4) * 24,
    drift: -36 + seeded(seed + 5) * 72,
    rotate: seeded(seed + 6) * 180,
  };
});

const SnowParticle = ({ particle }) => {
  const style = {
    left: `${particle.left}%`,
    '--snow-size': `${particle.size}px`,
    '--snow-opacity': particle.opacity,
    '--snow-duration': `${particle.duration}s`,
    '--snow-delay': `${particle.delay}s`,
    '--snow-drift': `${particle.drift}px`,
    '--snow-rotate': `${particle.rotate}deg`,
  };

  if (particle.type === 'flake') {
    return (
      <svg className="global-snow__particle global-snow__particle--flake" style={style} viewBox="0 0 48 48" aria-hidden="true">
        <path d={FLAKE_PATH} />
      </svg>
    );
  }

  return <span className="global-snow__particle global-snow__particle--dot" style={style} aria-hidden="true" />;
};

const GlobalSnowEffect = () => {
  const [enabled, setEnabled] = useState(false);
  const particles = useMemo(() => ({
    back: buildParticles(28, 'back'),
    near: buildParticles(20, 'near'),
  }), []);

  useEffect(() => {
    let mounted = true;

    const refresh = async () => {
      try {
        const savedEnabled = await getWinterAtmosphereEnabled();
        if (mounted) setEnabled(savedEnabled && isWinterAtmosphereSeason());
      } catch (error) {
        console.warn('Winter atmosphere setting could not be read:', error);
        if (mounted) setEnabled(false);
      }
    };

    const handleChange = (event) => {
      setEnabled(Boolean(event.detail?.enabled) && isWinterAtmosphereSeason());
    };

    refresh();
    window.addEventListener(WINTER_ATMOSPHERE_CHANGE_EVENT, handleChange);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const seasonTimer = window.setInterval(refresh, 60 * 60 * 1000);

    return () => {
      mounted = false;
      window.removeEventListener(WINTER_ATMOSPHERE_CHANGE_EVENT, handleChange);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(seasonTimer);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div className="global-snow" aria-hidden="true">
      <div className="global-snow__mist" />
      <div className="global-snow__layer global-snow__layer--back">
        {particles.back.map((particle) => <SnowParticle key={particle.id} particle={particle} />)}
      </div>
      <div className="global-snow__layer global-snow__layer--near">
        {particles.near.map((particle) => <SnowParticle key={particle.id} particle={particle} />)}
      </div>
      <div className="global-snow__ground global-snow__ground--far" />
      <div className="global-snow__ground global-snow__ground--near" />
    </div>
  );
};

export default GlobalSnowEffect;

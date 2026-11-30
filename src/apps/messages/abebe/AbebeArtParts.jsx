// src/apps/messages/abebe/AbebeArtParts.jsx
//
// 角色的玩偶阿贝贝 —— 共享 SVG 插图与基础交互按钮组件：
//   - AbebeIcon：统一映射 Lucide 矢量图标
//   - AbebeBtn：带水波纹与微震动反馈的按钮
//   - AbebeGlobalDefs：全局 SVG 滤镜、渐变与图案定义
//   - AbebePlushArt：5 套场景 + 2 种玩偶（刺猬/猫咪）+ 5 种布料 + 4 种配饰的手绘布偶 SVG
//   - AbebeWaxSealArt：立体火漆蜡封 SVG
//   - abebeClothStyle：锯齿剪刀布料样片样式生成

import React, { useMemo, useRef } from 'react';
import {
  AlarmClock,
  AlertTriangle,
  ArrowLeft,
  Award,
  Ban,
  BookOpen,
  Camera,
  Check,
  CircleDot,
  Clock,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Droplets,
  Feather,
  Hand,
  Heart,
  Hourglass,
  ImagePlus,
  Info,
  Loader2,
  Lock,
  Moon,
  MousePointerClick,
  PenLine,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  Sun,
  Undo2,
  Unlock,
  Users,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { FABRICS } from './abebeConstants';

const ICON_MAP = {
  AlarmClock,
  AlertTriangle,
  TriangleAlert: AlertTriangle,
  ArrowLeft,
  Award,
  Ban,
  BookOpen,
  NotebookPen: BookOpen,
  Camera,
  Check,
  CircleDot,
  Clock,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Droplets,
  Feather,
  Hand,
  Heart,
  Hourglass,
  ImagePlus,
  Info,
  LoaderCircle: Loader2,
  Loader2,
  Lock,
  LockOpen: Unlock,
  Unlock,
  Moon,
  MousePointerClick,
  PenLine,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  Sun,
  Undo2,
  Users,
  Wind,
  Wrench,
  X,
};

export const buzz = (ms = 8) => {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(ms);
    }
  } catch {
    // 忽略不支持震动的环境
  }
};

export const AbebeIcon = ({ n, size = 18, sw = 2, className = '', style }) => {
  const Component = ICON_MAP[n] || Sparkles;
  return (
    <Component
      size={size}
      strokeWidth={sw}
      className={className}
      style={style}
      aria-hidden="true"
    />
  );
};

export const AbebeBtn = ({ className = '', onClick, children, ...rest }) => {
  const ref = useRef(null);

  const handlePointerDown = (event) => {
    const el = ref.current;
    if (!el || rest.disabled) return;
    const rect = el.getBoundingClientRect();
    const span = document.createElement('span');
    const size = Math.max(rect.width, rect.height) * 2.2;
    span.className = 'ripple';
    span.style.width = `${size}px`;
    span.style.height = `${size}px`;
    span.style.left = `${event.clientX - rect.left - size / 2}px`;
    span.style.top = `${event.clientY - rect.top - size / 2}px`;
    el.appendChild(span);
    setTimeout(() => span.remove(), 650);
    buzz(6);
  };

  return (
    <button
      ref={ref}
      type="button"
      className={`btn ${className}`}
      onPointerDown={handlePointerDown}
      onClick={onClick}
      {...rest}
    >
      {children}
    </button>
  );
};

const PINKING_POLYGON = (() => {
  const pts = [];
  const n = 10;
  for (let i = 0; i <= n; i += 1) pts.push(`${((i * 100) / n).toFixed(1)}% ${i % 2 ? 5 : 0}%`);
  for (let i = 0; i <= n; i += 1) pts.push(`${i % 2 ? 95 : 100}% ${((i * 100) / n).toFixed(1)}%`);
  for (let i = n; i >= 0; i -= 1) pts.push(`${((i * 100) / n).toFixed(1)}% ${i % 2 ? 95 : 100}%`);
  for (let i = n; i >= 0; i -= 1) pts.push(`${i % 2 ? 5 : 0}% ${((i * 100) / n).toFixed(1)}%`);
  return `polygon(${pts.join(',')})`;
})();

export const abebeClothStyle = (fabricId) => {
  const f = FABRICS[fabricId] || FABRICS.coral;
  const base = {
    clipPath: PINKING_POLYGON,
    WebkitClipPath: PINKING_POLYGON,
    backgroundColor: f.body,
  };
  if (f.pattern === 'gingham') {
    return {
      ...base,
      backgroundImage:
        'linear-gradient(90deg, rgba(79,174,147,.28) 50%, transparent 50%), linear-gradient(rgba(79,174,147,.28) 50%, transparent 50%)',
      backgroundSize: '12px 12px',
    };
  }
  if (f.pattern === 'cord') {
    return {
      ...base,
      backgroundImage: 'repeating-linear-gradient(90deg, rgba(220,120,100,.25) 0 3px, transparent 3px 7px)',
    };
  }
  if (f.pattern === 'dots') {
    return {
      ...base,
      backgroundImage: 'radial-gradient(circle, rgba(140,118,211,.45) 2px, transparent 2.5px)',
      backgroundSize: '10px 10px',
    };
  }
  return {
    ...base,
    backgroundImage:
      'radial-gradient(circle at 30% 30%, rgba(255,255,255,.6), transparent 60%), radial-gradient(circle, rgba(190,150,110,.25) 1px, transparent 1.5px)',
    backgroundSize: '100% 100%, 6px 6px',
  };
};

export const AbebeGlobalDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs>
      <linearGradient id="abebe-sc-blanket" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFEBEE" />
        <stop offset="1" stopColor="#FFD2DD" />
      </linearGradient>
      <linearGradient id="abebe-sc-window" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E3F3F9" />
        <stop offset="1" stopColor="#F6FBFD" />
      </linearGradient>
      <linearGradient id="abebe-sc-picnic" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E9F7EF" />
        <stop offset="1" stopColor="#CDEEDD" />
      </linearGradient>
      <linearGradient id="abebe-sc-night" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3F3A66" />
        <stop offset="1" stopColor="#6E5F98" />
      </linearGradient>
      <radialGradient id="abebe-plush-shade" cx=".35" cy=".3" r=".8">
        <stop offset="0" stopColor="#fff" stopOpacity=".55" />
        <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#3a2030" stopOpacity=".22" />
      </radialGradient>
      <radialGradient id="abebe-wax-grad" cx=".38" cy=".32" r=".75">
        <stop offset="0" stopColor="#F28C9E" />
        <stop offset=".5" stopColor="#D2566B" />
        <stop offset="1" stopColor="#9E344B" />
      </radialGradient>
      <pattern id="abebe-pt-gingham" width="20" height="20" patternUnits="userSpaceOnUse">
        <rect width="20" height="20" fill="#FFFFFF" />
        <rect width="10" height="20" fill="#9AD7C2" opacity=".55" />
        <rect width="20" height="10" fill="#9AD7C2" opacity=".55" />
      </pattern>
      <pattern id="abebe-pt-plaid" width="26" height="26" patternUnits="userSpaceOnUse">
        <rect width="26" height="26" fill="#F7B3C2" />
        <rect x="10" width="6" height="26" fill="#fff" opacity=".45" />
        <rect y="10" width="26" height="6" fill="#fff" opacity=".45" />
        <rect x="22" width="1.5" height="26" fill="#E07F95" opacity=".5" />
      </pattern>
      <pattern id="abebe-thread-lines" width="8" height="4" patternUnits="userSpaceOnUse">
        <rect width="8" height="1.3" fill="#fff" opacity=".4" />
      </pattern>
      <filter id="abebe-fuzz" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
      </filter>
    </defs>
  </svg>
);

const SceneBg = ({ scene }) => {
  if (scene === 'none') return null;
  if (scene === 'window') {
    return (
      <g>
        <rect width="240" height="240" fill="url(#abebe-sc-window)" />
        <rect x="26" y="18" width="128" height="104" rx="6" fill="#BFE3F2" stroke="#fff" strokeWidth="8" />
        <path d="M90 18 V122 M26 70 H154" stroke="#fff" strokeWidth="6" />
        <g fill="#fff" opacity=".9">
          <circle cx="58" cy="46" r="9" />
          <circle cx="70" cy="42" r="12" />
          <circle cx="82" cy="47" r="8" />
          <circle cx="122" cy="96" r="7" />
          <circle cx="132" cy="92" r="9" />
        </g>
        <rect x="0" y="182" width="240" height="58" fill="#F6E6EC" />
        <rect x="0" y="182" width="240" height="5" fill="#EBD2DC" />
      </g>
    );
  }
  if (scene === 'picnic') {
    return (
      <g>
        <rect width="240" height="240" fill="url(#abebe-sc-picnic)" />
        <g fill="#fff" opacity=".85">
          <circle cx="40" cy="40" r="3" />
          <circle cx="200" cy="56" r="2.5" />
          <circle cx="170" cy="28" r="2" />
        </g>
        <path d="M0 178 Q120 160 240 178 V240 H0 Z" fill="url(#abebe-pt-gingham)" />
        <circle cx="196" cy="190" r="10" fill="#F49AAE" />
        <path d="M196 180 q3 -6 8 -6" stroke="#6BB08F" strokeWidth="2" fill="none" />
      </g>
    );
  }
  if (scene === 'night') {
    return (
      <g>
        <rect width="240" height="240" fill="url(#abebe-sc-night)" />
        <g fill="#FFF3C4">
          <circle cx="34" cy="34" r="1.8" />
          <circle cx="70" cy="22" r="1.4" />
          <circle cx="110" cy="44" r="1.6" />
          <circle cx="150" cy="18" r="1.2" />
          <circle cx="26" cy="96" r="1.4" />
          <circle cx="214" cy="104" r="1.6" />
          <circle cx="90" cy="80" r="1" />
          <circle cx="160" cy="70" r="1.2" />
        </g>
        <path d="M200 30 a20 20 0 1 0 14 34 a16 16 0 1 1 -14 -34 Z" fill="#FFE9A8" />
        <rect x="0" y="184" width="240" height="56" fill="#544B7E" />
        <rect x="0" y="184" width="240" height="4" fill="#655B92" />
      </g>
    );
  }
  return (
    <g>
      <rect width="240" height="240" fill="url(#abebe-sc-blanket)" />
      <ellipse cx="50" cy="40" rx="70" ry="40" fill="#fff" opacity=".35" />
      <path d="M0 172 Q60 160 120 170 T240 166 V240 H0 Z" fill="url(#abebe-pt-plaid)" />
    </g>
  );
};

export const AbebePlushArt = ({
  kind = 'hedgehog',
  fabric = 'coral',
  scene = 'blanket',
  acc = 'none',
}) => {
  const f = FABRICS[fabric] || FABRICS.coral;
  const spikes = useMemo(() => {
    const pts = [];
    const N = 15;
    const cx = 120;
    const cy = 138;
    for (let i = 0; i <= N * 2; i += 1) {
      const a = ((150 + (240 * i) / (N * 2)) * Math.PI) / 180;
      const r = i % 2 ? 86 : 60;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const isCat = kind === 'cat';
  const hatY = isCat ? 6 : -4;
  const scarfY = isCat ? 160 : 176;

  return (
    <svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="手绘风布偶">
      <SceneBg scene={scene} />
      {scene !== 'none' && <ellipse cx="120" cy="206" rx="64" ry="9" fill="#3a2030" opacity=".14" />}
      <g filter="url(#abebe-fuzz)">
        {isCat ? (
          <g>
            <path
              d="M166 196 C206 192 214 150 198 130 C192 122 182 126 186 136 C198 156 190 178 166 180 Z"
              fill={f.body}
              stroke={f.shade}
              strokeWidth="2"
            />
            <ellipse cx="120" cy="180" rx="52" ry="32" fill={f.body} />
            <path d="M70 108 L76 58 L110 88 Z" fill={f.body} stroke={f.shade} strokeWidth="2" strokeLinejoin="round" />
            <path d="M170 108 L164 58 L130 88 Z" fill={f.body} stroke={f.shade} strokeWidth="2" strokeLinejoin="round" />
            <path d="M80 96 L82 72 L100 88 Z" fill="#F2A7BB" opacity=".7" />
            <path d="M160 96 L158 72 L140 88 Z" fill="#F2A7BB" opacity=".7" />
            <ellipse cx="120" cy="128" rx="62" ry="50" fill={f.body} />
            <ellipse cx="120" cy="184" rx="28" ry="19" fill={f.belly} opacity=".9" />
            <path d="M120 80 V100" stroke={f.belly} strokeWidth="1.6" strokeDasharray="3 4" />
            <ellipse cx="96" cy="206" rx="15" ry="8" fill={f.shade} />
            <ellipse cx="144" cy="206" rx="15" ry="8" fill={f.shade} />
          </g>
        ) : (
          <g>
            <polygon points={spikes} fill={f.spike} stroke={f.shade} strokeWidth="2" strokeLinejoin="round" />
            <ellipse cx="120" cy="146" rx="66" ry="57" fill={f.body} />
            <circle cx="86" cy="104" r="12" fill={f.body} />
            <circle cx="86" cy="104" r="6" fill="#F2A7BB" opacity=".6" />
            <circle cx="154" cy="104" r="12" fill={f.body} />
            <circle cx="154" cy="104" r="6" fill="#F2A7BB" opacity=".6" />
            <ellipse cx="120" cy="156" rx="45" ry="37" fill={f.belly} />
            <ellipse cx="120" cy="156" rx="45" ry="37" fill="none" stroke={f.shade} strokeWidth="1.6" strokeDasharray="3 4" />
            <ellipse cx="96" cy="200" rx="15" ry="8" fill={f.shade} />
            <ellipse cx="144" cy="200" rx="15" ry="8" fill={f.shade} />
            <g transform="rotate(-12 70 176)">
              <rect x="58" y="168" width="22" height="16" rx="3" fill="#FFE29A" />
              <path d="M62 172 l4 4 m0 -4 l-4 4 M72 178 l4 4 m0 -4 l-4 4" stroke="#D9A441" strokeWidth="1.4" />
            </g>
          </g>
        )}
        <ellipse
          cx="120"
          cy={isCat ? 128 : 146}
          rx={isCat ? 62 : 66}
          ry={isCat ? 50 : 57}
          fill="url(#abebe-plush-shade)"
        />
      </g>
      <g transform={`rotate(-14 ${isCat ? 98 : 100} ${isCat ? 128 : 146})`}>
        <circle cx={isCat ? 98 : 100} cy={isCat ? 128 : 146} r="8" fill={f.eye} />
        <g fill={isCat ? '#6F6A80' : '#fff'} opacity=".6">
          <circle cx={(isCat ? 98 : 100) - 2.2} cy={(isCat ? 128 : 146) - 2.2} r="1.2" />
          <circle cx={(isCat ? 98 : 100) + 2.2} cy={(isCat ? 128 : 146) - 2.2} r="1.2" />
          <circle cx={(isCat ? 98 : 100) - 2.2} cy={(isCat ? 128 : 146) + 2.2} r="1.2" />
          <circle cx={(isCat ? 98 : 100) + 2.2} cy={(isCat ? 128 : 146) + 2.2} r="1.2" />
        </g>
      </g>
      <circle cx={isCat ? 142 : 140} cy={isCat ? 128 : 146} r="8" fill={isCat ? '#BFD7EA' : f.eye} />
      <g fill={isCat ? '#6F8AA3' : '#fff'} opacity=".6">
        <circle cx={(isCat ? 142 : 140) - 2.2} cy={isCat ? 128 : 146} r="1.2" />
        <circle cx={(isCat ? 142 : 140) + 2.2} cy={isCat ? 128 : 146} r="1.2" />
      </g>
      <ellipse cx="86" cy={isCat ? 144 : 164} rx="10" ry="5.5" fill="#FF97A6" opacity=".5" />
      <ellipse cx="154" cy={isCat ? 144 : 164} rx="10" ry="5.5" fill="#FF97A6" opacity=".5" />
      {isCat ? (
        <path d="M116 138 h8 l-4 5 Z" fill="#F08DA5" />
      ) : (
        <ellipse cx="120" cy="160" rx="6.5" ry="4.8" fill="#3A2F35" />
      )}
      <path
        d={isCat ? 'M112 147 q4 5 8 0 q4 5 8 0' : 'M112 169 q4 5 8 0 q4 5 8 0'}
        stroke="#3A2F35"
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
      {isCat && (
        <g stroke={f.belly} strokeWidth="1.4" strokeLinecap="round" opacity=".8">
          <path d="M78 136 l-18 -3 M78 142 l-18 2" />
          <path d="M162 136 l18 -3 M162 142 l18 2" />
          <path d="M80 160 Q120 172 160 160" fill="none" stroke="#F4F1F8" strokeWidth="3" />
        </g>
      )}
      {acc === 'paperhat' && (
        <g transform={`translate(0 ${hatY})`}>
          <polygon points="98,82 120,36 142,82" fill="#FFE29A" stroke="#E2B64F" strokeWidth="2" strokeLinejoin="round" />
          <path d="M120 36 L114 82 M120 36 L128 82" stroke="#E2B64F" strokeWidth="1.2" opacity=".7" />
          <circle cx="120" cy="34" r="5" fill="#F49AAE" />
        </g>
      )}
      {acc === 'leaf' && (
        <g transform={`translate(${isCat ? 6 : 10} ${isCat ? 14 : 0})`}>
          <path d="M130 74 C140 56 162 56 166 62 C160 76 142 82 130 74 Z" fill="#8CCB9F" stroke="#5DA77A" strokeWidth="1.6" />
          <path d="M132 73 C142 68 152 64 162 62" stroke="#5DA77A" strokeWidth="1.2" fill="none" />
        </g>
      )}
      {acc === 'scarf' && (
        <g>
          <path
            d={`M74 ${scarfY} Q120 ${scarfY + 16} 166 ${scarfY} L166 ${scarfY + 11} Q120 ${scarfY + 27} 74 ${scarfY + 11} Z`}
            fill="#F49AAE"
          />
          <path d={`M146 ${scarfY + 12} l8 30 l12 -3 l-6 -28 Z`} fill="#EF8AA0" />
          <path
            d={`M84 ${scarfY + 4} l0 9 M100 ${scarfY + 8} l0 9 M116 ${scarfY + 10} l0 9 M132 ${scarfY + 8} l0 9 M148 ${scarfY + 4} l0 9`}
            stroke="#fff"
            strokeWidth="2.4"
            opacity=".6"
          />
        </g>
      )}
    </svg>
  );
};

export const AbebeWaxSealArt = () => (
  <svg viewBox="0 0 100 100">
    <path
      d="M50 4 C62 3 71 9 79 13 C89 18 95 27 97 39 C98 50 95 59 93 67 C90 78 82 87 71 92 C61 97 49 98 38 95 C27 92 16 86 10 76 C4 66 3 55 5 44 C7 32 12 22 21 14 C29 8 39 5 50 4 Z"
      fill="url(#abebe-wax-grad)"
    />
    <circle cx="50" cy="50" r="31" fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="2" />
    <circle cx="50" cy="50" r="26" fill="none" stroke="rgba(80,10,30,.25)" strokeWidth="1.4" strokeDasharray="2 3" />
  </svg>
);

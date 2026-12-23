import { optimizedStaticImageUrl } from '../../../utils/optimizedStaticImage';
// src/apps/messages/abebe/AbebeArtParts.jsx
//
// 角色的玩偶阿贝贝 —— 共享 SVG 插图与基础交互按钮组件（v2 纯净柔光升级版）：
//   - AbebeIcon：统一映射 Lucide 细线条矢量图标（零 Emoji）
//   - AbebeBtn：带水波纹与微震动反馈的精致按钮
//   - AbebeGlobalDefs：全局 SVG 滤镜、渐变与图案定义
//   - AbebePlushArt：5 套场景 + 2 种玩偶（刺猬/猫咪）+ 5 种布料 + 4 种配饰的手绘毛绒布偶 SVG
//   - AbebeWaxSealArt：双层凹凸微浮雕质感火漆蜡封 SVG（支持爪印 / 针线纹样）
//   - abebeClothStyle：锯齿剪刀布料样片样式生成

import React, { useMemo, useRef } from 'react';
import {
  AlarmClock,
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Award,
  Ban,
  BookOpen,
  Calendar,
  Camera,
  Check,
  ChevronRight,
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
  Ruler,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Tag,
  Undo2,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { FABRICS, getAbebePlushAsset } from './abebeConstants';

export const AbebePlushAsset = ({ kind = 'hedgehog', fabric = 'coral', assetId = '', alt = '手作毛绒玩偶' }) => {
  const src = optimizedStaticImageUrl(assetId || getAbebePlushAsset(kind, fabric));
  if (!src) return null;
  return <img className="abebe-plush-asset" src={src} alt={alt} loading="eager" decoding="async" />;
};

const ICON_MAP = {
  AlarmClock,
  AlertTriangle,
  TriangleAlert: AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Award,
  Ban,
  BookOpen,
  NotebookPen: BookOpen,
  Calendar,
  Camera,
  Check,
  ChevronRight,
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
  Ruler,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Tag,
  Undo2,
  Users,
  Volume2,
  VolumeX,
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

export const AbebeIcon = ({ n, size = 18, sw = 1.65, className = '', style }) => {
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
        'linear-gradient(90deg, rgba(90,163,141,.22) 50%, transparent 50%), linear-gradient(rgba(90,163,141,.22) 50%, transparent 50%)',
      backgroundSize: '10px 10px',
    };
  }
  if (f.pattern === 'cord') {
    return {
      ...base,
      backgroundImage: 'repeating-linear-gradient(90deg, rgba(220,130,118,.20) 0 2px, transparent 2px 6px)',
    };
  }
  if (f.pattern === 'dots') {
    return {
      ...base,
      backgroundImage: 'radial-gradient(rgba(148,128,202,.32) 1.6px, transparent 2px)',
      backgroundSize: '9px 9px',
    };
  }
  return {
    ...base,
    backgroundImage:
      'radial-gradient(circle at 30% 30%, rgba(255,255,255,.7), transparent 60%), radial-gradient(rgba(195,155,125,.22) 1px, transparent 1.2px)',
    backgroundSize: '100% 100%, 6px 6px',
  };
};

export const AbebeGlobalDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs>
      <linearGradient id="abebe-sc-blanket" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFF2F6" />
        <stop offset="1" stopColor="#FBE0E8" />
      </linearGradient>
      <linearGradient id="abebe-sc-window" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E7F3FA" />
        <stop offset="1" stopColor="#FAFBFD" />
      </linearGradient>
      <linearGradient id="abebe-sc-picnic" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#EDF7F1" />
        <stop offset="1" stopColor="#DDF1E5" />
      </linearGradient>
      <linearGradient id="abebe-sc-night" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4A426E" />
        <stop offset="1" stopColor="#76689F" />
      </linearGradient>
      <radialGradient id="abebe-plush-shade" cx=".35" cy=".3" r=".78">
        <stop offset="0" stopColor="#FFFFFF" stopOpacity=".48" />
        <stop offset=".55" stopColor="#FFFFFF" stopOpacity="0" />
        <stop offset="1" stopColor="#4A2D38" stopOpacity=".16" />
      </radialGradient>
      <radialGradient id="abebe-wax-outer" cx=".34" cy=".28" r=".74">
        <stop offset="0" stopColor="#F29DB0" />
        <stop offset=".52" stopColor="#D6627C" />
        <stop offset="1" stopColor="#A1364F" />
      </radialGradient>
      <radialGradient id="abebe-wax-inner" cx=".62" cy=".65" r=".68">
        <stop offset="0" stopColor="#E77B94" />
        <stop offset=".65" stopColor="#C9526D" />
        <stop offset="1" stopColor="#9A314A" />
      </radialGradient>
      <pattern id="abebe-pt-gingham" width="20" height="20" patternUnits="userSpaceOnUse">
        <rect width="20" height="20" fill="#FFFFFF" />
        <rect width="10" height="20" fill="#9ED5BE" opacity=".4" />
        <rect width="20" height="10" fill="#9ED5BE" opacity=".4" />
      </pattern>
      <pattern id="abebe-pt-plaid" width="26" height="26" patternUnits="userSpaceOnUse">
        <rect width="26" height="26" fill="#F6C5D3" />
        <rect x="10" width="6" height="26" fill="#FFFFFF" opacity=".45" />
        <rect y="10" width="26" height="6" fill="#FFFFFF" opacity=".45" />
        <rect x="22" width="1.5" height="26" fill="#E47996" opacity=".5" />
      </pattern>
      <filter id="abebe-fuzz" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="1" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" />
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
        <rect x="28" y="20" width="124" height="106" rx="8" fill="#CBE6F5" stroke="#FFFFFF" strokeWidth="7" />
        <path d="M90 20 V126 M28 73 H152" stroke="#FFFFFF" strokeWidth="5" />
        <g fill="#FFFFFF" opacity="0.92">
          <circle cx="58" cy="48" r="9" />
          <circle cx="70" cy="44" r="12" />
          <circle cx="82" cy="49" r="8" />
          <circle cx="122" cy="98" r="7" />
          <circle cx="132" cy="94" r="9" />
        </g>
        <rect x="0" y="182" width="240" height="58" fill="#FAF0F4" />
        <rect x="0" y="182" width="240" height="3" fill="#EEDAE2" />
      </g>
    );
  }
  if (scene === 'picnic') {
    return (
      <g>
        <rect width="240" height="240" fill="url(#abebe-sc-picnic)" />
        <g fill="#FFFFFF" opacity="0.85">
          <circle cx="40" cy="40" r="3" />
          <circle cx="200" cy="56" r="2.5" />
          <circle cx="170" cy="28" r="2" />
        </g>
        <path d="M0 176 Q120 162 240 176 V240 H0 Z" fill="url(#abebe-pt-gingham)" />
        <circle cx="196" cy="186" r="7" fill="#F29EB3" />
        <circle cx="196" cy="186" r="2.2" fill="#FFF3C4" />
      </g>
    );
  }
  if (scene === 'night') {
    return (
      <g>
        <rect width="240" height="240" fill="url(#abebe-sc-night)" />
        <g fill="#FFF4CC" opacity="0.88">
          <circle cx="38" cy="36" r="1.6" />
          <circle cx="76" cy="24" r="1.2" />
          <circle cx="118" cy="42" r="1.5" />
          <circle cx="150" cy="18" r="1.2" />
          <circle cx="30" cy="96" r="1.3" />
          <circle cx="208" cy="102" r="1.5" />
          <circle cx="90" cy="80" r="1.2" />
          <circle cx="158" cy="64" r="1.2" />
        </g>
        <path d="M196 30 a18 18 0 1 0 12 31 a14.5 14.5 0 1 1 -12 -31 Z" fill="#FDE9AF" />
        <rect x="0" y="184" width="240" height="56" fill="#5E5384" />
        <rect x="0" y="184" width="240" height="3" fill="#706499" />
      </g>
    );
  }
  return (
    <g>
      <rect width="240" height="240" fill="url(#abebe-sc-blanket)" />
      <ellipse cx="64" cy="48" rx="72" ry="42" fill="#FFFFFF" opacity="0.55" />
      <path d="M0 174 Q64 164 120 172 T240 168 V240 H0 Z" fill="url(#abebe-pt-plaid)" opacity="0.72" />
    </g>
  );
};

export const AbebePlushArt = ({
  kind = 'hedgehog',
  fabric = 'coral',
  scene = 'blanket',
  acc = 'none',
  livingState = null,
}) => {
  const f = FABRICS[fabric] || FABRICS.coral;
  const isCat = kind === 'cat';

  const effectiveScene = livingState?.resolvedScene || scene;
  const effectiveAcc = livingState?.resolvedAcc || acc;
  const isSleepy = Boolean(livingState?.isSleepy);
  const showExtraScarf = Boolean(livingState?.extraScarf) && effectiveAcc !== 'scarf';
  const showMorningTuft = Boolean(livingState?.morningTuft) && effectiveAcc !== 'paperhat' && effectiveAcc !== 'sleepcap';
  const showSunbeam = Boolean(livingState?.afternoonSunbeam) && effectiveScene !== 'none';
  const showRainOverlay = livingState?.weatherOverlay === 'rain' && effectiveScene !== 'none';

  const crownCircles = useMemo(() => {
    if (isCat) return null;
    const arr = [];
    for (let i = 0; i < 11; i += 1) {
      const angle = ((165 + i * 21) * Math.PI) / 180;
      const r = 64;
      const cx = (120 + r * Math.cos(angle)).toFixed(1);
      const cy = (138 + r * Math.sin(angle)).toFixed(1);
      arr.push(<circle key={i} cx={cx} cy={cy} r="18" fill={f.spike || f.crown || '#CBA587'} />);
    }
    return arr;
  }, [isCat, f]);

  const hatY = isCat ? 4 : -4;
  const scarfY = isCat ? 160 : 174;
  const eyeY = isCat ? 128 : 144;
  const lx = isCat ? 98 : 100;
  const rx = isCat ? 142 : 140;
  const rightEyeColor = isCat ? '#C2D9EB' : f.eye;

  return (
    <svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="手绘风毛绒玩偶">
      <SceneBg scene={effectiveScene} />
      {effectiveScene !== 'none' && <ellipse cx="120" cy="204" rx="60" ry="8" fill="#5A3342" opacity="0.12" />}

      {/* 午后暖金窗格光斑（底层柔和光带） */}
      {showSunbeam && (
        <g opacity="0.46" pointerEvents="none">
          <polygon points="0,12 108,0 198,240 62,240" fill="#FFF1C9" />
          <polygon points="122,0 166,0 240,188 214,240" fill="#FFE8B0" opacity="0.72" />
        </g>
      )}

      <g filter="url(#abebe-fuzz)">
        {isCat ? (
          <g>
            {/* 猫咪尾巴 */}
            <path
              d="M164 192 C202 188 212 152 196 132 C190 124 180 129 184 138 C194 156 186 175 164 178 Z"
              fill={f.body}
              stroke={f.shade}
              strokeWidth="1.6"
            />
            {/* 身体 */}
            <ellipse cx="120" cy="178" rx="50" ry="32" fill={f.body} />
            {/* 耳朵 */}
            <path d="M72 108 L78 58 L112 88 Z" fill={f.body} stroke={f.shade} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M168 108 L162 58 L128 88 Z" fill={f.body} stroke={f.shade} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M82 96 L84 72 L101 88 Z" fill="#F2B2C4" opacity="0.72" />
            <path d="M158 96 L156 72 L139 88 Z" fill="#F2B2C4" opacity="0.72" />
            {/* 圆润头部 */}
            <ellipse cx="120" cy="128" rx="60" ry="49" fill={f.body} />
            <ellipse cx="120" cy="182" rx="28" ry="19" fill={f.belly} opacity="0.92" />
            <path d="M120 82 V100" stroke={f.belly} strokeWidth="1.5" strokeDasharray="3 4" strokeLinecap="round" />
            <ellipse cx="96" cy="204" rx="14" ry="7.5" fill={f.shade} />
            <ellipse cx="144" cy="204" rx="14" ry="7.5" fill={f.shade} />
          </g>
        ) : (
          <g>
            {/* 刺猬圆润绒冠 */}
            <g>{crownCircles}</g>
            <ellipse cx="120" cy="144" rx="64" ry="56" fill={f.body} />
            <circle cx="84" cy="102" r="12" fill={f.body} />
            <circle cx="84" cy="102" r="6" fill="#F3B3C4" opacity="0.68" />
            <circle cx="156" cy="102" r="12" fill={f.body} />
            <circle cx="156" cy="102" r="6" fill="#F3B3C4" opacity="0.68" />
            <ellipse cx="120" cy="154" rx="44" ry="36" fill={f.belly} />
            <ellipse cx="120" cy="154" rx="44" ry="36" fill="none" stroke={f.shade} strokeWidth="1.4" strokeDasharray="3 4" />
            <ellipse cx="96" cy="198" rx="14" ry="7.5" fill={f.shade} />
            <ellipse cx="144" cy="198" rx="14" ry="7.5" fill={f.shade} />
            {/* 精致小补丁 */}
            <g transform="rotate(-10 72 174)">
              <rect x="61" y="166" width="20" height="14" rx="3.5" fill="#F9E5BD" stroke="#E0BE86" strokeWidth="1" />
              <path d="M65 170 l3 3 m0 -3 l-3 3 M74 174 l3 3 m0 -3 l-3 3" stroke="#C89F72" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          </g>
        )}

        {/* 清晨睡翘起来的小呆毛 */}
        {showMorningTuft && (
          <g transform={`translate(0 ${isCat ? -2 : -8})`}>
            <path
              d="M116 82 C112 66 126 60 128 70 C130 76 123 79 122 82"
              fill="none"
              stroke={isCat ? f.shade : (f.spike || f.shade)}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M123 82 C126 70 137 68 138 75"
              fill="none"
              stroke={f.body}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        )}
      </g>

      {/* 柔光平针阴影层 */}
      <ellipse
        cx="120"
        cy={isCat ? 128 : 144}
        rx={62}
        ry={52}
        fill="url(#abebe-plush-shade)"
      />

      {/* 眼睛：深夜晚安态呈现温柔微闭睡眼，白天呈现纽扣眼 + 十字绣线 */}
      {isSleepy ? (
        <g stroke="#463840" strokeWidth="2.1" fill="none" strokeLinecap="round">
          <path d={`M${lx - 7} ${eyeY + 1} Q${lx} ${eyeY - 5} ${lx + 7} ${eyeY + 1}`} />
          <path d={`M${rx - 7} ${eyeY + 1} Q${rx} ${eyeY - 5} ${rx + 7} ${eyeY + 1}`} />
        </g>
      ) : (
        <>
          {/* 左纽扣眼 + 十字绣线 */}
          <circle cx={lx} cy={eyeY} r="7.6" fill={f.eye} />
          <path
            d={`M${lx - 2} ${eyeY - 2} L${lx + 2} ${eyeY + 2} M${lx + 2} ${eyeY - 2} L${lx - 2} ${eyeY + 2}`}
            stroke={isCat ? '#D6CEDE' : '#FFFFFF'}
            strokeWidth="1.2"
            opacity="0.65"
            strokeLinecap="round"
          />

          {/* 右纽扣眼 + 十字绣线 */}
          <circle cx={rx} cy={eyeY} r="7.6" fill={rightEyeColor} />
          <path
            d={`M${rx - 2} ${eyeY - 2} L${rx + 2} ${eyeY + 2} M${rx + 2} ${eyeY - 2} L${rx - 2} ${eyeY + 2}`}
            stroke={isCat ? '#7C97AD' : '#FFFFFF'}
            strokeWidth="1.2"
            opacity="0.65"
            strokeLinecap="round"
          />
        </>
      )}

      {/* 腮红与嘴鼻 */}
      <ellipse cx="86" cy={eyeY + 16} rx="9.5" ry="5" fill="#F69EB2" opacity={isSleepy ? '0.56' : '0.46'} />
      <ellipse cx="154" cy={eyeY + 16} rx="9.5" ry="5" fill="#F69EB2" opacity={isSleepy ? '0.56' : '0.46'} />

      {isCat ? (
        <path d="M116 138 h8 l-4 4.8 Z" fill="#EC8CA4" />
      ) : (
        <ellipse cx="120" cy="158" rx="6" ry="4.4" fill="#463840" />
      )}

      <path
        d={isCat ? 'M112 146 q4 4.5 8 0 q4 4.5 8 0' : 'M112 167 q4 4.5 8 0 q4 4.5 8 0'}
        stroke="#463840"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />

      {isCat && (
        <>
          <g stroke={f.belly} strokeWidth="1.3" strokeLinecap="round" opacity="0.82">
            <path d="M78 136 l-16 -2.5 M78 142 l-16 2" />
            <path d="M162 136 l16 -2.5 M162 142 l16 2" />
          </g>
          <path d="M84 159 Q120 170 156 159" fill="none" stroke="#F8F4FA" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}

      {/* 配饰 */}
      {effectiveAcc === 'paperhat' && (
        <g transform={`translate(0 ${hatY})`}>
          <polygon points="100,82 120,40 140,82" fill="#FBE5BA" stroke="#DFBC7B" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="120" cy="38" r="4.5" fill="#EE92AA" />
        </g>
      )}
      {effectiveAcc === 'leaf' && (
        <g transform={`translate(${isCat ? 6 : 8} ${isCat ? 14 : 0})`}>
          <path d="M132 74 C142 58 160 58 164 64 C158 76 142 82 132 74 Z" fill="#9BD0AA" stroke="#68A87E" strokeWidth="1.4" />
          <path d="M134 73 C143 68 152 65 160 63" stroke="#68A87E" strokeWidth="1.1" fill="none" />
        </g>
      )}
      {effectiveAcc === 'sleepcap' && (
        <g transform={`translate(0 ${isCat ? 2 : -5})`}>
          {/* 软垂小睡帽主体 */}
          <path
            d="M84 88 C92 48 134 36 164 56 C176 64 182 76 178 86 C172 80 162 76 152 80 C138 86 112 94 84 88 Z"
            fill="#9BA9D9"
            stroke="#7382B8"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* 温柔条纹装饰 */}
          <path
            d="M100 72 C116 62 138 58 156 64"
            stroke="#DCE4FA"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
            opacity="0.82"
          />
          <path
            d="M112 56 C128 50 148 50 164 58"
            stroke="#FDE9AF"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
            opacity="0.72"
          />
          {/* 针织软帽檐 */}
          <path
            d="M80 86 Q118 76 156 85 Q158 93 152 95 Q118 86 84 95 Q78 93 80 86 Z"
            fill="#FFF7EB"
            stroke="#DFD3C3"
            strokeWidth="1.4"
          />
          {/* 垂落奶油小绒球 */}
          <circle cx="179" cy="87" r="7.5" fill="#FFF9F0" stroke="#DFD3C3" strokeWidth="1.3" />
          <circle cx="177" cy="85" r="2.2" fill="#FFFFFF" opacity="0.9" />
        </g>
      )}
      {(effectiveAcc === 'scarf' || showExtraScarf) && (
        <g>
          <path
            d={`M76 ${scarfY} Q120 ${scarfY + 14} 164 ${scarfY} L164 ${scarfY + 10} Q120 ${scarfY + 24} 76 ${scarfY + 10} Z`}
            fill="#EE92AA"
          />
          <path d={`M144 ${scarfY + 10} l7 26 l11 -3 l-6 -24 Z`} fill="#E37C98" />
        </g>
      )}

      {/* 深夜极轻的矢量小星点 */}
      {isSleepy && (
        <g fill="#FDE9AF" opacity="0.88" pointerEvents="none">
          <path d="M54 58 l1.8 4.4 l4.4 1.8 l-4.4 1.8 l-1.8 4.4 l-1.8 -4.4 l-4.4 -1.8 l4.4 -1.8 Z" />
          <circle cx="42" cy="76" r="2" opacity="0.72" />
          <circle cx="196" cy="116" r="1.8" opacity="0.65" />
        </g>
      )}

      {/* 窗玻璃细雨光痕（24 小时内下雨小票联动） */}
      {showRainOverlay && (
        <g pointerEvents="none" opacity="0.52">
          <g stroke="#B8D4EE" strokeWidth="1.3" strokeLinecap="round">
            <line x1="34" y1="22" x2="26" y2="48" />
            <line x1="68" y1="14" x2="62" y2="34" />
            <line x1="184" y1="18" x2="176" y2="44" />
            <line x1="212" y1="42" x2="205" y2="66" />
            <line x1="24" y1="114" x2="18" y2="136" />
            <line x1="218" y1="124" x2="212" y2="146" />
          </g>
          <g fill="#E6F2FC" opacity="0.85">
            <circle cx="30" cy="62" r="2.2" />
            <circle cx="198" cy="78" r="1.8" />
            <circle cx="46" cy="96" r="1.6" />
          </g>
        </g>
      )}
    </svg>
  );
};

// 双层凹凸质感火漆蜡印 SVG（支持猫爪 paw 或针线 needle 纹样）
export const AbebeWaxSealArt = ({ glyph = 'paw' }) => {
  const relief =
    glyph === 'paw' ? (
      <g fill="rgba(255,234,240,0.45)" stroke="rgba(120,28,48,0.38)" strokeWidth="0.8">
        <ellipse cx="50" cy="54" rx="7.5" ry="6" />
        <circle cx="40.5" cy="43.5" r="2.8" />
        <circle cx="47" cy="39.5" r="2.8" />
        <circle cx="53.5" cy="39.5" r="2.8" />
        <circle cx="59.5" cy="43.5" r="2.8" />
      </g>
    ) : (
      <g stroke="rgba(255,234,240,0.62)" strokeWidth="1.8" fill="none" strokeLinecap="round">
        <line x1="38" y1="62" x2="62" y2="38" />
        <path d="M38 62 C44 68 58 58 52 50 C46 42 58 34 64 42" />
      </g>
    );

  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {/* 外层有机熔蜡轮廓 */}
      <path
        d="M50 5 C62 4 72 9 80 14 C89 20 95 29 96 41 C97 52 94 61 91 70 C87 80 79 88 68 93 C58 97 46 97 35 94 C24 90 14 83 9 73 C4 63 3 51 6 40 C9 29 15 19 24 12 C32 6 41 5 50 5 Z"
        fill="url(#abebe-wax-outer)"
        stroke="rgba(255,220,230,0.45)"
        strokeWidth="1"
      />
      {/* 内层凹凸环槽 */}
      <circle cx="50" cy="50" r="32" fill="url(#abebe-wax-inner)" stroke="rgba(255,220,230,0.42)" strokeWidth="1.6" />
      <circle cx="50" cy="50" r="29" fill="none" stroke="rgba(95,18,38,0.28)" strokeWidth="1.2" />
      <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(255,230,235,0.25)" strokeWidth="0.9" strokeDasharray="2 3" />
      {relief}
    </svg>
  );
};

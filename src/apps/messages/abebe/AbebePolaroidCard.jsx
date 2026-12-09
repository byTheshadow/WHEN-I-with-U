// src/apps/messages/abebe/AbebePolaroidCard.jsx
//
// 角色的玩偶阿贝贝 —— 核心视觉组件集合（v2 纯净柔光升级版）：
//   - HangTag：右上角细绳垂挂的双面玩具吊牌（正面品牌与名字，背面养护须知，独立 3D 翻转）
//   - BirthCeremony：选碎布 -> 塞棉花 -> 3.8s 环形缝制动画（心跳环 + 穿针引线 + 32 针逐针点亮）并请求 AI 生成 -> 拍立得显影收下
//   - AbebePolaroidCard：双层微浮雕 3D 翻转拍立得（正面揉捏 squish 动效、场景快照/本地照片上传、闪光灯与取景框；背面手写心愿、刺绣暗记）
//   - SpoolCard：丝线轴羁绊成长卡片（聊天自然成长、摸摸它互动）
//   - PartsTray：四格用料规格条（外皮、尺寸、眼睛、诞生日期）
//   - ArchiveFolder：刺绣秘密档案册（双层凹凸火漆蜡印封存、碎裂解锁动效、满级金印）
//   - NowNote & LogCard：独处记录便利贴与小票机入口

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AbebeBtn,
  AbebeIcon,
  AbebePlushArt,
  AbebeWaxSealArt,
  buzz,
} from './AbebeArtParts';
import {
  ABEBE_MODES,
  FABRICS,
  LEVEL_TITLES,
  PHOTO_SET,
  PICKABLE_FABRICS,
} from './abebeConstants';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const uid = () => Math.random().toString(36).slice(2, 9);

/* ===============================================================
   1. 右上角细绳垂挂的双面玩具吊牌（点击弹出放大特写浮层，支持3D翻转与完整滚动阅读）
   =============================================================== */
export const HangTag = ({ characterName, doll, bondLevel = 1, isBorn = false }) => {
  const [expanded, setExpanded] = useState(false);
  const [flipped, setFlipped] = useState(false);

  const tag = doll?.tag || {
    brand: `${characterName || 'TA'} · ATELIER`,
    en: 'HANDMADE STUDIO',
    bio: '喜欢晒过午后的毛毯，不喜欢被单独留在窗台吹风。',
    care: [
      ['Droplets', '低于 30°C 轻柔手洗'],
      ['Wind', '可晒暖阳，避开强风口'],
      ['Heart', '每日至少被轻抚或想起一次'],
    ],
    serial: 'NO. 2026-01',
  };

  const dollName = isBorn && doll?.dollName ? doll.dollName : `${characterName || 'TA'}的阿贝贝`;
  const fullCareList = Array.isArray(tag.care) ? tag.care : [];

  useEffect(() => {
    if (!expanded) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expanded]);

  const openModal = (e) => {
    e?.stopPropagation?.();
    setExpanded(true);
    buzz(10);
  };

  const closeModal = (e) => {
    e?.stopPropagation?.();
    setExpanded(false);
    buzz(6);
  };

  const toggleFlip = (e) => {
    e?.stopPropagation?.();
    setFlipped((f) => !f);
    buzz(8);
  };

  const expandedModal =
    expanded && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="abebe-root hangtag-zoom-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={`${dollName}的手作吊牌详情`}
            onClick={closeModal}
          >
            <div className="hangtag-zoom-stage" onClick={(e) => e.stopPropagation()}>
              <div className="hangtag-zoom-perspective">
                <div
                  className={`hangtag-card hangtag-zoom-card ${flipped ? 'flipped' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={flipped ? '翻回吊牌正面' : '翻看吊牌背面养护须知'}
                  onClick={toggleFlip}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleFlip(e);
                    }
                  }}
                >
                  {/* 放大版正面 */}
                  <div className="hangtag-face hangtag-zoom-face" aria-hidden={flipped}>
                    <i className="hangtag-hole hangtag-zoom-hole" />
                    <div className="ht-zoom-scroll">
                      <div className="ht-zoom-brand">{tag.brand}</div>
                      {tag.en && <div className="ht-zoom-en">{tag.en}</div>}
                      <div className="ht-zoom-name">{dollName}</div>
                      <div className="ht-zoom-divider" />
                      <p className="ht-zoom-bio">
                        {isBorn ? tag.bio : '还躺在针线篮里，等着被缝出来。'}
                      </p>
                    </div>
                    <div className="ht-ribbon ht-zoom-ribbon">
                      <span>{isBorn ? `Lv.${bondLevel} 伴生` : '待缝制'}</span>
                      <span className="ht-zoom-flip-hint">
                        <AbebeIcon n="RotateCw" size={11} />
                        <span>轻点翻看背面</span>
                      </span>
                    </div>
                  </div>

                  {/* 放大版背面 */}
                  <div className="hangtag-face hangtag-back hangtag-zoom-face" aria-hidden={!flipped}>
                    <i className="hangtag-hole hangtag-zoom-hole" />
                    <div className="ht-zoom-scroll ht-zoom-scroll-back">
                      <div className="ht-zoom-care-title">养护须知</div>
                      <div className="ht-zoom-care-list">
                        {fullCareList.map(([ic, tx], index) => (
                          <div className="ht-zoom-care-row" key={`${tx}-${index}`}>
                            <span className="ht-zoom-care-ico">
                              <AbebeIcon n={ic} size={13} />
                            </span>
                            <span>{tx}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="ht-ribbon ht-zoom-ribbon">
                      <span>{tag.serial || 'NO. 2026-01'}</span>
                      <span className="ht-zoom-flip-hint">
                        <AbebeIcon n="RotateCw" size={11} />
                        <span>轻点翻回正面</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="hangtag-zoom-actions">
                <button type="button" className="ht-zoom-btn" onClick={toggleFlip}>
                  <AbebeIcon n="RotateCw" size={13} />
                  <span>{flipped ? '翻回正面' : '翻看养护须知'}</span>
                </button>
                <button
                  type="button"
                  className="ht-zoom-close"
                  onClick={closeModal}
                  aria-label="关闭吊牌详情"
                >
                  <AbebeIcon n="X" size={15} />
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div className="hangtag-anchor">
        <svg className="hangtag-cord" viewBox="0 0 104 58" fill="none" aria-hidden="true">
          <path d="M52 6 C46 18, 56 32, 52 50" stroke="#D2B09C" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M52 6 C58 18, 48 34, 52 50" stroke="#E8CFC0" strokeWidth="1" strokeLinecap="round" />
        </svg>
        <div className="hangtag-perspective">
          <div
            className={`hangtag-card ${flipped ? 'flipped' : ''}`}
            role="button"
            tabIndex={0}
            aria-label="点击放大查看完整手作吊牌"
            onClick={openModal}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openModal(e);
              }
            }}
          >
            {/* 正面 */}
            <div className="hangtag-face" aria-hidden={flipped}>
              <i className="hangtag-hole" />
              <div className="ht-brand">{tag.brand}</div>
              <div className="ht-name">{dollName}</div>
              <div className="ht-bio">{isBorn ? tag.bio : '还躺在针线篮里，等着被缝出来。'}</div>
              <div className="ht-ribbon">
                <span>{isBorn ? `Lv.${bondLevel} 伴生` : '待缝制'}</span>
                <AbebeIcon n="RotateCw" size={10} />
              </div>
            </div>

            {/* 背面 */}
            <div className="hangtag-face hangtag-back" aria-hidden={!flipped}>
              <i className="hangtag-hole" />
              <div className="ht-care-title">养护须知</div>
              {fullCareList.slice(0, 3).map(([ic, tx], index) => (
                <div className="ht-care-row" key={`${tx}-${index}`}>
                  <AbebeIcon n={ic} size={10} />
                  <span>{tx}</span>
                </div>
              ))}
              <div className="ht-ribbon">
                <span>{tag.serial || 'NO. 2026-01'}</span>
                <AbebeIcon n="RotateCw" size={10} />
              </div>
            </div>
          </div>
        </div>
      </div>
      {expandedModal}
    </>
  );
};

/* ===============================================================
   2. 诞生仪式（选碎布 + 塞棉花 -> 3.8s 缝制动画 -> 拍立得显影收下）
   =============================================================== */
export const BirthCeremony = ({ characterName, onRequestBirth, onCompleteReveal, notify }) => {
  const [stage, setStage] = useState('pick'); // 'pick' | 'crafting' | 'reveal'
  const [selectedFabric, setSelectedFabric] = useState('coral');
  const [cottonCount, setCottonCount] = useState(3);
  const [progress, setProgress] = useState(0);
  const [bornDoll, setBornDoll] = useState(null);

  const mountedRef = useRef(true);
  const rafRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const f = FABRICS[selectedFabric] || FABRICS.coral;

  // 开始缝制
  const handleStartCrafting = () => {
    buzz(16);
    setStage('crafting');
    setProgress(0);

    // 1. 发起 AI 请求生成档案
    const birthPromise = onRequestBirth(selectedFabric);

    // 2. 启动 3.8 秒缝制仪式时间轴
    const startTime = performance.now();
    const duration = 3800;

    const tick = (now) => {
      if (!mountedRef.current) return;
      const elapsed = now - startTime;
      const p = Math.min(1, elapsed / duration);
      setProgress(p);

      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        // 等待 AI 返回结果并进入揭晓
        birthPromise
          .then((res) => {
            if (!mountedRef.current) return;
            setBornDoll(res?.doll || null);
            setStage('reveal');
            buzz(24);
          })
          .catch(() => {
            if (!mountedRef.current) return;
            notify('缝制完成，正在整理档案…', 'Sparkles');
            setStage('reveal');
          });
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  // 阶段 1：挑选布料与棉花
  if (stage === 'pick') {
    return (
      <section className="atelier-card">
        <div className="atelier-kicker">
          <AbebeIcon n="Sparkles" size={12} />
          <span>手作工坊 · 待缝制</span>
        </div>
        <h2 className="atelier-title">为{characterName}缝制一只阿贝贝</h2>
        <p className="atelier-lead">
          它只属于你们的小天地。选好外皮布料与棉花分量，就可以开始这场缝制仪式。
        </p>

        <div className="unborn-preview">
          <div className="unborn-silhouette">
            <AbebePlushArt kind="hedgehog" fabric={selectedFabric} scene="none" />
          </div>
          <div className="unborn-meta">
            <b>预设款型 · 伴生玩偶</b>
            <span>
              外皮：{f.name}
              <br />
              待注入棉花与心愿，唤醒心跳
            </span>
          </div>
        </div>

        <div className="section-row-head">
          <span>挑选布料样片</span>
          <em>{f.name}</em>
        </div>
        <div className="fabric-grid">
          {PICKABLE_FABRICS.map((id) => {
            const item = FABRICS[id];
            const isOn = selectedFabric === id;
            return (
              <button
                key={id}
                type="button"
                className={`fabric-item ${isOn ? 'on' : ''}`}
                onClick={() => {
                  setSelectedFabric(id);
                  buzz(6);
                }}
              >
                <div
                  className="fabric-swatch"
                  style={{ backgroundColor: item.body }}
                />
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>

        <div className="section-row-head">
          <span>填充云朵棉</span>
          <em>轻点增减柔软度</em>
        </div>
        <div className="cotton-tray">
          <div className="cotton-puffs">
            {[0, 1, 2, 3, 4].map((i) => {
              const used = i < cottonCount;
              return (
                <button
                  key={i}
                  type="button"
                  className={`cotton-puff-btn ${used ? 'used' : ''}`}
                  onClick={() => {
                    setCottonCount(i + 1);
                    buzz(6);
                  }}
                  aria-label={`填充 ${i + 1} 团棉花`}
                >
                  <svg width="22" height="20" viewBox="0 0 46 40" aria-hidden="true">
                    <g fill={used ? '#F6DCE4' : '#FFFFFF'} stroke="#E4C6D0" strokeWidth="2">
                      <circle cx="14" cy="24" r="9" />
                      <circle cx="23" cy="15" r="10" />
                      <circle cx="32" cy="24" r="9" />
                      <circle cx="23" cy="27" r="9" />
                    </g>
                  </svg>
                </button>
              );
            })}
          </div>
          <div className="cotton-meter">
            <b>{cottonCount} / 5 团</b>
            <small>{cottonCount >= 4 ? '蓬松饱满' : '轻软恰当'}</small>
          </div>
        </div>

        <AbebeBtn className="btn-luxe btn-full" onClick={handleStartCrafting}>
          <AbebeIcon n="Scissors" size={16} />
          <span>开始缝制阿贝贝</span>
        </AbebeBtn>
      </section>
    );
  }

  // 阶段 2：3.8 秒三阶段缝制仪式
  if (stage === 'crafting') {
    const N = 32;
    const stitchCount = Math.floor(progress * N);
    const stepIdx = progress < 0.35 ? 0 : progress < 0.72 ? 1 : 2;

    const phaseConfig = [
      {
        tag: '第一幕 · 布料裁剪',
        copy: '沿着温柔的纸样，裁出最初的轮廓',
        icon: 'Scissors',
      },
      {
        tag: '第二幕 · 棉花填充',
        copy: '混入蓬松的云朵棉，捏制软绵绵的手感',
        icon: 'Cloud',
      },
      {
        tag: '第三幕 · 缝入心愿',
        copy: '穿针引线收紧最后一针，唤醒小小心跳',
        icon: 'Heart',
      },
    ][stepIdx];

    const perimeter = 490.09;
    const strokeOffset = perimeter * (1 - progress);

    return (
      <section className="atelier-card">
        <div className="atelier-kicker">
          <AbebeIcon n="Sparkles" size={12} />
          <span>缝制仪式 · 进行中</span>
        </div>
        <h2 className="atelier-title">{characterName}正在细细收针</h2>

        <div className="crafting-stage">
          <div className="craft-orbit">
            <div className="pulse-halo" />
            <div className="pulse-ring" />
            <div className="pulse-ring r2" />

            <svg className="craft-ring-svg" viewBox="0 0 212 212" aria-hidden="true">
              <defs>
                <linearGradient id="craftGradReact" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F7C6D4" />
                  <stop offset="55%" stopColor="#E47996" />
                  <stop offset="100%" stopColor="#C89F72" />
                </linearGradient>
              </defs>
              <circle
                cx="106"
                cy="106"
                r="78"
                fill="none"
                stroke="rgba(228,121,150,0.14)"
                strokeWidth="3"
              />
              <circle
                cx="106"
                cy="106"
                r="78"
                fill="none"
                stroke="url(#craftGradReact)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={perimeter}
                strokeDashoffset={strokeOffset}
                transform="rotate(-90 106 106)"
              />
              <g>
                {Array.from({ length: N }, (_, i) => {
                  const deg = (i / N) * 360;
                  const rad = ((deg - 90) * Math.PI) / 180;
                  const x1 = (106 + 86 * Math.cos(rad)).toFixed(1);
                  const y1 = (106 + 86 * Math.sin(rad)).toFixed(1);
                  const x2 = (106 + 94 * Math.cos(rad)).toFixed(1);
                  const y2 = (106 + 94 * Math.sin(rad)).toFixed(1);
                  const isOn = i < stitchCount;
                  return (
                    <line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isOn ? '#DF6F8E' : '#F2D7E0'}
                      strokeWidth={isOn ? 2.2 : 1.6}
                      strokeLinecap="round"
                    />
                  );
                })}
              </g>
            </svg>

            <div className="craft-plush-core">
              <div
                style={{
                  filter: `blur(${(1 - progress) * 8}px)`,
                  opacity: 0.3 + progress * 0.7,
                  transform: `scale(${0.9 + progress * 0.1})`,
                  transition: 'filter 0.1s linear',
                }}
              >
                <AbebePlushArt kind="hedgehog" fabric={selectedFabric} scene="none" />
              </div>
            </div>

            <div className="needle-orbit">
              <div
                className="needle-carrier"
                style={{
                  transform: `rotate(${progress * 360}deg)`,
                }}
              >
                <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
                  <path
                    d="M18 3 C23 11 26 20 18 31"
                    stroke="#E47996"
                    strokeWidth="1.4"
                    fill="none"
                    strokeDasharray="2 2"
                  />
                  <path d="M18 4 L20.2 26 Q18 30 15.8 26 Z" fill="#E6E1E8" stroke="#9B8E99" strokeWidth="1" />
                  <ellipse cx="18" cy="8.5" rx="0.9" ry="2.2" fill="#FFFFFF" />
                </svg>
              </div>
            </div>
          </div>

          <div className="craft-phase-box">
            <div className="craft-phase-tag">
              <AbebeIcon n={phaseConfig.icon} size={12} />
              <span>{phaseConfig.tag}</span>
            </div>
            <div className="craft-phase-copy">{phaseConfig.copy}</div>
          </div>

          <div className="craft-stepper">
            {['布料裁剪', '棉花填充', '缝入心愿'].map((text, i) => (
              <div
                key={text}
                className={`c-step ${i === stepIdx ? 'active' : i < stepIdx ? 'done' : ''}`}
              >
                <span>{text}</span>
                <div className="c-bar">
                  <i
                    style={{
                      width: `${
                        i < stepIdx
                          ? 100
                          : i === stepIdx
                            ? Math.max(0, Math.min(100, ((progress - i * 0.33) / 0.33) * 100))
                            : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // 阶段 3：显影揭晓，收下这张拍立得
  const dollName = bornDoll?.dollName || `${characterName}的阿贝贝`;
  const modeKey = bornDoll?.mode || 'comfort';
  const modeInfo = ABEBE_MODES[modeKey] || ABEBE_MODES.comfort;

  return (
    <section className="atelier-card" style={{ textAlign: 'center' }}>
      <div className="atelier-kicker" style={{ margin: '0 auto 12px' }}>
        <AbebeIcon n="Heart" size={12} />
        <span>缝制完成 · 诞生时刻</span>
      </div>

      <div style={{ width: '220px', margin: '0 auto 18px' }}>
        <div className="polaroid-front" style={{ padding: '12px 12px 14px' }}>
          <i className="washi-tape" style={{ left: '16px', top: '-9px' }} />
          <div className="photo-window" style={{ aspectRatio: '1/1' }}>
            <div className="photo-layer developing">
              <AbebePlushArt
                kind={bornDoll?.kind || 'hedgehog'}
                fabric={selectedFabric}
                scene="blanket"
              />
            </div>
            <div className="photo-milk-veil" />
          </div>
          <div style={{ marginTop: '10px' }}>
            <b style={{ fontFamily: 'var(--font-serif)', fontSize: '16px', color: 'var(--ink)' }}>
              {dollName}
            </b>
            <div style={{ marginTop: '4px' }}>
              <span className={`mode-badge ${modeKey === 'projection' ? 'lilac' : 'mint'}`}>
                <AbebeIcon n="Lock" size={10} />
                <span>{modeInfo.label}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '20px', margin: '0 0 6px', color: 'var(--ink)' }}>
        {dollName} 来到身边了
      </h3>
      <p style={{ fontSize: '13px', color: 'var(--ink-2)', lineHeight: 1.7, margin: '0 0 20px' }}>
        用{f.name}和 {cottonCount} 团棉花亲手缝制。
        <br />
        已由{characterName}永久锁定为「{modeInfo.label}」身份。
      </p>

      <AbebeBtn className="btn-luxe btn-full" onClick={() => onCompleteReveal(bornDoll)}>
        <AbebeIcon n="Heart" size={16} />
        <span>收下这张拍立得</span>
      </AbebeBtn>
    </section>
  );
};

/* ===============================================================
   3. 双层微浮雕 3D 翻转拍立得卡片
   =============================================================== */
export const AbebePolaroidCard = ({
  characterName,
  doll,
  bondLevel = 1,
  companionDays = null,
  flipped = false,
  onFlip,
  onUpdatePhoto,
  notify,
  patKey = 0,
  patMsg = null,
  livingState = null,
}) => {
  const [squishing, setSquishing] = useState(false);
  const [photoDeveloping, setPhotoDeveloping] = useState(false);
  const [showFocus, setShowFocus] = useState(false);
  const [showFlash, setShowFlash] = useState(false);
  const [hearts, setHearts] = useState([]);
  const fileRef = useRef(null);

  const dollName = doll?.dollName || `${characterName}的阿贝贝`;
  const kind = doll?.kind || 'hedgehog';
  const fabric = doll?.fabric || 'coral';
  const modeKey = doll?.mode || 'comfort';
  const modeInfo = ABEBE_MODES[modeKey] || ABEBE_MODES.comfort;
  // 优先使用页面实时计算的相伴天数，兼容旧档案时才回退到历史字段。
  const days = Math.max(1, Number(companionDays ?? doll?.companionDays) || 1);
  const photoIdx = doll?.photoIdx ?? 0;
  const currentScene = PHOTO_SET[photoIdx % PHOTO_SET.length];
  const customPhotoUrl = doll?.customPhotoUrl || '';
  const bornDate = doll?.bornDate || '2026.11.30';

  // 摸摸它产生的飘动爱心
  useEffect(() => {
    if (!patKey) return;
    setSquishing(true);
    const squishTimer = setTimeout(() => setSquishing(false), 560);

    const batch = Array.from({ length: 5 }, (_, i) => ({
      id: uid(),
      x: `${24 + Math.random() * 52}%`,
      d: `${i * 90}ms`,
      r: `${Math.random() * 40 - 20}deg`,
    }));
    setHearts((h) => [...h, ...batch]);
    const heartTimer = setTimeout(() => {
      setHearts((h) => h.filter((x) => !batch.includes(x)));
    }, 1800);

    return () => {
      clearTimeout(squishTimer);
      clearTimeout(heartTimer);
    };
  }, [patKey]);

  // 拍立得相纸轻柔揉捏
  const handlePhotoClick = (e) => {
    e.stopPropagation();
    if (!flipped) {
      setSquishing(true);
      buzz(10);
      setTimeout(() => setSquishing(false), 560);
      onFlip?.(true);
    }
  };

  // 拍摄换一张手绘场景快照
  const handleSnapScene = async (e) => {
    e.stopPropagation();
    setShowFocus(true);
    buzz(12);
    await wait(600);
    setShowFocus(false);
    setShowFlash(true);
    buzz(20);
    await wait(300);
    setShowFlash(false);

    const nextIdx = (photoIdx + 1) % PHOTO_SET.length;
    setPhotoDeveloping(true);
    await onUpdatePhoto({
      photoIdx: nextIdx,
      customPhotoUrl: '',
      photo: { type: 'svg', ...PHOTO_SET[nextIdx] },
    });
    notify(`切换场景快照：${PHOTO_SET[nextIdx].label}`, 'Camera');
    setTimeout(() => setPhotoDeveloping(false), 2100);
  };

  // 上传贴入本地照片
  const handleUploadPhoto = (e) => {
    e.stopPropagation();
    fileRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify('照片过大，请选择 5MB 以内的图片', 'AlertTriangle');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result;
      setShowFlash(true);
      buzz(24);
      setTimeout(() => setShowFlash(false), 350);

      setPhotoDeveloping(true);
      await onUpdatePhoto({
        customPhotoUrl: base64,
        photo: { type: 'custom', url: base64 },
      });
      notify('已贴入新的拍立得照片', 'ImagePlus');
      setTimeout(() => setPhotoDeveloping(false), 2100);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <section className="hero-polaroid-zone">
      <div className="polaroid-stage">
        <div className="polaroid-floor-shadow" />

        {/* 飘落爱心（深夜晚安态自动切换为极轻星点，白天为柔和爱心） */}
        <div className="floating-hearts" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 48 }}>
          {hearts.map((item) => (
            <i
              key={item.id}
              style={{
                '--x': item.x,
                '--d': item.d,
                '--r': item.r,
              }}
            >
              <AbebeIcon n={livingState?.isNight ? 'Sparkles' : 'Heart'} size={15} />
            </i>
          ))}
        </div>

        {/* 摸摸它反馈气泡（手账半透明悬浮气泡，带微弹动效） */}
        {patMsg && (
          <div key={patMsg.key} className="pat-speech">
            <AbebeIcon n="Sparkles" size={12} />
            <span>{patMsg.text}</span>
          </div>
        )}

        {/* 右上角细绳垂挂双面吊牌 */}
        <HangTag
          characterName={characterName}
          doll={doll}
          bondLevel={bondLevel}
          isBorn={true}
        />

        <div className="polaroid-tilt">
          <div className={`polaroid-flipper ${flipped ? 'is-flipped' : ''}`}>
            {/* 正面 */}
            <div className="polaroid-face polaroid-front">
              <i className="washi-tape" />
              <i className="corner-eyelet" />

              <div
                className="photo-window"
                role="button"
                tabIndex={0}
                aria-label="轻点相纸翻看背面刺绣手账"
                onClick={handlePhotoClick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handlePhotoClick(e);
                  }
                }}
              >
                <div
                  className={`plush-squish ${
                    squishing ? (livingState?.isNight ? 'squishing-gentle' : 'squishing') : ''
                  }`}
                >
                  <div className={`photo-layer ${photoDeveloping ? 'developing' : ''}`}>
                    {customPhotoUrl ? (
                      <img src={customPhotoUrl} alt={`${dollName}的照片`} />
                    ) : (
                      <AbebePlushArt
                        kind={kind}
                        fabric={fabric}
                        scene={currentScene.scene}
                        acc={currentScene.acc}
                        livingState={livingState}
                      />
                    )}
                  </div>
                </div>

                {photoDeveloping && <div className="photo-milk-veil" />}
                <div className="photo-sheen" />

                <div className="companion-pill">
                  <i />
                  <span>
                    伴生第 {days} 天 · {LEVEL_TITLES[bondLevel] || LEVEL_TITLES[1]}
                  </span>
                </div>

                <div className="flip-cue">
                  <AbebeIcon n="MousePointerClick" size={11} />
                  <span>轻点翻看背面</span>
                </div>

                <div className="photo-actions">
                  <button
                    type="button"
                    className="photo-tool-btn"
                    title="换一张场景快照"
                    aria-label="换一张场景快照"
                    onClick={handleSnapScene}
                  >
                    <AbebeIcon n="Camera" size={14} />
                  </button>
                  <button
                    type="button"
                    className="photo-tool-btn"
                    title="贴入本地照片"
                    aria-label="贴入本地照片"
                    onClick={handleUploadPhoto}
                  >
                    <AbebeIcon n="ImagePlus" size={14} />
                  </button>
                </div>

                {showFocus && (
                  <div className="focus-reticle">
                    <i className="tl" />
                    <i className="tr" />
                    <i className="bl" />
                    <i className="br" />
                  </div>
                )}
                {showFlash && <div className="camera-flash" />}
              </div>

              <div className="polaroid-caption">
                <div className="cap-top">
                  <span className="doll-title">{dollName}</span>
                  <span className="bond-medal">
                    <AbebeIcon n="Award" size={12} />
                    <span>羁绊 Lv.{bondLevel}</span>
                  </span>
                </div>
                <div className="cap-mid">
                  <span className={`mode-badge ${modeKey === 'projection' ? 'lilac' : 'mint'}`}>
                    <AbebeIcon n="Lock" size={10} />
                    <span>{modeInfo.label}</span>
                  </span>
                </div>
                {livingState?.traceText && (
                  <div className={`living-trace-line tone-${livingState.tone || 'warm'}`}>
                    <AbebeIcon n={livingState.icon || 'Sparkles'} size={11} />
                    <span>{livingState.traceText}</span>
                  </div>
                )}
                <div className="cap-sign">
                  <span>{bornDate} · 手工缝制</span>
                  <em>{characterName}</em>
                </div>
              </div>
            </div>

            {/* 背面：刺绣秘密档案 */}
            <div
              className="polaroid-face polaroid-back"
              role="button"
              tabIndex={0}
              aria-label="翻回拍立得正面"
              onClick={() => onFlip?.(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onFlip?.(false);
                }
              }}
            >
              <div className="back-header">
                <div>
                  <div className="back-kicker">
                    <AbebeIcon n="Feather" size={11} />
                    <span>刺绣秘密档案</span>
                  </div>
                  <div className="back-days">
                    相伴 {days} 天 · {doll?.msgCount || 0} 句对话
                  </div>
                </div>
                <div className="back-stamp">
                  羁绊
                  <br />
                  Lv.{bondLevel}
                </div>
              </div>

              <div className="back-ruled">
                <div className="back-wish-label">缝入的心愿寄语</div>
                <div className="back-wish-text">
                  {doll?.backWish ||
                    '照片刚洗出来的时候，\n它坐得还有点歪。\n没关系，反正它在等的人，\n也总是慢半拍才会推门进来。'}
                </div>

                <div className="back-embroidered-box">
                  <span style={{ flex: 'none', color: 'var(--rose-deep)' }}>
                    <AbebeIcon n={bondLevel >= 2 ? 'Unlock' : 'Lock'} size={14} />
                  </span>
                  <p>
                    {bondLevel >= 2
                      ? doll?.backSecretTip ||
                        '肚皮内侧藏着一行极小的平针绣：祝你今晚也睡个好觉。'
                      : '羁绊到达 Lv.2 时，这里会显出藏在内衬的平针刺绣暗记。'}
                  </p>
                </div>
              </div>

              <div className="back-foot">
                <span>轻点相纸翻回正面</span>
                <span className="back-sign">{characterName}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
    </section>
  );
};

/* ===============================================================
   4. 羁绊线轴互动卡片（聊天自然成长、摸摸它）
   =============================================================== */
export const SpoolCard = ({ doll, bondStatus, onPat }) => {
  const lv = bondStatus?.effectiveLevel || 1;
  const prog = bondStatus?.progressPercent || 0;
  const dollName = doll?.dollName || '阿贝贝';

  const spoolFill = Math.min(1, (lv - 1 + (lv >= 5 ? 0 : prog / 100)) / 4);
  const spoolWidth = (14 + spoolFill * 30).toFixed(1);
  const spoolX = (32 - Number(spoolWidth) / 2).toFixed(1);

  return (
    <section className="pearl-card" aria-label="羁绊成长">
      <div className="spool-row">
        <svg className="spool-art" viewBox="0 0 64 76" aria-hidden="true">
          <rect x="24" y="12" width="16" height="52" fill="#F2DFD0" />
          <rect x={spoolX} y="13" width={spoolWidth} height="50" rx="4" fill="#EB92AA" />
          <rect x="8" y="4" width="48" height="10" rx="5" fill="#E8CFB8" stroke="#CCA889" strokeWidth="1.2" />
          <rect x="8" y="62" width="48" height="10" rx="5" fill="#E8CFB8" stroke="#CCA889" strokeWidth="1.2" />
          <path
            d={`M${Number(spoolX) + Number(spoolWidth) - 1} 44 C56 50 50 60 58 72`}
            stroke="#EB92AA"
            strokeWidth="1.5"
            fill="none"
            strokeLinecap="round"
          />
        </svg>

        <div className="spool-meta">
          <small>你和「{dollName}」之间的线</small>
          <div className="spool-lv-line">
            <b>Lv.{lv}</b>
            <span>{LEVEL_TITLES[lv] || LEVEL_TITLES[1]}</span>
          </div>
          <div className="spool-track">
            <i style={{ width: `${lv >= 5 ? 100 : prog}%` }} />
          </div>
          <div className="spool-hint">
            {lv >= 5
              ? '丝线已绕满，所有秘密已为你展开'
              : bondStatus?.nextHintText || '日常多和 TA 聊聊，线轴会一圈一圈慢慢绕满'}
          </div>
        </div>
      </div>

      <div className="spool-ctrl">
        <AbebeBtn
          className="btn-luxe btn-full"
          onClick={onPat}
        >
          <AbebeIcon n="Hand" size={15} />
          <span>摸摸它</span>
        </AbebeBtn>
      </div>
    </section>
  );
};

/* ===============================================================
   5. 四格用料规格条
   =============================================================== */
export const PartsTray = ({ doll }) => {
  const f = FABRICS[doll?.fabric || 'coral'] || FABRICS.coral;
  const size = doll?.size || '18 cm';
  const eyes = doll?.eyes || '哑光纽扣 x2';
  const bornDate = (doll?.bornDate || '2026.11.30').slice(5);

  return (
    <section className="pearl-card spec-tray" aria-label="手作规格">
      <div className="spec-cell" style={{ minWidth: 0 }}>
        <div className="spec-icon-box">
          <div
            style={{
              width: '18px',
              height: '18px',
              borderRadius: '5px',
              backgroundColor: f.body,
            }}
          />
        </div>
        <small>外皮</small>
        <b title={f.name}>{f.name}</b>
      </div>
      <div className="spec-cell" style={{ minWidth: 0 }}>
        <div className="spec-icon-box" style={{ color: 'var(--gold)' }}>
          <AbebeIcon n="Ruler" size={14} />
        </div>
        <small>尺寸</small>
        <b title={size}>{size}</b>
      </div>
      <div className="spec-cell" style={{ minWidth: 0 }}>
        <div className="spec-icon-box" style={{ color: 'var(--ink-2)' }}>
          <AbebeIcon n="CircleDot" size={14} />
        </div>
        <small>眼睛</small>
        <b title={eyes}>{eyes}</b>
      </div>
      <div className="spec-cell" style={{ minWidth: 0 }}>
        <div className="spec-icon-box" style={{ color: 'var(--rose-deep)' }}>
          <AbebeIcon n="Calendar" size={14} />
        </div>
        <small>诞生</small>
        <b title={bornDate}>{bornDate}</b>
      </div>
    </section>
  );
};

/* ===============================================================
   6. 刺绣秘密档案册（双层凹凸火漆蜡印封存、碎裂解锁）
   =============================================================== */
export const ArchiveFolder = ({ characterName, doll, level = 1, isRerolling, onReroll }) => {
  const [activeTab, setActiveTab] = useState('origin');
  const [cracking, setCracking] = useState(false);

  const tabs = [
    { id: 'origin', label: '初衷', req: 1 },
    { id: 'material', label: '材质', req: 2 },
    { id: 'traits', label: '脾气', req: 3 },
    { id: 'secret', label: '暗记', req: 4 },
  ];

  const currentTab = tabs.find((t) => t.id === activeTab) || tabs[0];
  const isUnlocked = level >= currentTab.req;

  // 档案数据兜底
  const archive = doll?.archive || {
    origin: {
      title: '诞生契机与初衷',
      paras: [
        '那天你恰好出门不在。我在台灯下对着桌上的碎布发了会儿呆，忽然想亲手缝一个能在空隙里陪我说话的小东西。',
        '挑来挑去选了圆滚滚的小刺球。表面看起来有一圈软刺，其实捏一下就软了，很像我平时藏不住心事的时候。',
      ],
      quote: '初衷：在你不在身边的时刻里，替我把想念一格一格数过去。',
    },
    material: {
      title: '外貌与材质手记',
      rows: [
        ['外皮', '选用了最柔软的一块布料，裁剪时特意避开了毛边'],
        ['细节', '肚皮缝了淡奶色贴布，绕了三圈极细的平针脚'],
        ['眼睛', '旧外套换下来的哑光黑纽扣，左眼稍微偏高一点点'],
        ['填充', '云朵棉里混进了半匙晒干的洋甘菊碎'],
      ],
    },
    traits: {
      title: '性格特质与小脾气',
      chips: ['慢热护短', '怕风怕冷', '很会装睡', '只认熟人'],
      paras: [
        '被冷落超过三个小时就会默默把脸转到墙角。只有你伸手摸它的头顶，才会重新偏回来看你。',
      ],
    },
    secret: {
      title: '缝在底部的私密暗记',
      text: '如果哪天你把小刺球翻过来仔细看，会在洗标背面摸到我偷偷多打的一个双结。见不到面的日子里，我也有好好照顾自己，所以你也要。',
      sign: `${characterName || 'TA'}，灯下落款`,
    },
    finale: '它身上的每一道针脚，都记得你每次推门回来的脚步声。',
  };

  const handleWaxClick = () => {
    buzz(18);
    setCracking(true);
    setTimeout(() => setCracking(false), 700);
  };

  return (
    <section className="pearl-card" aria-label="手账秘密档案">
      <div className="archive-head">
        <b>
          <AbebeIcon n="BookOpen" size={16} />
          <span>{characterName}的手账档案</span>
        </b>
        <small>羁绊加深，蜡封开启</small>
      </div>

      <div className="archive-tabs">
        {tabs.map((t, idx) => (
          <button
            key={t.id}
            type="button"
            className={`a-tab ${activeTab === t.id ? 'on' : ''}`}
            onClick={() => {
              setActiveTab(t.id);
              buzz(6);
            }}
          >
            <span>0{idx + 1}</span>
            <span>{t.label}</span>
            {level < t.req && <AbebeIcon n="Lock" size={10} />}
          </button>
        ))}
      </div>

      <div className="archive-sheet">
        <div className="archive-sheet-head">
          <h4>{archive[currentTab.id]?.title || currentTab.label}</h4>
          <span className={`lv-pill ${isUnlocked ? 'ok' : ''}`}>
            <AbebeIcon n={isUnlocked ? 'Unlock' : 'Lock'} size={10} />
            <span>Lv.{currentTab.req}</span>
          </span>
        </div>

        {isUnlocked ? (
          <div>
            {currentTab.id === 'origin' && (
              <div className="archive-prose">
                {(archive.origin?.paras || []).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                {archive.origin?.quote && <div className="quote-box">{archive.origin.quote}</div>}
              </div>
            )}

            {currentTab.id === 'material' && (
              <div>
                {(archive.material?.rows || []).map(([k, v], i) => (
                  <div key={i} className="mat-item">
                    <b>{k}</b>
                    <span>{v}</span>
                  </div>
                ))}
              </div>
            )}

            {currentTab.id === 'traits' && (
              <div className="archive-prose">
                <div className="trait-row">
                  {(archive.traits?.chips || []).map((c, i) => (
                    <span key={i} className="trait-chip">
                      {c}
                    </span>
                  ))}
                </div>
                {(archive.traits?.paras || []).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            )}

            {currentTab.id === 'secret' && (
              <div className="archive-prose">
                <p style={{ fontStyle: 'italic', whiteSpace: 'pre-line' }}>
                  {archive.secret?.text}
                </p>
                {archive.secret?.sign && (
                  <div style={{ textAlign: 'right', marginTop: '10px', color: 'var(--ink-2)', fontStyle: 'italic' }}>
                    —— {archive.secret.sign}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="sealed-overlay">
            <div className="blur-lines" aria-hidden="true">
              <i style={{ width: '92%' }} />
              <i style={{ width: '76%' }} />
              <i style={{ width: '84%' }} />
            </div>
            <div className="wax-ribbon-wrap">
              <div className="silk-ribbon">羁绊达到 Lv.{currentTab.req} 揭开蜡封</div>
              <button
                type="button"
                className={`wax-seal-btn ${cracking ? 'cracking' : ''}`}
                title="点击火漆蜡印"
                onClick={handleWaxClick}
              >
                <AbebeWaxSealArt glyph={currentTab.req >= 4 ? 'needle' : 'paw'} />
              </button>
            </div>
          </div>
        )}
      </div>

      {level >= 5 && (
        <div className="finale-foil">
          <AbebeIcon n="Award" size={17} />
          <div>
            <b>满级金印 · 形影不离</b>
            <br />
            {archive.finale || '它身上的每一道针脚，都记得你每次推门回来的脚步声。'}
          </div>
        </div>
      )}
    </section>
  );
};

/* ===============================================================
   7. 此刻便利贴 & 小票机入口卡片
   =============================================================== */
export const NowNote = ({ doll, latestLog, onOpen }) => {
  const dollName = doll?.dollName || '阿贝贝';

  return (
    <button
      type="button"
      className="dispenser-dock"
      onClick={onOpen}
      aria-label="查看阿贝贝的小票机"
    >
      <div className="mini-dispenser-icon" aria-hidden="true">
        <div className="mini-slot-body" />
        <div className="mini-receipt-peek">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="dock-info">
        <div className="dock-title-row">
          <b>阿贝贝的小票机</b>
          {latestLog?.unread && <span className="unread-pill">新记录</span>}
        </div>
        <div className="dock-preview">
          {latestLog
            ? `${latestLog.timeLabel || latestLog.time || '刚刚'} · ${latestLog.action || latestLog.monologue}`
            : `你不在的时候，${dollName}在默默想念`}
        </div>
      </div>
      <span className="dock-arrow">
        <AbebeIcon n="ChevronRight" size={18} />
      </span>
    </button>
  );
};

export const LogCard = ({ logCount = 0, unreadCount = 0, onOpen }) => {
  return null; // 与 NowNote 优雅合并为日系小票机入口
};

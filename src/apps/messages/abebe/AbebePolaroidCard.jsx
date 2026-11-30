// src/apps/messages/abebe/AbebePolaroidCard.jsx
//
// 角色的玩偶阿贝贝 —— 核心视觉组件集合：
//   - HangTag：顶部可 3D 翻转的双面玩具吊牌（正面名字+自述，背面 4 条养护须知）
//   - BirthCeremony：三步诞生仪式（1. 挑碎布 + 塞棉花 -> 2. 36 针环形缝制动画并后台请求 AI 生成 -> 3. 拍立得显影与锁定模式盖章）
//   - PolaroidCard：正反面 3D 翻转拍立得（正面手绘快照切换 / 本地照片上传显影 / 锁定模式印章，背面角色手写寄语）
//   - SpoolCard：线轴羁绊卡片（展示聊天自然成长等级与进度、摸摸它互动、1~5 级调试器）
//   - NowNote & LogCard & PartsTray：此刻便利贴、小票机入口卡片、4 格用料托盘
//   - ArchiveFolder：牛皮纸 4 页文件夹手账档案（火漆碎裂解锁动效 + Lv.5 满级金色印章 + 重 roll 按钮）

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AbebeBtn,
  AbebeIcon,
  AbebePlushArt,
  AbebeWaxSealArt,
  abebeClothStyle,
  buzz,
} from './AbebeArtParts';
import {
  ABEBE_MODES,
  ENTRY_META,
  FABRICS,
  LEVEL_TITLES,
  PHOTO_SET,
  PICKABLE_FABRICS,
} from './abebeConstants';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const uid = () => Math.random().toString(36).slice(2, 9);

const PUFFS = [
  { x: 6, y: 16, d: '0s' },
  { x: 26, y: 62, d: '.4s' },
  { x: 44, y: 12, d: '.8s' },
  { x: 60, y: 58, d: '.2s' },
  { x: 14, y: 72, d: '.6s' },
];

const SEW_STEPS = [
  { icon: 'Scissors', text: '沿着纸样剪下碎布' },
  { icon: 'Cloud', text: '一团一团塞进棉花' },
  { icon: 'PenLine', text: '细细缝合每一道边' },
  { icon: 'CircleDot', text: '钉上两颗纽扣眼睛' },
];

/* ---------------------------------------------------------------
   1. 顶部玩具吊牌
---------------------------------------------------------------- */
export const HangTag = ({ characterName, doll, bondLevel, isBorn, accentColor = '#EC748F' }) => {
  const [flip, setFlip] = useState(false);

  const tag = doll?.tag || {
    brand: `${characterName.slice(0, 2)}·手作所`,
    en: 'HANDMADE STUDIO',
    bio: '还躺在针线篮里，等着被一针一针缝出来。',
    care: [
      ['Droplets', '只可轻柔手洗，水温低于 30 度'],
      ['Wind', '可以晒太阳，别放在风口'],
      ['Heart', '每天至少需要被想起一次'],
      ['Users', '适用年龄：所有正在想念的人'],
    ],
  };

  const dollName = isBorn && doll?.dollName ? doll.dollName : `${characterName}的阿贝贝`;
  const toggle = () => {
    setFlip((f) => !f);
    buzz(8);
  };

  return (
    <div className="hanger">
      <div className="tag-swing">
        <i className="tag-string" />
        <i className="tag-knot" />
        <div
          className={`tag ${flip ? 'flipped' : ''}`}
          role="button"
          tabIndex={0}
          aria-label={flip ? '翻回吊牌正面' : '翻看吊牌背面的养护须知'}
          onClick={toggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggle();
            }
          }}
        >
          <div className="tag-face" style={{ '--c': accentColor }} aria-hidden={flip}>
            <i className="eyelet" />
            <div className="tg-brand">
              {tag.brand}
              <em>{tag.en}</em>
            </div>
            <div className="tg-hello">你好，我叫</div>
            <div className={`tg-name ${dollName.length > 6 ? 'long' : ''}`}>{dollName}</div>
            <div className="tg-bio">
              {isBorn ? tag.bio : '还躺在针线篮里，等着被缝出来。'}
            </div>
            <div className="tag-band">
              <span>
                {isBorn
                  ? `羁绊 Lv.${bondLevel}，${LEVEL_TITLES[bondLevel] || LEVEL_TITLES[1]}`
                  : '待缝制'}
              </span>
              <AbebeIcon n="RotateCw" size={12} />
            </div>
          </div>

          <div className="tag-face tag-back" style={{ '--c': accentColor }} aria-hidden={!flip}>
            <i className="eyelet" />
            <div className="tb-title">
              养护须知<em>CARE</em>
            </div>
            {(tag.care || []).slice(0, 4).map(([ic, tx], index) => (
              <div className="tb-row" key={`${tx}-${index}`}>
                <AbebeIcon n={ic} size={12} />
                <span>{tx}</span>
              </div>
            ))}
            <div className="tag-band">
              <span>手工缝制，世上只有一只</span>
              <AbebeIcon n="RotateCw" size={12} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------------------------------------------------------
   2. 诞生仪式（选碎布 -> 塞棉花 -> 36 针缝制并同步调用 AI -> 拍立得揭晓）
---------------------------------------------------------------- */
export const BirthCeremony = ({ characterName, onRequestBirth, onCompleteReveal, notify }) => {
  const [stage, setStage] = useState('pick'); // pick | sew | reveal
  const [fabric, setFabric] = useState(null);
  const [used, setUsed] = useState([]);
  const [shakeBtn, setShakeBtn] = useState(false);
  const [progress, setProgress] = useState(0);
  const [bornDoll, setBornDoll] = useState(null);
  const mountedRef = useRef(true);
  const rafRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const cotton = used.length;
  const ready = Boolean(fabric) && cotton >= 3;

  const pickFabric = (id) => {
    setFabric(id);
    notify(`选好了：${FABRICS[id].name}`, 'Scissors');
  };

  const addCotton = (index) => {
    if (used.includes(index)) return;
    setUsed((prev) => [...prev, index]);
    buzz(10);
    if (cotton + 1 === 5) {
      notify('棉花塞得满满的，软乎乎', 'Cloud');
    }
  };

  const startSewing = async () => {
    if (!ready) {
      setShakeBtn(true);
      setTimeout(() => setShakeBtn(false), 460);
      notify(
        !fabric ? '先挑一块喜欢的碎布' : `还差 ${3 - cotton} 团棉花才能开始缝制`,
        'Info',
      );
      return;
    }

    setStage('sew');
    setProgress(0);

    // 同步发起后台 AI 捏偶生成与前端 3.8 秒环形缝制动画
    const minAnimationMs = 3800;
    const startTime = performance.now();
    let aiDone = false;
    let generatedRecord = null;

    const aiPromise = onRequestBirth(fabric)
      .then((res) => {
        generatedRecord = res?.doll || null;
        aiDone = true;
      })
      .catch(() => {
        aiDone = true;
      });

    // 先完整播放 3.8 秒环形一针一针缝制动画（确保无论 AI 多快返回，缝制动画都能一帧不落地完整展示）
    await new Promise((resolve) => {
      const tick = (now) => {
        if (!mountedRef.current) {
          resolve();
          return;
        }
        const elapsed = Math.max(0, now - startTime);
        const ratio = Math.min(1, elapsed / minAnimationMs);

        // 若 3.8 秒到了但 AI 还在请求中，停在 94% 等待 AI 返回；否则平滑推进到 100%
        const displayProgress = !aiDone && ratio >= 0.94 ? 0.94 : ratio;
        setProgress(displayProgress);

        if (ratio < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          resolve();
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    });

    // 如果 3.8 秒动画走完后 AI 还没返回，继续等 AI 返回后再冲到 100%
    if (!aiDone) {
      await aiPromise;
    }

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!mountedRef.current) return;
    setProgress(1);
    await wait(380);
    if (!mountedRef.current) return;

    if (generatedRecord) {
      setBornDoll(generatedRecord);
    }
    setStage('reveal');
    buzz(20);
  };

  const confetti = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
        const dist = 110 + Math.random() * 70;
        const colors = ['#FFB8C6', '#9ADBC8', '#FFE49C', '#CDBDF3', '#F59BB0', '#FFFFFF'];
        return {
          '--x': `${Math.cos(a) * dist}px`,
          '--y': `${Math.sin(a) * dist + 40}px`,
          '--r': `${Math.random() * 540 - 270}deg`,
          '--c': colors[i % colors.length],
          '--w': `${6 + Math.random() * 8}px`,
          '--h': `${5 + Math.random() * 6}px`,
        };
      }),
    [stage],
  );

  if (stage === 'pick') {
    return (
      <div className="birth">
        <div className="birth-step">
          <AbebeIcon n="Sparkles" size={14} />
          诞生仪式 · 第一步
        </div>
        <h2>帮{characterName}挑选棉花与碎布</h2>
        <p className="lead">
          {characterName}想亲手缝一只留在自己身边的阿贝贝。挑一块碎布做外皮，再往罐子里塞至少三团棉花。
        </p>

        <div className="b-label">
          <span>碎布</span>
          <em>{fabric ? FABRICS[fabric].name : '轻点选择一块'}</em>
        </div>
        <div className="swatches">
          {PICKABLE_FABRICS.map((id, i) => (
            <button
              key={id}
              type="button"
              className={`swatch ${fabric === id ? 'on' : ''}`}
              style={{ '--d': `${i * 0.35}s`, '--r2': i % 2 ? '-2deg' : '2deg' }}
              onClick={() => pickFabric(id)}
              aria-pressed={fabric === id}
              aria-label={FABRICS[id].name}
            >
              <i className="ring" />
              <div className="cloth" style={abebeClothStyle(id)} />
              <i className="chk">
                <AbebeIcon n="Check" size={13} sw={3} />
              </i>
              <span>{FABRICS[id].name}</span>
            </button>
          ))}
        </div>

        <div className="b-label">
          <span>棉花</span>
          <em>轻点棉花团，把它放进罐子</em>
        </div>
        <div className="cotton-field">
          {PUFFS.map((p, i) => (
            <button
              key={i}
              type="button"
              className={`puff ${used.includes(i) ? 'used' : ''}`}
              aria-label="一团棉花"
              style={{
                left: `${p.x}cqw`,
                top: `${p.y}px`,
                '--d': p.d,
                '--tx': `calc(100cqw - 45px - ${p.x}cqw - 23px)`,
                '--ty': `${128 - 14 - 45 - p.y - 20}px`,
              }}
              onClick={() => addCotton(i)}
            >
              <svg viewBox="0 0 46 40">
                <g fill="#fff">
                  <circle cx="14" cy="24" r="11" />
                  <circle cx="24" cy="15" r="12" />
                  <circle cx="33" cy="24" r="11" />
                  <circle cx="23" cy="28" r="10" />
                </g>
                <path
                  d="M12 24 q4 -3 8 0 M26 18 q3 -2 6 0"
                  stroke="#F2DCE3"
                  strokeWidth="1.6"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          ))}
          <div className="jar" aria-live="polite">
            <i className="jar-fill" style={{ height: `${(cotton / 5) * 82}%` }} />
            <span className="jar-count">{cotton}/5</span>
          </div>
          {cotton === 0 && <span className="cotton-tip">至少需要 3 团</span>}
        </div>

        <AbebeBtn
          className={`btn-primary btn-sew ${ready ? '' : 'dull'} ${shakeBtn ? 'shake' : ''}`}
          onClick={startSewing}
        >
          <AbebeIcon n="Scissors" size={18} />
          开始缝制
        </AbebeBtn>
      </div>
    );
  }

  if (stage === 'sew') {
    const stepIdx = Math.min(3, Math.floor(progress * 4));
    const N = 36;
    const shown = Math.floor(progress * N);

    return (
      <div className="birth">
        <div className="birth-step">
          <AbebeIcon n="Scissors" size={14} />
          诞生仪式 · 第二步
        </div>
        <h2>{characterName}正在一针一针缝制</h2>
        <div className="sew-stage">
          <div className="sew-ring">
            <div
              className="art"
              style={{
                filter: `blur(${(1 - progress) * 9}px) grayscale(${1 - progress})`,
                opacity: 0.25 + progress * 0.75,
              }}
            >
              <AbebePlushArt kind="hedgehog" fabric={fabric || 'coral'} scene="none" />
            </div>
            <div className="stitches">
              {Array.from({ length: N }, (_, i) => (
                <i
                  key={i}
                  className={`stitch ${i < shown ? 'on' : ''}`}
                  style={{ transform: `rotate(${(i / N) * 360}deg)` }}
                />
              ))}
            </div>
            <div className="needle-arm" style={{ transform: `rotate(${progress * 360}deg)` }}>
              <svg className="needle" viewBox="0 0 10 44">
                <path d="M5 2 L7 36 Q5 43 3 36 Z" fill="#B9BED0" stroke="#8C92A8" strokeWidth="1" />
                <ellipse cx="5" cy="7" rx="1.2" ry="3" fill="#fff" />
                <path d="M5 6 C-6 14 16 24 4 34" stroke="#EC748F" strokeWidth="1.6" fill="none" />
              </svg>
            </div>
          </div>
          <div className="sew-steps">
            {SEW_STEPS.map((s, i) => (
              <div
                key={i}
                className={`sew-step ${i < stepIdx || progress >= 1 ? 'done' : i === stepIdx ? 'cur' : ''}`}
              >
                <span className="dot">
                  <AbebeIcon n={i < stepIdx || progress >= 1 ? 'Check' : s.icon} size={14} />
                </span>
                {s.text}
              </div>
            ))}
          </div>
          <div className="sew-bar">
            <i style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
      </div>
    );
  }

  const modeKey = bornDoll?.mode || 'comfort';
  const modeInfo = ABEBE_MODES[modeKey] || ABEBE_MODES.comfort;
  const dollName = bornDoll?.dollName || `${characterName}的小刺猬`;
  const kind = bornDoll?.kind || 'hedgehog';

  return (
    <div className="birth">
      <div className="reveal-stage">
        <div className="confetti">
          {confetti.map((styleObj, i) => (
            <i key={i} style={styleObj} />
          ))}
        </div>
        <div className="mini-polaroid">
          <div className="mp-photo">
            <div className="photo-content developing">
              <AbebePlushArt kind={kind} fabric={fabric || 'coral'} scene="blanket" />
            </div>
            <div className="photo-milk" />
          </div>
          <div className="mp-cap">{dollName}</div>
          <span className={`mode-stamp tone-${modeInfo.tone}`}>
            <AbebeIcon n="Lock" size={11} className="lk" />
            {modeInfo.label}
          </span>
        </div>
        <div className="reveal-text">
          <h2>{dollName}诞生啦</h2>
          <p>
            用{FABRICS[fabric || 'coral'].name}和 {cotton} 团棉花亲手缝成。
            <br />
            它的身份在诞生时已由{characterName}锁定为「{modeInfo.label}」。
          </p>
        </div>
        <AbebeBtn className="btn-primary" onClick={() => onCompleteReveal(bornDoll)}>
          <AbebeIcon n="Heart" size={18} />
          收下这张拍立得
        </AbebeBtn>
      </div>
    </div>
  );
};

/* ---------------------------------------------------------------
   3. 拍立得正反面 3D 翻转卡片
---------------------------------------------------------------- */
export const AbebePolaroidCard = ({
  characterName,
  doll,
  bondLevel,
  flipped,
  onFlip,
  onUpdatePhoto,
  notify,
  patKey,
  patMsg,
}) => {
  const [tilt, setTilt] = useState({ x: 0, y: 0, gx: 50, gy: 50 });
  const [lift, setLift] = useState(0);
  const [shooting, setShooting] = useState(null);
  const [developKey, setDevelopKey] = useState(0);
  const [stampShake, setStampShake] = useState(false);
  const [hintSeen, setHintSeen] = useState(false);
  const [hearts, setHearts] = useState([]);
  const fileRef = useRef(null);

  const modeInfo = ABEBE_MODES[doll?.mode] || ABEBE_MODES.comfort;
  const photo = doll?.photo || { type: 'svg', ...PHOTO_SET[0] };
  const photoIdx = doll?.photoIdx ?? 0;

  useEffect(() => {
    if (!patKey) return;
    const batch = Array.from({ length: 5 }, (_, i) => ({
      id: uid(),
      x: `${22 + Math.random() * 56}%`,
      d: `${i * 80}ms`,
      r: `${Math.random() * 40 - 20}deg`,
      s: 14 + Math.round(Math.random() * 10),
    }));
    setHearts((h) => [...h, ...batch]);
    setTimeout(() => setHearts((h) => h.filter((x) => !batch.includes(x))), 1800);
  }, [patKey]);

  const flipTo = (val) => {
    setLift((l) => l + 1);
    setHintSeen(true);
    onFlip(val);
  };

  const onMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    setTilt({ x: (0.5 - py) * 8, y: (px - 0.5) * 10, gx: px * 100, gy: py * 100 });
  };

  // 方案 A：点击相机播放取景对焦 + 闪光灯咔嚓 + 显影动画，切换 5 套手绘场景与小配饰组合
  const handleShootScene = async (e) => {
    e.stopPropagation();
    if (shooting) {
      notify('正在拍摄，请稍等一下', 'Hourglass');
      return;
    }
    setShooting('focus');
    await wait(1150);
    setShooting('flash');
    buzz(22);
    await wait(200);
    const nextIdx = (photoIdx + 1) % PHOTO_SET.length;
    const nextPhoto = { type: 'svg', ...PHOTO_SET[nextIdx] };
    await onUpdatePhoto({ photo: nextPhoto, photoIdx: nextIdx, photoUrl: '' });
    setDevelopKey((k) => k + 1);
    await wait(280);
    setShooting(null);
    notify(`换了新快照：${PHOTO_SET[nextIdx].label}`, 'Camera');
  };

  // 上传本地图片贴入拍立得
  const handleFileUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('请选择图片文件（JPG、PNG 等）', 'AlertTriangle');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      await onUpdatePhoto({
        photo: { type: 'img', src: dataUrl },
        photoUrl: dataUrl,
      });
      setDevelopKey((k) => k + 1);
      notify('照片已贴入，正在显影', 'ImagePlus');
    };
    reader.onerror = () => notify('图片读取失败，请换一张试试', 'AlertTriangle');
    reader.readAsDataURL(file);
  };

  const handleStampClick = (e) => {
    e.stopPropagation();
    setStampShake(true);
    setTimeout(() => setStampShake(false), 520);
    notify('模式在诞生时已由角色锁定，无法手动切换', 'Lock');
  };

  const liftCls = lift === 0 ? '' : lift % 2 ? 'lift-a' : 'lift-b';

  return (
    <div
      className="card-stage"
      onPointerMove={onMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0, gx: 50, gy: 50 })}
    >
      <div className={`card-shadow ${liftCls}`} />
      {patMsg && (
        <div key={patMsg.key} className="pat-bubble">
          {patMsg.text}
        </div>
      )}
      <div className="hearts" aria-hidden="true">
        {hearts.map((h) => (
          <i key={h.id} style={{ '--x': h.x, '--d': h.d, '--r': h.r }}>
            <AbebeIcon n="Heart" size={h.s} style={{ fill: 'currentColor' }} />
          </i>
        ))}
      </div>

      <div className="card-tilt" style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}>
        <div className={`card-lift ${liftCls}`}>
          <div className={`card-flip ${flipped ? 'is-flipped' : ''}`}>
            {/* 正面：拍立得相纸 */}
            <div className="face face-front" aria-hidden={flipped}>
              <i className="tape tape-front" />
              <div className="polaroid">
                <div
                  className="photo"
                  role="button"
                  tabIndex={flipped ? -1 : 0}
                  aria-label="翻到照片背面"
                  onClick={() => flipTo(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      flipTo(true);
                    }
                  }}
                >
                  <div key={`p${patKey}`} className={`pat-wrap ${patKey ? 'squish' : ''}`}>
                    <div key={developKey} className={`photo-content ${developKey ? 'developing' : ''}`}>
                      {photo.type === 'img' && photo.src ? (
                        <img src={photo.src} alt={`${doll.dollName}的照片`} />
                      ) : (
                        <AbebePlushArt
                          kind={doll.kind || 'hedgehog'}
                          fabric={doll.fabric || 'coral'}
                          scene={photo.scene || 'blanket'}
                          acc={photo.acc || 'none'}
                        />
                      )}
                    </div>
                  </div>
                  {developKey > 0 && <div key={`m${developKey}`} className="photo-milk" />}
                  <div className="photo-gloss" />
                  <div className="photo-tools" onClick={(e) => e.stopPropagation()}>
                    <AbebeBtn
                      className="tool-btn"
                      onClick={handleShootScene}
                      aria-label="拍摄新快照"
                      title="换一张手绘场景快照"
                    >
                      <AbebeIcon
                        n={shooting ? 'LoaderCircle' : 'Camera'}
                        size={17}
                        className={shooting ? 'spin' : ''}
                      />
                    </AbebeBtn>
                    <AbebeBtn
                      className="tool-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileRef.current?.click();
                      }}
                      aria-label="上传本地图片"
                      title="上传本地图片贴入"
                    >
                      <AbebeIcon n="ImagePlus" size={17} />
                    </AbebeBtn>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handleFileUpload}
                    />
                  </div>
                  {shooting === 'focus' && (
                    <div className="focus-ui">
                      <i className="tl" />
                      <i className="tr" />
                      <i className="bl" />
                      <i className="br" />
                      <span className="shoot-chip">
                        <AbebeIcon n="LoaderCircle" size={13} className="spin" />
                        对焦中，别动哦
                      </span>
                    </div>
                  )}
                  {shooting === 'flash' && <div className="flash" />}
                  {!hintSeen && !shooting && (
                    <div className="tap-hint">
                      <AbebeIcon n="MousePointerClick" size={13} />
                      轻点照片看背面
                    </div>
                  )}
                </div>

                <div className="caption">
                  <div className="doll-name">
                    {doll.dollName}
                    <svg viewBox="0 0 200 8" preserveAspectRatio="none" aria-hidden="true">
                      <path
                        d="M2 5 Q20 1 40 5 T80 5 T120 5 T160 5 T198 4"
                        stroke="#F4A0B5"
                        strokeWidth="2"
                        fill="none"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <button
                    type="button"
                    className={`mode-stamp tone-${modeInfo.tone} ${stampShake ? 'shake' : ''}`}
                    onClick={handleStampClick}
                    title={modeInfo.tip}
                  >
                    <AbebeIcon n="Lock" size={11} className="lk" />
                    {modeInfo.label}
                  </button>
                  <div className="signature">
                    {doll.bornDate} 由 <b>{characterName}</b> 亲手缝制
                  </div>
                </div>
              </div>
              <div className="glare" style={{ '--gx': `${tilt.gx}%`, '--gy': `${tilt.gy}%` }} />
            </div>

            {/* 背面：角色手写寄语 */}
            <div className="face face-back" aria-hidden={!flipped}>
              <i className="tape tape-back" />
              <div
                className="photo-back"
                role="button"
                tabIndex={flipped ? 0 : -1}
                aria-label="翻回照片正面"
                onClick={() => flipTo(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    flipTo(false);
                  }
                }}
              >
                <div className="pb-date">{doll.bornDate}</div>
                <div className="pb-stamp">
                  羁绊
                  <br />
                  Lv.{bondLevel}
                </div>
                <div className="pb-text">{doll.backNote}</div>
                <div className="pb-sign">{characterName}</div>
                <div className="pb-hint">轻点翻回正面</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------------------------------------------------------
   4. 桌面小物：线轴羁绊卡（自然成长 + 摸摸它互动 + 调试器）、此刻便利贴、小票机入口、用料托盘
---------------------------------------------------------------- */
const SpoolSvg = ({ p }) => {
  const w = 16 + p * 34;
  const x = 36 - w / 2;
  const tx = 36 + w / 2;
  return (
    <svg className="spool-svg" viewBox="0 0 72 84" aria-hidden="true">
      <rect x="28" y="14" width="16" height="56" fill="#EBD5B2" />
      <rect x={x} y="15" width={w} height="54" rx="4" fill="#EC8EA0" />
      <rect x={x} y="15" width={w} height="54" rx="4" fill="url(#abebe-thread-lines)" />
      <rect x="6" y="5" width="60" height="11" rx="5" fill="#E4C597" stroke="#C9A26D" strokeWidth="1.5" />
      <rect x="6" y="68" width="60" height="11" rx="5" fill="#E4C597" stroke="#C9A26D" strokeWidth="1.5" />
      <path
        d={`M${tx - 1} 50 C ${tx + 8} 56, ${tx + 1} 66, ${Math.min(70, tx + 9)} 80`}
        stroke="#EC8EA0"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
};

export const SpoolCard = ({
  doll,
  bondStatus,
  onPat,
  onSetDebugLevel,
  notify,
}) => {
  const [dbg, setDbg] = useState(false);
  const level = bondStatus.effectiveLevel || 1;
  const maxed = level >= 5;
  const progress = bondStatus.progressPercent || 0;
  const spoolRatio = Math.min(1, (level - 1 + (maxed ? 0 : progress / 100)) / 4);

  return (
    <section className="spool-card" aria-label="羁绊">
      <div className="spool-main">
        <SpoolSvg p={spoolRatio} />
        <div className="spool-info">
          <small>你和「{doll.dollName}」之间的线</small>
          <div className="sp-lv">
            <b key={level}>Lv.{level}</b>
            <span>{LEVEL_TITLES[level] || LEVEL_TITLES[1]}</span>
          </div>
          <div className="sp-bar">
            <i style={{ width: maxed ? '100%' : `${progress}%` }} />
          </div>
          <em>{bondStatus.nextHintText}</em>
        </div>
      </div>

      <div className="spool-actions">
        <AbebeBtn className="btn-primary" onClick={onPat}>
          <AbebeIcon n="Hand" size={17} />
          摸摸它
        </AbebeBtn>
        <button
          type="button"
          className={`dbg-btn ${dbg ? 'on' : ''}`}
          onClick={() => setDbg((d) => !d)}
          aria-expanded={dbg}
        >
          <AbebeIcon n="Wrench" size={13} />
          调试
        </button>
      </div>

      {dbg && (
        <div className="tuner">
          <span className="tuner-label">调试预览等级</span>
          <div className="tuner-dots">
            {[1, 2, 3, 4, 5].map((i) => (
              <button
                key={i}
                type="button"
                className={`tdot ${i <= level ? 'fill' : ''} ${i === level ? 'cur' : ''}`}
                onClick={() => {
                  if (i === level && doll.debugLevel === i) {
                    onSetDebugLevel(null);
                    notify(`已恢复自然成长等级 Lv.${bondStatus.naturalLevel}`, 'Info');
                    return;
                  }
                  onSetDebugLevel(i);
                }}
              >
                {i}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export const NowNote = ({ doll, latestLog, onOpen }) => (
  <button type="button" className="now-note" onClick={onOpen} aria-label="查看此刻的独处记录">
    <i className="note-tape" />
    <small>
      <AbebeIcon n="Clock" size={11} />
      此刻 · {latestLog ? latestLog.timeLabel : '安静中'}
    </small>
    <p>{latestLog ? latestLog.action : `${doll.dollName}安安静静地待在原地。`}</p>
    {latestLog?.dollStatus && <em>{latestLog.dollStatus}</em>}
  </button>
);

export const LogCard = ({ logCount, unreadCount, onOpen }) => (
  <button type="button" className="log-card" onClick={onOpen}>
    <div className="mini-printer" aria-hidden="true">
      <i />
      <div className="mini-paper">
        <b />
        <b />
        <b />
      </div>
    </div>
    <b>独处记录</b>
    <small>
      {logCount} 张小票{unreadCount ? `，${unreadCount} 张未读` : ''}
    </small>
    {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
  </button>
);

export const PartsTray = ({ doll }) => {
  const parts = String(doll.bornDate || '2026.11.30').split('.');
  const y = parts[0] || '2026';
  const m = parts[1] || '11';
  const d = parts[2] || '30';
  const fabricObj = FABRICS[doll.fabric] || FABRICS.coral;

  return (
    <div className="tray" aria-label="用料">
      <div className="part">
        <div className="pv">
          <div className="sw" style={abebeClothStyle(doll.fabric)} />
        </div>
        <small>布料</small>
        <b>{fabricObj.name}</b>
      </div>
      <div className="part">
        <div className="pv">
          <svg viewBox="0 0 44 44" width="42" height="42" aria-hidden="true">
            <g transform="rotate(-24 22 22)">
              <rect x="2" y="15" width="40" height="14" rx="2" fill="#FFE29A" stroke="#D9A441" strokeWidth="1.2" />
              <path
                d="M7 15v5M12 15v3M17 15v5M22 15v3M27 15v5M32 15v3M37 15v5"
                stroke="#B5852E"
                strokeWidth="1.2"
              />
            </g>
          </svg>
        </div>
        <small>身高</small>
        <b>{doll.size || '约 18cm'}</b>
      </div>
      <div className="part">
        <div className="pv">
          <svg viewBox="0 0 44 44" width="38" height="38" aria-hidden="true">
            <circle cx="22" cy="22" r="16" fill="#4A4558" />
            <circle cx="22" cy="22" r="12" fill="none" stroke="#6F6A80" strokeWidth="1.5" />
            <g fill="#E9E3D8">
              <circle cx="18" cy="18" r="2.2" />
              <circle cx="26" cy="18" r="2.2" />
              <circle cx="18" cy="26" r="2.2" />
              <circle cx="26" cy="26" r="2.2" />
            </g>
            <path d="M18 18 L26 26 M26 18 L18 26" stroke="#E9A0AE" strokeWidth="1.4" />
          </svg>
        </div>
        <small>眼睛</small>
        <b>{doll.eyes || '黑纽扣 x2'}</b>
      </div>
      <div className="part">
        <div className="pv">
          <span className="date-stamp">
            {m}.{d}
          </span>
        </div>
        <small>诞生</small>
        <b>{y} 年</b>
      </div>
    </div>
  );
};

/* ---------------------------------------------------------------
   5. 手账档案：牛皮纸 4 页文件夹 + 火漆碎裂动效 + Lv.5 金色满级印章
---------------------------------------------------------------- */
const renderEntryContent = (tabIndex, archive, fabricName) => {
  const traitColors = ['#FFE7EE', '#E1F4EC', '#EEE8FB', '#FFF3CF'];
  const origin = archive?.origin || { paras: [], quote: '' };
  const material = archive?.material || { rows: [], note: '' };
  const traits = archive?.traits || { chips: [], paras: [], quirks: [] };
  const secret = archive?.secret || { text: '', sign: '', where: '' };

  if (tabIndex === 1) {
    return (
      <>
        {(origin.paras || []).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {origin.quote && <div className="origin-quote">{origin.quote}</div>}
      </>
    );
  }
  if (tabIndex === 2) {
    return (
      <>
        <div>
          {(material.rows || []).map(([k, v], idx) => (
            <div className="mat-row" key={`${k}-${idx}`}>
              <span className="mat-k">{k}</span>
              <span className="mat-v">{String(v || '').replace('{fabric}', fabricName)}</span>
            </div>
          ))}
        </div>
        {material.note && <p className="mat-note">{material.note}</p>}
      </>
    );
  }
  if (tabIndex === 3) {
    return (
      <>
        <div className="traits">
          {(traits.chips || []).map((c, i) => (
            <span
              key={`${c}-${i}`}
              className="trait"
              style={{ background: traitColors[i % 4], '--r': `${i % 2 ? 1.5 : -1.5}deg` }}
            >
              {c}
            </span>
          ))}
        </div>
        {(traits.paras || []).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {(traits.quirks || []).map(([ic, t], idx) => (
          <div className="quirk" key={`${t}-${idx}`}>
            <AbebeIcon n={ic} size={15} />
            <span>{t}</span>
          </div>
        ))}
      </>
    );
  }
  return (
    <>
      <div className="secret-note">
        <div className="secret-text">{secret.text}</div>
        <div className="secret-sign">{secret.sign}</div>
      </div>
      <div className="secret-where">
        <AbebeIcon n="Feather" size={13} />
        {secret.where}
      </div>
    </>
  );
};

const ArchiveBody = ({ req, level, initial, children }) => {
  const unlocked = level >= req;
  const [phase, setPhase] = useState(initial || (unlocked ? 'open' : 'locked'));
  const prev = useRef(unlocked);

  useEffect(() => {
    if (prev.current === unlocked) return;
    prev.current = unlocked;
    setPhase(unlocked ? 'unlocking' : 'locking');
  }, [unlocked]);

  useEffect(() => {
    let timer;
    if (phase === 'unlocking') timer = setTimeout(() => setPhase('open'), 1250);
    if (phase === 'locking') timer = setTimeout(() => setPhase('locked'), 650);
    return () => clearTimeout(timer);
  }, [phase]);

  const crumbs = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        '--x': `${Math.cos(i) * 40 + (i % 2 ? 10 : -14)}px`,
        '--y': `${Math.sin(i * 1.7) * 30 + 24}px`,
        '--r': `${i * 70}deg`,
      })),
    [],
  );

  return (
    <div className="entry-body">
      {phase === 'locked' ? (
        <div aria-hidden="true">
          <div className="ph-line" style={{ width: '92%' }} />
          <div className="ph-line" style={{ width: '78%' }} />
          <div className="ph-line" style={{ width: '86%' }} />
          <div className="ph-line" style={{ width: '54%' }} />
        </div>
      ) : (
        <div
          className={`entry-content ${phase === 'unlocking' ? 'reveal' : ''} ${
            phase === 'locking' ? 'conceal' : ''
          }`}
        >
          {children}
        </div>
      )}

      {phase !== 'open' && (
        <div
          className={`seal-layer ${phase === 'unlocking' ? 'cracking' : ''} ${
            phase === 'locking' ? 'stamping' : ''
          }`}
        >
          <div className="seal-strip">羁绊达到 Lv.{req} 解锁</div>
          <div className="wax">
            <div className="wax-piece l">
              <AbebeWaxSealArt />
            </div>
            <div className="wax-piece r">
              <AbebeWaxSealArt />
            </div>
            {phase !== 'unlocking' && (
              <div className="wax-glyph">
                <AbebeIcon n="Heart" size={18} sw={2.4} />
              </div>
            )}
          </div>
          {phase === 'unlocking' && (
            <div className="crumbs">
              {crumbs.map((s, i) => (
                <i key={i} style={s} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ArchiveFolder = ({ characterName, doll, level, isRerolling, onReroll }) => {
  const archive = doll.archive || {};
  const [tab, setTab] = useState(() => Math.max(1, Math.min(4, level)));
  const [initial, setInitial] = useState(null);
  const prevLevel = useRef(level);
  const ref = useRef(null);

  useEffect(() => {
    const old = prevLevel.current;
    prevLevel.current = level;
    if (level > old && level <= 4) {
      setInitial('unlocking');
      setTab(level);
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [level]);

  const meta = ENTRY_META[tab - 1];
  const unlocked = level >= meta.req;
  const fabricName = (FABRICS[doll.fabric] || FABRICS.coral).name;

  return (
    <section className="folder" ref={ref}>
      <div className="sec-head">
        <div className="sec-head-left">
          <b>
            <AbebeIcon n="NotebookPen" size={17} />
            {characterName}的手账档案
          </b>
          <small>羁绊越深，能翻开的页就越多</small>
        </div>

        <AbebeBtn
          className="dbg-btn"
          style={{ height: 34, padding: '0 10px', fontSize: 11.5 }}
          disabled={isRerolling}
          onClick={onReroll}
          title="重新让 TA 撰写一遍手账档案（已锁定的模式不变）"
        >
          <AbebeIcon n="RefreshCw" size={12} className={isRerolling ? 'spin' : ''} />
          <span>{isRerolling ? '重写中…' : '重 roll 档案'}</span>
        </AbebeBtn>
      </div>

      <div className="folder-tabs" role="tablist">
        {ENTRY_META.map((m, i) => {
          const n = i + 1;
          const ok = level >= m.req;
          return (
            <button
              key={n}
              type="button"
              role="tab"
              aria-selected={tab === n}
              className={`ftab ${tab === n ? 'on' : ''} ${ok ? '' : 'locked'}`}
              onClick={() => {
                setInitial(null);
                setTab(n);
                buzz(6);
              }}
            >
              <span className="ft-no">{String(n).padStart(2, '0')}</span>
              {m.tab}
              {!ok && <AbebeIcon n="Lock" size={11} />}
            </button>
          );
        })}
      </div>

      <div className="folder-body" role="tabpanel">
        <article className="entry">
          <div className="entry-head">
            <div className="entry-titles">
              <h4>{meta.title}</h4>
              <span className="entry-sub">{meta.sub(characterName)}</span>
            </div>
            <span className={`lv-tag ${unlocked ? 'ok' : ''}`}>
              <AbebeIcon n={unlocked ? 'LockOpen' : 'Lock'} size={11} />
              Lv.{meta.req}
            </span>
          </div>
          <ArchiveBody key={tab} req={meta.req} level={level} initial={initial}>
            {renderEntryContent(tab, archive, fabricName)}
          </ArchiveBody>
        </article>

        {level >= 5 ? (
          <div className="finale">
            <AbebeIcon n="Sparkles" size={14} className="spark" style={{ top: 10, right: 16 }} />
            <AbebeIcon
              n="Sparkles"
              size={10}
              className="spark"
              style={{ top: 34, right: 40, animationDelay: '.6s' }}
            />
            <h5>
              <AbebeIcon n="Award" size={20} />
              满级羁绊：形影不离
            </h5>
            <p>{archive.finale || '它身上的每一根线头，都记得你回来的那天。'}</p>
          </div>
        ) : (
          <div className="finale-hint">
            <AbebeIcon n="Sparkles" size={14} />
            <span>羁绊达到 Lv.5 时，文件夹最底下会出现一枚金色印章。</span>
          </div>
        )}
      </div>
    </section>
  );
};

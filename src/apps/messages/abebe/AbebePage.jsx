// src/apps/messages/abebe/AbebePage.jsx
//
// 角色的玩偶阿贝贝 —— 全屏主页面外壳（v2 纯净柔光升级版）：
//   - 纯白底色 + 粉色柔和呼吸弥散光晕（零纸张肌理）
//   - 严格对齐聊天室返回防 Bug 机制（fixed inset-0 z-50，返回重置滚动锚点）
//   - 右上角角色头像菜单：支持「重 roll 手账设定」与「重新制作阿贝贝（二次确认）」
//   - 零系统 Emoji，完全使用细线条矢量图标

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AbebeBtn, AbebeGlobalDefs, AbebeIcon, buzz } from './AbebeArtParts';
import {
  AbebePolaroidCard,
  ArchiveFolder,
  BirthCeremony,
  NowNote,
  PartsTray,
  SpoolCard,
} from './AbebePolaroidCard';
import AbebeAwayLogDrawer from './AbebeAwayLogDrawer';
import { PAT_LINES, PHOTO_SET } from './abebeConstants';
import { NIGHT_PAT_LINES, computeAbebeLivingState } from './abebeLivingState';
import AbebeWardrobePage from './AbebeWardrobePage';
import {
  isAbebeSoundMuted,
  playAbebePatSound,
  setAbebeSoundMuted,
} from './abebeSoundService';
import {
  calculateAbebeBondStatus,
  clearAllAbebeLogs,
  getAbebeDollByChat,
  getAbebeLogsByChat,
  markAllAbebeLogsAsRead,
  resetAbebeDollForRebirth,
  updateAbebeDollFields,
} from './abebeService';
import {
  generateAndSaveAbebeAwayLog,
  generateAndSaveAbebeBirth,
} from './abebeAiService';
import './abebe.css';

const AbebePage = ({ chatId, character, onBack }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [doll, setDoll] = useState(null);
  const [logs, setLogs] = useState([]);
  const [bondStatus, setBondStatus] = useState({
    naturalLevel: 1,
    effectiveLevel: 1,
    progressPercent: 0,
    messageCount: 0,
    companionDays: 1,
    nextHintText: '日常多和 TA 聊聊，线轴会一圈一圈慢慢绕满',
  });

  const [flipped, setFlipped] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showWardrobe, setShowWardrobe] = useState(false);
  const [showRebirthModal, setShowRebirthModal] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [cardKey, setCardKey] = useState(0);
  const [patKey, setPatKey] = useState(0);
  const [patMsg, setPatMsg] = useState(null);
  const [toast, setToast] = useState(null);
  const [isRerollingProfile, setIsRerollingProfile] = useState(false);
  const [isGeneratingLog, setIsGeneratingLog] = useState(false);
  const [isSoundMuted, setIsSoundMuted] = useState(() => isAbebeSoundMuted());
  const [nowTick, setNowTick] = useState(() => Date.now());

  const mountedRef = useRef(true);
  const visitSeedRef = useRef(Math.floor(Math.random() * 97));

  // 每分钟轻量刷新时间，保证跨入深夜/清晨/午后时自动流转生活态
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (mountedRef.current) setNowTick(Date.now());
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const characterName = character?.name || 'TA';
  const characterInitial = characterName.slice(0, 1) || 'TA';
  const accentColor = '#EC748F';

  const notify = useCallback((text, icon = 'Sparkles') => {
    if (!mountedRef.current) return;
    setToast({ text, icon, key: Date.now() + Math.random() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => {
      if (mountedRef.current) setToast(null);
    }, 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  const reloadAll = useCallback(async () => {
    if (!chatId) return;
    try {
      const [loadedDoll, loadedLogs] = await Promise.all([
        getAbebeDollByChat(chatId),
        getAbebeLogsByChat(chatId),
      ]);

      if (!mountedRef.current) return;
      setDoll(loadedDoll);
      setLogs(loadedLogs);

      if (loadedDoll) {
        const computedBond = await calculateAbebeBondStatus(chatId, loadedDoll);
        if (mountedRef.current) {
          setBondStatus(computedBond);
        }
      }
    } catch (error) {
      console.warn('[AbebePage] 加载阿贝贝数据失败：', error);
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [chatId]);

  useEffect(() => {
    mountedRef.current = true;
    void reloadAll();
    return () => {
      mountedRef.current = false;
    };
  }, [reloadAll]);

  // 退回主聊天室（带平滑退场动效）
  const handleBack = () => {
    if (leaving) return;
    setLeaving(true);
    buzz(10);
    setTimeout(() => {
      onBack?.();
    }, 260);
  };

  // 诞生仪式：调用 AI 请求生成初始档案
  const handleRequestBirth = async (selectedFabric) => {
    const res = await generateAndSaveAbebeBirth({
      chatId,
      character,
      fabric: selectedFabric,
      isReroll: false,
    });
    return res;
  };

  // 诞生仪式：收下拍立得
  const handleCompleteReveal = async () => {
    await reloadAll();
    setCardKey((k) => k + 1);
    notify('阿贝贝来到身边了', 'Heart');
  };

  // 重 roll 手账文案（保持布料与锁定模式不变）
  const handleRerollProfile = async () => {
    if (isRerollingProfile || !doll) return;
    setMenuOpen(false);
    setIsRerollingProfile(true);
    notify(`正在请 ${characterName} 重新撰写手账档案…`, 'RefreshCw');

    try {
      const res = await generateAndSaveAbebeBirth({
        chatId,
        character,
        fabric: doll.fabric || 'coral',
        isReroll: true,
      });

      await reloadAll();
      if (res.usedFallback) {
        notify('当前网络或接口仍有波动，可稍后再试一次重 roll', 'AlertTriangle');
      } else {
        setCardKey((k) => k + 1);
        notify(`${characterName}重新写好了手账档案`, 'Sparkles');
      }
    } catch {
      notify('重 roll 失败，请检查接口配置后重试', 'AlertTriangle');
    } finally {
      if (mountedRef.current) {
        setIsRerollingProfile(false);
      }
    }
  };

  // 打开重新制作二次确认弹窗
  const handleOpenRebirthModal = () => {
    setMenuOpen(false);
    if (!doll) {
      notify('当前已经在制作工坊中啦', 'Info');
      return;
    }
    buzz(12);
    setShowRebirthModal(true);
  };

  // 确认重新制作
  const handleConfirmRebirth = async () => {
    setShowRebirthModal(false);
    setFlipped(false);
    setDrawerOpen(false);
    await resetAbebeDollForRebirth(chatId);
    await reloadAll();
    notify('已拆开旧线头，重新开始缝制', 'RotateCcw');
  };

  // 拍立得照片更新（快照切换或本地图片）
  const handleUpdatePhoto = async (patchFields) => {
    const updated = await updateAbebeDollFields(chatId, patchFields);
    if (updated && mountedRef.current) {
      setDoll(updated);
    }
  };

  const livingState = useMemo(() => {
    if (!doll) return null;
    const photoIdx = doll.photoIdx ?? 0;
    const basePhoto = PHOTO_SET[photoIdx % PHOTO_SET.length] || PHOTO_SET[0];
    return computeAbebeLivingState({
      characterName,
      latestLog: logs[0] || null,
      baseScene: basePhoto.scene,
      baseAcc: basePhoto.acc,
      now: new Date(nowTick),
      visitSeed: visitSeedRef.current,
    });
  }, [doll, characterName, logs, nowTick]);

  // 摸摸它互动反馈（深夜自动切换为轻柔晚安版文案与更安静的绒布触感音）
  const handlePat = () => {
    if (!doll) return;
    const isNight = Boolean(livingState?.isNight);
    setPatKey((k) => k + 1);
    buzz(isNight ? 6 : 12);
    playAbebePatSound({ isNight });
    if (flipped) setFlipped(false);
    const pool = isNight ? NIGHT_PAT_LINES : PAT_LINES;
    const line = pool[Math.floor(Math.random() * pool.length)];
    setPatMsg({
      text: `${doll.dollName}${line}`,
      key: Date.now(),
    });
  };

  // 切换摸摸它轻柔触感音效开关
  const handleToggleSoundMute = () => {
    const nextMuted = !isSoundMuted;
    setIsSoundMuted(nextMuted);
    setAbebeSoundMuted(nextMuted);
    buzz(6);
    if (!nextMuted) {
      playAbebePatSound({ isNight: Boolean(livingState?.isNight), force: true });
      notify('已开启轻揉触感音效', 'Volume2');
    } else {
      notify('已静音触感音效', 'VolumeX');
    }
  };

  const handleOpenWardrobe = () => {
    setMenuOpen(false);
    setShowWardrobe(true);
  };

  const handleSelectAppearance = async (appearance) => {
    if (!appearance || !doll) return;
    const updated = await updateAbebeDollFields(chatId, { appearanceAssetId: appearance.asset });
    if (updated && mountedRef.current) {
      setDoll(updated);
      setShowWardrobe(false);
      setCardKey((key) => key + 1);
      notify(`已换上${appearance.label}`, 'Sparkles');
    }
  };

  // 打开独处记录小票机抽屉并自动标记已读
  const handleOpenDiaryDrawer = () => {
    setDrawerOpen(true);
    const unreadCount = logs.filter((l) => l.unread).length;
    if (unreadCount > 0) {
      setTimeout(async () => {
        await markAllAbebeLogsAsRead(chatId);
        if (mountedRef.current) {
          setLogs((prev) => prev.map((l) => ({ ...l, unread: false, fresh: false })));
        }
      }, 900);
    }
  };

  // 打印一条新小票
  const handleGenerateNewLog = async () => {
    if (isGeneratingLog) return null;
    setIsGeneratingLog(true);
    try {
      const res = await generateAndSaveAbebeAwayLog({
        chatId,
        character,
        allowFallbackOnFail: true,
      });
      if (res.ok && res.log) {
        const freshLogs = await getAbebeLogsByChat(chatId);
        if (mountedRef.current) {
          setLogs(freshLogs);
        }
        notify(`${characterName}打印了一张新小票`, 'Printer');
        return res.log;
      }
      notify('这次打印没有成功，请稍后再试', 'AlertTriangle');
      return null;
    } finally {
      if (mountedRef.current) {
        setIsGeneratingLog(false);
      }
    }
  };

  // 撕掉全部小票
  const handleClearAllLogs = async () => {
    await clearAllAbebeLogs(chatId);
    if (mountedRef.current) {
      setLogs([]);
    }
  };

  const isBorn = Boolean(doll);
  const currentLevel = bondStatus.effectiveLevel || 1;
  // 相伴天数是由 createdAt / 首条消息实时计算出的派生状态，不从旧档案字段读取。
  const companionDays = Math.max(1, Number(bondStatus.companionDays) || 1);

  if (showWardrobe && isBorn) {
    return (
      <AbebeWardrobePage
        characterName={characterName}
        doll={doll}
        onBack={() => setShowWardrobe(false)}
        onSelect={handleSelectAppearance}
      />
    );
  }

  return (
    <div className={`abebe-root ${leaving ? 'leaving' : ''}`}>
      <AbebeGlobalDefs />

      {/* 顶部悬浮导航 */}
      <div className="abebe-topbar">
        <button
          type="button"
          className="topbar-pill"
          onClick={handleBack}
          title="返回主聊天"
          aria-label="返回主聊天"
        >
          <i className="topbar-dot" />
          <span>{characterName}</span>
          <span className="topbar-sub">
            {isBorn ? `伴生第 ${companionDays} 天` : '待缝制'}
          </span>
        </button>

        <button
          type="button"
          className="avatar-btn"
          style={{ background: character?.avatar ? 'transparent' : accentColor }}
          onClick={() => setMenuOpen((m) => !m)}
          aria-label="打开阿贝贝工坊菜单"
          aria-expanded={menuOpen}
        >
          {character?.avatar ? (
            <img
              src={character.avatar}
              alt={characterName}
              style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
            />
          ) : (
            <span>{characterInitial}</span>
          )}
          <span className="av-badge">
            <AbebeIcon n="SlidersHorizontal" size={10} />
          </span>
        </button>
      </div>

      {/* 菜单弹出层 */}
      {menuOpen && (
        <>
          <div className="pop-mask" onClick={() => setMenuOpen(false)} />
          <div className="popover" role="menu">
            <div className="pop-title">{characterName}的阿贝贝 · 选项</div>

            <button
              type="button"
              className="pop-item"
              onClick={handleToggleSoundMute}
            >
              <span className="pop-ico">
                <AbebeIcon n={isSoundMuted ? 'VolumeX' : 'Volume2'} size={15} />
              </span>
              <span className="grow">
                <b>{isSoundMuted ? '轻揉触感音效：已静音' : '轻揉触感音效：已开启'}</b>
                <small>
                  {isSoundMuted
                    ? '点击恢复轻碰玩偶时的绒布触感音'
                    : '轻碰玩偶时播放极轻柔的绒布触感音'}
                </small>
              </span>
            </button>

            <div className="pop-sep" />

            {isBorn && (
              <button
                type="button"
                className="pop-item"
                disabled={isRerollingProfile}
                onClick={handleRerollProfile}
              >
                <span className="pop-ico">
                  <AbebeIcon
                    n="RefreshCw"
                    size={15}
                    className={isRerollingProfile ? 'spin' : ''}
                  />
                </span>
                <span className="grow">
                  <b>{isRerollingProfile ? '正在重写档案…' : '重 roll 手账与设定'}</b>
                  <small>仅让 TA 重写档案文字，已锁定模式与小票均保留</small>
                </span>
              </button>
            )}

            {isBorn && (
              <button type="button" className="pop-item" onClick={handleOpenWardrobe}>
                <span className="pop-ico"><AbebeIcon n="Sparkles" size={15} /></span>
                <span className="grow">
                  <b>换一只外观</b>
                  <small>去棉花云玩偶铺挑选昨天做好的成品图</small>
                </span>
              </button>
            )}

            {isBorn && <div className="pop-sep" />}

            <button
              type="button"
              className="pop-item"
              onClick={handleOpenRebirthModal}
            >
              <span className="pop-ico" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
                <AbebeIcon n="RotateCcw" size={15} />
              </span>
              <span className="grow">
                <b>重新制作阿贝贝</b>
                <small>拆开重选碎布与棉花，重新缝制一只新伴生玩偶</small>
              </span>
            </button>
          </div>
        </>
      )}

      {/* 主滚动区 */}
      <div className="abebe-scroll">
        {isLoading ? null : !isBorn ? (
          <BirthCeremony
            key={`birth-${chatId}`}
            characterName={characterName}
            onRequestBirth={handleRequestBirth}
            onCompleteReveal={handleCompleteReveal}
            notify={notify}
          />
        ) : (
          <>
            {/* 接口波动兜底横幅（轻量单行胶囊，节省高度） */}
            {doll.isFallback && (
              <div className="fallback-banner">
                <div className="fb-left">
                  <AbebeIcon n="Sparkles" size={12} />
                  <span>当前为基础手账</span>
                </div>
                <AbebeBtn
                  className="fallback-reroll-btn"
                  disabled={isRerollingProfile}
                  onClick={handleRerollProfile}
                >
                  <AbebeIcon
                    n="RefreshCw"
                    size={11}
                    className={isRerollingProfile ? 'spin' : ''}
                  />
                  <span>{isRerollingProfile ? '重写中…' : '重新生成'}</span>
                </AbebeBtn>
              </div>
            )}

            {/* 双层微浮雕拍立得卡片 */}
            <AbebePolaroidCard
              key={`card-${chatId}-${cardKey}`}
              characterName={characterName}
              doll={doll}
              bondLevel={currentLevel}
              companionDays={companionDays}
              flipped={flipped}
              onFlip={(v) => {
                setFlipped(v);
                buzz(10);
              }}
              onUpdatePhoto={handleUpdatePhoto}
              notify={notify}
              patKey={patKey}
              patMsg={patMsg}
              livingState={livingState}
            />

            {/* 桌面互动区 */}
            <div className="desk-stack">
              <SpoolCard
                doll={doll}
                bondStatus={bondStatus}
                onPat={handlePat}
              />

              <PartsTray doll={doll} />

              <ArchiveFolder
                key={`folder-${chatId}-${cardKey}`}
                characterName={characterName}
                doll={doll}
                level={currentLevel}
                isRerolling={isRerollingProfile}
                onReroll={handleRerollProfile}
              />

              <NowNote
                doll={doll}
                latestLog={logs[0] || null}
                onOpen={handleOpenDiaryDrawer}
              />
            </div>
          </>
        )}
      </div>

      {/* 热敏小票抽屉 */}
      {isBorn && (
        <AbebeAwayLogDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          characterName={characterName}
          dollName={doll.dollName}
          logs={logs}
          isGeneratingLog={isGeneratingLog}
          onGenerateNewLog={handleGenerateNewLog}
          onClearAllLogs={handleClearAllLogs}
          notify={notify}
        />
      )}

      {/* 重新制作阿贝贝 二次确认弹窗 */}
      {showRebirthModal && (
        <div
          className="rebirth-modal-root"
          role="dialog"
          aria-modal="true"
          aria-label="确认重新制作阿贝贝"
        >
          <div
            className="rebirth-modal-backdrop"
            onClick={() => setShowRebirthModal(false)}
          />
          <div className="rebirth-modal-card">
            <div className="rebirth-modal-head">
              <span className="rebirth-modal-icon">
                <AbebeIcon n="RotateCcw" size={17} />
              </span>
              <h4>重新制作一只阿贝贝？</h4>
            </div>
            <p className="rebirth-modal-desc">
              将会拆开当前这只阿贝贝，回到布料台前，由{characterName}重新为你缝制一只全新的伴生玩偶。
            </p>
            <div className="rebirth-modal-tips">
              请注意：当前阿贝贝的拍立得照片、刺绣秘密档案与离开小票记录都会一并清空，回到未生成状态。
            </div>
            <div className="rebirth-modal-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShowRebirthModal(false)}
              >
                保留现在的它
              </button>
              <button
                type="button"
                className="btn-luxe"
                onClick={handleConfirmRebirth}
              >
                <AbebeIcon n="Scissors" size={14} />
                <span>确认重做</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 轻提示 Toast */}
      {toast && (
        <div key={toast.key} className="toast-bar" role="status">
          <AbebeIcon n={toast.icon} size={15} />
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
};

export default AbebePage;

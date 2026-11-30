// src/apps/messages/abebe/AbebePage.jsx
//
// 角色的玩偶阿贝贝 —— 全屏主页面外壳（从 ChatRoom 顶部爪印菜单懒加载打开）。
// 严格对齐 CompanionPage / PixelClosetPage 返回主聊天的防 Bug 机制：
//   - 最外层 .abebe-root 为 fixed inset-0 z-50 全屏容器，白色底色 + 粉色弥散光晕。
//   - 点击左上角返回按钮播放平滑退场动画后调用 onBack()（ChatRoom 在 onBack 中重置 hasScrolledToLatestRef.current = false）。
//   - 右上角角色头像菜单支持：「重 roll 手账档案」（保持已锁定模式不变）与「重播诞生仪式」（二次确认后回到选碎布与塞棉花）。
//   - 若首次诞生时遇网络/API 波动使用了兜底文案（doll.isFallback === true），页面显著展示「重 roll 专属档案」横幅按钮。

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AbebeBtn, AbebeGlobalDefs, AbebeIcon, buzz } from './AbebeArtParts';
import {
  AbebePolaroidCard,
  ArchiveFolder,
  BirthCeremony,
  HangTag,
  LogCard,
  NowNote,
  PartsTray,
  SpoolCard,
} from './AbebePolaroidCard';
import AbebeAwayLogDrawer from './AbebeAwayLogDrawer';
import { ENTRY_META, PAT_LINES } from './abebeConstants';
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
  const [showRebirthModal, setShowRebirthModal] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [cardKey, setCardKey] = useState(0);
  const [patKey, setPatKey] = useState(0);
  const [patMsg, setPatMsg] = useState(null);
  const [toast, setToast] = useState(null);
  const [isRerollingProfile, setIsRerollingProfile] = useState(false);
  const [isGeneratingLog, setIsGeneratingLog] = useState(false);

  const mountedRef = useRef(true);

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
    }, 2600);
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

  // 退回主聊天室
  const handleBack = () => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(() => {
      onBack?.();
    }, 260);
  };

  // 诞生仪式：缝制过程中调用 AI 创建并落库
  const handleRequestBirth = async (selectedFabric) => {
    const res = await generateAndSaveAbebeBirth({
      chatId,
      character,
      fabric: selectedFabric,
      isReroll: false,
    });
    return res;
  };

  // 诞生仪式第三步：点击"收下这张拍立得"进入正式桌面
  const handleCompleteReveal = async () => {
    await reloadAll();
    setCardKey((k) => k + 1);
    notify('阿贝贝来到身边了', 'Heart');
  };

  // 重 roll 手账文案（保持已锁定的模式与选定的布料不变）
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

  // 打开"重播诞生仪式（重新制作一只阿贝贝）"二次确认说明弹窗
  const handleOpenRebirthModal = () => {
    setMenuOpen(false);
    if (!doll) {
      notify('当前已经在诞生仪式中啦', 'Info');
      return;
    }
    buzz(10);
    setShowRebirthModal(true);
  };

  // 在二次确认说明弹窗中点击"确认重新制作"
  const handleConfirmRebirth = async () => {
    setShowRebirthModal(false);
    setFlipped(false);
    setDrawerOpen(false);
    await resetAbebeDollForRebirth(chatId);
    await reloadAll();
    notify('已拆开旧线头，诞生仪式重新开始', 'RotateCcw');
  };

  // 拍立得照片切换或上传
  const handleUpdatePhoto = async (patchFields) => {
    const updated = await updateAbebeDollFields(chatId, patchFields);
    if (updated && mountedRef.current) {
      setDoll(updated);
    }
  };

  // 摸摸它互动（视觉治愈反馈，羁绊由真实聊天消息与相伴天数自然成长）
  const handlePat = () => {
    if (!doll) return;
    setPatKey((k) => k + 1);
    buzz(12);
    if (flipped) setFlipped(false);
    const line = PAT_LINES[Math.floor(Math.random() * PAT_LINES.length)];
    setPatMsg({
      text: `${doll.dollName}${line}`,
      key: Date.now(),
    });
  };

  // 调试等级切换
  const handleSetDebugLevel = async (targetLevel) => {
    if (!doll) return;
    const oldLevel = bondStatus.effectiveLevel;
    const updated = await updateAbebeDollFields(chatId, { debugLevel: targetLevel });
    if (!updated || !mountedRef.current) return;
    setDoll(updated);
    const nextBond = await calculateAbebeBondStatus(chatId, updated);
    if (!mountedRef.current) return;
    setBondStatus(nextBond);

    if (targetLevel != null) {
      if (targetLevel > oldLevel) {
        notify(
          targetLevel === 5
            ? '满级羁绊，金色印章已出现'
            : `解锁新档案：${ENTRY_META[targetLevel - 1]?.title || ''}`,
          targetLevel === 5 ? 'Award' : 'LockOpen',
        );
      } else {
        notify(`已切换到调试等级 Lv.${targetLevel}`, 'Lock');
      }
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

  // 在抽屉里点击"打印一条新记录"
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

  const unreadCount = logs.filter((l) => l.unread).length;
  const isBorn = Boolean(doll);
  const currentLevel = bondStatus.effectiveLevel || 1;

  return (
    <div className={`abebe-root ${leaving ? 'leaving' : ''}`}>
      <AbebeGlobalDefs />

      {/* 左上角悬浮返回聊天按钮 */}
      <AbebeBtn className="fab-back" onClick={handleBack} aria-label="返回聊天" title="返回聊天">
        <AbebeIcon n="ArrowLeft" size={20} />
      </AbebeBtn>

      {/* 右上角角色头像与操作菜单 */}
      <AbebeBtn
        className="fab-avatar"
        style={{ '--c': accentColor }}
        onClick={() => {
          setMenuOpen((m) => !m);
        }}
        aria-label="阿贝贝操作菜单"
        aria-expanded={menuOpen}
      >
        {character?.avatar ? (
          <img src={character.avatar} alt={characterName} />
        ) : (
          <span>{characterInitial}</span>
        )}
        <span className="av-swap">
          <AbebeIcon n="Wrench" size={10} />
        </span>
      </AbebeBtn>

      {menuOpen && (
        <>
          <div
            className="pop-mask"
            onClick={() => {
              setMenuOpen(false);
            }}
          />
          <div className="popover" role="menu">
            <div className="pop-title">{characterName}的阿贝贝 · 选项</div>

            {isBorn && (
              <button
                type="button"
                role="menuitem"
                className="pop-item"
                disabled={isRerollingProfile}
                onClick={handleRerollProfile}
              >
                <span className="pi-icon">
                  <AbebeIcon
                    n="RefreshCw"
                    size={16}
                    className={isRerollingProfile ? 'spin' : ''}
                  />
                </span>
                <span className="grow">
                  <b>{isRerollingProfile ? '正在重写档案…' : '重 roll 手账与设定'}</b>
                  <small>仅让 TA 重写档案文字，已锁定模式与小票均保留</small>
                </span>
              </button>
            )}

            {isBorn && <div className="pop-sep" />}

            <button
              type="button"
              role="menuitem"
              className="pop-item"
              onClick={handleOpenRebirthModal}
            >
              <span className="pi-icon">
                <AbebeIcon n="RotateCcw" size={16} />
              </span>
              <span className="grow">
                <b>重播诞生仪式（重新制作）</b>
                <small>拆开重选碎布与棉花，重新缝制一只新阿贝贝</small>
              </span>
            </button>
          </div>
        </>
      )}

      {/* 主体滚动区 */}
      <div className="abebe-scroll">
        <HangTag
          key={`tag-${chatId}-${isBorn}`}
          characterName={characterName}
          doll={doll}
          bondLevel={currentLevel}
          isBorn={isBorn}
          accentColor={accentColor}
        />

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
            {/* 若当时诞生遇到网络或 API 波动使用了默认兜底模板，显示醒目的重 roll 提示条 */}
            {doll.isFallback && (
              <div className="fallback-banner">
                <span className="fallback-banner-text">
                  缝制时网络或接口有些波动，当前展示的是基础手账，可随时让{characterName}重写一份：
                </span>
                <AbebeBtn
                  className="fallback-reroll-btn"
                  disabled={isRerollingProfile}
                  onClick={handleRerollProfile}
                >
                  <AbebeIcon
                    n="RefreshCw"
                    size={13}
                    className={isRerollingProfile ? 'spin' : ''}
                  />
                  <span>{isRerollingProfile ? '重写中…' : '重 roll'}</span>
                </AbebeBtn>
              </div>
            )}

            <div className="card-zone">
              <AbebePolaroidCard
                key={`card-${chatId}-${cardKey}`}
                characterName={characterName}
                doll={doll}
                bondLevel={currentLevel}
                flipped={flipped}
                onFlip={(v) => {
                  setFlipped(v);
                  buzz(10);
                }}
                onUpdatePhoto={handleUpdatePhoto}
                notify={notify}
                patKey={patKey}
                patMsg={patMsg}
              />
            </div>

            <div className="desk">
              <SpoolCard
                doll={doll}
                bondStatus={bondStatus}
                onPat={handlePat}
                onSetDebugLevel={handleSetDebugLevel}
                notify={notify}
              />

              <div className="desk-row">
                <NowNote doll={doll} latestLog={logs[0] || null} onOpen={handleOpenDiaryDrawer} />
                <LogCard
                  logCount={logs.length}
                  unreadCount={unreadCount}
                  onOpen={handleOpenDiaryDrawer}
                />
              </div>

              <PartsTray doll={doll} />

              <ArchiveFolder
                key={`folder-${chatId}-${cardKey}`}
                characterName={characterName}
                doll={doll}
                level={currentLevel}
                isRerolling={isRerollingProfile}
                onReroll={handleRerollProfile}
              />
            </div>
          </>
        )}
      </div>

      {/* 独处记录小票机滑出抽屉 */}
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

      {/* 重新制作阿贝贝（重播诞生仪式）说明与二次确认弹窗 */}
      {showRebirthModal && (
        <div
          className="rebirth-modal-root"
          role="dialog"
          aria-modal="true"
          aria-label="重新制作阿贝贝确认"
        >
          <div
            className="rebirth-modal-backdrop"
            onClick={() => setShowRebirthModal(false)}
          />
          <div className="rebirth-modal-card">
            <div className="rebirth-modal-head">
              <span className="rebirth-modal-icon">
                <AbebeIcon n="TriangleAlert" size={20} />
              </span>
              <h4>重新制作一只阿贝贝？</h4>
            </div>
            <p className="rebirth-modal-desc">
              重播诞生仪式将会拆开当前这只「{doll?.dollName || '阿贝贝'}」，回到挑选碎布与塞棉花的第一步，由
              {characterName}重新亲手缝制一只全新的阿贝贝。
            </p>
            <div className="rebirth-modal-tips">
              <b>请注意：</b>
              <br />
              1. 当前这只阿贝贝的<b>拍立得照片、手账档案与独处小票记录都会被清空</b>，操作后不可恢复。
              <br />
              2. 如果你只是觉得刚才网络波动想让 TA 重写一遍手账文字，请点取消并选择菜单里的「<b>重 roll 手账与设定</b>」。
            </div>
            <div className="rebirth-modal-actions">
              <AbebeBtn
                className="rebirth-btn-cancel"
                onClick={() => setShowRebirthModal(false)}
              >
                取消，保留它
              </AbebeBtn>
              <AbebeBtn
                className="rebirth-btn-confirm"
                onClick={handleConfirmRebirth}
              >
                <AbebeIcon n="RotateCcw" size={15} />
                <span>确认重新制作</span>
              </AbebeBtn>
            </div>
          </div>
        </div>
      )}

      {/* 顶部轻提示 Toast */}
      {toast && (
        <div key={toast.key} className="toast" role="status">
          <AbebeIcon n={toast.icon} size={16} />
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
};

export default AbebePage;

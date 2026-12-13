// src/apps/fiction/NovelPlayRoom.jsx
//
// 小说式互动文游的独立游玩容器。
// 选择式页面保留自己的「Your move」与数值交互；这里的推进只有「继续」
// 和一条对后续剧情的软性指导，避免在 FictionPlayRoom 里继续堆模式判断。

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ChevronUp, Images, ListTree,
  NotebookText, RotateCcw, Settings2, Share2,
} from 'lucide-react';

import {
  getPathToNode, getSave, listChildren, listLeafVersions, setCurrentNode,
} from './fictionService';
import {
  FICTION_ERROR, generateNext, generateOpening, rerollNode,
} from './fictionAiService';
import { ACTION_TYPES } from './fictionPromptAssembler';
import FictionSegmentBody from './FictionSegmentBody';
import FictionSegmentFigures from './FictionSegmentFigures';
import FictionReadingPanel from './FictionReadingPanel';
import FictionReadingFx from './FictionReadingFx';
import FictionReadingBg from './FictionReadingBg';
import FictionImageGallery from './FictionImageGallery.jsx';
import FictionImageViewer from './FictionImageViewer';
import FictionStoryline from './FictionStoryline';
import FictionSummaryOverview from './FictionSummaryOverview';
import FictionStateMemoryOverview from './FictionStateMemoryOverview';
import FictionShareSheet from './share/FictionShareSheet';
import FictionReveal from './FictionReveal';
import FictionTextEditor from './FictionTextEditor';
import { deleteLeafVersion } from './fictionSaveOps';
import useFictionReadingPrefs from './useFictionReadingPrefs';
import useFictionBackground from './useFictionBackground';
import useFictionLazyImages from './useFictionLazyImages';
import { deleteImage, retryImage } from './fictionImageService';
import { findPendingSummaryBatch } from './fictionPromptAssembler';
import './novelPlay.css';
import './fictionReading.css';

const GUIDE_MAX = 300;

const GeneratingDots = () => (
  <span className="fic-n-dots" aria-hidden="true"><span>.</span><span>.</span><span>.</span></span>
);

const NovelPlayRoom = ({ saveId, sessionStartNodeId = null, onExit, onEditSettings }) => {
  const [save, setSave] = useState(null);
  const [path, setPath] = useState([]);
  const [guide, setGuide] = useState('');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [versions, setVersions] = useState([]);
  const [storylineOpen, setStorylineOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [stateMemoryOpen, setStateMemoryOpen] = useState(false);
  const [readingOpen, setReadingOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [viewerId, setViewerId] = useState(null);
  const [shareOpen, setShareOpen] = useState(null);
  const [sheetCollapsed, setSheetCollapsed] = useState(false);
  const [reveal, setReveal] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleteVersionOpen, setDeleteVersionOpen] = useState(false);
  const [versionBusy, setVersionBusy] = useState(false);
  const [lastRoundNodeId, setLastRoundNodeId] = useState(null);
  const [summaryPending, setSummaryPending] = useState(false);

  const { prefs: readingPrefs, update: updateReading } = useFictionReadingPrefs();
  const fictionBg = useFictionBackground(saveId);
  const { imagesByNode, imagesById, ensureUrl, releaseUrl, pinUrl, unpinUrl } = useFictionLazyImages(saveId, path);
  const abortRef = useRef(null);
  const busyRef = useRef(null);
  const mountedRef = useRef(true);
  const scrollRef = useRef(null);
  const sectionRefs = useRef(new Map());
  const scrolledOnceRef = useRef(false);
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  useEffect(() => {
    setSheetCollapsed(false);
  }, [path.length]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const found = await getSave(saveId);
        if (!found || found.isDraft || found.mode !== 'novel') {
          onExitRef.current?.({ message: '这份存档现在不能以小说式游玩' });
          return;
        }
        const nodes = found.currentNodeId ? await getPathToNode(found.currentNodeId) : [];
        if (!alive) return;
        setSave(found);
        setPath(nodes);
      } catch (loadError) {
        console.warn('[Fiction] 读取小说式存档失败：', loadError);
        if (alive) onExitRef.current?.({ message: '读取存档失败，请再试一次' });
      }
    })();
    return () => { alive = false; };
  }, [saveId]);

  const current = path[path.length - 1] || null;
  const isLeaf = current ? versions.some((item) => item.id === current.id) : false;
  const versionIndex = current ? versions.findIndex((item) => item.id === current.id) : -1;
  const showPager = isLeaf && versionIndex >= 0 && versions.length > 1;
  const generating = busy === 'opening' || busy === 'next' || busy === 'regen';

  const syncCurrentNode = (nodeId) => {
    setSave((previous) => (previous ? { ...previous, currentNodeId: nodeId } : previous));
  };

  useEffect(() => {
    if (!current) {
      setVersions([]);
      setSummaryPending(false);
      return undefined;
    }
    let alive = true;
    (async () => {
      try {
        const [children, leafVersions] = await Promise.all([
          listChildren(saveId, current.id),
          listLeafVersions(current),
        ]);
        if (!alive) return;
        // children 存在时当前版本不是叶节点，不能重 roll；版本分页仍保留在叶节点场景。
        setVersions(children.length === 0 ? leafVersions : []);
        setSummaryPending(findPendingSummaryBatch(path));
      } catch (loadError) {
        console.warn('[Fiction] 读取小说式版本失败：', loadError);
      }
    })();
    return () => { alive = false; };
  }, [saveId, current?.id, path]);

  useEffect(() => {
    if (!current) return;
    const section = sectionRefs.current.get(current.id);
    const box = scrollRef.current;
    if (!section || !box) return;
    if (scrolledOnceRef.current && !readingPrefs.autoScroll) return;
    box.scrollTo({ top: Math.max(0, section.offsetTop - 12), behavior: scrolledOnceRef.current ? 'smooth' : 'auto' });
    scrolledOnceRef.current = true;
  }, [current?.id, current?.text, readingPrefs.autoScroll]);

  const execute = async (kind, task, onDone, retry) => {
    if (busyRef.current) return;
    const controller = new AbortController();
    busyRef.current = kind;
    abortRef.current = controller;
    setBusy(kind);
    setError(null);
    try {
      const result = await task(controller.signal);
      if (mountedRef.current && !controller.signal.aborted) onDone(result.node);
    } catch (taskError) {
      if (taskError?.code !== FICTION_ERROR.ABORTED && mountedRef.current) {
        setError({ message: taskError?.message || '生成失败，请再试一次。', retry });
      }
    } finally {
      busyRef.current = null;
      abortRef.current = null;
      if (mountedRef.current) setBusy(null);
    }
  };

  const startOpening = () => execute(
    'opening',
    (signal) => generateOpening(saveId, { signal }),
    (node) => { setPath([node]); syncCurrentNode(node.id); setLastRoundNodeId(node.id); },
    startOpening,
  );

  const continueStory = () => {
    if (!current || !isLeaf) return;
    const parentId = current.id;
    execute(
      'next',
      (signal) => generateNext(saveId, parentId, { type: ACTION_TYPES.CONTINUE }, { signal }),
      (node) => { setPath((previous) => [...previous, node]); syncCurrentNode(node.id); setLastRoundNodeId(node.id); },
      continueStory,
    );
  };

  const sendGuide = () => {
    const text = guide.trim();
    if (!current || !isLeaf || !text) return;
    const parentId = current.id;
    execute(
      'next',
      (signal) => generateNext(saveId, parentId, { type: ACTION_TYPES.GUIDE, text }, { signal }),
      (node) => { setPath((previous) => [...previous, node]); syncCurrentNode(node.id); setGuide(''); setLastRoundNodeId(node.id); },
      sendGuide,
    );
  };

  const reroll = () => {
    if (!current || !isLeaf) return;
    const targetId = current.id;
    execute(
      'regen',
      (signal) => rerollNode(saveId, targetId, { signal }),
      (node) => { setPath((previous) => [...previous.slice(0, -1), node]); syncCurrentNode(node.id); setLastRoundNodeId(node.id); },
      reroll,
    );
  };

  const switchVersion = async (step) => {
    if (busyRef.current || !current || !showPager) return;
    const target = versions[versionIndex + step];
    if (!target) return;
    try {
      await setCurrentNode(saveId, target.id);
      setPath((previous) => [...previous.slice(0, -1), target]);
      syncCurrentNode(target.id);
      setError(null);
    } catch (switchError) {
      setError({ message: switchError?.message || '切换版本失败，请再试一次。', retry: null });
    }
  };

  const deleteVersion = async () => {
    if (!current || versionBusy) return;
    setVersionBusy(true);
    try {
      const next = await deleteLeafVersion(saveId, current.id);
      setPath((previous) => [...previous.slice(0, -1), next]);
      syncCurrentNode(next.id);
      setDeleteVersionOpen(false);
    } catch (deleteError) {
      setError({ message: deleteError?.message || '删除版本失败，请再试一次。', retry: null });
    } finally {
      setVersionBusy(false);
    }
  };

  const jumpTo = async (nodeId) => {
    if (busyRef.current) return;
    try {
      const nextPath = await getPathToNode(nodeId);
      await setCurrentNode(saveId, nodeId);
      setPath(nextPath);
      setVersions([]);
      syncCurrentNode(nodeId);
      setStorylineOpen(false);
      setError(null);
    } catch (jumpError) {
      setError({ message: jumpError?.message || '跳转故事线失败，请再试一次。', retry: null });
    }
  };

  const handleBack = () => {
    abortRef.current?.abort();
    onExitRef.current?.();
  };

  const renderSegments = () => path.map((node, index) => (
    <section
      key={node.id}
      ref={(element) => { if (element) sectionRefs.current.set(node.id, element); else sectionRefs.current.delete(node.id); }}
      className={`fic-n-seg ${node.id === current?.id && busy === 'regen' ? 'is-dim' : ''}`}
    >
      <div className="fic-n-seg-head">
        <span className="fic-n-seg-no">第 {index + 1} 节</span>
        <span className="fic-n-seg-line" />
      </div>
      <FictionSegmentBody text={node.text} highlightQuotes={readingPrefs.highlightQuotes} />
      <FictionSegmentFigures
        images={imagesByNode.get(node.id)}
        onNeedUrl={ensureUrl}
        onRelease={releaseUrl}
        onOpen={async (image) => { await ensureUrl(image.id); setViewerId(image.id); }}
        onRetry={(image) => retryImage(image.id)}
        onDelete={(image) => deleteImage(image.id)}
      />
      <button type="button" className="fic-btn-reset fic-n-edit" onClick={() => setEditing({ nodeId: node.id, number: index + 1 })}>编辑这一节</button>
    </section>
  ));

  return (
    <div className={`fic-col fic-p-col fic-n-col ${sheetCollapsed && current ? 'is-dock-collapsed' : ''}`}>
      <FictionReadingBg background={fictionBg.background} />
      <FictionReadingFx themeId={readingPrefs.themeId} motion={readingPrefs.motion} />
      <button type="button" className="fic-btn-reset fic-round-btn fic-back" aria-label="返回书架" onClick={handleBack}>
        <ArrowLeft size={18} strokeWidth={1.6} aria-hidden="true" />
      </button>
      {save && (
        <>
          <button type="button" className="fic-btn-reset fic-round-btn fic-n-gallery" aria-label="本存档的图片" onClick={() => setGalleryOpen(true)}>
            <Images size={18} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button type="button" className="fic-btn-reset fic-round-btn fic-n-settings" aria-label="编辑设定" disabled={Boolean(busy)} onClick={() => onEditSettings?.(saveId)}>
            <Settings2 size={18} strokeWidth={1.6} aria-hidden="true" />
          </button>
          {current && <button type="button" className="fic-btn-reset fic-round-btn fic-n-story" aria-label="故事线" onClick={() => setStorylineOpen(true)}><ListTree size={18} strokeWidth={1.6} aria-hidden="true" /></button>}
          {current && <button type="button" className="fic-btn-reset fic-round-btn fic-n-summary" aria-label="总结" onClick={() => setSummaryOpen(true)}><NotebookText size={18} strokeWidth={1.6} aria-hidden="true" />{summaryPending && <span className="fic-n-dot" />}</button>}
          {current && <button type="button" className="fic-btn-reset fic-round-btn fic-n-state" aria-label="状态记" onClick={() => setStateMemoryOpen(true)}><ListTree size={18} strokeWidth={1.6} aria-hidden="true" /></button>}
        </>
      )}
      <div className="fic-p-top fic-n-top">
        <div className="fic-p-title">{save?.title || '互动文游'}</div>
        <div className="fic-p-sub">小说式 <button type="button" className="fic-btn-reset fic-p-read-chip" aria-label="阅读设置" onClick={() => setReadingOpen(true)}>Aa</button>{current?.id === lastRoundNodeId && <button type="button" className="fic-btn-reset fic-p-share-chip" onClick={() => setShareOpen({ scope: 'round', exitAfterSend: false })}><Share2 size={13} strokeWidth={1.7} aria-hidden="true" /> 分享本节</button>}</div>
      </div>
      <div className="fic-p-scroll fic-n-scroll" ref={scrollRef}>
        {!current && save && <div className="fic-n-intro"><div className="fic-p-eyebrow">Prologue</div><h2>{save.title}</h2><p>{save.background}</p><span className="fic-tag">每节不少于 {save.wordMin} 字</span></div>}
        {renderSegments()}
        {generating && <section className="fic-n-seg is-pending"><div className="fic-n-seg-head"><span className="fic-n-seg-no">第 {path.length + 1} 节</span><span className="fic-n-seg-line" /></div><p className="fic-p-pending-text">正在续写这一节<GeneratingDots /></p></section>}
        {error && <div className="fic-p-error" role="alert"><p>{error.message}</p>{error.retry && <button type="button" className="fic-btn-reset fic-sheet-btn" onClick={error.retry}>重试</button>}</div>}
      </div>
      <div className={`fic-p-dock fic-n-dock ${sheetCollapsed && current ? 'is-collapsed' : ''}`}>
        <div className="fic-p-dock-inner">
          {!current ? (
            <div className="fic-n-start"><button type="button" className="fic-btn-reset fic-p-start" disabled={Boolean(busy)} onClick={startOpening}>{busy === 'opening' ? <>正在生成第 1 节<GeneratingDots /></> : '开始故事'}</button>{busy === 'opening' && <button type="button" className="fic-btn-reset fic-p-link" onClick={() => abortRef.current?.abort()}>取消</button>}</div>
          ) : (
          <div className="fic-n-actions">
            <button type="button" className="fic-btn-reset fic-p-grab-btn" aria-label="收起操作栏" onClick={() => setSheetCollapsed(true)}><span className="fic-p-sheet-grab" /></button>
            <div className="fic-n-version-row">{showPager && <><button type="button" className="fic-btn-reset fic-pager-btn" disabled={Boolean(busy) || versionIndex <= 0} onClick={() => switchVersion(-1)}><ChevronLeft size={16} /></button><span>{versionIndex + 1} / {versions.length}</span><button type="button" className="fic-btn-reset fic-pager-btn" disabled={Boolean(busy) || versionIndex >= versions.length - 1} onClick={() => switchVersion(1)}><ChevronRight size={16} /></button><button type="button" className="fic-btn-reset fic-pager-btn" aria-label="删除当前版本" disabled={Boolean(busy) || versionBusy} onClick={() => setDeleteVersionOpen(true)}>删</button></>}<button type="button" className="fic-btn-reset fic-pager-btn" aria-label="重新生成这一节" disabled={Boolean(busy) || !isLeaf} onClick={reroll}><RotateCcw size={17} /></button></div>
            <button type="button" className="fic-btn-reset fic-n-continue" disabled={Boolean(busy) || !isLeaf} onClick={continueStory}>{busy === 'next' ? <>正在续写<GeneratingDots /></> : '继续'}</button>
            <div className="fic-n-guide"><input value={guide} maxLength={GUIDE_MAX} disabled={Boolean(busy) || !isLeaf} placeholder="告诉故事接下来可以往哪个方向走……" aria-label="剧情指导" enterKeyHint="send" onChange={(event) => setGuide(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') sendGuide(); }} /><button type="button" className="fic-btn-reset fic-p-send" aria-label="发送剧情指导" disabled={Boolean(busy) || !isLeaf || !guide.trim()} onClick={sendGuide}><ArrowRight size={20} /></button></div>
            {generating && <button type="button" className="fic-btn-reset fic-p-link" onClick={() => abortRef.current?.abort()}>取消生成</button>}
          </div>
          )}
        </div>
        {current && (
          <button type="button" className="fic-btn-reset fic-p-capsule" aria-label="展开操作栏" tabIndex={sheetCollapsed ? 0 : -1} onClick={() => setSheetCollapsed(false)}>
            <span className="fic-p-capsule-name">继续</span>
            <span className="fic-p-capsule-dot" aria-hidden="true" />
            <span>{isLeaf ? '展开操作' : '查看分支'}</span>
            <ChevronUp size={14} strokeWidth={1.8} aria-hidden="true" />
          </button>
        )}
      </div>

      {galleryOpen && save && <FictionImageGallery save={save} onClose={() => setGalleryOpen(false)} />}
      {viewerId !== null && imagesById.get(viewerId) && <FictionImageViewer image={imagesById.get(viewerId)} onClose={() => setViewerId(null)} onDelete={async (image) => { await deleteImage(image.id); setViewerId(null); }} />}
      {readingOpen && <FictionReadingPanel prefs={readingPrefs} onChange={updateReading} bgControls={fictionBg} onClose={() => setReadingOpen(false)} />}
      {storylineOpen && save && current && <FictionStoryline save={save} currentNodeId={current.id} onClose={() => setStorylineOpen(false)} onJump={jumpTo} onReveal={setReveal} />}
      {reveal && save && <FictionReveal save={save} nodeId={reveal.nodeId} chosenChildId={reveal.chosenChildId} number={reveal.number} busy={busy} onClose={() => setReveal(null)} onReturn={() => setReveal(null)} onBranch={jumpTo} />}
      {summaryOpen && save && <FictionSummaryOverview save={save} onClose={() => setSummaryOpen(false)} />}
      {stateMemoryOpen && save && <FictionStateMemoryOverview save={save} onClose={() => setStateMemoryOpen(false)} />}
      {shareOpen && save && <FictionShareSheet saveId={saveId} scope={shareOpen.scope} sessionStartNodeId={sessionStartNodeId} roundNodeId={lastRoundNodeId} exitAfterSend={shareOpen.exitAfterSend} onClose={() => setShareOpen(null)} onLeave={() => onExitRef.current?.()} onSent={() => setShareOpen(null)} />}
      {deleteVersionOpen && current && <><button type="button" className="fic-btn-reset fic-mask" aria-label="关闭" onClick={() => !versionBusy && setDeleteVersionOpen(false)} /><div className="fic-sheet" role="dialog" aria-label="删除这个版本"><div className="fic-sheet-grab" /><div className="fic-sheet-name">删除这个版本？</div><p className="fic-sheet-warn">当前节正文会被删掉，删除后无法恢复。其他版本不受影响。</p><div className="fic-sheet-actions"><button type="button" className="fic-btn-reset fic-sheet-btn is-danger-solid" disabled={versionBusy} onClick={deleteVersion}>{versionBusy ? '正在删除' : '确认删除'}</button><button type="button" className="fic-btn-reset fic-sheet-btn" disabled={versionBusy} onClick={() => setDeleteVersionOpen(false)}>取消</button></div></div></>}
      {editing && save && (() => { const target = path.find((item) => item.id === editing.nodeId); return target ? <FictionTextEditor node={target} number={editing.number} onClose={() => setEditing(null)} onSaved={(updatedNode) => { setPath((previous) => previous.map((item) => (item.id === updatedNode.id ? updatedNode : item))); setEditing(null); }} /> : null; })()}
    </div>
  );
};

export default NovelPlayRoom;

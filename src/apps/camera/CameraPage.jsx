// src/apps/camera/CameraPage.jsx
//
// 次元合影相机主页面外壳（切片 C）：
//   - 三屏流转：相机取景屏（cam） <-> 红光暗房显影屏（dev） <-> 多图层贴纸编辑屏（edit）
//   - 默认相册选图待机态 + 按需开启实时镜头，避免一进页面就弹权限弹窗
//   - 快门轻量模式开关：「先冲底片再贴纸」vs「快门自动看图生成」
//   - 完备的卸载守护、请求序号防竞态、图层防抖冲刷与按归属 characterId 隔离重画

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Clapperboard,
  ImagePlus,
  RefreshCcw,
  Sparkles,
  Square,
  Timer,
  User,
  VideoOff,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import db from '../../db';
import {
  generateCameraPhotoMessage,
  generateCharacterSticker,
  generateVisionLinkedSticker,
} from './cameraAiService';
import { CAMERA_DEFAULT_RATIO, getFilmById } from './cameraConstants';
import { CAMERA_DEFAULT_FRAME_ID, getFrameById } from './cameraCreativeConstants';
import CameraEditorScreen from './CameraEditorScreen';
import CameraFrameSheet from './CameraFrameSheet';
import {
  composeFinalPhoto,
  formatDateStamp,
  getFilmPreviewStyle,
  renderFilmPhoto,
  renderStickerStyle,
} from './cameraImageEngine';
import {
  CharacterSelectSheet,
  ChatTargetSheet,
  ExportPrintSheet,
  FilmCanisterIcon,
  FilmSelectSheet,
  GallerySheet,
  QuickPresetSheet,
  StickerLibrarySheet,
} from './CameraSheets';
import {
  listChatsForCharacter,
  sendCameraExportToChat,
} from './cameraChatShareService';
import {
  cameraSfx,
  isCameraSoundEnabled,
  setCameraSoundEnabled,
} from './cameraSound';
import {
  CameraDirectorPanel,
  CameraDirectorSheet,
} from './director/CameraDirectorSheet';
import CameraDirectorReview from './director/CameraDirectorReview';
import {
  DIRECTOR_STATUS,
  normalizeDirectorSettings,
} from './director/cameraDirectorConstants';
import {
  advanceDirectorSession,
  createDirectorSession,
  getDirectorCaptureBlockReason,
  getDirectorEvaluation,
  getNextDirectorIntent,
} from './director/cameraDirectorEngine';
import {
  deleteCameraPhoto,
  deleteCameraSticker,
  getCameraPhotoFiles,
  getCameraStickerBlob,
  listCameraPhotos,
  listCameraStickers,
  saveCameraPhoto,
  saveCameraPhotoMessage,
  saveCameraPhotoExport,
  toggleCameraStickerFavorite,
  updateCameraPhotoFilm,
  updateCameraPhotoFrame,
  updateCameraPhotoStickers,
} from './cameraStorageService';
import './camera.css';

const pad2 = (n) => String(n).padStart(2, '0');
const sleep = (ms) => new Promise((r) => window.setTimeout(r, ms));
const randSeed = () => (Math.random() * 4294967295) >>> 0;
const makeUid = () => `stk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const getNextPhotoNo = (photoList) => {
  const maxNo = photoList.reduce((max, photo) => {
    const value = Number(photo?.no);
    return Number.isFinite(value) && value > max ? Math.round(value) : max;
  }, 0);
  return maxNo + 1;
};

const DEV_STEP_LABELS = [
  '冲洗胶片底片',
  '识图构思角色互动',
  '绘制 Q 版透明贴纸',
  '自动去背，裁出白边',
];

const DEV_STAGE_PROGRESS = {
  film: { step: 0, progress: 0.22 },
  analyzing: { step: 1, progress: 0.45 },
  generating: { step: 2, progress: 0.72 },
  removing_bg: { step: 3, progress: 0.92 },
  done: { step: 4, progress: 1 },
};

const serializeLayersForDb = (layers) =>
  layers.map((item) => ({
    uid: item.uid,
    stickerId: item.stickerId,
    characterId: item.characterId,
    characterName: item.characterName,
    actionLabel: item.actionLabel,
    prompt: item.prompt,
    thumbnail: item.thumbnail,
    x: item.x,
    y: item.y,
    s: item.s,
    r: item.r,
    flipX: Boolean(item.flipX),
    style: item.style || 'die',
    whiteBorder: item.whiteBorder !== false,
    seed: item.seed || 1024,
  }));

const CameraPage = ({ onBack, onSendExportToChat = null }) => {
  // 屏幕与抽屉状态
  const [screen, setScreen] = useState('cam'); // 'cam' | 'dev' | 'edit'
  const [openSheet, setOpenSheet] = useState(null);
  const [autoExpandCharId, setAutoExpandCharId] = useState(null);
  const [toastText, setToastText] = useState('');

  // 相机硬件状态
  const [film, setFilm] = useState(() => {
    try {
      const savedId = localStorage.getItem('wiu_camera_film_id');
      return getFilmById(savedId);
    } catch {
      return getFilmById('w200');
    }
  });
  const [framesLeft, setFramesLeft] = useState(() => film.frames);
  const [flashOn, setFlashOn] = useState(false);
  const [timerSec, setTimerSec] = useState(0);
  const [ratio, setRatio] = useState(CAMERA_DEFAULT_RATIO);
  const [showDate, setShowDate] = useState(true);
  const [soundOn, setSoundOn] = useState(() => isCameraSoundEnabled());
  const [autoVisionOnShoot, setAutoVisionOnShoot] = useState(false);
  const [includeArtistTags, setIncludeArtistTags] = useState(false);

  // 取景器媒体
  const [importedPhotoUrl, setImportedPhotoUrl] = useState('');
  const [liveCameraOn, setLiveCameraOn] = useState(false);
  const [facingMode, setFacingMode] = useState('environment');
  const [countdownNum, setCountdownNum] = useState(0);
  const [isShooting, setIsShooting] = useState(false);
  const [irisSnapKey, setIrisSnapKey] = useState(0);
  const [flashGoKey, setFlashGoKey] = useState(0);
  const [sprocketAdvKey, setSprocketAdvKey] = useState(0);
  const [finderSize, setFinderSize] = useState({ width: 260, height: 346 });

  // 角色、贴纸库、相册数据
  const [characters, setCharacters] = useState([]);
  const [selectedCharId, setSelectedCharId] = useState(null);
  const [stickers, setStickers] = useState([]);
  const [photos, setPhotos] = useState([]);

  // 暗房显影任务（支持后台显影）
  const [devJob, setDevJob] = useState(null);
  const [unseenReadyCount, setUnseenReadyCount] = useState(0);

  // 编辑台状态
  const [activePhoto, setActivePhoto] = useState(null);
  const [activePhotoUrl, setActivePhotoUrl] = useState('');
  const [activeOriginalPhotoUrl, setActiveOriginalPhotoUrl] = useState('');
  const [filmIntensity, setFilmIntensity] = useState(1);
  const [frameId, setFrameId] = useState(CAMERA_DEFAULT_FRAME_ID);
  const [isFilmRendering, setIsFilmRendering] = useState(false);
  const [editorLayers, setEditorLayers] = useState([]);
  const [activeStyle, setActiveStyle] = useState('die');
  const [isGeneratingSticker, setIsGeneratingSticker] = useState(false);
  const [regenLayerId, setRegenLayerId] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportPayload, setExportPayload] = useState(null);
  const [isGeneratingMessage, setIsGeneratingMessage] = useState(false);
  const [isSendingToChat, setIsSendingToChat] = useState(false);
  const [chatPickerState, setChatPickerState] = useState(null);

  // 角色导演模式状态：设置和评价属于相机页面，会话细节交给 director 引擎。
  const [directorSettings, setDirectorSettings] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('wiu_camera_director_settings') || '{}');
      return normalizeDirectorSettings(saved);
    } catch {
      return normalizeDirectorSettings();
    }
  });
  const [directorStatus, setDirectorStatus] = useState(DIRECTOR_STATUS.IDLE);
  const [directorLine, setDirectorLine] = useState('');
  const [directorShotCount, setDirectorShotCount] = useState(0);
  const [directorReview, setDirectorReview] = useState(null);

  // Refs（用于防止卸载后 setState、异步闭包过期与多请求竞态）
  const mountedRef = useRef(true);
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cameraReqIdRef = useRef(0);
  const shootSessionRef = useRef(0);
  const openPhotoSeqRef = useRef(0);
  const finderAreaRef = useRef(null);
  const toastTimerRef = useRef(null);
  const saveLayersTimerRef = useRef(null);
  const pendingSaveRef = useRef(null);
  const directorTimerRef = useRef(null);
  const directorSessionRef = useRef(0);
  const directorSessionDataRef = useRef(null);
  const directorCaptureRef = useRef(null);
  const directorSettingsRef = useRef(directorSettings);
  const directorStatusRef = useRef(directorStatus);
  const directorShotCountRef = useRef(directorShotCount);

  const screenRef = useRef(screen);
  screenRef.current = screen;
  const filmRef = useRef(film);
  filmRef.current = film;
  const devJobRef = useRef(devJob);
  devJobRef.current = devJob;
  const liveCameraRef = useRef(liveCameraOn);
  liveCameraRef.current = liveCameraOn;
  directorSettingsRef.current = directorSettings;
  directorStatusRef.current = directorStatus;
  directorShotCountRef.current = directorShotCount;
  const importedUrlRef = useRef('');
  const activePhotoUrlRef = useRef('');
  const activeOriginalPhotoUrlRef = useRef('');
  const activePhotoIdRef = useRef(null);
  const activePhotoRef = useRef(null);
  const filmRenderSeqRef = useRef(0);
  const frameUpdateBusyRef = useRef(false);
  activePhotoIdRef.current = activePhoto?.id ?? null;
  activePhotoRef.current = activePhoto;
  const editorLayersRef = useRef(editorLayers);
  editorLayersRef.current = editorLayers;

  const currentChar = useMemo(
    () => characters.find((c) => String(c.id) === String(selectedCharId)) || null,
    [characters, selectedCharId]
  );

  const showToast = useCallback((msg) => {
    if (!mountedRef.current) return;
    setToastText(String(msg || ''));
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setToastText('');
    }, 2600);
  }, []);

  // 立即把挂起的防抖图层变更落库，避免返回/切换底片/卸载丢改动
  const flushPendingLayerSave = useCallback(async () => {
    if (saveLayersTimerRef.current) {
      window.clearTimeout(saveLayersTimerRef.current);
      saveLayersTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;
    try {
      await updateCameraPhotoStickers(pending.photoId, pending.serialized);
      if (mountedRef.current) {
        setPhotos((prev) =>
          prev.map((p) =>
            p.id === pending.photoId
              ? { ...p, stickers: pending.serialized, backMessage: null, exported: false, exportedThumbnail: '' }
              : p
          )
        );
        const nextActivePhoto =
          activePhotoRef.current && activePhotoRef.current.id === pending.photoId
            ? { ...activePhotoRef.current, stickers: pending.serialized, backMessage: null, exported: false, exportedThumbnail: '' }
            : activePhotoRef.current;
        activePhotoRef.current = nextActivePhoto;
        setActivePhoto(nextActivePhoto);
      }
    } catch (error) {
      console.warn('[CameraPage] 刷新保存贴纸布局失败：', error);
    }
  }, []);

  const stopLiveCamera = useCallback(() => {
    cameraReqIdRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (mountedRef.current) {
      setLiveCameraOn(false);
    }
  }, []);

  const startLiveCamera = useCallback(
    async (targetFacing = facingMode) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        showToast('当前环境不支持调用实时摄像头，可以直接从相册选图');
        return;
      }
      stopLiveCamera();
      const reqId = ++cameraReqIdRef.current;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: targetFacing },
          audio: false,
        });
        if (!mountedRef.current || reqId !== cameraReqIdRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        setLiveCameraOn(true);
      } catch {
        if (!mountedRef.current || reqId !== cameraReqIdRef.current) return;
        showToast('未能开启摄像头，请检查权限或直接从相册选图');
        setLiveCameraOn(false);
      }
    },
    [facingMode, showToast, stopLiveCamera]
  );

  const clearDirectorTimer = useCallback(() => {
    if (directorTimerRef.current) {
      window.clearTimeout(directorTimerRef.current);
      directorTimerRef.current = null;
    }
  }, []);

  const exitDirectorMode = useCallback(
    ({ silent = false } = {}) => {
      directorSessionRef.current += 1;
      directorSessionDataRef.current = null;
      directorCaptureRef.current = null;
      clearDirectorTimer();
      shootSessionRef.current += 1;
      if (!mountedRef.current) return;
      directorStatusRef.current = DIRECTOR_STATUS.IDLE;
      setDirectorStatus(DIRECTOR_STATUS.IDLE);
      setDirectorLine('');
      setDirectorShotCount(0);
      setDirectorReview(null);
      if (!silent) showToast('已退出角色导演模式');
    },
    [clearDirectorTimer, showToast]
  );

  const completeDirectorCapture = useCallback((photo) => {
    const pending = directorCaptureRef.current;
    const session = directorSessionDataRef.current;
    if (
      !pending ||
      !session ||
      pending.photoId !== photo?.id ||
      pending.sessionId !== directorSessionRef.current
    ) {
      return;
    }

    directorCaptureRef.current = null;
    const evaluation = getDirectorEvaluation({ session, photoNo: photo.no });
    if (!mountedRef.current) return;
    setDirectorReview({ photo, evaluation });
    setDirectorLine(evaluation.line);
    directorStatusRef.current = DIRECTOR_STATUS.REVIEW;
    setDirectorStatus(DIRECTOR_STATUS.REVIEW);
  }, []);

  const commitDirectorShot = useCallback(() => {
    const session = directorSessionDataRef.current;
    if (!mountedRef.current || !session || session.sessionId !== directorSessionRef.current) {
      return;
    }

    const committedSession = advanceDirectorSession(session, DIRECTOR_STATUS.PROCESSING);
    directorSessionDataRef.current = committedSession;
    directorShotCountRef.current = committedSession.shotCount;
    setDirectorShotCount(committedSession.shotCount);
  }, []);

  // 当 <video> 真实挂载后可靠绑定摄像头视频流，避免 rAF 竞态黑屏
  useEffect(() => {
    if (!liveCameraOn || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    videoRef.current.play().catch(() => {});
  }, [liveCameraOn]);

  const refreshStorage = useCallback(async () => {
    const [charList, stickerList, photoList] = await Promise.all([
      db.characters.toArray(),
      listCameraStickers(),
      listCameraPhotos(),
    ]);
    if (!mountedRef.current) return;
    setCharacters(charList);
    setStickers(stickerList);
    setPhotos(photoList);
    setSelectedCharId((prev) => {
      if (prev && charList.some((c) => String(c.id) === String(prev))) return prev;
      return charList[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refreshStorage();
    return () => {
      mountedRef.current = false;
      shootSessionRef.current += 1;
      openPhotoSeqRef.current += 1;
      filmRenderSeqRef.current += 1;
      clearDirectorTimer();
      directorSessionRef.current += 1;
      directorCaptureRef.current = null;
      stopLiveCamera();
      void flushPendingLayerSave();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (activePhotoUrlRef.current && activePhotoUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(activePhotoUrlRef.current);
        activePhotoUrlRef.current = '';
      }
      if (
        activeOriginalPhotoUrlRef.current &&
        activeOriginalPhotoUrlRef.current.startsWith('blob:') &&
        activeOriginalPhotoUrlRef.current !== activePhotoUrlRef.current
      ) {
        URL.revokeObjectURL(activeOriginalPhotoUrlRef.current);
        activeOriginalPhotoUrlRef.current = '';
      }
      if (importedUrlRef.current && importedUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(importedUrlRef.current);
        importedUrlRef.current = '';
      }
    };
  }, [clearDirectorTimer, flushPendingLayerSave, refreshStorage, stopLiveCamera]);

  useEffect(() => {
    const updateFinder = () => {
      const area = finderAreaRef.current;
      if (!area) return;
      const rect = area.getBoundingClientRect();
      const aspect = ratio === '1:1' ? 1 : 3 / 4;
      let w = Math.max(120, rect.width - 28);
      let h = Math.max(120, rect.height - 16);
      if (w / h > aspect) {
        w = h * aspect;
      } else {
        h = w / aspect;
      }
      setFinderSize({ width: Math.round(w), height: Math.round(h) });
    };

    updateFinder();
    const ro = new ResizeObserver(updateFinder);
    if (finderAreaRef.current) ro.observe(finderAreaRef.current);
    return () => ro.disconnect();
  }, [ratio]);

  const hydrateStickerLayer = useCallback(async (rawLayer, photoNo = 1) => {
    const blob = rawLayer.transparentBlob || (await getCameraStickerBlob(rawLayer.stickerId));
    const transparentSource = blob || rawLayer.thumbnail;
    const style = rawLayer.style || 'die';
    const whiteBorder = rawLayer.whiteBorder !== false;
    const seed = rawLayer.seed || randSeed();
    let renderedSrc = rawLayer.thumbnail;

    if (transparentSource) {
      try {
        renderedSrc = await renderStickerStyle(transparentSource, {
          style,
          whiteBorder,
          frameNo: photoNo,
          seed,
        });
      } catch (error) {
        console.warn('[CameraPage] 渲染贴纸风格失败，回退缩略图：', error);
      }
    }

    return {
      uid: rawLayer.uid || makeUid(),
      stickerId: rawLayer.stickerId,
      characterId: rawLayer.characterId ?? null,
      characterName: rawLayer.characterName || '',
      actionLabel: rawLayer.actionLabel || '',
      prompt: rawLayer.prompt || '',
      thumbnail: rawLayer.thumbnail || '',
      transparentSource,
      renderedSrc,
      x: Number.isFinite(Number(rawLayer.x)) ? Number(rawLayer.x) : 0.5,
      y: Number.isFinite(Number(rawLayer.y)) ? Number(rawLayer.y) : 0.54,
      s: Number.isFinite(Number(rawLayer.s)) && Number(rawLayer.s) > 0 ? Number(rawLayer.s) : 1,
      r: Number.isFinite(Number(rawLayer.r)) ? Number(rawLayer.r) : 0,
      flipX: Boolean(rawLayer.flipX),
      style,
      whiteBorder,
      seed,
      fresh: Boolean(rawLayer.fresh),
    };
  }, []);

  // 打开某张底片进入编辑台（带递增序号防止连续点击产生 ObjectURL 竞态裂图）
  const openPhotoInEditor = useCallback(
    async (photoRecord, overrideLayers = null) => {
      if (!photoRecord) return;
      await flushPendingLayerSave();
      if (
        directorStatusRef.current === DIRECTOR_STATUS.IDLE &&
        !directorCaptureRef.current
      ) {
        stopLiveCamera();
      }
      if (!mountedRef.current) return;
      setOpenSheet(null);

      const seq = ++openPhotoSeqRef.current;
      filmRenderSeqRef.current += 1;
      setIsFilmRendering(false);
      const files = await getCameraPhotoFiles(photoRecord.id);
      if (!mountedRef.current || seq !== openPhotoSeqRef.current) return;

      let nextUrl = photoRecord.thumbnail || '';
      let createdObjectUrl = '';
      let nextOriginalUrl = '';
      let createdOriginalObjectUrl = '';
      if (files?.baseBlob) {
        createdObjectUrl = URL.createObjectURL(files.baseBlob);
        nextUrl = createdObjectUrl;
      }
      if (files?.originalBlob) {
        createdOriginalObjectUrl = URL.createObjectURL(files.originalBlob);
        nextOriginalUrl = createdOriginalObjectUrl;
      }

      const sourceLayers = overrideLayers || photoRecord.stickers || [];
      const hydrated = await Promise.all(
        sourceLayers.map((item) => hydrateStickerLayer(item, photoRecord.no))
      );

      if (!mountedRef.current || seq !== openPhotoSeqRef.current) {
        if (createdObjectUrl) URL.revokeObjectURL(createdObjectUrl);
        if (createdOriginalObjectUrl) URL.revokeObjectURL(createdOriginalObjectUrl);
        return;
      }

      if (activePhotoUrlRef.current && activePhotoUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(activePhotoUrlRef.current);
      }
      activePhotoUrlRef.current = nextUrl;
      if (
        activeOriginalPhotoUrlRef.current &&
        activeOriginalPhotoUrlRef.current.startsWith('blob:')
      ) {
        URL.revokeObjectURL(activeOriginalPhotoUrlRef.current);
      }
      activeOriginalPhotoUrlRef.current = nextOriginalUrl;

      setActivePhoto(photoRecord);
      setActivePhotoUrl(nextUrl);
      setActiveOriginalPhotoUrl(nextOriginalUrl);
      setFilmIntensity(
        Number.isFinite(Number(photoRecord.filmIntensity))
          ? Math.max(0, Math.min(1, Number(photoRecord.filmIntensity)))
          : 1
      );
      setFrameId(getFrameById(photoRecord.frameId).id);
      setEditorLayers(hydrated);
      setActiveStyle(hydrated[0]?.style || 'die');
      setUnseenReadyCount(0);
      setScreen('edit');
    },
    [flushPendingLayerSave, hydrateStickerLayer, stopLiveCamera]
  );

  // 图层更新（实时更新 ref + 防抖落库）
  const handleUpdateEditorLayers = useCallback((nextLayers, targetPhotoId = null) => {
    const pid = targetPhotoId ?? activePhotoIdRef.current;
    if (pid !== null && pid !== activePhotoIdRef.current) return;

    editorLayersRef.current = nextLayers;
    setEditorLayers(nextLayers);
    if (!pid) return;

    const serialized = serializeLayersForDb(nextLayers);
    pendingSaveRef.current = { photoId: pid, serialized };
    if (saveLayersTimerRef.current) window.clearTimeout(saveLayersTimerRef.current);
    saveLayersTimerRef.current = window.setTimeout(() => {
      const pending = pendingSaveRef.current;
      if (!pending || pending.photoId !== pid) return;
      pendingSaveRef.current = null;
      saveLayersTimerRef.current = null;
      void updateCameraPhotoStickers(pid, pending.serialized);
      if (mountedRef.current) {
        setPhotos((prev) =>
          prev.map((p) =>
            p.id === pid
              ? { ...p, stickers: pending.serialized, backMessage: null, exported: false, exportedThumbnail: '' }
              : p
          )
        );
        const nextActivePhoto =
          activePhotoRef.current && activePhotoRef.current.id === pid
            ? { ...activePhotoRef.current, stickers: pending.serialized, backMessage: null, exported: false, exportedThumbnail: '' }
            : activePhotoRef.current;
        activePhotoRef.current = nextActivePhoto;
        setActivePhoto(nextActivePhoto);
      }
    }, 260);
  }, []);

  // 动画结束后仅在内存态清除 fresh，避免置顶或重渲染重播进场动画
  const handleClearLayerFresh = useCallback((uid) => {
    setEditorLayers((prev) => {
      const next = prev.map((item) =>
        item.uid === uid && item.fresh ? { ...item, fresh: false } : item
      );
      editorLayersRef.current = next;
      return next;
    });
  }, []);

  // 选图导入底片
  const handlePickLocalFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    shootSessionRef.current += 1;
    stopLiveCamera();
    if (importedUrlRef.current && importedUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(importedUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    importedUrlRef.current = url;
    setImportedPhotoUrl(url);
    cameraSfx.knob();
    showToast('已装入底片，可以切换胶卷后按下快门');
  };

  const openCharSheetForMissingAppearance = useCallback((charId) => {
    setAutoExpandCharId(charId ?? null);
    setOpenSheet('char');
  }, []);

  // 按下快门拍照/冲洗。导演模式只能通过这个入口提出拍摄请求。
  const handleShoot = async (directorRequest = null) => {
    const isDirectorCapture = Boolean(directorRequest?.sessionId);
    if (isShooting) return;

    if (!isDirectorCapture && directorStatusRef.current !== DIRECTOR_STATUS.IDLE) {
      showToast('导演模式正在安排拍摄，请先暂停或退出导演模式');
      return;
    }

    if (isDirectorCapture && directorRequest.sessionId !== directorSessionRef.current) return;

    if (isDirectorCapture) {
      const blockReason = getDirectorCaptureBlockReason({
        session: directorSessionDataRef.current,
        liveCameraOn: liveCameraRef.current,
        isShooting,
        framesLeft,
      });
      if (blockReason) {
        directorStatusRef.current = DIRECTOR_STATUS.ARMED;
        setDirectorStatus(DIRECTOR_STATUS.ARMED);
        showToast(blockReason);
        return;
      }
    }

    if (!liveCameraRef.current && !importedUrlRef.current) {
      cameraSfx.tick();
      fileInputRef.current?.click();
      return;
    }

    if (!film.unfiltered && framesLeft <= 0) {
      cameraSfx.thud();
      showToast('这卷胶片拍完了，请换一卷新胶卷');
      setOpenSheet('film');
      return;
    }

    if (autoVisionOnShoot && !currentChar) {
      cameraSfx.thud();
      showToast('开启了自动看图贴纸，请先选择合影角色');
      setAutoExpandCharId(null);
      setOpenSheet('char');
      return;
    }

    // 在倒计时开始时锁定本次拍摄参数；切换胶卷/画幅不会改变已经开始的快门。
    const shootFilm = film;
    const shootRatio = ratio;
    const shootFlash = isDirectorCapture
      ? directorSessionDataRef.current?.flashOn ?? directorSettingsRef.current.flashOn
      : flashOn;
    const shootShowDate = showDate;
    const shootFacingMode = facingMode;
    const shootAutoVision = autoVisionOnShoot;
    const shootIncludeArtistTags = includeArtistTags;
    const shootCharacter = currentChar;
    const sessionId = ++shootSessionRef.current;
    const shootTimerSec = isDirectorCapture
      ? Math.max(1, Number(directorRequest.countdownSec) || 3)
      : timerSec;
    setIsShooting(true);

    try {
      if (isDirectorCapture) {
        directorStatusRef.current = DIRECTOR_STATUS.COUNTDOWN;
        setDirectorStatus(DIRECTOR_STATUS.COUNTDOWN);
        directorSessionDataRef.current = {
          ...directorSessionDataRef.current,
          status: DIRECTOR_STATUS.COUNTDOWN,
        };
      }

      if (shootTimerSec > 0) {
        for (let n = shootTimerSec; n > 0; n--) {
          if (!mountedRef.current || sessionId !== shootSessionRef.current || screenRef.current !== 'cam') {
            if (mountedRef.current) {
              setCountdownNum(0);
              setIsShooting(false);
            }
            return;
          }
          setCountdownNum(n);
          cameraSfx.beep();
          if (n <= 2) cameraSfx.beepHigh();
          await sleep(1000);
        }
        if (!mountedRef.current || sessionId !== shootSessionRef.current || screenRef.current !== 'cam') {
          if (mountedRef.current) {
            setCountdownNum(0);
            setIsShooting(false);
          }
          return;
        }
        setCountdownNum(0);
      }

      if (isDirectorCapture) {
        directorStatusRef.current = DIRECTOR_STATUS.PROCESSING;
        setDirectorStatus(DIRECTOR_STATUS.PROCESSING);
        directorSessionDataRef.current = {
          ...directorSessionDataRef.current,
          status: DIRECTOR_STATUS.PROCESSING,
        };
      }

      // 倒计时结束后从最新 ref 读取有效媒体源
      let mediaSource = null;
      const useMirror = liveCameraRef.current && shootFacingMode === 'user';
      if (liveCameraRef.current) {
        const video = videoRef.current;
        if (!video || video.readyState < 2) {
          throw new Error('摄像头画面尚未就绪，请稍候再按快门');
        }
        mediaSource = video;
      } else if (importedUrlRef.current) {
        mediaSource = importedUrlRef.current;
      } else {
        throw new Error('没有可用的底片画面，请先选图或开启镜头');
      }

      cameraSfx.shutter();
      setIrisSnapKey((k) => k + 1);
      if (shootFlash) setFlashGoKey((k) => k + 1);

      await sleep(60);
      if (!mountedRef.current || sessionId !== shootSessionRef.current) return;

      const dateText = formatDateStamp();
      const rendered = await renderFilmPhoto(mediaSource, {
        filmId: shootFilm.id,
        ratio: shootRatio,
        flash: shootFlash,
        showDate: shootShowDate,
        dateText,
        mirrorX: useMirror,
      });

      const nextNo = getNextPhotoNo(photos);
      const savedPhoto = await saveCameraPhoto({
        no: nextNo,
        filmId: shootFilm.id,
        ratio: shootRatio,
        flash: shootFlash,
        hasDateStamp: shootShowDate,
        dateText,
        thumbnail: rendered.thumbnail,
        stickers: [],
        baseBlob: rendered.blob,
        originalBlob: rendered.originalBlob,
      });

      if (isDirectorCapture) {
        directorCaptureRef.current = {
          sessionId: directorRequest.sessionId,
          photoId: savedPhoto.id,
        };
        commitDirectorShot();
      }

      if (!mountedRef.current) return;

      setPhotos((prev) => [savedPhoto, ...prev]);
      if (!shootFilm.unfiltered) {
        setFramesLeft((n) => (filmRef.current.id === shootFilm.id ? Math.max(0, n - 1) : n));
      }
      window.setTimeout(() => {
        if (!mountedRef.current) return;
        cameraSfx.advance();
        setSprocketAdvKey((k) => k + 1);
      }, 240);

      const job = {
        photoId: savedPhoto.id,
        no: savedPhoto.no,
        previewUrl: rendered.thumbnail,
        ratio: savedPhoto.ratio,
        stage: 'film',
        note: shootAutoVision
          ? `正在为「${shootCharacter.name}」冲洗底片并构思合影动作...`
          : '正在暗房冲洗胶片底片...',
        isVision: shootAutoVision,
      };
      setDevJob(job);
      setScreen('dev');
      setIsShooting(false);

      if (!shootAutoVision) {
        await sleep(1100);
        if (!mountedRef.current) return;
        const isCurrentDevJob = devJobRef.current?.photoId === savedPhoto.id;
        setDevJob((prev) => (prev?.photoId === savedPhoto.id ? null : prev));
        cameraSfx.done();
        if (screenRef.current === 'dev' && isCurrentDevJob) {
          await openPhotoInEditor(savedPhoto, []);
        } else {
          setUnseenReadyCount((c) => c + 1);
          showToast(`No.${pad2(savedPhoto.no)} 底片已冲洗完成`);
        }
        completeDirectorCapture(savedPhoto);
        return;
      }

      const targetChar = shootCharacter;
      try {
        const result = await generateVisionLinkedSticker({
          photoSource: rendered.blob,
          character: targetChar,
          includeArtistTags: shootIncludeArtistTags,
          onStage: (stage) => {
            if (!mountedRef.current) return;
            cameraSfx.tick();
            setDevJob((prev) =>
              prev && prev.photoId === savedPhoto.id ? { ...prev, stage } : prev
            );
          },
        });

        const newLayer = {
          uid: makeUid(),
          stickerId: result.sticker.id,
          characterId: result.sticker.characterId,
          characterName: result.sticker.characterName,
          actionLabel: result.sticker.actionLabel,
          prompt: result.sticker.prompt,
          thumbnail: result.sticker.thumbnail,
          transparentBlob: result.transparentBlob,
          x: 0.52,
          y: 0.58,
          s: 1.02,
          r: (Math.random() - 0.5) * 0.22,
          flipX: false,
          style: 'die',
          whiteBorder: true,
          seed: randSeed(),
          fresh: true,
        };

        const serialized = serializeLayersForDb([newLayer]);
        await updateCameraPhotoStickers(savedPhoto.id, serialized);
        if (!mountedRef.current) return;

        const updatedPhoto = { ...savedPhoto, stickers: serialized };
        setPhotos((prev) => prev.map((p) => (p.id === savedPhoto.id ? updatedPhoto : p)));
        setStickers((prev) => [result.sticker, ...prev]);

        const isCurrentDevJob = devJobRef.current?.photoId === savedPhoto.id;
        setDevJob((prev) => (prev?.photoId === savedPhoto.id ? null : prev));
        cameraSfx.done();

        if (screenRef.current === 'dev' && isCurrentDevJob) {
          await openPhotoInEditor(updatedPhoto, [newLayer]);
          if (result.idea?.sceneNote) {
            showToast(result.idea.sceneNote);
          }
        } else {
          setUnseenReadyCount((c) => c + 1);
          showToast(`No.${pad2(savedPhoto.no)} 显影好了，点相册查看`);
        }
        completeDirectorCapture(updatedPhoto);
      } catch (error) {
        if (!mountedRef.current) return;
        const isCurrentDevJob = devJobRef.current?.photoId === savedPhoto.id;
        setDevJob((prev) => (prev?.photoId === savedPhoto.id ? null : prev));
        cameraSfx.thud();
        showToast(error?.message || '看图生成贴纸失败，底片已保存在相册');
        if (screenRef.current === 'dev' && isCurrentDevJob) {
          await openPhotoInEditor(savedPhoto, []);
          if (error?.code === 'MISSING_APPEARANCE') {
            openCharSheetForMissingAppearance(targetChar?.id);
          }
        } else if (error?.code === 'MISSING_APPEARANCE') {
          openCharSheetForMissingAppearance(targetChar?.id);
        }
        completeDirectorCapture(savedPhoto);
      }
    } catch (error) {
      if (!mountedRef.current) return;
      setIsShooting(false);
      setCountdownNum(0);
      if (isDirectorCapture) {
        directorCaptureRef.current = null;
        directorSessionDataRef.current = {
          ...directorSessionDataRef.current,
          status: DIRECTOR_STATUS.ARMED,
        };
        directorStatusRef.current = DIRECTOR_STATUS.ARMED;
        setDirectorStatus(DIRECTOR_STATUS.ARMED);
      }
      cameraSfx.thud();
      showToast(error?.message || '拍摄失败，请重试');
    }
  };

  const beginDirectorRound = useCallback(() => {
    const session = directorSessionDataRef.current;
    const sessionId = directorSessionRef.current;
    if (!session || session.sessionId !== sessionId) return;
    if (directorShotCountRef.current >= session.maxShots) {
      exitDirectorMode({ silent: true });
      showToast('本次导演拍摄已完成');
      return;
    }

    clearDirectorTimer();
    const roundSession = { ...session, status: DIRECTOR_STATUS.ARMED };
    directorSessionDataRef.current = roundSession;
    directorStatusRef.current = DIRECTOR_STATUS.PROMPTING;
    setDirectorStatus(DIRECTOR_STATUS.PROMPTING);
    setDirectorLine(getNextDirectorIntent({ session: roundSession, phase: 'prepare' }).line);

    directorTimerRef.current = window.setTimeout(() => {
      if (
        !mountedRef.current ||
        directorSessionRef.current !== sessionId ||
        directorStatusRef.current === DIRECTOR_STATUS.PAUSED
      ) {
        return;
      }

      const countdownIntent = getNextDirectorIntent({
        session: roundSession,
        phase: 'countdown',
      });
      setDirectorLine(countdownIntent.line);
      directorCaptureRef.current = { sessionId, photoId: null };
      void handleShoot({
        sessionId,
        countdownSec: countdownIntent.countdownSec,
      });
    }, 1200);
  }, [clearDirectorTimer, commitDirectorShot, exitDirectorMode, handleShoot, showToast]);

  const queueNextDirectorRound = useCallback(
    (message = '') => {
      const session = directorSessionDataRef.current;
      if (!session || directorSessionRef.current !== session.sessionId) return;

      setDirectorReview(null);
      setScreen('cam');
      if (directorShotCountRef.current >= session.maxShots) {
        exitDirectorMode({ silent: true });
        showToast('本次导演拍摄已完成');
        return;
      }

      clearDirectorTimer();
      const cooldownSession = { ...session, status: DIRECTOR_STATUS.COOLDOWN };
      directorSessionDataRef.current = cooldownSession;
      directorStatusRef.current = DIRECTOR_STATUS.COOLDOWN;
      setDirectorStatus(DIRECTOR_STATUS.COOLDOWN);
      setDirectorLine(message || `导演会在 ${session.cooldownSec} 秒后安排下一张。`);
      directorTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current || directorSessionRef.current !== session.sessionId) return;
        directorSessionDataRef.current = {
          ...directorSessionDataRef.current,
          status: DIRECTOR_STATUS.ARMED,
        };
        directorStatusRef.current = DIRECTOR_STATUS.ARMED;
        setDirectorStatus(DIRECTOR_STATUS.ARMED);
        beginDirectorRound();
      }, session.cooldownSec * 1000);
    }, [beginDirectorRound, clearDirectorTimer, exitDirectorMode, showToast]);

  const handleDirectorAuthorize = useCallback(() => {
    if (!currentChar) {
      showToast('请先选择一位合影角色');
      return;
    }
    if (!liveCameraRef.current) {
      showToast('请先开启实时镜头，再授权导演模式');
      return;
    }

    clearDirectorTimer();
    directorSessionRef.current += 1;
    const session = createDirectorSession({
      sessionId: directorSessionRef.current,
      character: currentChar,
      settings: directorSettingsRef.current,
    });
    directorSessionDataRef.current = session;
    directorShotCountRef.current = 0;
    directorCaptureRef.current = null;
    setCameraSoundEnabled(session.soundOn);
    setSoundOn(session.soundOn);
    setFlashOn(session.flashOn);
    setDirectorShotCount(0);
    setDirectorReview(null);
    directorStatusRef.current = DIRECTOR_STATUS.ARMED;
    setDirectorStatus(DIRECTOR_STATUS.ARMED);
    setOpenSheet(null);
    beginDirectorRound();
  }, [beginDirectorRound, clearDirectorTimer, currentChar, showToast]);

  const handleDirectorSettingsChange = useCallback((patch) => {
    setDirectorSettings((prev) => {
      const next = normalizeDirectorSettings({ ...prev, ...patch });
      directorSettingsRef.current = next;
      try {
        localStorage.setItem('wiu_camera_director_settings', JSON.stringify(next));
      } catch {
        // 设置仅作为便利项保存，存储不可用时不影响拍摄。
      }
      return next;
    });
  }, []);

  const handleDirectorPause = useCallback(() => {
    const currentStatus = directorStatusRef.current;
    if (currentStatus === DIRECTOR_STATUS.PAUSED) return;
    if (currentStatus === DIRECTOR_STATUS.PROCESSING) {
      showToast('当前照片已经拍下，请等待显影完成');
      return;
    }

    if (currentStatus === DIRECTOR_STATUS.COUNTDOWN) {
      shootSessionRef.current += 1;
      directorCaptureRef.current = null;
      setCountdownNum(0);
      setIsShooting(false);
    }

    clearDirectorTimer();
    directorSessionDataRef.current = {
      ...directorSessionDataRef.current,
      status: DIRECTOR_STATUS.PAUSED,
    };
    directorStatusRef.current = DIRECTOR_STATUS.PAUSED;
    setDirectorStatus(DIRECTOR_STATUS.PAUSED);
    setDirectorLine('导演已暂停，确认准备好后再继续。');
  }, [clearDirectorTimer, showToast]);

  const handleDirectorResume = useCallback(() => {
    if (directorStatusRef.current !== DIRECTOR_STATUS.PAUSED) return;
    directorSessionDataRef.current = {
      ...directorSessionDataRef.current,
      status: DIRECTOR_STATUS.ARMED,
    };
    directorStatusRef.current = DIRECTOR_STATUS.ARMED;
    setDirectorStatus(DIRECTOR_STATUS.ARMED);
    beginDirectorRound();
  }, [beginDirectorRound]);

  // 从贴纸库挑选一张贴纸贴到当前编辑台
  const handlePickFromLibrary = async (stickerRecord) => {
    const targetPhotoId = activePhotoIdRef.current;
    if (!targetPhotoId) return;
    setOpenSheet(null);

    const layer = await hydrateStickerLayer(
      {
        uid: makeUid(),
        stickerId: stickerRecord.id,
        characterId: stickerRecord.characterId,
        characterName: stickerRecord.characterName,
        actionLabel: stickerRecord.actionLabel,
        prompt: stickerRecord.prompt,
        thumbnail: stickerRecord.thumbnail,
        x: 0.5 + (Math.random() - 0.5) * 0.14,
        y: 0.54 + (Math.random() - 0.5) * 0.14,
        s: 1,
        r: (Math.random() - 0.5) * 0.25,
        flipX: false,
        style: activeStyle,
        whiteBorder: true,
        seed: randSeed(),
        fresh: true,
      },
      activePhoto?.no || 1
    );

    if (!mountedRef.current || activePhotoIdRef.current !== targetPhotoId) return;
    cameraSfx.peel();
    handleUpdateEditorLayers([...editorLayersRef.current, layer], targetPhotoId);
  };

  // 快捷预设现场生成并贴到当前照片
  const handleQuickPresetGenerate = async ({ actionLabel, actionPrompt }) => {
    if (isGeneratingSticker || !currentChar) return;
    const targetChar = currentChar;
    const targetPhotoId = activePhotoIdRef.current;
    const targetPhotoNo = activePhoto?.no || 1;
    setIsGeneratingSticker(true);

    try {
      const result = await generateCharacterSticker({
        character: targetChar,
        actionLabel,
        actionPrompt,
        source: 'preset',
        includeArtistTags,
      });

      if (!mountedRef.current) return;
      setStickers((prev) => [result.sticker, ...prev]);
      setOpenSheet((prev) => (prev === 'preset' ? null : prev));

      if (targetPhotoId && activePhotoIdRef.current === targetPhotoId) {
        const layer = await hydrateStickerLayer(
          {
            uid: makeUid(),
            stickerId: result.sticker.id,
            characterId: result.sticker.characterId,
            characterName: result.sticker.characterName,
            actionLabel: result.sticker.actionLabel,
            prompt: result.sticker.prompt,
            thumbnail: result.sticker.thumbnail,
            transparentBlob: result.transparentBlob,
            x: 0.5 + (Math.random() - 0.5) * 0.12,
            y: 0.56 + (Math.random() - 0.5) * 0.12,
            s: 1.02,
            r: (Math.random() - 0.5) * 0.2,
            flipX: false,
            style: activeStyle,
            whiteBorder: true,
            seed: randSeed(),
            fresh: true,
          },
          targetPhotoNo
        );
        if (mountedRef.current && activePhotoIdRef.current === targetPhotoId) {
          cameraSfx.peel();
          handleUpdateEditorLayers([...editorLayersRef.current, layer], targetPhotoId);
        }
      }
      showToast(`已生成「${targetChar.name}」的 Q 版贴纸并存入贴纸库`);
    } catch (error) {
      if (!mountedRef.current) return;
      cameraSfx.thud();
      showToast(error?.message || '绘制贴纸失败');
      if (error?.code === 'MISSING_APPEARANCE') {
        openCharSheetForMissingAppearance(targetChar.id);
      }
    } finally {
      if (mountedRef.current) setIsGeneratingSticker(false);
    }
  };

  // 编辑台底部“看图贴一张”
  const handleVisionAddInEditor = async () => {
    if (isGeneratingSticker || !activePhoto) return;
    if (!currentChar) {
      showToast('请先选择一位合影角色');
      setAutoExpandCharId(null);
      setOpenSheet('char');
      return;
    }

    const targetChar = currentChar;
    const targetPhotoId = activePhoto.id;
    const targetPhotoNo = activePhoto.no;
    setIsGeneratingSticker(true);
    showToast(`正在看图构思「${targetChar.name}」的互动动作...`);

    try {
      const files = await getCameraPhotoFiles(targetPhotoId);
      const photoSource = files?.baseBlob || activePhoto.thumbnail;
      const result = await generateVisionLinkedSticker({
        photoSource,
        character: targetChar,
        includeArtistTags,
      });

      if (!mountedRef.current) return;
      setStickers((prev) => [result.sticker, ...prev]);

      if (activePhotoIdRef.current === targetPhotoId) {
        const layer = await hydrateStickerLayer(
          {
            uid: makeUid(),
            stickerId: result.sticker.id,
            characterId: result.sticker.characterId,
            characterName: result.sticker.characterName,
            actionLabel: result.sticker.actionLabel,
            prompt: result.sticker.prompt,
            thumbnail: result.sticker.thumbnail,
            transparentBlob: result.transparentBlob,
            x: 0.5 + (Math.random() - 0.5) * 0.16,
            y: 0.56 + (Math.random() - 0.5) * 0.14,
            s: 1,
            r: (Math.random() - 0.5) * 0.22,
            flipX: false,
            style: activeStyle,
            whiteBorder: true,
            seed: randSeed(),
            fresh: true,
          },
          targetPhotoNo
        );
        if (mountedRef.current && activePhotoIdRef.current === targetPhotoId) {
          cameraSfx.peel();
          handleUpdateEditorLayers([...editorLayersRef.current, layer], targetPhotoId);
        }
      }
      showToast(
        result.idea?.sceneNote || `已贴上「${targetChar.name} · ${result.sticker.actionLabel}」`
      );
    } catch (error) {
      if (!mountedRef.current) return;
      cameraSfx.thud();
      showToast(error?.message || '看图生成失败');
      if (error?.code === 'MISSING_APPEARANCE') {
        openCharSheetForMissingAppearance(targetChar.id);
      }
    } finally {
      if (mountedRef.current) setIsGeneratingSticker(false);
    }
  };

  // 选中贴纸点击「重画」（外貌防线二：严格按该贴纸自己的 characterId 重抽）
  const handleRegenLayer = async (targetLayer) => {
    if (!targetLayer || regenLayerId) return;
    const ownerChar = characters.find(
      (c) => String(c.id) === String(targetLayer.characterId)
    );
    if (!ownerChar) {
      showToast('找不到这张贴纸原本归属的角色，请从贴纸库重新选择');
      return;
    }

    const targetPhotoId = activePhotoIdRef.current;
    const targetPhotoNo = activePhoto?.no || 1;
    setRegenLayerId(targetLayer.uid);

    try {
      const result = await generateCharacterSticker({
        character: ownerChar,
        actionLabel: targetLayer.actionLabel || '重绘动作',
        actionPrompt: targetLayer.prompt || 'cute chibi pose, looking at viewer',
        source: 'preset',
        includeArtistTags,
      });

      if (!mountedRef.current) return;
      setStickers((prev) => [result.sticker, ...prev]);

      if (activePhotoIdRef.current === targetPhotoId) {
        const currentLayer = editorLayersRef.current.find((l) => l.uid === targetLayer.uid);
        if (currentLayer) {
          const nextSeed = randSeed();
          const renderedSrc = await renderStickerStyle(result.transparentBlob, {
            style: currentLayer.style || activeStyle,
            whiteBorder: currentLayer.whiteBorder !== false,
            frameNo: targetPhotoNo,
            seed: nextSeed,
          });
          if (mountedRef.current && activePhotoIdRef.current === targetPhotoId) {
            const nextLayers = editorLayersRef.current.map((item) =>
              item.uid === targetLayer.uid
                ? {
                    ...item,
                    stickerId: result.sticker.id,
                    thumbnail: result.sticker.thumbnail,
                    transparentSource: result.transparentBlob,
                    renderedSrc,
                    seed: nextSeed,
                    fresh: true,
                  }
                : item
            );
            cameraSfx.peel();
            handleUpdateEditorLayers(nextLayers, targetPhotoId);
          }
        }
      }
      showToast(`已为「${ownerChar.name}」重新绘制一张`);
    } catch (error) {
      if (!mountedRef.current) return;
      cameraSfx.thud();
      showToast(error?.message || '重新绘制失败');
      if (error?.code === 'MISSING_APPEARANCE') {
        openCharSheetForMissingAppearance(ownerChar.id);
      }
    } finally {
      if (mountedRef.current) setRegenLayerId(null);
    }
  };

  // 开关单张贴纸的白边（纯前端零消耗重绘，基于最新 ref 合并防覆盖拖动）
  const handleToggleWhiteBorder = async (targetLayer) => {
    const targetPhotoId = activePhotoIdRef.current;
    const nextBorder = !targetLayer.whiteBorder;
    let nextRendered = targetLayer.renderedSrc;
    if (targetLayer.transparentSource) {
      nextRendered = await renderStickerStyle(targetLayer.transparentSource, {
        style: targetLayer.style || activeStyle,
        whiteBorder: nextBorder,
        frameNo: activePhoto?.no || 1,
        seed: targetLayer.seed || 1024,
      });
    }
    if (!mountedRef.current || activePhotoIdRef.current !== targetPhotoId) return;
    const nextLayers = editorLayersRef.current.map((item) =>
      item.uid === targetLayer.uid
        ? { ...item, whiteBorder: nextBorder, renderedSrc: nextRendered, fresh: false }
        : item
    );
    handleUpdateEditorLayers(nextLayers, targetPhotoId);
  };

  // 切换底部四风格（纯前端零生图消耗，基于最新 ref 合并）
  const handleChangeStyle = async (nextStyle) => {
    const targetPhotoId = activePhotoIdRef.current;
    setActiveStyle(nextStyle);
    const snapshot = editorLayersRef.current;
    if (snapshot.length === 0) return;

    const renderedMap = new Map();
    await Promise.all(
      snapshot.map(async (item) => {
        if (!item.transparentSource) return;
        const renderedSrc = await renderStickerStyle(item.transparentSource, {
          style: nextStyle,
          whiteBorder: item.whiteBorder !== false,
          frameNo: activePhoto?.no || 1,
          seed: item.seed || 1024,
        });
        renderedMap.set(item.uid, renderedSrc);
      })
    );

    if (!mountedRef.current || activePhotoIdRef.current !== targetPhotoId) return;
    const nextLayers = editorLayersRef.current.map((item) => ({
      ...item,
      style: nextStyle,
      renderedSrc: renderedMap.get(item.uid) || item.renderedSrc,
      fresh: false,
    }));
    cameraSfx.peel();
    handleUpdateEditorLayers(nextLayers, targetPhotoId);
  };

  // 重新冲洗底片色彩：只改胶卷效果，不动角色贴纸图层。
  const handleChangeFilmIntensity = async (nextValue) => {
    const targetPhoto = activePhotoRef.current || activePhoto;
    if (!targetPhoto || isFilmRendering) return;

    const nextIntensity = Math.max(0, Math.min(1, Number(nextValue) || 0));
    const files = await getCameraPhotoFiles(targetPhoto.id);
    if (!files?.originalBlob) {
      showToast('这张旧照片没有保存原片底稿，暂不能重新调节胶卷强度');
      setFilmIntensity(
        Number.isFinite(Number(targetPhoto.filmIntensity)) ? Number(targetPhoto.filmIntensity) : 1
      );
      return;
    }

    const seq = ++filmRenderSeqRef.current;
    setFilmIntensity(nextIntensity);
    setIsFilmRendering(true);

    try {
      const rendered = await renderFilmPhoto(files.originalBlob, {
        filmId: targetPhoto.filmId,
        ratio: targetPhoto.ratio,
        flash: Boolean(targetPhoto.flash),
        showDate: Boolean(targetPhoto.hasDateStamp),
        dateText: targetPhoto.dateText,
        filmIntensity: nextIntensity,
      });

      if (!mountedRef.current || seq !== filmRenderSeqRef.current) return;
      await updateCameraPhotoFilm(targetPhoto.id, {
        baseBlob: rendered.blob,
        thumbnail: rendered.thumbnail,
        filmIntensity: nextIntensity,
      });
      if (!mountedRef.current || seq !== filmRenderSeqRef.current) return;

      const nextUrl = URL.createObjectURL(rendered.blob);
      const previousUrl = activePhotoUrlRef.current;
      const previousOriginalUrl = activeOriginalPhotoUrlRef.current;
      if (previousUrl && previousUrl.startsWith('blob:')) URL.revokeObjectURL(previousUrl);
      if (previousOriginalUrl && previousOriginalUrl.startsWith('blob:') && previousOriginalUrl !== previousUrl) {
        activeOriginalPhotoUrlRef.current = previousOriginalUrl;
      } else {
        activeOriginalPhotoUrlRef.current = nextUrl;
      }
      if (previousOriginalUrl && previousOriginalUrl.startsWith('blob:') && previousOriginalUrl === previousUrl) {
        URL.revokeObjectURL(previousOriginalUrl);
      }
      activePhotoUrlRef.current = nextUrl;
      setActivePhotoUrl(nextUrl);
      setActiveOriginalPhotoUrl(activeOriginalPhotoUrlRef.current);
      setActivePhoto((prev) =>
        prev && prev.id === targetPhoto.id
          ? { ...prev, thumbnail: rendered.thumbnail, filmIntensity: nextIntensity, exported: false, exportedThumbnail: '', backMessage: null }
          : prev
      );
      setPhotos((prev) =>
        prev.map((item) =>
          item.id === targetPhoto.id
            ? { ...item, thumbnail: rendered.thumbnail, filmIntensity: nextIntensity, exported: false, exportedThumbnail: '', backMessage: null }
            : item
        )
      );
    } catch (error) {
      if (mountedRef.current && seq === filmRenderSeqRef.current) {
        setFilmIntensity(
          Number.isFinite(Number(targetPhoto.filmIntensity)) ? Number(targetPhoto.filmIntensity) : 1
        );
        showToast(error?.message || '重新冲洗底片失败');
      }
    } finally {
      if (mountedRef.current && seq === filmRenderSeqRef.current) setIsFilmRendering(false);
    }
  };

  const handleChangeFrame = async (nextFrameId) => {
    const targetPhoto = activePhotoRef.current || activePhoto;
    if (!targetPhoto || frameUpdateBusyRef.current) return;
    const safeFrameId = getFrameById(nextFrameId).id;
    frameUpdateBusyRef.current = true;
    try {
      await updateCameraPhotoFrame(targetPhoto.id, safeFrameId);
      if (!mountedRef.current || activePhotoIdRef.current !== targetPhoto.id) return;
      setFrameId(safeFrameId);
      setActivePhoto((prev) =>
        prev && prev.id === targetPhoto.id
          ? { ...prev, frameId: safeFrameId, exported: false, exportedThumbnail: '', backMessage: null }
          : prev
      );
      setPhotos((prev) =>
        prev.map((item) =>
          item.id === targetPhoto.id
            ? { ...item, frameId: safeFrameId, exported: false, exportedThumbnail: '', backMessage: null }
            : item
        )
      );
      setOpenSheet(null);
    } finally {
      frameUpdateBusyRef.current = false;
    }
  };

  // 冲印导出高清合影
  const handleExport = async () => {
    if (!(activePhotoRef.current || activePhoto) || isExporting || isFilmRendering) return;
    await flushPendingLayerSave();
    const targetPhoto = activePhotoRef.current || activePhoto;
    const layersSnapshot = editorLayersRef.current;
    setIsExporting(true);

    try {
      const files = await getCameraPhotoFiles(targetPhoto.id);
      const baseSource = files?.baseBlob || targetPhoto.thumbnail;
      const composed = await composeFinalPhoto({
        baseSource,
        stickers: layersSnapshot,
        includeDataUrl: true,
        frameId: frameId,
      });

      const serialized = serializeLayersForDb(layersSnapshot);
      await saveCameraPhotoExport(targetPhoto.id, {
        exportedBlob: composed.blob,
        exportedThumbnail: composed.thumbnail,
        stickers: serialized,
      });

      if (!mountedRef.current) return;
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === targetPhoto.id
            ? {
                ...p,
                exported: true,
                exportedThumbnail: composed.thumbnail,
                stickers: serialized,
              }
            : p
        )
      );

      const photoFilm = getFilmById(targetPhoto.filmId);
      setExportPayload({
        photoId: targetPhoto.id,
        blob: composed.blob,
        dataUrl: composed.dataUrl,
        caption: `${photoFilm.name} / No.${pad2(targetPhoto.no)}`,
        dateText: targetPhoto.dateText || formatDateStamp(),
        characterId: selectedCharId || layersSnapshot[0]?.characterId || null,
        backMessage: targetPhoto.backMessage || null,
        messageEligible: targetPhoto.messageEligible === true,
      });
      setOpenSheet('export');
    } catch (error) {
      if (!mountedRef.current) return;
      cameraSfx.thud();
      showToast(error?.message || '冲印合成失败');
    } finally {
      if (mountedRef.current) setIsExporting(false);
    }
  };

  const handleGeneratePhotoMessage = async () => {
    if (!exportPayload?.photoId || isGeneratingMessage) return;

    const targetCharId = exportPayload.characterId ?? selectedCharId;
    const targetCharacter = characters.find(
      (item) => String(item.id) === String(targetCharId)
    );
    if (!targetCharacter) {
      showToast('请先选择一位合影角色，再让 TA 写留言');
      return;
    }

    setIsGeneratingMessage(true);
    try {
      const files = await getCameraPhotoFiles(exportPayload.photoId);
      const targetPhoto = photos.find((item) => item.id === exportPayload.photoId) || activePhoto;
      const photoSource = files?.exportedBlob || exportPayload.blob || files?.baseBlob || targetPhoto?.thumbnail;
      const message = await generateCameraPhotoMessage({
        photoSource,
        character: targetCharacter,
        photoMeta: {
          filmName: targetPhoto ? getFilmById(targetPhoto.filmId).name : '',
          photoNo: targetPhoto?.no,
          dateText: targetPhoto?.dateText || exportPayload.dateText,
        },
      });

      await saveCameraPhotoMessage(exportPayload.photoId, message);
      if (!mountedRef.current) return;
      setExportPayload((prev) => (prev ? { ...prev, backMessage: message } : prev));
      setActivePhoto((prev) =>
        prev && prev.id === exportPayload.photoId ? { ...prev, backMessage: message } : prev
      );
      setPhotos((prev) =>
        prev.map((item) =>
          item.id === exportPayload.photoId ? { ...item, backMessage: message } : item
        )
      );
      cameraSfx.done();
      showToast('TA 已经把留言写在相纸背面');
    } catch (error) {
      if (mountedRef.current) {
        cameraSfx.thud();
        showToast(error?.message || '生成背面留言失败，请重试');
      }
    } finally {
      if (mountedRef.current) setIsGeneratingMessage(false);
    }
  };

  const handleDownloadExport = () => {
    if (!exportPayload?.dataUrl) return;
    const link = document.createElement('a');
    link.href = exportPayload.dataUrl;
    link.download = `when-i-with-u-camera-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    cameraSfx.done();
    showToast('已触发保存到本地相册');
  };

  const executeSendToSpecificChat = async (chat, payload) => {
    if (!chat || !payload || isSendingToChat) return;
    setIsSendingToChat(true);
    try {
      await sendCameraExportToChat({
        chatId: chat.id,
        characterId: payload.characterId,
        blob: payload.blob,
      });
      if (!mountedRef.current) return;
      cameraSfx.done();
      setChatPickerState(null);
      setOpenSheet(null);
      const targetChar = characters.find((c) => String(c.id) === String(payload.characterId));
      showToast(`已发送合影给「${targetChar?.name || '角色'}」`);
    } catch (error) {
      if (mountedRef.current) {
        cameraSfx.thud();
        showToast(error?.message || '发送到聊天室失败');
      }
    } finally {
      if (mountedRef.current) setIsSendingToChat(false);
    }
  };

  const handleSendToChatClick = async () => {
    if (!exportPayload || isSendingToChat) return;

    if (onSendExportToChat) {
      setIsSendingToChat(true);
      try {
        await onSendExportToChat(exportPayload);
        if (mountedRef.current) cameraSfx.done();
      } catch (error) {
        if (mountedRef.current) {
          cameraSfx.thud();
          showToast(error?.message || '发送到聊天室失败');
        }
      } finally {
        if (mountedRef.current) setIsSendingToChat(false);
      }
      return;
    }

    const targetCharId = exportPayload.characterId || selectedCharId;
    if (!targetCharId) {
      showToast('还没有选择合影角色，请先选一位角色');
      return;
    }

    const chats = await listChatsForCharacter(targetCharId);
    if (!mountedRef.current) return;

    if (chats.length === 0) {
      cameraSfx.thud();
      showToast('还没有和这位角色开启聊天框，请先在消息页创建对话');
      return;
    }

    if (chats.length === 1) {
      await executeSendToSpecificChat(chats[0], {
        ...exportPayload,
        characterId: targetCharId,
      });
      return;
    }

    const targetChar = characters.find((c) => String(c.id) === String(targetCharId));
    setChatPickerState({
      characterName: targetChar?.name || '角色',
      chats,
      payload: { ...exportPayload, characterId: targetCharId },
    });
    setOpenSheet('chatPicker');
  };

  const removeCameraPhoto = useCallback(
    async (photoId, { toastMessage = '' } = {}) => {
      if (!photoId) return false;

      if (pendingSaveRef.current?.photoId === photoId) {
        if (saveLayersTimerRef.current) {
          window.clearTimeout(saveLayersTimerRef.current);
          saveLayersTimerRef.current = null;
        }
        pendingSaveRef.current = null;
      }

      await deleteCameraPhoto(photoId);
      if (!mountedRef.current) return false;

      filmRenderSeqRef.current += 1;
      setIsFilmRendering(false);
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));

      if (activePhotoIdRef.current === photoId) {
        if (activePhotoUrlRef.current && activePhotoUrlRef.current.startsWith('blob:')) {
          URL.revokeObjectURL(activePhotoUrlRef.current);
          activePhotoUrlRef.current = '';
        }
        editorLayersRef.current = [];
        setActivePhoto(null);
        setActivePhotoUrl('');
        if (activeOriginalPhotoUrlRef.current.startsWith('blob:')) {
          URL.revokeObjectURL(activeOriginalPhotoUrlRef.current);
        }
        activeOriginalPhotoUrlRef.current = '';
        setActiveOriginalPhotoUrl('');
        setFilmIntensity(1);
        setEditorLayers([]);
        setScreen('cam');
      }

      if (toastMessage) showToast(toastMessage);
      return true;
    },
    [showToast]
  );

  const handleDirectorRetake = useCallback(async () => {
    const photoId = directorReview?.photo?.id;
    if (!photoId) return;

    try {
      const removed = await removeCameraPhoto(photoId);
      if (!removed) return;
      queueNextDirectorRound('这一格已清理好，我们重新找一个时机。');
    } catch (error) {
      if (!mountedRef.current) return;
      cameraSfx.thud();
      showToast(error?.message || '删除当前照片失败，请重试');
    }
  }, [directorReview, queueNextDirectorRound, removeCameraPhoto, showToast]);

  const devMeta = devJob ? DEV_STAGE_PROGRESS[devJob.stage] || DEV_STAGE_PROGRESS.film : null;
  const latestPhoto = photos[0] || null;
  const currentFrameNo = film.unfiltered
    ? null
    : Math.min(film.frames, film.frames - Math.max(0, Number(framesLeft) || 0) + 1);
  const previewFilmStyle = getFilmPreviewStyle(film);
  const hasFinderMedia = liveCameraOn || Boolean(importedPhotoUrl);

  return (
    <div className="wiu-cam-root">
      <div className="wiu-cam-device">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePickLocalFile}
        />

        {/* ============ 1. 相机取景屏 ============ */}
        <section
          className={`wiu-cam-screen wiu-cam-leather ${screen === 'cam' ? '' : 'is-off-left'}`}
          aria-label="胶片合影相机"
        >
          <header className="wiu-cam-top wiu-cam-metal">
            <div className="wiu-cam-kgrp wiu-cam-engr">
              <button
                type="button"
                className="wiu-cam-knob"
                aria-label="返回主界面"
                onClick={() => {
                  cameraSfx.knob();
                  exitDirectorMode({ silent: true });
                  stopLiveCamera();
                  void flushPendingLayerSave();
                  onBack?.();
                }}
              >
                <ArrowLeft size={16} />
              </button>
              返回
            </div>

            <div className="wiu-cam-kgrp wiu-cam-engr">
              <button
                type="button"
                className="wiu-cam-knob"
                data-on={flashOn ? '1' : '0'}
                aria-label="闪光灯开关"
                onClick={() => {
                  cameraSfx.knob();
                  setFlashOn((v) => !v);
                }}
              >
                <Zap size={15} />
              </button>
              闪光
            </div>

            <div className="wiu-cam-lcd" aria-live="polite">
              <i
                className={`wiu-cam-led ${
                  countdownNum > 0 ? 'is-on is-pulse' : devJob ? 'is-on' : ''
                }`}
              />
              <div>
                <span className="wiu-cam-lcd-k">{film.unfiltered ? '模式' : 'ISO'}</span>
                <span className="wiu-cam-seg">{film.unfiltered ? '原片' : film.iso}</span>
              </div>
              <div className="wiu-cam-lcd-mid">
                <div>闪光 {flashOn ? '开' : '关'}</div>
                <div>自拍 {timerSec ? `${timerSec}秒` : '关'}</div>
                <div>画幅 {ratio}</div>
              </div>
              <div className="text-right">
                <span className="wiu-cam-seg is-big">{film.unfiltered ? '--' : pad2(framesLeft)}</span>
                <span className="wiu-cam-lcd-k">{film.unfiltered ? '免胶卷' : '余张'}</span>
              </div>
            </div>

            <div className="wiu-cam-kgrp wiu-cam-engr">
              <button
                type="button"
                className="wiu-cam-knob"
                data-on={timerSec > 0 ? '1' : '0'}
                aria-label="自拍定时"
                onClick={() => {
                  cameraSfx.knob();
                  setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 10 : 0));
                }}
              >
                <Timer size={15} />
              </button>
              自拍
            </div>

            <div className="wiu-cam-kgrp wiu-cam-engr">
              <button
                type="button"
                className="wiu-cam-knob"
                aria-label="切换画幅比例"
                onClick={() => {
                  cameraSfx.knob();
                  setRatio((r) => (r === '3:4' ? '1:1' : '3:4'));
                }}
              >
                <Square size={14} />
              </button>
              画幅
            </div>

            <div className="wiu-cam-kgrp wiu-cam-engr">
              <button
                type="button"
                className="wiu-cam-knob"
                data-on={showDate ? '1' : '0'}
                aria-label="日期水印开关"
                onClick={() => {
                  cameraSfx.knob();
                  setShowDate((d) => !d);
                }}
              >
                <Calendar size={14} />
              </button>
              日期
            </div>
          </header>

          <div ref={finderAreaRef} className="wiu-cam-finder-area">
            <div
              className="wiu-cam-finder"
              style={{
                width: `${finderSize.width}px`,
                height: `${finderSize.height}px`,
              }}
            >
              <div className="wiu-cam-finder-bar">
                <button
                  type="button"
                  onClick={() => {
                    cameraSfx.tick();
                    setAutoVisionOnShoot((v) => !v);
                  }}
                  className={`wiu-cam-pill ${autoVisionOnShoot ? 'is-active' : ''}`}
                >
                  <Sparkles size={12} />
                  {autoVisionOnShoot ? '快门自动看图贴' : '先冲底片再贴纸'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    cameraSfx.tick();
                    setOpenSheet('director');
                  }}
                  className={`wiu-cam-pill ${
                    directorStatus !== DIRECTOR_STATUS.IDLE ? 'is-active' : ''
                  }`}
                >
                  <Clapperboard size={12} />
                  {directorStatus !== DIRECTOR_STATUS.IDLE
                    ? `导演 ${directorShotCount}/${directorSessionDataRef.current?.maxShots || directorSettings.maxShots}`
                    : '角色导演'}
                </button>

                <div className="flex items-center gap-1.5">
                  {liveCameraOn ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          cameraSfx.tick();
                          const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
                          setFacingMode(nextFacing);
                          void startLiveCamera(nextFacing);
                        }}
                        className="wiu-cam-pill"
                        aria-label="切换前后镜头"
                      >
                        <RefreshCcw size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          cameraSfx.tick();
                          stopLiveCamera();
                        }}
                        className="wiu-cam-pill"
                      >
                        <VideoOff size={12} />
                        关镜头
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        cameraSfx.knob();
                        void startLiveCamera();
                      }}
                      className="wiu-cam-pill"
                    >
                      <Camera size={12} />
                      实时镜头
                    </button>
                  )}
                </div>
              </div>

              {liveCameraOn ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="wiu-cam-finder-media"
                  style={{
                    ...previewFilmStyle,
                    transform: facingMode === 'user' ? 'scaleX(-1)' : undefined,
                  }}
                />
              ) : importedPhotoUrl ? (
                <>
                  <img
                    src={importedPhotoUrl}
                    alt="当前装入底片"
                    className="wiu-cam-finder-media"
                    style={previewFilmStyle}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      cameraSfx.tick();
                      fileInputRef.current?.click();
                    }}
                    className="wiu-cam-pill absolute bottom-2.5 left-2.5 z-[4]"
                  >
                    <ImagePlus size={12} />
                    换一张底片
                  </button>
                </>
              ) : (
                <div
                  className="wiu-cam-standby cursor-pointer"
                  onClick={() => {
                    cameraSfx.tick();
                    fileInputRef.current?.click();
                  }}
                >
                  <div className="grid h-14 w-14 place-items-center rounded-2xl border border-[#d9bb8c]/35 bg-white/5 text-[#e8c68e]">
                    <ImagePlus size={26} />
                  </div>
                  <div className="text-[14px] font-bold text-[#f6e8d4]">从相册装入一张照片</div>
                  <p className="m-0 max-w-[200px] text-[11px] leading-relaxed text-[#cbb59a]">
                    选好风景、美食或日常照后按下快门，即可叠加角色 Q 版贴纸合拍
                  </p>
                </div>
              )}

              {hasFinderMedia && !film.unfiltered ? (
                <>
                  <div className="wiu-cam-film-grain" aria-hidden="true" />
                  <div className="wiu-cam-vig" />
                </>
              ) : null}
              {hasFinderMedia && flashOn ? <div className="wiu-cam-flash-preview" aria-hidden="true" /> : null}
              <svg
                className="wiu-cam-marks"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <g
                  fill="none"
                  stroke="rgba(255,255,255,0.5)"
                  strokeWidth="0.5"
                  vectorEffect="non-scaling-stroke"
                >
                  <path vectorEffect="non-scaling-stroke" d="M6 13V6h7M87 6h7v7M94 87v7h-7M13 94H6v-7" />
                  <path vectorEffect="non-scaling-stroke" d="M47 50h6M50 47v6" />
                </g>
              </svg>

              {hasFinderMedia && showDate ? (
                <div className="wiu-cam-datestamp">{formatDateStamp()}</div>
              ) : null}
              {directorStatus !== DIRECTOR_STATUS.IDLE &&
              directorStatus !== DIRECTOR_STATUS.REVIEW ? (
                <CameraDirectorPanel
                  character={currentChar}
                  status={directorStatus}
                  line={directorLine}
                  shotCount={directorShotCount}
                  maxShots={directorSessionDataRef.current?.maxShots || directorSettings.maxShots}
                  onPause={handleDirectorPause}
                  onResume={handleDirectorResume}
                  onExit={() => exitDirectorMode()}
                />
              ) : null}
              {countdownNum > 0 ? <div className="wiu-cam-count">{countdownNum}</div> : null}
              <div key={irisSnapKey} className={`wiu-cam-iris ${irisSnapKey > 0 ? 'is-snap' : ''}`} />
            </div>
          </div>

          <div className="wiu-cam-info">
            <button
              type="button"
              className="wiu-cam-memo"
              onClick={() => {
                cameraSfx.knob();
                setAutoExpandCharId(null);
                setOpenSheet('char');
              }}
            >
              {currentChar?.avatar ? (
                <img
                  src={currentChar.avatar}
                  alt={currentChar.name}
                  className="h-5 w-5 flex-none rounded-full object-cover"
                />
              ) : (
                <User size={14} className="flex-none text-[#d9bb8c]" />
              )}
              <span className="truncate">{currentChar ? currentChar.name : '选合影角色'}</span>
            </button>

            <button
              type="button"
              className="wiu-cam-memo"
              onClick={() => {
                cameraSfx.knob();
                setOpenSheet('film');
              }}
            >
              <span
                className="wiu-cam-memo-card"
                style={{ '--lab': film.lab, '--band': film.band }}
              />
              <span className="truncate">{film.name}</span>
            </button>

            <div
              key={sprocketAdvKey}
              className={`wiu-cam-sprocket ${sprocketAdvKey > 0 ? 'is-adv' : ''}`}
            >
              <i />
            </div>

            <span className="wiu-cam-frameno">
              {film.unfiltered ? '原片' : `No.${pad2(currentFrameNo)}`}
            </span>

            <button
              type="button"
              className="wiu-cam-snd"
              aria-label={soundOn ? '关闭机械音效' : '开启机械音效'}
              onClick={() => {
                const next = setCameraSoundEnabled(!soundOn);
                setSoundOn(next);
                if (next) cameraSfx.tick();
              }}
            >
              {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
          </div>

          <footer className="wiu-cam-bottom">
            <div className="wiu-cam-bgrp is-l">
              <button
                type="button"
                className="wiu-cam-thumb"
                aria-label="打开底片相册"
                onClick={() => {
                  cameraSfx.knob();
                  if (devJob) {
                    setScreen('dev');
                    return;
                  }
                  setUnseenReadyCount(0);
                  setOpenSheet('gallery');
                }}
              >
                <span
                  className="wiu-cam-thumb-img"
                  style={{
                    backgroundImage: latestPhoto
                      ? `url(${latestPhoto.exportedThumbnail || latestPhoto.thumbnail})`
                      : undefined,
                  }}
                >
                  {devJob ? (
                    <span className="wiu-cam-thumb-ring">
                      {Math.round((devMeta?.progress || 0.2) * 100)}%
                    </span>
                  ) : null}
                </span>
                {unseenReadyCount > 0 ? <i className="wiu-cam-badge" /> : null}
              </button>
              <span className="wiu-cam-foil">相册</span>
            </div>

            <button
              type="button"
              className="wiu-cam-shutter"
              disabled={isShooting}
              aria-label="按下快门"
              onClick={handleShoot}
            >
              <span className="wiu-cam-shutter-core" />
            </button>

            <div className="wiu-cam-bgrp is-r">
              <button
                type="button"
                className="wiu-cam-filmbtn"
                aria-label="更换胶卷"
                onClick={() => {
                  cameraSfx.knob();
                  setOpenSheet('film');
                }}
              >
                <FilmCanisterIcon film={film} />
              </button>
              <span className="wiu-cam-foil">胶卷</span>
            </div>
          </footer>
        </section>

        {/* ============ 2. 红光暗房显影屏 ============ */}
        <section
          className={`wiu-cam-screen wiu-cam-dev ${screen === 'dev' ? '' : 'is-off'}`}
          aria-label="红光暗房显影"
        >
          <div className="flex items-center justify-between px-5 pb-2 pt-[calc(18px+env(safe-area-inset-top,0px))]">
            <h2 className="m-0 text-[16px] font-bold text-[#ffd6c8]">暗房显影</h2>
            <div className="wiu-cam-lamp" aria-hidden="true" />
            <span style={{ fontFamily: 'var(--cam-mono)', color: '#ff9a6e', fontSize: '13px' }}>
              No.{pad2(devJob?.no || 1)}
            </span>
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-2">
            <div className="wiu-cam-tray">
              <div
                className="wiu-cam-tray-photo"
                style={{
                  width: devJob?.ratio === '1:1' ? '220px' : '196px',
                  height: devJob?.ratio === '1:1' ? '220px' : '262px',
                }}
              >
                {devJob?.previewUrl ? (
                  <img
                    src={devJob.previewUrl}
                    alt="显影中的底片"
                    className="block h-full w-full object-cover transition-all duration-700"
                    style={{
                      filter: `brightness(${(devMeta?.progress || 0.25) * 1.05}) contrast(${
                        2 - (devMeta?.progress || 0.25)
                      }) blur(${Math.max(0, (1 - (devMeta?.progress || 0.25)) * 6)}px)`,
                    }}
                  />
                ) : null}
                <div className="wiu-cam-ripple" />
              </div>
            </div>
          </div>

          <ol className="m-0 grid list-none gap-2 px-8 pt-2 text-[12px]">
            {DEV_STEP_LABELS.map((label, idx) => {
              const curStep = devMeta?.step ?? 0;
              const isDone = curStep > idx;
              const isRun = curStep === idx;
              if (!devJob?.isVision && idx > 0) return null;
              return (
                <li
                  key={label}
                  className="flex items-center gap-2.5 transition-opacity"
                  style={{ opacity: isDone || isRun ? 1 : 0.4 }}
                >
                  <i className={`wiu-cam-sled ${isDone ? 'is-done' : isRun ? 'is-run' : ''}`} />
                  <span>{label}</span>
                </li>
              );
            })}
          </ol>

          <div className="mx-8 mt-3 h-2 overflow-hidden rounded-full bg-[#3a1510]">
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${Math.round((devMeta?.progress || 0.2) * 100)}%`,
                background: 'linear-gradient(90deg, #c43d22, #ff8a5c)',
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-6 pb-[calc(24px+env(safe-area-inset-bottom,0px))] pt-4">
            <p className="m-0 text-[11px] leading-relaxed text-[#c99484]">
              {devJob?.note || '正在显影中，可以先回去拍下一张，好了会提醒你。'}
            </p>
            <button
              type="button"
              onClick={() => {
                cameraSfx.knob();
                setScreen('cam');
              }}
              className="flex-none cursor-pointer rounded-xl border-0 bg-[#3a1611] px-4 py-2.5 text-[12px] font-semibold text-[#ffd2c2] shadow-md transition-transform active:translate-y-0.5"
            >
              回去继续拍
            </button>
          </div>
        </section>

        {/* ============ 3. 多图层贴纸编辑屏 ============ */}
        <CameraEditorScreen
          active={screen === 'edit'}
          photo={activePhoto}
          basePhotoUrl={activePhotoUrl}
          comparePhotoUrl={activeOriginalPhotoUrl}
          layers={editorLayers}
          activeStyle={activeStyle}
          filmIntensity={filmIntensity}
          frameId={frameId}
          isFilmRendering={isFilmRendering}
          stickerCount={stickers.length}
          isVisionBusy={isGeneratingSticker}
          regenLayerId={regenLayerId}
          isExporting={isExporting}
          onBack={() => {
            void flushPendingLayerSave();
            setScreen('cam');
          }}
          onOpenLibrary={() => setOpenSheet('library')}
          onOpenQuickPreset={() => setOpenSheet('preset')}
          onOpenFramePicker={() => setOpenSheet('frame')}
          onUpdateLayers={handleUpdateEditorLayers}
          onClearFresh={handleClearLayerFresh}
          onToggleWhiteBorder={handleToggleWhiteBorder}
          onRegenLayer={handleRegenLayer}
          onChangeStyle={handleChangeStyle}
          onChangeFilmIntensity={handleChangeFilmIntensity}
          onRestoreOriginal={() => void handleChangeFilmIntensity(0)}
          onVisionAddSticker={handleVisionAddInEditor}
          onExport={handleExport}
        />

        {/* ============ 底部抽屉集合 ============ */}
        {openSheet === 'director' ? (
          <CameraDirectorSheet
            character={currentChar}
            settings={directorSettings}
            liveCameraOn={liveCameraOn}
            onChange={handleDirectorSettingsChange}
            onAuthorize={handleDirectorAuthorize}
            onClose={() => setOpenSheet(null)}
          />
        ) : null}

        {openSheet === 'film' ? (
          <FilmSelectSheet
            currentFilmId={film.id}
            onSelectFilm={(nextFilm) => {
              setFilm(nextFilm);
              setFramesLeft(nextFilm.unfiltered ? null : nextFilm.frames);
              try {
                localStorage.setItem('wiu_camera_film_id', nextFilm.id);
              } catch {
                // 忽略
              }
              setOpenSheet(null);
              cameraSfx.advance();
              showToast(nextFilm.unfiltered
                ? '已切换原片模式，不消耗胶卷张数'
                : `已装入 ${nextFilm.name}，共 ${nextFilm.frames} 张`);
            }}
            onClose={() => setOpenSheet(null)}
          />
        ) : null}

        {openSheet === 'frame' ? (
          <CameraFrameSheet
            currentFrameId={frameId}
            onSelect={(nextFrameId) => void handleChangeFrame(nextFrameId)}
            onClose={() => setOpenSheet(null)}
          />
        ) : null}

        {openSheet === 'char' ? (
          <CharacterSelectSheet
            characters={characters}
            selectedCharId={selectedCharId}
            autoExpandCharId={autoExpandCharId}
            onSelectCharacter={(char) => {
              setSelectedCharId(char.id);
              showToast(`已选择合影角色：${char.name}`);
            }}
            onCharacterAppearanceUpdated={(charId, newAppearance) => {
              setCharacters((prev) =>
                prev.map((c) =>
                  String(c.id) === String(charId) ? { ...c, imageAppearance: newAppearance } : c
                )
              );
            }}
            onToast={showToast}
            onClose={() => {
              setAutoExpandCharId(null);
              setOpenSheet(null);
            }}
          />
        ) : null}

        {openSheet === 'library' ? (
          <StickerLibrarySheet
            stickers={stickers}
            currentChar={currentChar}
            onPickSticker={handlePickFromLibrary}
            onToggleFavorite={async (stickerId, nextFav) => {
              await toggleCameraStickerFavorite(stickerId, nextFav);
              if (mountedRef.current) {
                setStickers((prev) =>
                  prev.map((s) => (s.id === stickerId ? { ...s, favorite: nextFav } : s))
                );
              }
            }}
            onDeleteSticker={async (stickerId) => {
              await deleteCameraSticker(stickerId);
              if (mountedRef.current) {
                setStickers((prev) => prev.filter((s) => s.id !== stickerId));
                showToast('已从贴纸库删除');
              }
            }}
            onOpenQuickPreset={() => setOpenSheet('preset')}
            onClose={() => setOpenSheet(null)}
          />
        ) : null}

        {openSheet === 'preset' ? (
          <QuickPresetSheet
            currentChar={currentChar}
            includeArtistTags={includeArtistTags}
            onToggleArtistTags={setIncludeArtistTags}
            isGenerating={isGeneratingSticker}
            onGenerate={handleQuickPresetGenerate}
            onOpenCharSelect={() => {
              setAutoExpandCharId(null);
              setOpenSheet('char');
            }}
            onClose={() => setOpenSheet(null)}
          />
        ) : null}

        {openSheet === 'gallery' ? (
          <GallerySheet
            photos={photos}
            onOpenPhoto={(photo) => void openPhotoInEditor(photo)}
            onDeletePhoto={async (photoId) => {
              await removeCameraPhoto(photoId, { toastMessage: '已删除底片' });
            }}
            onClose={() => setOpenSheet(null)}
          />
        ) : null}

        {openSheet === 'export' && exportPayload ? (
          <ExportPrintSheet
            exportDataUrl={exportPayload.dataUrl}
            caption={exportPayload.caption}
            dateText={exportPayload.dateText}
            backMessage={exportPayload.backMessage}
            canGenerateMessage={exportPayload.messageEligible === true}
            onGenerateMessage={handleGeneratePhotoMessage}
            isGeneratingMessage={isGeneratingMessage}
            onDownload={handleDownloadExport}
            onSendToChat={handleSendToChatClick}
            isSendingToChat={isSendingToChat}
            onClose={() => setOpenSheet(null)}
          />
        ) : null}

        {openSheet === 'chatPicker' && chatPickerState ? (
          <ChatTargetSheet
            characterName={chatPickerState.characterName}
            chats={chatPickerState.chats}
            isSending={isSendingToChat}
            onPickChat={(chat) =>
              void executeSendToSpecificChat(chat, chatPickerState.payload)
            }
            onClose={() => {
              setChatPickerState(null);
              setOpenSheet('export');
            }}
          />
        ) : null}

        {directorReview ? (
          <CameraDirectorReview
            photo={directorReview.photo}
            evaluation={directorReview.evaluation}
            onKeep={() => queueNextDirectorRound('很好，这一张收好。稍微调整一下，我们继续。')}
            onRetake={handleDirectorRetake}
          />
        ) : null}

        {toastText ? (
          <div className="wiu-cam-toast wiu-cam-metal wiu-cam-engr">{toastText}</div>
        ) : null}
        <div key={flashGoKey} className={`wiu-cam-flashfx ${flashGoKey > 0 ? 'is-go' : ''}`} />
      </div>
    </div>
  );
};

export default CameraPage;

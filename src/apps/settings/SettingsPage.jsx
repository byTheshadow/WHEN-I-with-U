import StickerCandidateSetting from './StickerCandidateSetting';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Cpu,
    Database,
  Download,
  Globe,
  HardDrive,
  Heart,
  ImageOff,
  Key,
  Moon,
  Music,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Bell,
  Sparkles,
  Snowflake,
  Sliders,
  Trash2,
  Upload,
  X,
  XCircle,
  Volume2,
} from 'lucide-react';
import GlassCard from '../../components/GlassCard';

import HubBackgroundSettings from '../../components/HubBackgroundSettings';
import PwaIconSettings from '../../components/PwaIconSettings';
import { applyPwaIcon } from '../../services/pwaIconService';
import AppNameDisplaySettings from './AppNameDisplaySettings';
import AccessibilitySettings from './AccessibilitySettings';
import { APP_NAME_DISPLAY_EN } from '../hub/useAppNameDisplayMode';
import HubHeaderLayoutSettings from './HubHeaderLayoutSettings';
import HubHomeStyleSettings from './HubHomeStyleSettings';
import LoveProfileSettings from '../messages/loveProfile/LoveProfileSettings';
import BirthdaySettings from './BirthdaySettings';
import { HUB_HEADER_LAYOUT_CLASSIC } from '../hub/hubHeaderLayouts/registry';

import PetWidgetSettings from '../pet/PetWidgetSettings';

import ConfirmModal from '../../components/ConfirmModal';
import DailyOfferingSettings from '../daily-offering/DailyOfferingSettings';
import GitHubBackupSettings from './github-backup/GitHubBackupSettings';
import BondConnection from './mcp/BondConnection';
import { requestNotificationPermission } from '../../services/aiService';
import { Send, Cloud, Radio } from 'lucide-react'; // 补上图标
import { registerCloudPush } from '../../services/cloudPushService';
import { syncApiConfigToCloud } from '../../services/cloudApiConfigSync';
import soundService from '../../services/soundService';
import {
  setNewYearAtmosphereEnabled,
  NEW_YEAR_ATMOSPHERE_SETTING_KEY,
} from '../../services/newYearAtmosphereService';
import {
  setWinterAtmosphereEnabled,
  WINTER_ATMOSPHERE_SETTING_KEY,
} from '../../services/winterAtmosphereService';

import VisionApiSettings from '../../components/settings/VisionApiSettings';
import VideoApiSettings from '../../components/settings/VideoApiSettings';



import {
  DEFAULT_PRELOADER_QUOTE_CONFIG,
  createPreloaderQuoteCategory,
  normalizePreloaderQuoteConfig,
  savePreloaderQuoteConfig,
} from '../../services/preloaderQuoteService';




import db from '../../db';
import {
  getLockscreenQuotes,
  saveLockscreenQuotes,
  getLockscreenCompanionEnabled,
  setLockscreenCompanionEnabled,
  isLockscreenCompanionRunning,
  getLockscreenCompanionStatus,
  startLockscreenCompanion,
  stopLockscreenCompanion,
} from '../../services/lockscreenService';

import {
  generateBackupData,
  restoreBackupData,
} from '../../services/backupService';

const formatBytes = (bytes = 0) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );

  return `${(bytes / (1024 ** index)).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

export const SettingsPage = ({
  onBack,
  onOpenManual,
  currentTheme,
  onChangeTheme,
  currentGlassStyle,
  onChangeGlassStyle,
  showTitle,
  onToggleTitle,
  currentHubBackground,
  onChangeHubBackground,
}) => {

  const importInputRef = useRef(null);
  const saveToastTimerRef = useRef(null);

  const [draftTheme, setDraftTheme] = useState(currentTheme);
// 玻璃质感风格（毛玻璃 frosted / 液态玻璃 liquid）：跟 draftTheme 一样
// 走 App.jsx 的 onChangeGlassStyle 回写，另外再多存一份到 db.settings
// 里（theme 目前没有持久化，glassStyle 这里补上，App.jsx 启动时会从
// 这个 key 读回来）。
const [draftGlassStyle, setDraftGlassStyle] = useState(
  currentGlassStyle || 'frosted',
);
const [draftShowTitle, setDraftShowTitle] = useState(showTitle);
const [draftHubBackground, setDraftHubBackground] = useState(
  currentHubBackground || '',
);
const [draftPwaIcon, setDraftPwaIcon] = useState('');
  const [winterAtmosphereEnabled, setWinterAtmosphereEnabledState] = useState(true);
  const winterAtmosphereInteractionRef = useRef(0);
  const [newYearAtmosphereEnabled, setNewYearAtmosphereEnabledState] = useState(true);
  const newYearAtmosphereInteractionRef = useRef(0);

// 应用名称显示模式（英文 / 英文+中文），不经过 App.jsx 转发，
// 直接读写 db.settings，首页滑块通过 useAppNameDisplayMode 订阅。
const [draftAppNameDisplayMode, setDraftAppNameDisplayMode] = useState(
  APP_NAME_DISPLAY_EN,
);
const [initialAppNameDisplayMode, setInitialAppNameDisplayMode] = useState(
  APP_NAME_DISPLAY_EN,
);

// 主页版式（资料卡 + 图片墙用哪种版式展示），跟应用名称显示模式一样
// 直接读写 db.settings，首页通过 useHubHeaderLayout 订阅。
const [draftHubHeaderLayout, setDraftHubHeaderLayout] = useState(
  HUB_HEADER_LAYOUT_CLASSIC,
);
const [initialHubHeaderLayout, setInitialHubHeaderLayout] = useState(
  HUB_HEADER_LAYOUT_CLASSIC,
);

const [preloaderQuoteConfig, setPreloaderQuoteConfig] = useState(
  DEFAULT_PRELOADER_QUOTE_CONFIG,
);
const [newCategoryName, setNewCategoryName] = useState('');
const [newCategoryQuoteInputs, setNewCategoryQuoteInputs] = useState({});


  const [autoMessage, setAutoMessage] = useState(false);
  const [frequency, setFrequency] = useState('moderate');
  const [npcAutoPost, setNpcAutoPost] = useState(true);
  // 角色本人的生活动态圈主动发帖：跟上面 NPC 那个开关是两件独立的事，
  // 默认开启（不改变老用户已有的行为）。
  const [characterAutoPost, setCharacterAutoPost] = useState(true);
  // 平行轨迹后台静默扫描：默认关闭——平行轨迹改成只在用户打开那个页面
  // 时才检查/生成，不想要这个新默认行为的话可以在这里打开，恢复成
  // "App 开着就每小时在背后自动补写"的旧行为。
  const [parallelOrbitAutoSchedule, setParallelOrbitAutoSchedule] = useState(false);
  const [quietHours, setQuietHours] = useState({
    enabled: true,
    start: '23:00',
    end: '08:00',
  });

  const [apiConfig, setApiConfig] = useState({
    baseUrl: '',
    apiKey: '',
    model: '',
  });

  // 备用 API：主 API 请求失败（网络错误/任何非 2xx 状态码）时自动顶上，
  // 只在填了 baseUrl + apiKey 时才生效，不需要额外开关。目前只覆盖
  // 主聊天（messages）和 offline 线下场景邀约，两者共用同一段底层
  // 请求代码（aiService.js 的 performFetchAiCompletionWithTools）。
    const [apiConfigBackup, setApiConfigBackup] = useState({
    baseUrl: '',
    apiKey: '',
    model: '',
  });

  // 联网搜索：跟主 API / 备用 API 完全独立的第三份 OpenAI 兼容配置，角色
  // 自主决定要不要用（webSearchTool.js），不填就相当于没有这个功能，
  // 不影响现有任何使用。
  const [webSearchApiConfig, setWebSearchApiConfig] = useState({
    baseUrl: '',
    apiKey: '',
    model: '',
  });

  const [lockscreenQuotes, setLockscreenQuotes] = useState([]);
  const [newQuoteInput, setNewQuoteInput] = useState('');
 const [isCompanionEnabled, setIsCompanionEnabled] = useState(false);
const [isCompanionRunning, setIsCompanionRunning] = useState(false);
const [isCompanionLoading, setIsCompanionLoading] = useState(true);

  const getNotificationPermission = () => {
    if (typeof Notification === 'undefined') {
      return 'unsupported';
    }

    return Notification.permission;
  };

  const [notificationStatus, setNotificationStatus] = useState(
    getNotificationPermission,
  );

  const [isRequestingNotification, setIsRequestingNotification] =
    useState(false);



  const [models, setModels] = useState([]);
  const [apiStatus, setApiStatus] = useState('idle');
  // 备用 API 自己的一份模型列表/连通状态，跟主 API 的 models/apiStatus 分开，
  // 互不影响。
   const [modelsBackup, setModelsBackup] = useState([]);
  const [apiStatusBackup, setApiStatusBackup] = useState('idle');
  // 联网搜索自己的一份模型列表/连通状态，跟主 API、备用 API 都互不影响。
  const [modelsWebSearch, setModelsWebSearch] = useState([]);
  const [apiStatusWebSearch, setApiStatusWebSearch] = useState('idle');
  const [storageInfo, setStorageInfo] = useState({
    supported: true,
    usage: 0,
    quota: 0,
  });

  const [dataStatus, setDataStatus] = useState({
    type: 'idle',
    message: '',
  });

  const [saveStatus, setSaveStatus] = useState({
    type: 'idle',
    message: '',
  });

  // 云端离线推送状态
  const [cloudPushEnabled, setCloudPushEnabled] = useState(false);
  const [cloudServerUrl, setCloudServerUrl] = useState('');
  const [cloudVapidKey, setCloudVapidKey] = useState('');
  const [isSyncingPush, setIsSyncingPush] = useState(false);

    // 伴侣消息提示音状态
  const [soundEnabled, setSoundEnabledState] = useState(() => soundService.getSoundEnabled());
  const [soundPreset, setSoundPresetState] = useState(() => soundService.getCurrentPreset());

  const handleToggleSound = (enabled) => {
    soundService.setSoundEnabled(enabled);
    setSoundEnabledState(enabled);
  };

  const handleToggleWinterAtmosphere = async (enabled) => {
    const interactionId = winterAtmosphereInteractionRef.current + 1;
    winterAtmosphereInteractionRef.current = interactionId;
    setWinterAtmosphereEnabledState(enabled);

    try {
      await setWinterAtmosphereEnabled(enabled);
    } catch (error) {
      console.error('Unable to save winter atmosphere setting:', error);
      if (winterAtmosphereInteractionRef.current === interactionId) {
        setWinterAtmosphereEnabledState(!enabled);
      }
      showSaveResult('error', '冬季氛围设置保存失败，请稍后重试。');
    }
  };

  const handleToggleNewYearAtmosphere = async (enabled) => {
    const interactionId = newYearAtmosphereInteractionRef.current + 1;
    newYearAtmosphereInteractionRef.current = interactionId;
    setNewYearAtmosphereEnabledState(enabled);

    try {
      await setNewYearAtmosphereEnabled(enabled);
    } catch (error) {
      console.error('Unable to save New Year atmosphere setting:', error);
      if (newYearAtmosphereInteractionRef.current === interactionId) {
        setNewYearAtmosphereEnabledState(!enabled);
      }
      showSaveResult('error', '新年氛围设置保存失败，请稍后重试。');
    }
  };

  const handleSelectSoundPreset = (presetId) => {
    soundService.setCurrentPreset(presetId);
    setSoundPresetState(presetId);
    soundService.preview(presetId); // 点击时试听一声
  };


  // 从本地 db.settings 恢复已有配置
  useEffect(() => {
    (async () => {
      const saved = await db.settings.get('cloudPushConfig');
      if (saved?.value) {
        setCloudPushEnabled(saved.value.enabled || false);
        setCloudServerUrl(saved.value.serverUrl || '');
        setCloudVapidKey(saved.value.vapidPublicKey || '');
      }
    })();
  }, []);

  // 点击绑定/更新按钮
  const handleSyncCloudPush = async () => {
    setIsSyncingPush(true);
    try {
      await registerCloudPush({
        serverUrl: cloudServerUrl,
        vapidPublicKey: cloudVapidKey,
      });

      // 保存到本地数据库
      await db.settings.put({
        key: 'cloudPushConfig',
        value: {
          enabled: true,
          serverUrl: cloudServerUrl,
          vapidPublicKey: cloudVapidKey,
        },
      });
      const handleSyncCloudPush = async () => {
    setIsSyncingPush(true);
    try {
      // 只有这步真正通过，才继续往下走
      await registerCloudPush({
        serverUrl: cloudServerUrl,
        vapidPublicKey: cloudVapidKey,
      });

      // 真正保存到本地数据库
      await db.settings.put({
        id: 'cloudPushConfig',
        value: {
          enabled: true,
          serverUrl: cloudServerUrl,
          vapidPublicKey: cloudVapidKey,
        },
      });

      setCloudPushEnabled(true);
      alert('离线主动唤醒绑定成功！凭证已真正保存至服务器。');
    } catch (err) {
      // 失败时，绝不开启通道，并把真实报错弹出来
      setCloudPushEnabled(false);
      alert(`绑定失败:\n${err.message}`);
    } finally {
      setIsSyncingPush(false);
    }
  };

      setCloudPushEnabled(true);
      alert('离线主动唤醒绑定成功！现在你可以清掉后台并息屏了。');
    } catch (err) {
      alert(err.message || '绑定失败，请检查配置与网络');
    } finally {
      setIsSyncingPush(false);
    }
  };

  const [isSaving, setIsSaving] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [pendingImport, setPendingImport] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);

  const updateStorageEstimate = async () => {
    if (!navigator.storage || !navigator.storage.estimate) {
      setStorageInfo({
        supported: false,
        usage: 0,
        quota: 0,
      });
      return;
    }

    try {
      const estimate = await navigator.storage.estimate();

      setStorageInfo({
        supported: true,
        usage: estimate.usage || 0,
        quota: estimate.quota || 0,
      });
    } catch (error) {
      console.error('Unable to estimate storage usage:', error);

      setStorageInfo({
        supported: false,
        usage: 0,
        quota: 0,
      });
    }
  };

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const winterAtmosphereLoadId = winterAtmosphereInteractionRef.current;
        const savedSettings = await db.settings.toArray();

        const settingMap = savedSettings.reduce((result, item) => {
          result[item.key] = item.value;
          return result;
        }, {});

        if (typeof settingMap.theme === 'string') {
          setDraftTheme(settingMap.theme);
        }

        if (typeof settingMap.glassStyle === 'string') {
          setDraftGlassStyle(settingMap.glassStyle);
        }

        if (typeof settingMap.showTitle === 'boolean') {
          setDraftShowTitle(settingMap.showTitle);
        }

 if (typeof settingMap.hubBackground === 'string') {
  setDraftHubBackground(settingMap.hubBackground);
}

        if (typeof settingMap.pwaIcon === 'string') {
  setDraftPwaIcon(settingMap.pwaIcon);
}

        if (
          winterAtmosphereInteractionRef.current === winterAtmosphereLoadId
          && typeof settingMap[WINTER_ATMOSPHERE_SETTING_KEY] === 'boolean'
        ) {
          setWinterAtmosphereEnabledState(settingMap[WINTER_ATMOSPHERE_SETTING_KEY]);
        }

        const newYearAtmosphereLoadId = newYearAtmosphereInteractionRef.current;
        if (
          newYearAtmosphereInteractionRef.current === newYearAtmosphereLoadId
          && typeof settingMap[NEW_YEAR_ATMOSPHERE_SETTING_KEY] === 'boolean'
        ) {
          setNewYearAtmosphereEnabledState(settingMap[NEW_YEAR_ATMOSPHERE_SETTING_KEY]);
        }

        if (typeof settingMap.appNameDisplayMode === 'string') {
  setDraftAppNameDisplayMode(settingMap.appNameDisplayMode);
  setInitialAppNameDisplayMode(settingMap.appNameDisplayMode);
}

        if (typeof settingMap.hubHeaderLayout === 'string') {
  setDraftHubHeaderLayout(settingMap.hubHeaderLayout);
  setInitialHubHeaderLayout(settingMap.hubHeaderLayout);
}


        if (settingMap.preloaderQuoteConfig) {
  setPreloaderQuoteConfig(
    normalizePreloaderQuoteConfig(settingMap.preloaderQuoteConfig),
  );
}


        if (typeof settingMap.autoMessage === 'boolean') {
          setAutoMessage(settingMap.autoMessage);
        }

          if (typeof settingMap.frequency === 'string') {
          setFrequency(settingMap.frequency);
        }

        if (typeof settingMap.snapshotNpcAutoPostEnabled === 'boolean') {
          setNpcAutoPost(settingMap.snapshotNpcAutoPostEnabled);
        }
        if (typeof settingMap.snapshotCharacterAutoPostEnabled === 'boolean') {
          setCharacterAutoPost(settingMap.snapshotCharacterAutoPostEnabled);
        }
        if (typeof settingMap.parallelOrbitAutoScheduleEnabled === 'boolean') {
          setParallelOrbitAutoSchedule(settingMap.parallelOrbitAutoScheduleEnabled);
        }
        if (
          settingMap.quietHours &&
          typeof settingMap.quietHours === 'object'
        ) {
          setQuietHours((previous) => ({
            ...previous,
            ...settingMap.quietHours,
          }));
        }

                if (
          settingMap.apiConfig &&
          typeof settingMap.apiConfig === 'object'
        ) {
          setApiConfig((previous) => ({
            ...previous,
            ...settingMap.apiConfig,
          }));
        }

                if (
          settingMap.apiConfigBackup &&
          typeof settingMap.apiConfigBackup === 'object'
        ) {
          setApiConfigBackup((previous) => ({
            ...previous,
            ...settingMap.apiConfigBackup,
          }));
        }

        if (
          settingMap.webSearchApiConfig &&
          typeof settingMap.webSearchApiConfig === 'object'
        ) {
          setWebSearchApiConfig((previous) => ({
            ...previous,
            ...settingMap.webSearchApiConfig,
          }));
        }

       const [
  quotes,
  savedCompanionEnabled,
] = await Promise.all([
  getLockscreenQuotes(),
  getLockscreenCompanionEnabled(),
]);

setLockscreenQuotes(quotes);
setIsCompanionEnabled(savedCompanionEnabled);
setIsCompanionRunning(
  savedCompanionEnabled &&
  isLockscreenCompanionRunning(),
);
setIsCompanionLoading(false);

      } catch (error) {
        console.error('Unable to load settings:', error);
        setIsCompanionLoading(false);
      }
    };

    loadSettings();
    updateStorageEstimate();

    return () => {
      if (saveToastTimerRef.current) {
        clearTimeout(saveToastTimerRef.current);
      }
    };
  }, []);

    useEffect(() => {
    const refreshNotificationStatus = () => {
      setNotificationStatus(getNotificationPermission());
    };

    document.addEventListener(
      'visibilitychange',
      refreshNotificationStatus,
    );

    window.addEventListener('focus', refreshNotificationStatus);

    return () => {
      document.removeEventListener(
        'visibilitychange',
        refreshNotificationStatus,
      );

      window.removeEventListener('focus', refreshNotificationStatus);
    };
  }, []);


  const hasUnsavedChanges =
  draftTheme !== currentTheme ||
  draftGlassStyle !== (currentGlassStyle || 'frosted') ||
  draftShowTitle !== showTitle ||
   draftHubBackground !== (currentHubBackground || '') ||
  draftAppNameDisplayMode !== initialAppNameDisplayMode ||
  draftHubHeaderLayout !== initialHubHeaderLayout ||
  autoMessage !== false ||
    frequency !== 'moderate' ||
  apiConfig.baseUrl !== '' ||
  apiConfig.apiKey !== '' ||
  apiConfig.model !== '';


  const showSaveResult = (type, message) => {
    setSaveStatus({ type, message });

    if (saveToastTimerRef.current) {
      clearTimeout(saveToastTimerRef.current);
    }

    saveToastTimerRef.current = setTimeout(() => {
      setSaveStatus({ type: 'idle', message: '' });
    }, 2500);
  };

    const handleRequestNotificationPermission = async () => {
    if (
      typeof Notification === 'undefined' ||
      notificationStatus === 'unsupported' ||
      notificationStatus === 'granted'
    ) {
      return;
    }

    setIsRequestingNotification(true);

    try {
      // 必须由真实用户点击直接触发
      await requestNotificationPermission();

      setNotificationStatus(getNotificationPermission());
    } catch (error) {
      console.error('Unable to request notification permission:', error);

      setNotificationStatus(getNotificationPermission());
      showSaveResult('error', '通知权限请求失败，请稍后重试。');
    } finally {
      setIsRequestingNotification(false);
    }
  };


  const handleAddQuote = () => {
    const quote = newQuoteInput.trim();

    if (!quote) return;

    if (quote.length > 120) {
      showSaveResult('error', '单条锁屏台词请控制在 120 个字符以内。');
      return;
    }

    if (lockscreenQuotes.includes(quote)) {
      showSaveResult('error', '这条锁屏台词已存在。');
      return;
    }

    setLockscreenQuotes((previous) => [...previous, quote]);
    setNewQuoteInput('');
  };

  const handleEditQuote = (index, value) => {
    setLockscreenQuotes((previous) =>
      previous.map((quote, quoteIndex) =>
        quoteIndex === index ? value.slice(0, 120) : quote,
      ),
    );
  };

  const handleDeleteQuote = (index) => {
    setLockscreenQuotes((previous) =>
      previous.filter((_, quoteIndex) => quoteIndex !== index),
    );
  };

  const handleAddPreloaderCategory = () => {
  const name = newCategoryName.trim();

  if (!name) {
    showSaveResult('error', '请先填写分类名称。');
    return;
  }

  const duplicated = preloaderQuoteConfig.categories.some(
    (category) => category.name === name,
  );

  if (duplicated) {
    showSaveResult('error', '这个分类名称已经存在。');
    return;
  }

  const category = createPreloaderQuoteCategory(name);

  setPreloaderQuoteConfig((previous) => ({
    ...previous,
    activeCategoryId:
      previous.activeCategoryId || category.id,
    categories: [...previous.categories, category],
  }));

  setNewCategoryName('');
};

const handleDeletePreloaderCategory = (categoryId) => {
  setPreloaderQuoteConfig((previous) => {
    const categories = previous.categories.filter(
      (category) => category.id !== categoryId,
    );

    return {
      ...previous,
      categories,
      activeCategoryId:
        previous.activeCategoryId === categoryId
          ? categories[0]?.id || ''
          : previous.activeCategoryId,
    };
  });
};

const handleRenamePreloaderCategory = (categoryId, value) => {
  setPreloaderQuoteConfig((previous) => ({
    ...previous,
    categories: previous.categories.map((category) =>
      category.id === categoryId
        ? { ...category, name: value.slice(0, 40) }
        : category,
    ),
  }));
};

const handleAddPreloaderQuote = (categoryId) => {
  const quote = String(newCategoryQuoteInputs[categoryId] || '').trim();

  if (!quote) return;

  if (quote.length > 120) {
    showSaveResult('error', '单条加载页文案请控制在 120 个字符以内。');
    return;
  }

  setPreloaderQuoteConfig((previous) => ({
    ...previous,
    categories: previous.categories.map((category) => {
      if (category.id !== categoryId) return category;

      if (category.quotes.includes(quote)) {
        return category;
      }

      return {
        ...category,
        quotes: [...category.quotes, quote],
      };
    }),
  }));

  setNewCategoryQuoteInputs((previous) => ({
    ...previous,
    [categoryId]: '',
  }));
};

const handleEditPreloaderQuote = (categoryId, quoteIndex, value) => {
  setPreloaderQuoteConfig((previous) => ({
    ...previous,
    categories: previous.categories.map((category) =>
      category.id === categoryId
        ? {
            ...category,
            quotes: category.quotes.map((quote, index) =>
              index === quoteIndex ? value.slice(0, 120) : quote,
            ),
          }
        : category,
    ),
  }));
};

const handleDeletePreloaderQuote = (categoryId, quoteIndex) => {
  setPreloaderQuoteConfig((previous) => ({
    ...previous,
    categories: previous.categories.map((category) =>
      category.id === categoryId
        ? {
            ...category,
            quotes: category.quotes.filter(
              (_, index) => index !== quoteIndex,
            ),
          }
        : category,
    ),
  }));
};


   const handleToggleCompanion = async () => {
    if (isCompanionLoading) return;

    try {
      if (isCompanionEnabled) {
        const saved = await setLockscreenCompanionEnabled(false);

        if (!saved) {
          showSaveResult(
            'error',
            '锁屏陪伴状态保存失败，请稍后重试。',
          );
          return;
        }

        stopLockscreenCompanion();
        setIsCompanionEnabled;
        setIsCompanionRunning(false);

        showSaveResult(
          'success',
          '锁屏陪伴已关闭。',
        );

        return;
      }

      const saved = await setLockscreenCompanionEnabled(true);

      if (!saved) {
        showSaveResult(
          'error',
          '锁屏陪伴状态保存失败，请稍后重试。',
        );
        return;
      }

      setIsCompanionEnabled(true);

      const character = await db.characters
        .filter((item) => item.isNpc !== true)
        .first();

      const started = await startLockscreenCompanion(
        character || null,
      );

      setIsCompanionRunning(started);

      if (started) {
        showSaveResult(
          'success',
          '锁屏陪伴已开启。',
        );
        return;
      }

      const status = getLockscreenCompanionStatus();

      if (status.status === 'autoplay-blocked') {
        showSaveResult(
          'success',
          '锁屏陪伴已记住。请再点击一次页面，允许手机浏览器启动音频。',
        );
      } else if (status.status === 'media-session-unsupported') {
        showSaveResult(
          'error',
          '当前手机浏览器不支持锁屏媒体卡片，但开启设置已经保存。',
        );
      } else {
        showSaveResult(
          'error',
          '锁屏陪伴暂时无法启动，但开启设置已经保存。',
        );
      }
    } catch (error) {
      console.error(
        'Unable to toggle lockscreen companion:',
        error,
      );

      setIsCompanionRunning(false);

      showSaveResult(
        'error',
        '锁屏陪伴启动失败，但开启设置已经保存。',
      );
    }
  };


  const handleSaveAll = async () => {
    setIsSaving(true);

    try {
      const cleanQuotes = lockscreenQuotes
        .map((quote) => quote.trim())
        .filter(Boolean)
        .filter((quote, index, array) => array.indexOf(quote) === index);
            const cleanPreloaderQuoteConfig = normalizePreloaderQuoteConfig({
      ...preloaderQuoteConfig,
      categories: preloaderQuoteConfig.categories
        .map((category) => ({
          ...category,
          name: category.name.trim(),
          quotes: category.quotes
            .map((quote) => quote.trim())
            .filter(Boolean)
            .filter(
              (quote, index, array) => array.indexOf(quote) === index,
            ),
        }))
        .filter((category) => category.name),
    });


      await db.transaction('rw', db.settings, async () => {
        await db.settings.bulkPut([
          { key: 'theme', value: draftTheme },
          { key: 'glassStyle', value: draftGlassStyle },
          { key: 'showTitle', value: draftShowTitle },
          { key: WINTER_ATMOSPHERE_SETTING_KEY, value: winterAtmosphereEnabled },
                 {
  key: 'hubBackground',
  value: draftHubBackground,
},
          {
  key: 'pwaIcon',
  value: draftPwaIcon,
},
                  {
  key: 'appNameDisplayMode',
  value: draftAppNameDisplayMode,
},
          {
  key: 'hubHeaderLayout',
  value: draftHubHeaderLayout,
},
                 { key: 'autoMessage', value: autoMessage },
          { key: 'frequency', value: frequency },
          { key: 'snapshotNpcAutoPostEnabled', value: npcAutoPost },
          { key: 'snapshotCharacterAutoPostEnabled', value: characterAutoPost },
          { key: 'parallelOrbitAutoScheduleEnabled', value: parallelOrbitAutoSchedule },
          { key: 'quietHours', value: quietHours },
                                    { key: 'apiConfig', value: apiConfig },
          { key: 'apiConfigBackup', value: apiConfigBackup },
          { key: 'webSearchApiConfig', value: webSearchApiConfig },
          {
  key: 'preloaderQuoteConfig',
  value: cleanPreloaderQuoteConfig,
},

        ]);
      });

      // 配了云端、且 API 配置和上次同步的不一样时，把新配置同步给云端。
      // 失败不影响本机保存，只在下面的保存提示里说一声（见 cloudApiConfigSync.js）。
      const cloudApiSync = await syncApiConfigToCloud(apiConfig);

      await saveLockscreenQuotes(cleanQuotes);
      await savePreloaderQuoteConfig(cleanPreloaderQuoteConfig);
setPreloaderQuoteConfig(cleanPreloaderQuoteConfig);


      if (draftTheme !== currentTheme) {
        onChangeTheme(draftTheme);
      }

      if (draftGlassStyle !== (currentGlassStyle || 'frosted')) {
        onChangeGlassStyle(draftGlassStyle);
      }

      if (draftShowTitle !== showTitle) {
        onToggleTitle();
      }

     if (draftHubBackground !== (currentHubBackground || '')) {
  onChangeHubBackground(draftHubBackground);
}

          void applyPwaIcon(draftPwaIcon);

            if (draftAppNameDisplayMode !== initialAppNameDisplayMode) {
  setInitialAppNameDisplayMode(draftAppNameDisplayMode);
}

      if (draftHubHeaderLayout !== initialHubHeaderLayout) {
  setInitialHubHeaderLayout(draftHubHeaderLayout);
}

      if (cloudApiSync.status === 'failed') {
        showSaveResult('error', `配置已保存到本机，但同步到云端失败：${cloudApiSync.message}`);
      } else if (cloudApiSync.status === 'synced') {
        showSaveResult('success', '配置保存成功，API 配置已同步到云端。');
      } else {
        showSaveResult('success', '配置保存成功。');
      }
    } catch (error) {
      console.error('Unable to save all settings:', error);
      showSaveResult('error', '保存失败，请稍后重试。');
    } finally {
      setIsSaving(false);
    }
  };

  const testApiConnection = async () => {
    if (!apiConfig.baseUrl || !apiConfig.apiKey) {
      setApiStatus('error');
      return;
    }

    setApiStatus('testing');

    try {
      const cleanUrl = apiConfig.baseUrl.replace(/\/+$/, '');
      const response = await fetch(`${cleanUrl}/models`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiConfig.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const resData = await response.json();
      const list = Array.isArray(resData.data)
        ? resData.data.map((item) => item.id)
        : [];

      setModels(list);
      setApiStatus('success');

      if (list.length > 0 && !list.includes(apiConfig.model)) {
        setApiConfig((previous) => ({
          ...previous,
          model: list[0],
        }));
      }
    } catch (error) {
      console.error('API connection failed:', error);
      setApiStatus('error');
    }
  };

  // 跟 testApiConnection 逻辑完全一样，只是读写备用 API 自己的一份状态，
  // 两边互不干扰。
  const testApiConnectionBackup = async () => {
    if (!apiConfigBackup.baseUrl || !apiConfigBackup.apiKey) {
      setApiStatusBackup('error');
      return;
    }

    setApiStatusBackup('testing');

    try {
      const cleanUrl = apiConfigBackup.baseUrl.replace(/\/+$/, '');
      const response = await fetch(`${cleanUrl}/models`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiConfigBackup.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const resData = await response.json();
      const list = Array.isArray(resData.data)
        ? resData.data.map((item) => item.id)
        : [];

            setModelsBackup(list);
      setApiStatusBackup('success');

      if (list.length > 0 && !list.includes(apiConfigBackup.model)) {
        setApiConfigBackup((previous) => ({
          ...previous,
          model: list[0],
        }));
      }
    } catch (error) {
      console.error('Backup API connection failed:', error);
      setApiStatusBackup('error');
    }
  };

  // 跟 testApiConnection 逻辑完全一样，只是读写联网搜索自己的一份状态。
  const testApiConnectionWebSearch = async () => {
    if (!webSearchApiConfig.baseUrl || !webSearchApiConfig.apiKey) {
      setApiStatusWebSearch('error');
      return;
    }

    setApiStatusWebSearch('testing');

    try {
      const cleanUrl = webSearchApiConfig.baseUrl.replace(/\/+$/, '');
      const response = await fetch(`${cleanUrl}/models`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${webSearchApiConfig.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const resData = await response.json();
      const list = Array.isArray(resData.data)
        ? resData.data.map((item) => item.id)
        : [];

      setModelsWebSearch(list);
      setApiStatusWebSearch('success');

      if (list.length > 0 && !list.includes(webSearchApiConfig.model)) {
        setWebSearchApiConfig((previous) => ({
          ...previous,
          model: list[0],
        }));
      }
    } catch (error) {
      console.error('Web search API connection failed:', error);
      setApiStatusWebSearch('error');
    }
  };

  const exportDatabase = async () => {
    setIsProcessing(true);
    setDataStatus({ type: 'idle', message: '' });

    try {
      const backup = await generateBackupData();

      const backupBlob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: 'application/json' },
      );

      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, '-');

      const downloadUrl = URL.createObjectURL(backupBlob);
      const downloadLink = document.createElement('a');

      downloadLink.href = downloadUrl;
      downloadLink.download = `when-i-with-u-backup-${timestamp}.json`;

      document.body.appendChild(downloadLink);
      downloadLink.click();

      const warningCount = backup.exportWarnings?.length || 0;

      setDataStatus({
        type: warningCount > 0 ? 'error' : 'success',
        message: warningCount > 0
          ? `数据已导出，但有 ${warningCount} 项内容（图片/语音等）因本地存储已损坏或读取失败被跳过，其余内容正常。详情见控制台。`
          : '数据已安全导出到本地，请妥善保管导出的 JSON 文件。',
      });
    } catch (error) {
      console.error('Database export failed:', error);

      setDataStatus({
        type: 'error',
        message: '导出失败。请检查浏览器存储权限后重试。',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) return;

    setDataStatus({ type: 'idle', message: '' });

    try {
      const content = await file.text();
      const backup = JSON.parse(content);

      if (!backup || backup.format !== 'when-i-with-u-backup' || !backup.data) {
        throw new Error('无效的备份数据结构');
      }

      setPendingImport(backup);
      setConfirmDialog({
        type: 'import',
        title: '恢复本地备份',
        description: '此操作将抹去设备上所有的本地记录并载入备份，确定载入？',
        confirmLabel: '载入备份',
        danger: false,
      });
    } catch (error) {
      console.error('Failed to read backup file:', error);
      setDataStatus({
        type: 'error',
        message: '无效的文件格式，解析失败。请重新确认备份文件合法。',
      });
    }
  };

  const importDatabase = async () => {
    setIsProcessing(true);
    setConfirmDialog(null);

    try {
      const { restoreWarnings } = await restoreBackupData(pendingImport);
      const warningCount = restoreWarnings?.length || 0;

      setPendingImport(null);
      await updateStorageEstimate();

      setDataStatus({
        type: warningCount > 0 ? 'error' : 'success',
        message: warningCount > 0
          ? `备份已恢复，但有 ${warningCount} 项内容（图片/语音等）因备份文件内数据已损坏被跳过，其余内容正常。请刷新页面以重新加载全部设置。`
          : '备份已恢复。请刷新页面以重新加载全部设置。',
      });
    } catch (error) {
      console.error('Database import failed:', error);

      setDataStatus({
        type: 'error',
        message: '恢复失败。当前数据未完成更新，请重新检查备份文件。',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const clearGalleryImages = async () => {
    setIsProcessing(true);
    setConfirmDialog(null);

    try {
      await db.pinnedGallery.clear();
      await updateStorageEstimate();

      setDataStatus({
        type: 'success',
        message: '置顶图集中的图片数据已清理。',
      });
    } catch (error) {
      console.error('Failed to clear gallery images:', error);

      setDataStatus({
        type: 'error',
        message: '清理图片失败，请稍后重试。',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const factoryReset = async () => {
    setIsProcessing(true);
    setConfirmDialog(null);

    try {
      stopLockscreenCompanion();
      setIsCompanionEnabled;

      await db.transaction(
        'rw',
        db.tables,
        async () => {
          await Promise.all(
            db.tables.map((table) => table.clear()),
          );
        },
      );

      setModels([]);
      setApiStatus('idle');
      setPendingImport(null);

      await updateStorageEstimate();

      setDataStatus({
        type: 'success',
        message: '本地数据已清空。请刷新页面以恢复初始界面状态。',
      });
    } catch (error) {
      console.error('Factory reset failed:', error);

      setDataStatus({
        type: 'error',
        message: '清空失败，请稍后重试。',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const runConfirmedAction = () => {
    if (confirmDialog?.type === 'import') importDatabase();
    if (confirmDialog?.type === 'clear-images') clearGalleryImages();
    if (confirmDialog?.type === 'factory-reset') factoryReset();
  };

  const storagePercent =
    storageInfo.quota > 0
      ? (storageInfo.usage / storageInfo.quota) * 100
      : 0;

  return (
    <div className="w-full space-y-6 pb-20 pt-4 text-xs">
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full bg-black/5 p-2 transition-transform active:scale-90 dark:bg-white/5"
          aria-label="返回"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="text-left">
          <h2 className="font-serif text-lg font-bold">设定空间 (Settings)</h2>
          <p className="text-[10px] opacity-60">调校你的空间与专属记忆</p>
        </div>
      </header>

      <GlassCard><StickerCandidateSetting /></GlassCard>

      {/* 1. 主题与视觉设置 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Palette className="h-4 w-4" />
          <span>视觉美学 (Theme Settings)</span>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-2 block opacity-60">空间底色 (Select Theme)</label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
               { id: 'mono-mist', name: 'Mono Mist (水墨灰)' },
{ id: 'cream-latte', name: 'Cream Latte (奶油咖)' },
{ id: 'obsidian-dark', name: 'Obsidian (曜石黑)' },
{ id: 'cyber-velvet', name: 'Cyber Velvet (赛博紫)' },
{ id: 'rose-quartz', name: 'Quartz (暮色粉)' },
{ id: 'high-contrast', name: 'High Contrast (高对比度)' },
              ].map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setDraftTheme(theme.id)}
                  className={`rounded-xl py-3 font-medium transition-all ${
                    draftTheme === theme.id
                      ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                      : 'bg-black/5 dark:bg-white/10 hover:bg-black/10'
                  }`}
                >
                  {theme.name}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-black/5 pt-3 dark:border-white/5">
            <label className="mb-2 block opacity-60">
              玻璃质感 (Glass Style)
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { id: 'frosted', name: 'Frosted (毛玻璃)' },
                { id: 'liquid', name: 'Liquid (液态玻璃)' },
              ].map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setDraftGlassStyle(style.id)}
                  className={`rounded-xl py-3 font-medium transition-all ${
                    draftGlassStyle === style.id
                      ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                      : 'bg-black/5 dark:bg-white/10 hover:bg-black/10'
                  }`}
                >
                  {style.name}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-relaxed opacity-50">
              液态玻璃更透、更亮，卡片边缘会带一圈高光，玻璃感更明显；
              毛玻璃是原本柔和的磨砂质感。
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-black/5 pt-3 dark:border-white/5">
            <div>
              <p className="font-medium">空间文学标题 (Space Title)</p>
              <p className="mt-0.5 text-[10px] opacity-50">
                决定是否在主页和各副应用上方悬挂本空间标题
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDraftShowTitle(!draftShowTitle)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                draftShowTitle ? 'bg-black dark:bg-white' : 'bg-black/10 dark:bg-white/20'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform dark:bg-black ${
                  draftShowTitle ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Palette className="h-4 w-4" />
          <span>无障碍 (Accessibility)</span>
        </div>

        <AccessibilitySettings />
      </GlassCard>

            <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Palette className="h-4 w-4" />
          <span>主界面景色</span>
        </div>

               <HubBackgroundSettings
          value={draftHubBackground}
          onChange={setDraftHubBackground}
        />
      </GlassCard>

     <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Palette className="h-4 w-4" />
          <span>应用桌面图标</span>
        </div>

        <PwaIconSettings
          value={draftPwaIcon}
          onChange={setDraftPwaIcon}
        />
      </GlassCard>

      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Palette className="h-4 w-4" />
          <span>应用名称显示</span>
        </div>

                <AppNameDisplaySettings
          value={draftAppNameDisplayMode}
          onChange={setDraftAppNameDisplayMode}
        />
      </GlassCard>

          <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Palette className="h-4 w-4" />
          <span>主页版式</span>
        </div>

        <HubHeaderLayoutSettings
          value={draftHubHeaderLayout}
          onChange={setDraftHubHeaderLayout}
        />
      </GlassCard>

      <GlassCard className="space-y-4 text-left">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Palette size={16} />
          首页整体风格
        </h3>

        <HubHomeStyleSettings />
      </GlassCard>

      {/* 情感偏好问卷（自带保存，不依赖本页底部的保存按钮） */}
      <GlassCard className="space-y-4 text-left">
        <LoveProfileSettings />
      </GlassCard>

      {/* 我的生日（自带保存和预览） */}
      <BirthdaySettings />

      {/* 2. 加载页文案库 */}
<GlassCard className="space-y-4 text-left">
  <div className="flex items-center gap-2 text-sm font-bold">
    <BookOpen className="h-4 w-4" />
    <span>加载页文案库</span>
  </div>

  <p className="text-[11px] leading-relaxed opacity-60">
    为不同角色建立独立的文案分类。加载页会从当前启用的分类中随机留下文字；没有可用文案时，继续使用原有随机文案。
  </p>

  <div className="space-y-2">
    <label className="block opacity-60">
      新建分类
    </label>

    <div className="flex gap-2">
      <input
        type="text"
        value={newCategoryName}
        onChange={(event) => setNewCategoryName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            handleAddPreloaderCategory();
          }
        }}
        placeholder="例如：角色 A"
        className="min-w-0 flex-1 rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10"
      />

      <button
        type="button"
        onClick={handleAddPreloaderCategory}
        className="rounded-xl bg-black px-4 font-semibold text-white transition-transform active:scale-95 dark:bg-white dark:text-black"
        aria-label="新建分类"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  </div>

  {preloaderQuoteConfig.categories.length > 0 && (
    <div className="space-y-4 border-t border-black/5 pt-4 dark:border-white/5">
      <div>
        <label className="mb-2 block opacity-60">
          加载页当前使用的分类
        </label>

        <select
          value={preloaderQuoteConfig.activeCategoryId}
          onChange={(event) =>
            setPreloaderQuoteConfig((previous) => ({
              ...previous,
              activeCategoryId: event.target.value,
            }))
          }
          className="w-full rounded-xl bg-black/5 p-3 outline-none dark:bg-white/10"
        >
          <option value="">使用原有随机文案</option>

          {preloaderQuoteConfig.categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      {preloaderQuoteConfig.categories.map((category) => (
        <div
          key={category.id}
          className="space-y-3 rounded-2xl bg-black/5 p-3 dark:bg-white/5"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={category.name}
              onChange={(event) =>
                handleRenamePreloaderCategory(
                  category.id,
                  event.target.value,
                )
              }
              className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
              aria-label="分类名称"
            />

            <button
              type="button"
              onClick={() =>
                handleDeletePreloaderCategory(category.id)
              }
              className="rounded-full p-1.5 opacity-50 transition-opacity hover:opacity-100"
              aria-label={`删除${category.name}分类`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2">
            {category.quotes.map((quote, quoteIndex) => (
              <div
                key={`${category.id}-${quoteIndex}`}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={quote}
                  onChange={(event) =>
                    handleEditPreloaderQuote(
                      category.id,
                      quoteIndex,
                      event.target.value,
                    )
                  }
                  className="min-w-0 flex-1 rounded-xl bg-white/60 p-2.5 text-[11px] outline-none dark:bg-black/20"
                  aria-label={`${category.name}文案`}
                />

                <button
                  type="button"
                  onClick={() =>
                    handleDeletePreloaderQuote(
                      category.id,
                      quoteIndex,
                    )
                  }
                  className="rounded-full p-1.5 opacity-50 transition-opacity hover:opacity-100"
                  aria-label="删除文案"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            <div className="flex gap-2">
              <input
                type="text"
                value={newCategoryQuoteInputs[category.id] || ''}
                onChange={(event) =>
                  setNewCategoryQuoteInputs((previous) => ({
                    ...previous,
                    [category.id]: event.target.value,
                  }))
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    handleAddPreloaderQuote(category.id);
                  }
                }}
                placeholder="新建一条文案"
                className="min-w-0 flex-1 rounded-xl bg-black/5 p-2.5 text-[11px] outline-none dark:bg-white/10"
              />

              <button
                type="button"
                onClick={() => handleAddPreloaderQuote(category.id)}
                className="rounded-xl bg-black px-3 text-white transition-transform active:scale-95 dark:bg-white dark:text-black"
                aria-label={`为${category.name}新增文案`}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  )}
</GlassCard>


      {/* 2. 陪伴系统行为设定 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Sliders className="h-4 w-4" />
          <span>陪伴频率 (Interaction Behavior)</span>
        </div>

        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">日常自动偶发消息</p>
              <p className="mt-0.5 text-[10px] opacity-50">
                开启后，伴侣将不定期自发给你留信
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAutoMessage(!autoMessage)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                autoMessage ? 'bg-black dark:bg-white' : 'bg-black/10 dark:bg-white/20'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform dark:bg-black ${
                  autoMessage ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {autoMessage && (
            <div className="space-y-3 border-t border-black/5 pt-3 dark:border-white/5 animate-fade-in-up">
              <div>
                <label className="mb-1 block opacity-60">触发频次阈值</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'quiet', name: '静寂' },
                    { id: 'moderate', name: '适中' },
                    { id: 'passionate', name: '热情' },
                  ].map((level) => (
                    <button
                      key={level.id}
                      type="button"
                      onClick={() => setFrequency(level.id)}
                      className={`rounded-lg py-2 transition-all ${
                        frequency === level.id
                          ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                          : 'bg-black/5 dark:bg-white/10'
                      }`}
                    >
                      {level.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="opacity-60">设定勿扰时段</span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuietHours((prev) => ({
                        ...prev,
                        enabled: !prev.enabled,
                      }))
                    }
                    className={`relative h-5 w-9 rounded-full transition-colors ${
                      quietHours.enabled ? 'bg-black dark:bg-white' : 'bg-black/10'
                    }`}
                  >
                    <span
                      className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform dark:bg-black ${
                        quietHours.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {quietHours.enabled && (
                  <div className="mt-2 flex items-center gap-2 animate-fade-in-up">
                    <input
                      type="time"
                      value={quietHours.start}
                      onChange={(event) =>
                        setQuietHours((prev) => ({
                          ...prev,
                          start: event.target.value,
                        }))
                      }
                      className="rounded bg-black/5 p-1 dark:bg-white/10 outline-none text-[11px]"
                    />
                    <span className="opacity-50">至</span>
                    <input
                      type="time"
                      value={quietHours.end}
                      onChange={(event) =>
                        setQuietHours((prev) => ({
                          ...prev,
                          end: event.target.value,
                        }))
                      }
                      className="rounded bg-black/5 p-1 dark:bg-white/10 outline-none text-[11px]"
                    />
                  </div>
                              )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-black/5 pt-3.5 dark:border-white/5">
            <div>
              <p className="font-medium">NPC 生活动态圈主动发帖</p>
              <p className="mt-0.5 text-[10px] opacity-50">
                关闭后，街坊 NPC 不再自己冒出动态；角色本人的动态不受影响
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNpcAutoPost(!npcAutoPost)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                npcAutoPost ? 'bg-black dark:bg-white' : 'bg-black/10 dark:bg-white/20'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform dark:bg-black ${
                  npcAutoPost ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between border-t border-black/5 pt-3.5 dark:border-white/5">
            <div>
              <p className="font-medium">角色本人主动发帖</p>
              <p className="mt-0.5 text-[10px] opacity-50">
                关闭后，角色和本地生活速报不再自动发帖；上面的 NPC 开关不受影响
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCharacterAutoPost(!characterAutoPost)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                characterAutoPost ? 'bg-black dark:bg-white' : 'bg-black/10 dark:bg-white/20'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform dark:bg-black ${
                  characterAutoPost ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between border-t border-black/5 pt-3.5 dark:border-white/5">
            <div>
              <p className="font-medium">平行轨迹后台静默扫描</p>
              <p className="mt-0.5 text-[10px] opacity-50">
                默认关闭：平行轨迹只在你打开那个页面时才检查/生成这一次。打开后恢复成
                App 开着就每小时在背后自动补写独处记录的旧行为（"今日安排"和"碎碎念"
                不受这个开关影响，一直都会跟着每小时的节奏走）
              </p>
            </div>
            <button
              type="button"
              onClick={() => setParallelOrbitAutoSchedule(!parallelOrbitAutoSchedule)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                parallelOrbitAutoSchedule ? 'bg-black dark:bg-white' : 'bg-black/10 dark:bg-white/20'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform dark:bg-black ${
                  parallelOrbitAutoSchedule ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </GlassCard>
            {/* 3. 消息通知设置 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Bell className="h-4 w-4" />
          <span>消息通知 (Notifications)</span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="font-medium">允许消息通知</p>

            <p className="mt-1 text-[10px] leading-relaxed opacity-50">
              开启后，你可以在离开页面时收到重要消息提醒。
            </p>

            {notificationStatus === 'denied' && (
              <p className="mt-1 text-[10px] leading-relaxed text-rose-500">
                通知权限已被拒绝，请前往 iOS 设置中的浏览器设置手动开启。
              </p>
            )}

            {notificationStatus === 'unsupported' && (
              <p className="mt-1 text-[10px] leading-relaxed opacity-50">
                当前浏览器或运行环境不支持通知。
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleRequestNotificationPermission}
            disabled={
              isRequestingNotification ||
              notificationStatus === 'granted' ||
              notificationStatus === 'unsupported'
            }
            className="shrink-0 rounded-full bg-black px-5 py-2 text-xs font-semibold text-white transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-black"
          >
            {isRequestingNotification
              ? '请求中…'
              : {
                  granted: '通知已开启',
                  denied: '前往系统设置',
                  default: '开启消息通知',
                  unsupported: '不支持通知',
                }[notificationStatus]}
          </button>
        </div>
      </GlassCard>

      

            {/* 4. 云端离线主动推送卡片 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Radio className="h-4 w-4" />
            <span>离线主动唤醒 (云端 Web Push)</span>
          </div>
          {cloudPushEnabled && (
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              通道已联通
            </span>
          )}
        </div>

        <p className="text-[11px] leading-relaxed opacity-60">
          即使退出 PWA 踢出后台、iPhone 锁屏息屏，伴侣也会在云端自主思考，并向你的手机锁屏主动投送消息。
        </p>

        <div className="space-y-3 pt-1">
          <div>
            <label className="text-[10px] font-semibold opacity-60">推送中继服务器地址</label>
            <input
              type="url"
              placeholder="https://xxxx.trycloudflare.com"
              value={cloudServerUrl}
              onChange={(e) => setCloudServerUrl(e.target.value)}
              className="mt-1 w-full rounded-lg bg-black/5 px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-black/20 dark:bg-white/5 dark:focus:ring-white/20"
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold opacity-60">VAPID Public Key (公钥)</label>
            <input
              type="text"
              placeholder="BKxxxx..."
              value={cloudVapidKey}
              onChange={(e) => setCloudVapidKey(e.target.value)}
              className="mt-1 w-full rounded-lg bg-black/5 px-3 py-2 text-xs font-mono outline-none focus:ring-1 focus:ring-black/20 dark:bg-white/5 dark:focus:ring-white/20"
            />
          </div>

          <button
            type="button"
            onClick={handleSyncCloudPush}
            disabled={isSyncingPush}
            className="w-full rounded-xl bg-black py-2.5 text-xs font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
          >
            {isSyncingPush ? '正在与苹果 APNs 握手…' : (cloudPushEnabled ? '更新并重新同步到云端' : '绑定本设备并开启主动离线推送')}
          </button>
        </div>
      </GlassCard>

      {/* 冬季氛围设置 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Snowflake className="h-4 w-4" />
            <span>冬季降雪氛围</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={winterAtmosphereEnabled}
            aria-label="切换冬季降雪氛围"
            onClick={() => handleToggleWinterAtmosphere(!winterAtmosphereEnabled)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
              winterAtmosphereEnabled ? 'bg-black dark:bg-white' : 'bg-black/20 dark:bg-white/20'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition duration-200 ease-in-out dark:bg-black ${
                winterAtmosphereEnabled ? 'translate-x-4 mt-[3px] ml-[2px]' : 'translate-x-0.5 mt-[3px]'
              }`}
            />
          </button>
        </div>

        <p className="text-[11px] leading-relaxed opacity-60">
          开启后会在页面上叠加缓慢飘落的雪花与底部积雪。每年 12 月 1 日至次年 2 月末自动生效，其他月份不会显示。
        </p>
      </GlassCard>

      {/* 新年氛围设置 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Sparkles className="h-4 w-4" />
            <span>新年雾境氛围</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={newYearAtmosphereEnabled}
            aria-label="切换新年雾境氛围"
            onClick={() => handleToggleNewYearAtmosphere(!newYearAtmosphereEnabled)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
              newYearAtmosphereEnabled ? 'bg-black dark:bg-white' : 'bg-black/20 dark:bg-white/20'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition duration-200 ease-in-out dark:bg-black ${
                newYearAtmosphereEnabled ? 'translate-x-4 mt-[3px] ml-[2px]' : 'translate-x-0.5 mt-[3px]'
              }`}
            />
          </button>
        </div>

        <p className="text-[11px] leading-relaxed opacity-60">
          开启后，第一次进入 Hub 会完整展示一次 Happy New Year 2027 氛围，随后淡入到 Hub 背景层；之后只保留轻柔的雾气、纸带与微光颗粒。
        </p>
      </GlassCard>

            {/* 伴侣新消息提示音设置 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Volume2 className="h-4 w-4" />
            <span>伴侣新消息提示音</span>
          </div>
          {/* 开关 */}
          <button
            type="button"
            onClick={() => handleToggleSound(!soundEnabled)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
              soundEnabled ? 'bg-black dark:bg-white' : 'bg-black/20 dark:bg-white/20'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition duration-200 ease-in-out dark:bg-black ${
                soundEnabled ? 'translate-x-4 mt-[3px] ml-[2px]' : 'translate-x-0.5 mt-[3px]'
              }`}
            />
          </button>
        </div>

        <p className="text-[11px] leading-relaxed opacity-60">
          当伴侣主动给你发消息或前台收到新消息时播放的专属提示音。点击音效即可实时试听。
        </p>

        {soundEnabled && (
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-2 gap-2">
              {soundService.presets.map((preset) => {
                const isSelected = soundPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectSoundPreset(preset.id)}
                    className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs transition-all ${
                      isSelected
                        ? 'bg-black text-white dark:bg-white dark:text-black font-semibold shadow-sm'
                        : 'bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 opacity-80'
                    }`}
                  >
                    <span>{preset.name}</span>
                    {isSelected && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] opacity-40 text-right">
              * 即使未放置本地 mp3，也将自动使用纯净合成音播放
            </p>
          </div>
        )}
      </GlassCard>




      {/* 3. 锁屏音频陪伴 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Music className="h-4 w-4" />
          <span>锁屏台词陪伴 (Lockscreen Quotes)</span>
        </div>

        <p className="text-[11px] leading-relaxed opacity-60">
          通过锁屏时后台循环的极静环境音频，在手机锁屏时将你留下的回忆台词投送在通知媒体卡片上。
        </p>

        <div className="space-y-3.5">
          <div className="flex items-center justify-between rounded-xl bg-black/5 p-3 dark:bg-white/5">
            <div>
              <p className="font-semibold">开启锁屏陪伴通道</p>
              <p className="mt-0.5 text-[10px] opacity-50">
  使用手机端浏览器时需通过页面操作授权音频播放
</p>

{isCompanionEnabled && !isCompanionRunning && (
  <p className="mt-1 text-[10px] opacity-60">
    等待下一次页面操作以恢复锁屏陪伴
  </p>
)}

            </div>

            <button
              type="button"
              onClick={handleToggleCompanion}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                isCompanionEnabled ? 'bg-black dark:bg-white' : 'bg-black/10'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform dark:bg-black ${
                  isCompanionEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="space-y-2 border-t border-black/5 pt-3 dark:border-white/5">
            <label className="block font-medium opacity-65">自定义陪伴台词册 (至多120字)</label>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="在锁屏卡片上留下他/她会对你说的话..."
                value={newQuoteInput}
                onChange={(event) => setNewQuoteInput(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && handleAddQuote()}
                className="flex-1 rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10 text-xs"
              />
              <button
                type="button"
                onClick={handleAddQuote}
                className="rounded-xl bg-black px-4 font-semibold text-white transition-transform active:scale-95 dark:bg-white dark:text-black"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {lockscreenQuotes.length > 0 && (
              <div className="max-h-40 overflow-y-auto space-y-1.5 rounded-xl border border-black/5 p-2 dark:border-white/5">
                {lockscreenQuotes.map((quote, index) => (
                  <div key={index} className="flex items-center justify-between gap-2 py-1">
                    <input
                      type="text"
                      value={quote}
                      onChange={(event) => handleEditQuote(index, event.target.value)}
                      className="flex-1 bg-transparent font-medium outline-none focus:border-b focus:border-black/20 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteQuote(index)}
                      className="rounded-full p-1 opacity-50 hover:opacity-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </GlassCard>

      {/* 4. AI 连通设置 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Cpu className="h-4 w-4" />
          <span>AI 心灵连通 (Core Model Configuration)</span>
        </div>

        <div className="space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block opacity-60">API Base URL</label>
            <input
              type="text"
              placeholder="e.g. https://api.openai.com/v1"
              value={apiConfig.baseUrl}
              onChange={(event) =>
                setApiConfig((previous) => ({
                  ...previous,
                  baseUrl: event.target.value,
                }))
              }
              className="w-full rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10"
            />
          </div>

          <div>
            <label className="mb-1 block opacity-60">API Key</label>
            <input
              type="password"
              placeholder="sk-..."
              value={apiConfig.apiKey}
              onChange={(event) =>
                setApiConfig((previous) => ({
                  ...previous,
                  apiKey: event.target.value,
                }))
              }
              className="w-full rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10"
            />
          </div>

          {apiConfig.model && (
            <div>
              <label className="mb-1 block opacity-60">Model (当前使用)</label>
              <input
                type="text"
                placeholder="gpt-4o"
                value={apiConfig.model}
                onChange={(event) =>
                  setApiConfig((previous) => ({
                    ...previous,
                    model: event.target.value,
                  }))
                }
                className="w-full rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-4 border-t border-black/5 pt-3 dark:border-white/5">
            <button
              type="button"
              onClick={testApiConnection}
              disabled={apiStatus === 'testing' || !apiConfig.baseUrl || !apiConfig.apiKey}
              className="flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 font-semibold text-white transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-black"
            >
              {apiStatus === 'testing' ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>{apiStatus === 'testing' ? '正在连接' : '测试连通性'}</span>
            </button>

            {apiStatus === 'success' && (
              <span className="flex items-center gap-1 font-semibold text-emerald-500">
                <CheckCircle2 className="h-4 w-4" />
                连通正常
              </span>
            )}

            {apiStatus === 'error' && (
              <span className="flex items-center gap-1 font-semibold text-rose-500">
                <XCircle className="h-4 w-4" />
                连接失败
              </span>
            )}
          </div>

          {models.length > 0 && (
            <div>
              <label className="mb-1 block opacity-60">Select Model</label>

              <select
                value={apiConfig.model}
                onChange={(event) =>
                  setApiConfig((previous) => ({
                    ...previous,
                    model: event.target.value,
                  }))
                }
                className="w-full rounded-lg bg-black/5 p-2 outline-none dark:bg-white/10"
              >
                                {models.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </div>
                   )}
        </div>
      </GlassCard>

      {/* 4b. 备用 API：主 API 请求失败（网络错误/任何非 2xx 状态码）时自动顶上，
          目前只覆盖主聊天与 offline 线下场景邀约。填了 Base URL + API Key
          才会生效，不需要额外开关；留空则完全不影响现有行为。 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Cpu className="h-4 w-4" />
          <span>备用 API (Fallback Model)</span>
        </div>

        <p className="text-[10px] leading-relaxed opacity-50">
          主 API 请求失败时自动切换到这里，成功后会在那条回复旁给个小提示。
          只对主聊天和线下场景邀约生效；留空这里则完全不影响现有使用。
        </p>

        <div className="space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block opacity-60">备用 Base URL</label>
            <input
              type="text"
              placeholder="e.g. https://api.openai.com/v1"
              value={apiConfigBackup.baseUrl}
              onChange={(event) =>
                setApiConfigBackup((previous) => ({
                  ...previous,
                  baseUrl: event.target.value,
                }))
              }
              className="w-full rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10"
            />
          </div>

          <div>
            <label className="mb-1 block opacity-60">备用 API Key</label>
            <input
              type="password"
              placeholder="sk-..."
              value={apiConfigBackup.apiKey}
              onChange={(event) =>
                setApiConfigBackup((previous) => ({
                  ...previous,
                  apiKey: event.target.value,
                }))
              }
              className="w-full rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10"
            />
          </div>

                 {apiConfigBackup.model && (
            <div>
              <label className="mb-1 block opacity-60">Model (当前使用)</label>
              <input
                type="text"
                placeholder="gpt-4o"
                value={apiConfigBackup.model}
                onChange={(event) =>
                  setApiConfigBackup((previous) => ({
                    ...previous,
                    model: event.target.value,
                  }))
                }
                className="w-full rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-4 border-t border-black/5 pt-3 dark:border-white/5">
            <button
              type="button"
              onClick={testApiConnectionBackup}
              disabled={apiStatusBackup === 'testing' || !apiConfigBackup.baseUrl || !apiConfigBackup.apiKey}
              className="flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 font-semibold text-white transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-black"
            >
              {apiStatusBackup === 'testing' ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>{apiStatusBackup === 'testing' ? '正在连接' : '测试连通性'}</span>
            </button>

            {apiStatusBackup === 'success' && (
              <span className="flex items-center gap-1 font-semibold text-emerald-500">
                <CheckCircle2 className="h-4 w-4" />
                连通正常
              </span>
            )}

            {apiStatusBackup === 'error' && (
              <span className="flex items-center gap-1 font-semibold text-rose-500">
                <XCircle className="h-4 w-4" />
                连接失败
              </span>
            )}
          </div>

          {modelsBackup.length > 0 && (
            <div>
              <label className="mb-1 block opacity-60">Select Model</label>

              <select
                value={apiConfigBackup.model}
                onChange={(event) =>
                  setApiConfigBackup((previous) => ({
                    ...previous,
                    model: event.target.value,
                  }))
                }
                className="w-full rounded-lg bg-black/5 p-2 outline-none dark:bg-white/10"
              >
                {modelsBackup.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </GlassCard>
       {/* 4c. 联网搜索：跟主 API / 备用 API 完全独立的第三份 OpenAI 兼容
          配置。角色自己判断要不要查，查完会在回复下面带一张搜索过程的
          小卡片，正文里角色自己转述结果。不填就相当于没有这个功能，
          不需要开关，不影响现有任何使用。 */}
      <GlassCard className="space-y-4 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Globe className="h-4 w-4" />
          <span>联网搜索 (Web Search)</span>
        </div>
 
        <p className="text-[10px] leading-relaxed opacity-50">
          给角色接一个单独的联网搜索能力，角色会自己判断什么时候要查（不限制调用次数），查完用自己的语气转述给你，回复下面会带一张小卡片展示搜了什么。
          可以填一个本身自带联网搜索能力的模型（例如 Perplexity 的 sonar 系列），也可以填任何 OpenAI 兼容的检索网关。留空则完全不影响现有使用。
        </p>
 
        <div className="space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block opacity-60">搜索 Base URL</label>
            <input
              type="text"
              placeholder="e.g. https://api.perplexity.ai"
              value={webSearchApiConfig.baseUrl}
              onChange={(event) =>
                setWebSearchApiConfig((previous) => ({
                  ...previous,
                  baseUrl: event.target.value,
                }))
              }
              className="w-full rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10"
            />
          </div>
 
          <div>
            <label className="mb-1 block opacity-60">搜索 API Key</label>
            <input
              type="password"
              placeholder="pplx-... / sk-..."
              value={webSearchApiConfig.apiKey}
              onChange={(event) =>
                setWebSearchApiConfig((previous) => ({
                  ...previous,
                  apiKey: event.target.value,
                }))
              }
              className="w-full rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10"
            />
          </div>
 
          {webSearchApiConfig.model && (
            <div>
              <label className="mb-1 block opacity-60">Model (当前使用)</label>
              <input
                type="text"
                placeholder="sonar"
                value={webSearchApiConfig.model}
                onChange={(event) =>
                  setWebSearchApiConfig((previous) => ({
                    ...previous,
                    model: event.target.value,
                  }))
                }
                className="w-full rounded-xl bg-black/5 p-3 outline-none focus:bg-black/10 dark:bg-white/10"
              />
            </div>
          )}
 
          <div className="flex items-center justify-between gap-4 border-t border-black/5 pt-3 dark:border-white/5">
            <button
              type="button"
              onClick={testApiConnectionWebSearch}
              disabled={apiStatusWebSearch === 'testing' || !webSearchApiConfig.baseUrl || !webSearchApiConfig.apiKey}
              className="flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 font-semibold text-white transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-black"
            >
              {apiStatusWebSearch === 'testing' ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>{apiStatusWebSearch === 'testing' ? '正在连接' : '测试连通性'}</span>
            </button>
 
            {apiStatusWebSearch === 'success' && (
              <span className="flex items-center gap-1 font-semibold text-emerald-500">
                <CheckCircle2 className="h-4 w-4" />
                连通正常
              </span>
            )}
 
            {apiStatusWebSearch === 'error' && (
              <span className="flex items-center gap-1 font-semibold text-rose-500">
                <XCircle className="h-4 w-4" />
                连接失败
              </span>
            )}
          </div>
 
          {modelsWebSearch.length > 0 && (
            <div>
              <label className="mb-1 block opacity-60">Select Model</label>
 
              <select
                value={webSearchApiConfig.model}
                onChange={(event) =>
                  setWebSearchApiConfig((previous) => ({
                    ...previous,
                    model: event.target.value,
                  }))
                }
                className="w-full rounded-lg bg-black/5 p-2 outline-none dark:bg-white/10"
              >
                {modelsWebSearch.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </GlassCard>

      <VisionApiSettings />
      <VideoApiSettings />
      {/* 5. 今日留物设置组件（已装配） */}
      <DailyOfferingSettings />

<PetWidgetSettings />

      <BondConnection />

      {/* 6. GitHub 备份云端抽屉组件（全新装配） */}
      <GitHubBackupSettings />

      {/* 7. 本地数据与存储卡片 */}
      <GlassCard className="space-y-5 text-left">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Database className="h-4 w-4" />
          <span>数据与本地存储 (Data Management)</span>
        </div>

        <div className="rounded-2xl bg-black/5 p-4 dark:bg-white/5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 opacity-70" />

              <div>
                <p className="text-xs font-medium">本地存储空间</p>
                <p className="mt-1 text-[11px] opacity-60">
                  {storageInfo.supported
                    ? `${formatBytes(storageInfo.usage)} / ${formatBytes(storageInfo.quota)}`
                    : '当前浏览器不支持存储空间统计'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={updateStorageEstimate}
              className="rounded-full p-2 opacity-60 transition-opacity hover:opacity-100"
              title="刷新存储空间统计"
              aria-label="刷新存储空间统计"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          {storageInfo.supported && storageInfo.quota > 0 && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
              <div
                className="h-full rounded-full bg-black transition-all dark:bg-white"
                style={{ width: `${Math.max(storagePercent, 0.5)}%` }}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <button
            type="button"
            onClick={exportDatabase}
            disabled={isProcessing}
            className="flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-3 font-semibold text-white transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-black"
          >
            <Download className="h-4 w-4" />
            导出全部数据
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            disabled={isProcessing}
            className="flex items-center justify-center gap-2 rounded-xl bg-black/5 px-4 py-3 font-semibold transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white/10"
          >
            <Upload className="h-4 w-4" />
            导入备份文件
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() =>
              setConfirmDialog({
                type: 'clear-images',
                title: '清理本地图片',
                description:
                  '将移除置顶图集内保存的所有图片数据，但会保留图集标题与文字说明。此操作无法撤销。',
                confirmLabel: '清理图片',
                danger: false,
              })
            }
            disabled={isProcessing}
            className="flex items-center justify-center gap-2 rounded-xl bg-black/5 px-4 py-3 font-semibold transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white/10"
          >
            <ImageOff className="h-4 w-4" />
            清理图片缓存
          </button>

          

          <button
            type="button"
            onClick={() =>
              setConfirmDialog({
                type: 'factory-reset',
                title: '恢复出厂状态',
                description:
                  '将永久清空角色、消息、图集、日记、旅行、待办与全部设置。建议先导出备份。此操作无法撤销。',
                confirmLabel: '永久清空全部数据',
                danger: true,
              })
            }
            disabled={isProcessing}
            className="flex items-center justify-center gap-2 rounded-xl bg-rose-500/10 px-4 py-3 font-semibold text-rose-700 transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-300"
          >
            <Trash2 className="h-4 w-4" />
            格式化本地数据
          </button>
        </div>

        {isProcessing && (
          <div className="flex items-center gap-2 text-xs opacity-60">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            <span>正在处理本地数据，请勿关闭页面。</span>
          </div>
        )}

        {dataStatus.message && (
          <div
            className={`flex items-start gap-2 rounded-xl p-3 text-xs ${
              dataStatus.type === 'error'
                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {dataStatus.type === 'error' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{dataStatus.message}</span>
          </div>
        )}
      </GlassCard>

            {onOpenManual && (
        <GlassCard className="text-left">
          <button
            type="button"
            onClick={onOpenManual}
            className="flex w-full items-center gap-3 text-left transition-transform active:scale-[0.99]"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{
                color: 'var(--accent-foreground)',
                backgroundColor: 'var(--accent-color)',
              }}
            >
              <BookOpen className="h-4 w-4" strokeWidth={1.6} />
            </span>

            <span className="min-w-0 flex-1">
              <span
                className="block text-[9px] tracking-[0.14em]"
                style={{ color: 'var(--text-muted)' }}
              >
                THE HOUSE MANUAL
              </span>

              <span
                className="mt-1 block font-serif text-sm font-semibold"
                style={{ color: 'var(--text-main)' }}
              >
                空间说明书
              </span>

              <span
                className="mt-1 block text-[10px] leading-relaxed"
                style={{ color: 'var(--text-sub)' }}
              >
                一份关于如何在这里生活的说明
              </span>
            </span>

            <ChevronRight
              className="h-4 w-4 shrink-0"
              style={{ color: 'var(--text-muted)' }}
              strokeWidth={1.6}
            />
          </button>
        </GlassCard>
      )}



      <div className="sticky bottom-3 z-20 pt-2">
        <button
          type="button"
          onClick={handleSaveAll}
          disabled={isSaving}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-black px-4 py-4 text-sm font-semibold text-white shadow-xl transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-black"
        >
          {isSaving ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}

          <span>{isSaving ? '正在保存…' : '保存设置'}</span>
        </button>
      </div>

      <div className="space-y-2 pt-2 text-center text-xs opacity-40">
        <p className="font-mono">by shadow</p>
      </div>

      {saveStatus.message && (
        <div
          className={`fixed left-1/2 top-10 z-[60] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-2 rounded-2xl px-4 py-3 text-xs font-medium shadow-2xl ${
            saveStatus.type === 'error'
              ? 'bg-rose-600 text-white'
              : 'bg-emerald-600 text-white'
          }`}
        >
          {saveStatus.type === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}

          <span>{saveStatus.message}</span>
        </div>
      )}

      {/* 统一为 ConfirmModal 组件以遵循全站交互哲学 */}
      <ConfirmModal
        isOpen={!!confirmDialog}
        title={confirmDialog?.title || ''}
        message={confirmDialog?.description || ''}
        confirmText={confirmDialog?.confirmLabel || '确定'}
        cancelText="取消"
        onConfirm={runConfirmedAction}
        onCancel={() => {
          setConfirmDialog(null);
          setPendingImport(null);
        }}
      />
    </div>
  );
};

export default SettingsPage;

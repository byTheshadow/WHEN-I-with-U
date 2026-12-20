// public/sw.js

// 每次发布一个需要用户更新的版本时，递增此版本号以激活新 SW
const CACHE_NAME = 'when-i-with-u-v21';

// 由 Service Worker 的注册 scope 自动确定实际部署路径
const APP_SCOPE = self.registration.scope;
const APP_INDEX_URL = new URL('index.html', APP_SCOPE).href;
const CHRISTMAS_ADVENT_ENTRY_RE = /\/christmas-advent\/index\.html$/;

const isChristmasAdventEntry = (request) => (
  CHRISTMAS_ADVENT_ENTRY_RE.test(new URL(request.url).pathname)
);

const isValidChristmasAdventEntry = async (response) => {
  if (!response || !response.ok) return false;
  const contentType = response.headers.get('content-type') || '';
  if (contentType && !contentType.includes('text/html')) return false;

  const html = await response.clone().text();
  return /<title>\s*圣诞倒数日历\s*·\s*papercraft\s*<\/title>/i.test(html)
    && /scene\.js/i.test(html)
    && /papercraft/i.test(html);
};

const getChristmasAdventFallback = async (request, { entry = false } = {}) => {
  const cached = await caches.match(request);
  if (cached && (!entry || await isValidChristmasAdventEntry(cached))) {
    return cached;
  }

  return new Response(
    'Christmas advent scene is unavailable.',
    {
      status: 503,
      statusText: 'Christmas scene unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    },
  );
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        try {
          const response = await fetch(APP_INDEX_URL, {
            cache: 'reload',
          });

          if (response.ok) {
            await cache.put(APP_INDEX_URL, response.clone());
          } else {
            console.warn(
              '[SW] index.html 预缓存失败，状态码：',
              response.status,
              APP_INDEX_URL,
            );
          }
        } catch (error) {
          console.warn('[SW] index.html 预缓存失败：', error);
        }
      }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith('when-i-with-u-') &&
                key !== CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  const requestUrl = new URL(event.request.url);

  // 不接管跨域请求，例如 AI API、第三方图片、CDN 等
   if (requestUrl.origin !== self.location.origin) {
    return;
  }

  // Vite 开发模块和热更新入口不能走“缓存优先”。
  // 否则旧的 christmasConstants.js 会被继续返回，新文件里的 named export
  // 对不上，main.jsx 无法执行，页面会一直停在启动占位层。
  const isViteDevModule = (
    requestUrl.pathname.includes('/src/')
    || requestUrl.pathname.includes('/@vite')
    || requestUrl.pathname.includes('/@react-refresh')
    || requestUrl.pathname.includes('/node_modules/.vite')
    || requestUrl.pathname.includes('/@fs/')
  );
  if (isViteDevModule) {
    return;
  }

  // 版本检测请求（2026-11）：页面带 __vc 标记来拉线上最新的 index.html，用来判断
  // 有没有新版本。这类请求必须直接走网络（否则会被下面"缓存优先"返回旧页面，
  // 永远检测不出更新），并顺手把拿到的新 index.html 写进缓存，这样页面确认更新
  // 后重新加载，直接就是新版，不用再开第二次。离线或失败时请求直接失败，页面静默忽略。
  if (requestUrl.searchParams.has('__vc')) {
    event.respondWith((async () => {
      const response = await fetch(APP_INDEX_URL, { cache: 'reload' });
      if (response.ok) {
        const html = await response.clone().text();
        if (!/<script\b[^>]*\bsrc\s*=\s*["'][^"']*\/assets\/[^"']+["']/i.test(html)) {
          return new Response('Invalid application entry', { status: 502 });
        }
        const cache = await caches.open(CACHE_NAME);
        await cache.put(APP_INDEX_URL, response.clone());
      }
      return response;
    })());
    return;
  }
  // 圣诞纸艺场景曾经在 public 目录缺失时被历史 fallback 响应污染过缓存。
  // 这组文件必须先拿网络上的真实静态文件，不能用旧缓存把主站 index.html
  // 再次塞进 iframe；网络不可用时才退回已有缓存，保留离线兜底能力。
  // 这个判断必须放在通用 navigate 分支之前，因为 iframe 的 index.html
  // 同样属于 navigate 请求。
  if (requestUrl.pathname.includes('/christmas-advent/')) {
    const isEntry = isChristmasAdventEntry(event.request);
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then(async (networkResponse) => {
          const validResponse = !isEntry || await isValidChristmasAdventEntry(networkResponse);
          if (networkResponse && networkResponse.ok && validResponse) {
            const responseCopy = networkResponse.clone();
            event.waitUntil(
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(event.request, responseCopy))
                .catch(() => {}),
            );
            return networkResponse;
          }
          return getChristmasAdventFallback(event.request, { entry: isEntry });
        })
        .catch(() => getChristmasAdventFallback(event.request, { entry: isEntry })),
    );
    return;
  }

  // 页面导航请求：缓存优先 + 后台更新（2026-10）。
  // 原来是"网络优先、没有超时"：网络慢但没断时，fetch 会一直等，页面入口
  // 迟迟拿不到，表现为长时间纯白屏（index.html 里的启动占位也画不出来）。
  // 现在有缓存的入口页就立刻返回，同时后台去网络拉最新的 index.html 写进
  // 缓存，下一次打开就是新版；没有缓存（首次访问）才等网络，网络也失败
  // 时返回 503 提示。
  if (event.request.mode === 'navigate') {
    // 后台更新必须在同步阶段创建并交给 waitUntil，保证 SW 不会在它完成
    // 之前被浏览器回收；失败（离线等）时静默忽略，继续用旧缓存。
    const networkUpdate = fetch(event.request).then((response) => {
      if (response && response.ok) {
        const responseCopy = response.clone();

        return caches
          .open(CACHE_NAME)
          .then((cache) => cache.put(APP_INDEX_URL, responseCopy))
          .then(
            () => response,
            () => response,
          );
      }

      return response;
    });

    event.waitUntil(networkUpdate.catch(() => {}));

    event.respondWith(
      (async () => {
        const cachedIndex = await caches.match(APP_INDEX_URL);

        if (cachedIndex) {
          return cachedIndex;
        }

        try {
          return await networkUpdate;
        } catch (error) {
          return new Response(
            '当前处于离线状态，且应用入口尚未缓存。',
            {
              status: 503,
              statusText: 'Offline',
              headers: {
                'Content-Type': 'text/plain; charset=utf-8',
              },
            },
          );
        }
      })(),
    );

    return;
  }

  // 静态资源：缓存优先；缓存未命中后请求网络并写入当前版本缓存
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          const canCache =
            networkResponse &&
            networkResponse.ok &&
            networkResponse.type === 'basic';

          if (canCache) {
            const responseCopy = networkResponse.clone();

            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => {
                return cache.put(event.request, responseCopy);
              }),
            );
          }

          return networkResponse;
        })
        .catch(() => Response.error());
    }),
  );
});

// 页面确认更新或更新角标时，向 SW 发送此消息
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  // 支持前端页面主动通知清除角标
  if (event.data?.type === 'CLEAR_BADGE') {
    if ('clearAppBadge' in navigator) {
      navigator.clearAppBadge().catch(() => {});
    }
  }

  // 支持前端页面主动通知设置角标
  if (event.data?.type === 'SET_BADGE') {
    const count = Number(event.data?.count) || 0;
    if ('setAppBadge' in navigator) {
      if (count > 0) {
        navigator.setAppBadge(count).catch(() => {});
      } else if ('clearAppBadge' in navigator) {
        navigator.clearAppBadge().catch(() => {});
      }
    }
  }
});

// 后台离线同步事件
self.addEventListener('sync', (event) => {
  if (event.tag !== 'sync-offline-messages') {
    return;
  }

  event.waitUntil(
    self.clients
      .matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      .then((clients) => {
        clients.forEach((client) => {
          client.postMessage({
            type: 'SYNC_OFFLINE_MESSAGES',
          });
        });
      }),
  );
});

// ==========================================================
// 🛠️ 原生 IndexedDB 直写（严格对齐 WhenIWithUDatabase v39）
// ==========================================================
function savePushMessageToIndexedDB(payload) {
  return new Promise((resolve) => {
    const DB_NAME = 'WhenIWithUDatabase';
    const request = indexedDB.open(DB_NAME, 39);

    request.onerror = (e) => {
      console.warn('[SW-IDB] 打开数据库失败:', e);
      resolve(false);
    };

    request.onblocked = () => {
      console.warn('[SW-IDB] 数据库打开被阻塞 (blocked)');
      resolve(false);
    };

    request.onsuccess = (event) => {
      const idb = event.target.result;
      try {
        if (!idb.objectStoreNames.contains('messages')) {
          idb.close();
          return resolve(false);
        }

        const storeNames = ['messages'];
        if (idb.objectStoreNames.contains('chats')) {
          storeNames.push('chats');
        }

        const tx = idb.transaction(storeNames, 'readwrite');
        const messageStore = tx.objectStore('messages');

        const entity = payload.messageEntity || {};
        const contentText = entity.content || payload.body || '';

        // 1. 严格统一为 ISO 8601 字符串格式
        const rawTimestamp = entity.timestamp || payload.timestamp || Date.now();
        const nowIso =
          typeof rawTimestamp === 'string' && rawTimestamp.includes('T')
            ? rawTimestamp
            : new Date(rawTimestamp).toISOString();

        const targetChatId = Number(entity.chatId || payload.chatId || 1);
        const targetCharId = Number(entity.characterId || payload.characterId || 1);

        // 2. 彻底剥离可能携带的外部 id，确保 messages 表 ++id 自增
        const { id, ...cleanEntity } = entity;

        // 3. 严格对齐前端伴侣消息数据结构
        const newMessage = {
          chatId: targetChatId,
          characterId: targetCharId,
          sender: 'character', // 必须是 character
          type: cleanEntity.type || payload.msgType || 'text',
          content: contentText,
          metadata: {
            isOfflinePush: true,
            pushType: payload.type || 'message',
            source: 'sw-push-direct',
            ...(cleanEntity.metadata || {}),
          },
          quotedMessageId: cleanEntity.quotedMessageId ?? null,
          isRead: false,
          timestamp: nowIso,
          versions: cleanEntity.versions || [
            {
              type: 'text',
              content: contentText,
              timestamp: nowIso,
              metadata: {
                isOfflinePush: true,
                model: 'cloud-push-ai',
              },
            },
          ],
          currentVersionIndex: cleanEntity.currentVersionIndex ?? 0,
        };

        const addReq = messageStore.add(newMessage);

        addReq.onerror = (err) => {
          console.warn('[SW-IDB] 消息写入失败:', err);
        };

        // 4. 联动更新对应 chats 表的最后修改时间与摘要预览
        if (idb.objectStoreNames.contains('chats')) {
          const chatStore = tx.objectStore('chats');
          const chatReq = chatStore.get(targetChatId);
          chatReq.onsuccess = (e) => {
            const chatData = e.target.result;
            if (chatData) {
              chatData.updatedAt = nowIso;
              chatData.summary = (contentText || '').slice(0, 30);
              chatStore.put(chatData);
            }
          };
        }

        tx.oncomplete = () => {
          idb.close();
          resolve(true);
        };
        tx.onerror = () => {
          idb.close();
          resolve(false);
        };
      } catch (err) {
        console.warn('[SW-IDB] 事务执行发生异常:', err);
        idb.close();
        resolve(false);
      }
    };
  });
}

// 辅助函数：从 IndexedDB 查询当前未读消息总数
function getUnreadMessageCount() {
  return new Promise((resolve) => {
    const DB_NAME = 'WhenIWithUDatabase';
    const request = indexedDB.open(DB_NAME, 39);

    request.onerror = () => resolve(1);
    request.onsuccess = (event) => {
      const idb = event.target.result;
      try {
        if (!idb.objectStoreNames.contains('messages')) {
          idb.close();
          return resolve(1);
        }
        const tx = idb.transaction(['messages'], 'readonly');
        const store = tx.objectStore('messages');
        const cursorReq = store.openCursor();
        let unreadCount = 0;

        cursorReq.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) {
            if (cursor.value && cursor.value.isRead === false) {
              unreadCount++;
            }
            cursor.continue();
          } else {
            idb.close();
            resolve(unreadCount);
          }
        };

        cursorReq.onerror = () => {
          idb.close();
          resolve(1);
        };
      } catch (err) {
        idb.close();
        resolve(1);
      }
    };
  });
}

// ==========================================================
// 监听苹果 APNs / Web Push 远程主动唤醒推送
// ==========================================================
self.addEventListener('push', (event) => {
  let payload = {
    title: 'WHEN I with U',
    body: '伴侣给你发了一条新消息...',
    type: 'message',
    characterName: '',
    url: APP_INDEX_URL,
    chatId: 1,
    characterId: 1,
    timestamp: new Date().toISOString(),
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch (e) {
      payload.body = event.data.text();
    }
  }

  const targetChatId = Number(
    payload.messageEntity?.chatId || payload.chatId || 1
  );

  // 1. 如果是聊天消息或携带 messageEntity，立即后台写入 IndexedDB
  const shouldSave =
    (payload.type === 'message' && Boolean(payload.body)) || Boolean(payload.messageEntity);

  const saveTask = shouldSave
    ? savePushMessageToIndexedDB(payload).then(() => {
        return self.clients
          .matchAll({ type: 'window', includeUncontrolled: true })
          .then((clients) => {
            clients.forEach((client) => {
              client.postMessage({
                type: 'SYNC_OFFLINE_MESSAGES',
                action: 'new_message',
                chatId: targetChatId,
              });
            });
          });
      })
    : Promise.resolve();

  // 2. 更新桌面图标角标（iOS 16.4+ 支持）
  const updateBadgeTask = (async () => {
    if (!('setAppBadge' in navigator)) return;
    try {
      // 优先取服务端下发的未读数；若无，则等待消息写入完成后查 IndexedDB
      let count = Number(payload.badgeCount || payload.badge);
      if (!count || isNaN(count)) {
        await saveTask;
        count = await getUnreadMessageCount();
      }
      await navigator.setAppBadge(count);
    } catch (err) {
      console.warn('[SW-Badge] 设置桌面角标失败:', err);
    }
  })();

  // 3. 确定显示标题
  let displayTitle = payload.characterName || payload.title;
  if (payload.type === 'diary') {
    displayTitle = `${payload.characterName || '伴侣'} · 写了新日记`;
  } else if (payload.type === 'snapshot') {
    displayTitle = `${payload.characterName || '伴侣'} · 发布了新动态`;
  }

  // 4. 锁屏通知参数补齐（开启系统通知音与震动请求）
  const options = {
    body: payload.body || payload.messageEntity?.content || '',
    icon: 'https://s1.eisite.cn/autoupload/amqnh/20260821/dHbf/1280X1280/00-d55fd7352057ecab338faca8.png/webp',
    badge: 'https://s1.eisite.cn/autoupload/amqnh/20260821/dHbf/1280X1280/00-d55fd7352057ecab338faca8.png/webp',
    tag: `companion_${targetChatId}_${Date.now()}`,
    
    // 关键配置：通知重复提醒 & 请求系统声音与震动
    renotify: true,
    silent: false,
    sound: 'default',
    vibrate: [200, 100, 200],

    data: {
      url: payload.url || APP_INDEX_URL,
      chatId: targetChatId,
      timestamp: payload.timestamp || Date.now(),
    },
  };

  event.waitUntil(
    Promise.all([
      saveTask,
      updateBadgeTask,
      self.registration.showNotification(displayTitle, options),
    ]),
  );
});

// 点击系统通知时的处理
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  // 点击通知进入应用时，尝试自动清除桌面角标
  if ('clearAppBadge' in navigator) {
    navigator.clearAppBadge().catch(() => {});
  }

  const targetUrl = event.notification.data?.url || APP_INDEX_URL;
  const targetChatId = event.notification.data?.chatId;

  event.waitUntil(
    self.clients
      .matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      .then((clientList) => {
        for (let client of clientList) {
          if (client.url.includes(APP_SCOPE) && 'focus' in client) {
            if (targetChatId) {
              client.postMessage({
                type: 'NAVIGATE_TO_CHAT',
                chatId: targetChatId,
              });
            }
            return client.focus();
          }
        }

        if (self.clients.openWindow) {
          const openUrl = targetChatId ? `${targetUrl}?chatId=${targetChatId}` : targetUrl;
          return self.clients.openWindow(openUrl);
        }
      }),
  );
});


import { chromium } from 'playwright';
import { mkdir, readFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { checkboxOptions, getCommandPanel, getKnownCommandKeys, isCheckboxOption } from './commands.js';
import { installLocalMediaRouting, resolveLocalMediaRoot } from './media-cache.js';
import { AFTER_TRAINING_ONLY_CARD_IDS, DEFAULT_ASSET_BASE_URL, createMediaSync } from './media-sync.js';
import {
  CommandParameterError,
  configureAttrSummaryPanel,
  configureBookRoundPanel,
  configureCoverAlbumPanel,
  configureFestivalPanel,
  configureVsUnitScorePanel,
  configureYearPanel,
  getRequestedPanelOptions,
  pickDynamicTarget,
  quoteUserArgs,
  resetPlannerControls,
  snapshotPlannerControls,
  validatePanelOptions,
} from './planner-controls.js';
import {
  configureEventDetailsPanel,
  configureEventRecordsPanel,
  configurePrecedentSearchPanel,
  parseEventDetailsArgs,
  parseEventRecordsArgs,
  parsePrecedentSearchArgs,
} from './precedent-controls.js';
import { consumePlannerDownload } from './export-download.js';
import { createResultCache, resultCacheConfig } from './result-cache.js';

export { CommandParameterError };

const EXPORT_FAILED_SELECTOR = '.screenshot-export-modal.is-failed, .song-screenshot-modal.is-failed, .app-screenshot-modal.is-failed';
const EXPORT_WARNING_SELECTOR = '.screenshot-export-modal.is-warning, .song-screenshot-modal.is-warning, .app-screenshot-modal.is-warning';
const EXPORT_MSG_SELECTOR = '.screenshot-export-modal-message, .song-screenshot-modal-message, .app-screenshot-modal-message';
const EXPORT_CLOSE_SELECTOR = '.screenshot-export-modal-close-btn, .song-screenshot-modal-close-btn, .app-screenshot-modal-close-btn';

const CARD_SUB_PANEL_PARENTS = new Map([
  ['panel-four', 'panel-dist'],
  ['panel-limited', 'panel-dist'],
  ['panel-pure-score', 'panel-dist'],
  ['panel-reward', 'panel-dist'],
  ['panel-p-score', 'panel-dist'],
  ['panel-score-up', 'panel-dist'],
  ['panel-recovery', 'panel-dist'],
  ['panel-accuracy', 'panel-dist'],
  ['panel-three', 'panel-dist'],
  ['panel-two', 'panel-dist'],
  ['panel-banner', 'panel-dist'],
  ['panel-limited-ban', 'panel-dist'],
  ['panel-fes-limited', 'panel-dist'],
  ['panel-fes-limited-ban', 'panel-dist'],
  ['rel-last-four', 'panel-related'],
  ['rel-last-limited', 'panel-related'],
  ['rel-four-long', 'panel-related'],
  ['rel-four-short', 'panel-related'],
  ['rel-limited-long', 'panel-related'],
  ['rel-limited-short', 'panel-related'],
  ['rel-ban-long', 'panel-related'],
  ['rel-ban-short', 'panel-related'],
  ['duo-unit-pool', 'panel-duo'],
  ['duo-pool', 'panel-duo'],
  ['duo-event', 'panel-duo'],
  ['rel-vs-unit-last-four', 'panel-special'],
  ['rel-vs-unit-four-count', 'panel-special'],
  ['rel-vs-unit-score', 'panel-special'],
  ['rel-vs-original-stat', 'panel-special'],
  ['rel-cfes-stat', 'panel-special'],
  ['rel-bfes-stat', 'panel-special'],
  ['rel-special-limited-stat', 'panel-special'],
]);

const PREFIX_PARENTS = [
  ['festival-', 'panel-festival'],
  ['duo-unit-', 'panel-duo'],
  ['lineup-card-', 'panel-lineup'],
  ['support-card-', 'panel-support'],
  ['attr-summary-', 'panel-attr-summary'],
  ['year-', 'panel-year'],
  ['panel-vs-singer-', 'panel-vs-song-stats'],
  ['panel-oc-unit-', 'panel-oc-book-stats'],
  ['panel-anvo-unit-', 'panel-another-vocal'],
  ['panel-duo-unit-', 'panel-duo-stats'],
  ['panel-3dmv-unit-', 'panel-3dmv-stats'],
  ['panel-2dmv-unit-', 'panel-2dmv-stats'],
  ['panel-cover-album-unit-', 'panel-cover-album-stats'],
];

const HISTORY_PANEL_IDS = new Set([
  'history-event-details',
  'history-event-records',
  'history-precedent-search',
  'history-precedent-panel',
]);

export const resolveTopLevelPanelId = (panelId) => {
  const id = String(panelId || '').trim();
  if (!id) return '';
  if (HISTORY_PANEL_IDS.has(id)) return 'history-precedent-panel';
  if (CARD_SUB_PANEL_PARENTS.has(id)) return CARD_SUB_PANEL_PARENTS.get(id);
  for (const [prefix, parent] of PREFIX_PARENTS) {
    if (id.startsWith(prefix) && id.length > prefix.length) return parent;
  }
  return id;
};

export const parseExportScale = (rawScale) => {
  if (rawScale === null || rawScale === undefined) return null;
  const text = String(rawScale).trim();
  if (!text) return null;
  const parsed = Number(text);
  if (!Number.isFinite(parsed) || parsed < 0.5 || parsed > 2) {
    throw new CommandParameterError('参数错误：导出倍率无效，请使用 0.5 到 2 之间的数值。');
  }
  return Math.round(parsed * 100) / 100;
};

const getEffectiveExportScale = (options = {}) => {
  if (options.scale !== undefined) return parseExportScale(options.scale);
  return parseExportScale(process.env.PJSK_EXPORT_SCALE);
};

export const DEFAULT_STATS_PANEL_WIDTH = 1125;

export const parseSinglePanelWidth = (rawWidth) => {
  if (rawWidth === null || rawWidth === undefined) return undefined;
  const text = String(rawWidth).trim().toLowerCase();
  if (!text) return undefined;
  if (text === '0' || text === 'none' || text === 'off') return null;
  const parsed = Number(text);
  if (!Number.isInteger(parsed) || parsed < 320 || parsed > 2400) {
    throw new CommandParameterError('参数错误：单面板宽度无效，请使用 320 到 2400 之间的整数或 0/none。');
  }
  return parsed;
};

const getEffectivePanelWidth = (tab, options = {}) => {
  const configured = options.width !== undefined
    ? parseSinglePanelWidth(options.width)
    : parseSinglePanelWidth(process.env.PJSK_SINGLE_PANEL_WIDTH);
  if (configured !== undefined) return configured;
  return tab === 'stats' ? DEFAULT_STATS_PANEL_WIDTH : null;
};

export const parseRenderTimeoutMs = (rawTimeout) => {
  if (rawTimeout === null || rawTimeout === undefined) return null;
  const text = String(rawTimeout).trim();
  if (!text) return null;
  const parsed = Number(text);
  if (!Number.isInteger(parsed) || parsed < 5000 || parsed > 180000) {
    throw new CommandParameterError('参数错误：画布渲染超时无效，请使用 5000 到 180000 之间的整数毫秒。');
  }
  return parsed;
};

const getEffectiveRenderTimeoutMs = (options = {}) => (
  options.renderTimeoutMs !== undefined
    ? parseRenderTimeoutMs(options.renderTimeoutMs)
    : parseRenderTimeoutMs(process.env.PJSK_RENDER_TIMEOUT_MS)
);

const getEffectiveImageDecodeLimit = (options = {}) => {
  const raw = options.maxImageDecodes ?? process.env.PJSK_IMAGE_DECODE_LIMIT ?? process.env.PJSK_MAX_IMAGE_DECODES ?? '0';
  const parsed = Number.parseInt(String(raw).trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(16, parsed) : 0;
};

export const isNetworkDiagnosticsEnabled = (options = {}) => {
  if (typeof options.networkDiagnostics === 'boolean') return options.networkDiagnostics;
  return process.env.PJSK_NETWORK_DIAGNOSTICS === '1';
};

let sharedBrowser = null;
let sharedContext = null;
let sharedContextMediaKey = '';
let sharedRuntimePromise = null;
let activeWarmupPromise = null;
let singlePageSession = null;
let mediaSyncController = null;
let renderLockTail = Promise.resolve();
const plannerBuildCache = new Map();
const plannerBuildWatchers = new Map();

const rendererStatus = {
  mode: 'single-panel',
  resultCache: { enabled: false, hits: 0, stores: 0 },
  warmup: 'idle',
  buildId: '',
  scale: null,
  warmedTabs: [],
  warmupMs: 0,
  warmupDetails: null,
  localMedia: { enabled: false, hits: 0, misses: 0, saved: 0, root: '', autoSave: false },
  mediaSync: null,
  lastRender: null,
};

const installImageDecodeLimiter = async (context, maxDecodes) => {
  if (!Number.isInteger(maxDecodes) || maxDecodes <= 0) return;
  await context.addInitScript((limit) => {
    const proto = globalThis.HTMLImageElement?.prototype;
    if (!proto || typeof proto.decode !== 'function' || proto.__pjskDecodeLimited) return;
    const originalDecode = proto.decode;
    let active = 0;
    const queue = [];
    const next = () => {
      if (active >= limit || !queue.length) return;
      const run = queue.shift();
      active += 1;
      run();
    };
    Object.defineProperty(proto, 'decode', {
      configurable: true,
      writable: true,
      value: function decodeWithLimit() {
        return new Promise((resolve, reject) => {
          queue.push(() => {
            originalDecode.call(this).then(resolve, reject).finally(() => {
              active -= 1;
              next();
            });
          });
          next();
        });
      },
    });
    Object.defineProperty(proto, '__pjskDecodeLimited', { value: true });
  }, maxDecodes);
};

const getMediaContextKey = (options = {}) => {
  const root = String(options.localMediaRoot ?? process.env.PJSK_LOCAL_MEDIA_ROOT ?? '').trim();
  const autoSave = typeof options.autoSaveLocalMedia === 'boolean'
    ? String(options.autoSaveLocalMedia)
    : String(process.env.PJSK_LOCAL_MEDIA_AUTO_SAVE ?? '1').trim();
  const maxDecodes = String(getEffectiveImageDecodeLimit(options));
  return `${root}|${autoSave}|${maxDecodes}`;
};

const getSharedBrowserContext = async (options = {}) => {
  const desiredKey = getMediaContextKey(options);
  if (sharedBrowser?.isConnected() && sharedContext && sharedContextMediaKey === desiredKey) {
    return sharedContext;
  }
  if (!sharedRuntimePromise) {
    sharedRuntimePromise = (async () => {
      if (singlePageSession?.page) {
        await singlePageSession.page.close().catch(() => {});
        singlePageSession = null;
      }
      if (sharedContext) {
        await sharedContext.close().catch(() => {});
        sharedContext = null;
      }
      const browser = sharedBrowser?.isConnected()
        ? sharedBrowser
        : await chromium.launch({ headless: true });
      const context = await browser.newContext({ acceptDownloads: true, deviceScaleFactor: 1 });
      await installImageDecodeLimiter(context, getEffectiveImageDecodeLimit(options));
      await installLocalMediaRouting(context, options, rendererStatus.localMedia);
      sharedBrowser = browser;
      sharedContext = context;
      sharedContextMediaKey = desiredKey;
      browser.once('disconnected', () => {
        if (sharedBrowser === browser) {
          sharedBrowser = null;
          sharedContext = null;
          sharedContextMediaKey = '';
          singlePageSession = null;
        }
      });
      return context;
    })().finally(() => {
      sharedRuntimePromise = null;
    });
  }
  return sharedRuntimePromise;
};

const startLocalMediaSync = async (baseUrl, options = {}) => {
  if (mediaSyncController || isLocalPlannerUrl(baseUrl)) return;
  const minutesRaw = String(process.env.PJSK_MEDIA_SYNC_MINUTES ?? '5').trim();
  const minutes = Number.parseInt(minutesRaw, 10);
  if (minutesRaw === '0' || (Number.isFinite(minutes) && minutes <= 0)) return;
  const mediaRoot = await resolveLocalMediaRoot(options);
  if (!mediaRoot || mediaSyncController) return;
  mediaSyncController = createMediaSync({
    root: mediaRoot,
    siteUrl: baseUrl,
    assetBaseUrl: String(process.env.PJSK_ASSET_BASE_URL || '').trim() || DEFAULT_ASSET_BASE_URL,
    intervalMs: (Number.isFinite(minutes) && minutes > 0 ? minutes : 5) * 60_000,
    onResult: (result) => {
      rendererStatus.mediaSync = { ...result, failedPaths: undefined, at: new Date().toISOString() };
    },
  });
  mediaSyncController.start();
};

export const closePlannerRenderer = async () => {
  mediaSyncController?.stop();
  mediaSyncController = null;
  for (const timer of plannerBuildWatchers.values()) clearInterval(timer);
  plannerBuildWatchers.clear();
  if (singlePageSession?.page) {
    await singlePageSession.page.close().catch(() => {});
    singlePageSession = null;
  }
  const context = sharedContext;
  const browser = sharedBrowser;
  sharedContext = null;
  sharedBrowser = null;
  sharedContextMediaKey = '';
  await context?.close().catch(() => {});
  await browser?.close().catch(() => {});
};

const isLocalPlannerUrl = (baseUrl) => {
  try {
    const hostname = new URL(baseUrl).hostname.toLowerCase();
    return hostname === 'localhost' || hostname === '127.0.0.1';
  } catch {
    return false;
  }
};

const fetchPlannerBuildId = async (baseUrl) => {
  if (isLocalPlannerUrl(baseUrl)) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const root = new URL(baseUrl);
    const versionUrl = new URL('version.json', root.href.endsWith('/') ? root.href : `${root.href}/`);
    versionUrl.searchParams.set('_bot_check', String(Date.now()));
    const response = await fetch(versionUrl, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) return '';
    const data = await response.json();
    return String(data?.buildId || '').trim();
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
};

const refreshPlannerBuildId = async (baseUrl) => {
  const cached = plannerBuildCache.get(baseUrl);
  if (cached?.promise) return cached.promise;
  const promise = fetchPlannerBuildId(baseUrl).then((buildId) => {
    const current = plannerBuildCache.get(baseUrl);
    if (buildId) {
      plannerBuildCache.set(baseUrl, { buildId, checkedAt: Date.now(), promise: null });
      if (current?.buildId && current.buildId !== buildId) {
        rendererStatus.buildId = buildId;
        rendererStatus.warmup = 'stale';
        console.log(`Planner deployment changed (${current.buildId} -> ${buildId}); page will refresh on the next command.`);
      }
    } else if (current) {
      plannerBuildCache.set(baseUrl, { ...current, checkedAt: Date.now(), promise: null });
    }
    return buildId || current?.buildId || '';
  }).finally(() => {
    const current = plannerBuildCache.get(baseUrl);
    if (current?.promise === promise) plannerBuildCache.set(baseUrl, { ...current, promise: null });
  });
  plannerBuildCache.set(baseUrl, { ...cached, promise });
  return promise;
};

const getPlannerBuildId = async (baseUrl, { force = false } = {}) => {
  if (isLocalPlannerUrl(baseUrl)) return '';
  const cached = plannerBuildCache.get(baseUrl);
  if (force || !cached?.buildId) return refreshPlannerBuildId(baseUrl);
  if (Date.now() - Number(cached.checkedAt || 0) > 15_000) void refreshPlannerBuildId(baseUrl);
  return cached.buildId;
};

const startPlannerBuildWatcher = (baseUrl) => {
  if (isLocalPlannerUrl(baseUrl) || plannerBuildWatchers.has(baseUrl)) return;
  const timer = setInterval(() => {
    void refreshPlannerBuildId(baseUrl).catch(() => {});
  }, 30_000);
  timer.unref?.();
  plannerBuildWatchers.set(baseUrl, timer);
};

export const buildSinglePanelUrl = (baseUrl, buildId, spec = {}) => {
  const url = new URL(baseUrl);
  if (spec.panel) url.searchParams.set('panel', spec.panel);
  if (spec.mode) url.searchParams.set('mode', spec.mode);
  if (spec.event) url.searchParams.set('event', String(spec.event));
  if (spec.cutoff) url.searchParams.set('cutoff', String(spec.cutoff));
  if (spec.scale !== null && spec.scale !== undefined) url.searchParams.set('scale', String(spec.scale));
  if (spec.width !== null && spec.width !== undefined) url.searchParams.set('width', String(spec.width));
  if (spec.renderTimeout !== null && spec.renderTimeout !== undefined) {
    url.searchParams.set('renderTimeout', String(spec.renderTimeout));
  }
  if (buildId) url.searchParams.set('_bot_build', buildId);
  return url.toString();
};

const navigateToPlanner = async (page, url, options = {}) => {
  const attempts = Number(options.attempts || 2);
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: Number(options.timeout || 30_000),
      });
    } catch (error) {
      lastError = error;
      const transient = /ERR_CONNECTION_(?:CLOSED|RESET)|ERR_NETWORK_CHANGED|Timeout/i.test(String(error?.message || error));
      if (!transient || attempt === attempts) throw error;
      await page.waitForTimeout(350 * attempt);
    }
  }
  throw lastError;
};

const startNetworkDiagnostics = async (context, page, options = {}) => {
  const enabled = isNetworkDiagnosticsEnabled(options);
  const metrics = { enabled, responses: 0, cacheHits: 0, serviceWorkerHits: 0, transferredBytes: 0 };
  if (!enabled) return async () => metrics;
  let session = null;
  try {
    session = await context.newCDPSession(page);
    await session.send('Network.enable');
    session.on('Network.responseReceived', ({ response }) => {
      metrics.responses += 1;
      if (response?.fromDiskCache || response?.fromPrefetchCache) metrics.cacheHits += 1;
      if (response?.fromServiceWorker) metrics.serviceWorkerHits += 1;
    });
    session.on('Network.loadingFinished', ({ encodedDataLength }) => {
      metrics.transferredBytes += Math.max(0, Number(encodedDataLength || 0));
    });
  } catch {
    session = null;
  }
  return async () => {
    if (session) await session.detach().catch(() => {});
    return metrics;
  };
};

const acquireRenderLock = async () => {
  const previous = renderLockTail;
  let releaseGate = () => {};
  const gate = new Promise((resolveGate) => {
    releaseGate = resolveGate;
  });
  renderLockTail = previous.catch(() => {}).then(() => gate);
  await previous.catch(() => {});
  return () => releaseGate();
};

const settleFrames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

const viewportForTab = (tab) => (tab === 'songs'
  ? { width: 1410, height: 1200 }
  : { width: 1440, height: 1200 });

const ensurePanelWidthFallback = (page, width) => page.evaluate((targetWidth) => {
  const app = document.querySelector('.main-app');
  const nativeVar = app ? getComputedStyle(app).getPropertyValue('--single-panel-max-width').trim() : '';
  if (nativeVar) {
    document.getElementById('pjsk-bot-panel-width')?.remove();
    return 'native';
  }
  let style = document.getElementById('pjsk-bot-panel-width');
  if (!targetWidth) {
    style?.remove();
    return 'none';
  }
  if (!style) {
    style = document.createElement('style');
    style.id = 'pjsk-bot-panel-width';
    document.head.appendChild(style);
  }
  style.textContent = `.stats-layout.is-single-panel{max-width:${targetWidth}px!important}`;
  return 'fallback';
}, width || null);

const attachExportStatusListener = async (page) => {
  await page.evaluate(() => {
    window.__pjskLastExportStatus = null;
    if (window.__pjskStatusListenerInstalled) return;
    window.addEventListener('pjsk:export-status', (event) => {
      if (event?.detail) window.__pjskLastExportStatus = event.detail;
    });
    window.__pjskStatusListenerInstalled = true;
  }).catch(() => {});
};

const ensureSinglePanelPage = async ({ context, baseUrl, buildId, spec, tab }) => {
  const topLevelPanel = resolveTopLevelPanelId(spec.panel);
  const desiredViewport = viewportForTab(tab);
  const canReuse = singlePageSession
    && !singlePageSession.page.isClosed()
    && singlePageSession.baseUrl === baseUrl
    && singlePageSession.buildId === buildId;

  if (canReuse) {
    const page = singlePageSession.page;
    await page.setViewportSize(desiredViewport);
    const hasHook = await page.evaluate(() => typeof window.pjskSetSinglePanel === 'function').catch(() => false);
    if (hasHook) {
      const sameTopLevel = singlePageSession.topLevelPanel === topLevelPanel;
      const isHistory = HISTORY_PANEL_IDS.has(spec.panel);
      if (!sameTopLevel || isHistory) {
        await page.evaluate((arg) => window.pjskSetSinglePanel(arg), {
          panel: spec.panel,
          mode: spec.mode || undefined,
          event: spec.event || undefined,
          cutoff: spec.cutoff || undefined,
          scale: spec.scale ?? undefined,
          width: spec.width ?? undefined,
          renderTimeout: spec.renderTimeout ?? undefined,
        });
        await page.locator(`#${topLevelPanel}`).waitFor({ state: 'visible', timeout: 30_000 });
        await ensurePanelWidthFallback(page, spec.width);
        await settleFrames(page);
        singlePageSession.topLevelPanel = topLevelPanel;
        singlePageSession.scale = spec.scale ?? null;
        singlePageSession.width = spec.width ?? null;
        singlePageSession.renderTimeout = spec.renderTimeout ?? null;
        singlePageSession.baseline = isHistory ? [] : await snapshotPlannerControls(page);
      } else {
        if (singlePageSession.scale !== (spec.scale ?? null)
          || singlePageSession.width !== (spec.width ?? null)
          || singlePageSession.renderTimeout !== (spec.renderTimeout ?? null)) {
          await page.evaluate((arg) => window.pjskSetSinglePanel(arg), {
            panel: spec.panel,
            cutoff: spec.cutoff || undefined,
            scale: spec.scale ?? undefined,
            width: spec.width ?? undefined,
            renderTimeout: spec.renderTimeout ?? undefined,
          });
          await ensurePanelWidthFallback(page, spec.width);
          singlePageSession.scale = spec.scale ?? null;
          singlePageSession.width = spec.width ?? null;
          singlePageSession.renderTimeout = spec.renderTimeout ?? null;
        }
        await resetPlannerControls(page, singlePageSession.baseline);
      }
      return { page, reusedPage: true, topLevelPanel };
    }
    await page.close().catch(() => {});
    singlePageSession = null;
  }

  if (singlePageSession?.page) {
    await singlePageSession.page.close().catch(() => {});
    singlePageSession = null;
  }
  const page = await context.newPage();
  if (process.env.PJSK_DEBUG_CONSOLE === '1') {
    page.on('console', (message) => {
      if (['warning', 'error'].includes(message.type())) {
        console.warn(`[page ${message.type()}] ${message.text().slice(0, 200)}`);
      }
    });
  }
  await page.setViewportSize(desiredViewport);
  await page.addInitScript(({ plannerBuildId }) => {
    if (plannerBuildId) localStorage.setItem('pjsk_skip_release_log_build_id_v1', plannerBuildId);
  }, { plannerBuildId: buildId });
  const targetUrl = buildSinglePanelUrl(baseUrl, buildId, spec);
  await navigateToPlanner(page, targetUrl, { attempts: 3 });
  await page.locator(`#${topLevelPanel}`).waitFor({ state: 'visible', timeout: 30_000 });
  await ensurePanelWidthFallback(page, spec.width);
  await attachExportStatusListener(page);
  await settleFrames(page);
  if (rendererStatus.warmup === 'stale' && buildId) {
    rendererStatus.warmup = 'partial';
    rendererStatus.buildId = buildId;
  }
  const baseline = HISTORY_PANEL_IDS.has(spec.panel) ? [] : await snapshotPlannerControls(page);
  singlePageSession = {
    page,
    baseUrl,
    buildId,
    topLevelPanel,
    scale: spec.scale ?? null,
    width: spec.width ?? null,
    renderTimeout: spec.renderTimeout ?? null,
    baseline,
  };
  return { page, reusedPage: false, topLevelPanel };
};

const warmAllPlannerMedia = async (context, page, baseUrl) => {
  const stopNetworkDiagnostics = await startNetworkDiagnostics(context, page);
  const configuredConcurrency = Number.parseInt(process.env.PJSK_WARMUP_ALL_MEDIA_CONCURRENCY ?? '16', 10);
  const concurrency = Number.isFinite(configuredConcurrency)
    ? Math.max(2, Math.min(32, configuredConcurrency))
    : 16;
  const configuredTimeout = Number.parseInt(process.env.PJSK_WARMUP_ALL_MEDIA_TIMEOUT_MS ?? '240000', 10);
  const maxDurationMs = Number.isFinite(configuredTimeout)
    ? Math.max(30_000, Math.min(600_000, configuredTimeout))
    : 240_000;
  const configuredRetries = Number.parseInt(process.env.PJSK_WARMUP_ALL_MEDIA_RETRIES ?? '2', 10);
  const retries = Number.isFinite(configuredRetries)
    ? Math.max(0, Math.min(4, configuredRetries))
    : 2;
  try {
    const result = await page.evaluate(async ({ plannerBaseUrl, configuredAssetBaseUrl, workerCount, maxDuration, retryCount, afterTrainingOnlyCardIds }) => {
      const startedAt = performance.now();
      const rootUrl = plannerBaseUrl.endsWith('/') ? plannerBaseUrl : `${plannerBaseUrl}/`;
      const readJson = async (path) => {
        const response = await fetch(new URL(path, rootUrl), { cache: 'force-cache' });
        if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
        return response.json();
      };
      const [cards, characters, songs] = await Promise.all([
        readJson('data/pjsk_cards.json'),
        readJson('data/pjsk_characters.json'),
        readJson('data/pjsk_songs.json'),
      ]);

      let mediaSource = [...document.querySelectorAll('img')]
        .map((image) => image.currentSrc || image.getAttribute('src') || '')
        .find((src) => /\/(?:cards|songs)\//.test(src));
      let mediaRoot = String(configuredAssetBaseUrl || '').trim().replace(/\/+$/, '');
      let useCorsMarker = false;
      if (mediaSource) {
        const parsedSource = new URL(mediaSource, window.location.href);
        const markerIndex = parsedSource.pathname.search(/\/(?:cards|songs)\//);
        if (markerIndex >= 0) {
          mediaRoot = `${parsedSource.origin}${parsedSource.pathname.slice(0, markerIndex)}`;
          useCorsMarker = parsedSource.searchParams.has('_cors');
        }
      }
      if (!mediaRoot) throw new Error('Could not determine the planner media origin; set PJSK_ASSET_BASE_URL.');
      const buildMediaUrl = (path) => {
        const url = new URL(`${mediaRoot}${path}`);
        if (useCorsMarker) url.searchParams.set('_cors', '1');
        return url.toString();
      };

      const characterFolders = new Map();
      for (const character of Array.isArray(characters) ? characters : []) {
        const id = Number(character?.id);
        const abbr = String(character?.en_abbr || '').trim().toLowerCase();
        if (!Number.isFinite(id) || id <= 0 || !abbr) continue;
        const folder = `${String(Math.trunc(id)).padStart(3, '0')}${abbr}`;
        [character?.zh_name, character?.ja_name,
          `${String(character?.first_name || '').trim()}${String(character?.given_name || '').trim()}`]
          .map((name) => String(name || '').trim())
          .filter(Boolean)
          .forEach((name) => characterFolders.set(name, folder));
      }

      const now = new Date();
      const isCardReleased = (card) => {
        const matched = String(card?.Date || card?.date || '').trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
        if (!matched) return true;
        const isBirthday = String(card?.Type || card?.type || '').trim().toLowerCase() === 'birthday';
        const gate = new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]), isBirthday ? 0 : 14);
        return now.getTime() >= gate.getTime();
      };
      const isSongReleased = (song) => {
        const matched = String(song?.releaseDate || '').trim()
          .match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[ T](\d{1,2})(?::(\d{1,2}))?)?$/);
        if (!matched) return true;
        const gate = new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]), Number(matched[4] || 0), Number(matched[5] || 0));
        gate.setTime(gate.getTime() - 60 * 60 * 1000);
        return now.getTime() >= gate.getTime();
      };

      const cardUrls = [];
      const afterTrainingOnly = new Set(afterTrainingOnlyCardIds);
      for (const card of Array.isArray(cards) ? cards : []) {
        if (!isCardReleased(card)) continue;
        const id = Number(card?.CardID);
        const folder = characterFolders.get(String(card?.Name || '').trim());
        if (!Number.isFinite(id) || id <= 0 || !folder) continue;
        if (!afterTrainingOnly.has(id)) cardUrls.push(buildMediaUrl(`/cards/${folder}/card${Math.trunc(id)}.webp`));
        const rarity = Number(card?.Rarity);
        if (afterTrainingOnly.has(id) || (Number.isFinite(rarity) && rarity >= 3)) {
          cardUrls.push(buildMediaUrl(`/cards/${folder}/card${Math.trunc(id)}_t.webp`));
        }
      }
      const songUrls = (Array.isArray(songs) ? songs : [])
        .filter(isSongReleased)
        .map((song) => Number(song?.id))
        .filter((id) => Number.isFinite(id) && id > 0)
        .map((id) => buildMediaUrl(`/songs/song_${String(Math.trunc(id)).padStart(3, '0')}.webp`));
      const urls = [...new Set([...cardUrls, ...songUrls])];
      const deadline = Date.now() + maxDuration;
      let loaded = 0;

      const loadImage = (url) => new Promise((resolve) => {
        const image = new Image();
        let finished = false;
        const remaining = Math.max(1000, deadline - Date.now());
        const timer = setTimeout(() => finish(false), Math.min(20_000, remaining));
        const finish = (ok) => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          image.onload = null;
          image.onerror = null;
          resolve(ok);
        };
        image.crossOrigin = 'anonymous';
        image.referrerPolicy = 'no-referrer';
        image.decoding = 'async';
        image.loading = 'eager';
        image.onload = () => {
          if (typeof image.decode === 'function') image.decode().then(() => finish(true), () => finish(true));
          else finish(true);
        };
        image.onerror = () => finish(false);
        image.src = url;
      });

      const runQueue = async (queue, limit) => {
        let cursor = 0;
        const failedQueue = [];
        const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
          while (cursor < queue.length && Date.now() < deadline) {
            const index = cursor;
            cursor += 1;
            if (await loadImage(queue[index])) loaded += 1;
            else failedQueue.push(queue[index]);
          }
        });
        await Promise.allSettled(workers);
        return [...failedQueue, ...queue.slice(cursor)];
      };

      let retryQueue = urls;
      let attempts = 0;
      while (retryQueue.length && attempts <= retryCount && Date.now() < deadline) {
        retryQueue = await runQueue(retryQueue, attempts === 0 ? workerCount : Math.min(8, workerCount));
        attempts += 1;
        if (retryQueue.length && attempts <= retryCount && Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 500 * attempts));
        }
      }
      return {
        manifest: urls.length,
        cards: cardUrls.length,
        songs: songUrls.length,
        loaded,
        failed: retryQueue.length,
        remaining: Math.max(0, urls.length - loaded - retryQueue.length),
        attempts,
        elapsedMs: Math.round(performance.now() - startedAt),
      };
    }, {
      plannerBaseUrl: baseUrl,
      configuredAssetBaseUrl: process.env.PJSK_ASSET_BASE_URL || '',
      workerCount: concurrency,
      maxDuration: maxDurationMs,
      retryCount: retries,
      afterTrainingOnlyCardIds: AFTER_TRAINING_ONLY_CARD_IDS,
    });
    return { ...result, network: await stopNetworkDiagnostics() };
  } finally {
    await stopNetworkDiagnostics().catch(() => {});
  }
};

const warmAnvoCanvasExport = async (page) => {
  if (process.env.PJSK_WARMUP_ANVO === '0') return { enabled: false, ms: 0 };
  const startedAt = performance.now();
  const configuredTimeout = Number.parseInt(process.env.PJSK_WARMUP_ANVO_TIMEOUT_MS ?? '125000', 10);
  const timeoutMs = Number.isFinite(configuredTimeout)
    ? Math.max(1_000, Math.min(180_000, configuredTimeout))
    : 125_000;
  const panel = page.locator('#panel-another-vocal');
  let download = null;
  let errorText = '';
  try {
    await applyRequestedOptions(panel, ['曲绘', '铺满'], 'panel-another-vocal');
    await settleFrames(page);
    await applyRequestedOptions(panel, ['曲绘', '铺满'], 'panel-another-vocal');
    await settleFrames(page);
    download = await raceExportDownload(page, panel.locator('.card-export-btn').first(), {
      timeoutMs,
      label: 'Anvo warmup',
      allowPartialCapture: true,
    });
    await download.delete().catch(() => {});
  } catch (error) {
    errorText = String(error?.message || error);
    const closeBtn = page.locator(EXPORT_CLOSE_SELECTOR).first();
    if (await closeBtn.isVisible().catch(() => false)) await closeBtn.click().catch(() => {});
  }
  return {
    enabled: true,
    ok: Boolean(download),
    ms: Math.round(performance.now() - startedAt),
    error: errorText,
  };
};

export const getRendererStatus = () => ({
  browserConnected: Boolean(sharedBrowser?.isConnected() && sharedContext),
  ...rendererStatus,
});

export const warmPlannerRenderer = async () => {
  if (activeWarmupPromise) return activeWarmupPromise;
  activeWarmupPromise = (async () => {
    const baseUrl = process.env.PJSK_PLANNER_URL;
    if (!baseUrl) return;
    rendererStatus.warmup = 'running';
    rendererStatus.warmupDetails = null;
    const startedAt = performance.now();
    const scale = getEffectiveExportScale();
    rendererStatus.scale = scale;
    const [context, plannerBuildId] = await Promise.all([
      getSharedBrowserContext(),
      getPlannerBuildId(baseUrl, { force: true }),
    ]);
    startPlannerBuildWatcher(baseUrl);
    void startLocalMediaSync(baseUrl).catch(() => {});
    const releaseLock = await acquireRenderLock();
    try {
      const warnings = [];
      const tabs = [];
      let page = null;
      try {
        const opened = await ensureSinglePanelPage({
          context,
          baseUrl,
          buildId: plannerBuildId,
          spec: {
            panel: 'panel-dist',
            scale,
            width: getEffectivePanelWidth('stats'),
            renderTimeout: getEffectiveRenderTimeoutMs(),
          },
          tab: 'stats',
        });
        page = opened.page;
        tabs.push({ tab: 'single-panel', panel: 'panel-dist', ms: Math.round(performance.now() - startedAt), reused: opened.reusedPage });
      } catch (error) {
        const message = String(error?.message || error);
        tabs.push({ tab: 'single-panel', error: message });
        warnings.push(`single-panel page: ${message}`);
      }

      let fullMedia = null;
      const mediaModeRaw = String(process.env.PJSK_WARMUP_MEDIA_MODE || 'auto').trim().toLowerCase();
      const shouldWarmFullMedia = mediaModeRaw === 'full' || (mediaModeRaw === 'auto' && !rendererStatus.localMedia.enabled);
      if (shouldWarmFullMedia && page && !page.isClosed()) {
        try {
          fullMedia = await warmAllPlannerMedia(context, page, baseUrl);
          if (fullMedia.failed || fullMedia.remaining) {
            warnings.push(`full media: ${fullMedia.loaded}/${fullMedia.manifest} loaded`);
          }
        } catch (error) {
          fullMedia = { error: String(error?.message || error) };
          warnings.push(`full media: ${fullMedia.error}`);
        }
      }

      let anvo = null;
      if (process.env.PJSK_WARMUP_ANVO !== '0' && page && !page.isClosed()) {
        try {
          await ensureSinglePanelPage({
            context,
            baseUrl,
            buildId: plannerBuildId,
            spec: { panel: 'panel-another-vocal', scale },
            tab: 'songs',
          });
          anvo = await warmAnvoCanvasExport(page);
          if (anvo.enabled && !anvo.ok) warnings.push(`Anvo canvas: ${anvo.error}`);
          await ensureSinglePanelPage({
            context,
            baseUrl,
            buildId: plannerBuildId,
            spec: { panel: 'panel-matrix', scale },
            tab: 'stats',
          }).catch(() => {});
        } catch (error) {
          anvo = { enabled: true, ok: false, error: String(error?.message || error), ms: 0 };
          warnings.push(`Anvo canvas: ${anvo.error}`);
        }
      }

      const warmedTabs = tabs.filter((item) => !item.error).map(({ tab }) => tab);
      rendererStatus.warmup = warmedTabs.length === 0 ? 'failed' : warnings.length ? 'partial' : 'ready';
      rendererStatus.buildId = plannerBuildId;
      rendererStatus.warmedTabs = warmedTabs;
      rendererStatus.warmupMs = Math.round(performance.now() - startedAt);
      rendererStatus.warmupDetails = { tabs, fullMedia, anvo, warnings };
      return rendererStatus.warmupDetails;
    } finally {
      releaseLock();
    }
  })().catch((error) => {
    rendererStatus.warmup = 'failed';
    rendererStatus.warmupMs = 0;
    rendererStatus.warmupDetails = { tabs: [], fullMedia: null, anvo: null, warnings: [String(error?.message || error)] };
    throw error;
  }).finally(() => {
    activeWarmupPromise = null;
  });
  return activeWarmupPromise;
};

const normalizeLineupAliasParts = (command) => {
  const parts = String(command || '').trim().split(/\s+/).filter(Boolean);
  if (['日挑', '支援'].includes(parts[0])) return ['配队', parts[0], ...parts.slice(1)];
  if (parts[0] === '年份统计') parts[0] = '年份';
  if (parts[0] === '花色') parts[0] = '花色技能';
  if (parts[0] === '双人' && parts[1] === '各团同池') return parts.slice(1);
  return parts;
};

const getDynamicTargetArgument = (parts, startIndex) => parts.slice(startIndex)
  .find((part) => part !== '总览' && !isCheckboxOption(part)) ?? '';

const getDynamicInvalidArguments = (parts, startIndex) => {
  const args = parts.slice(startIndex);
  let targetSeen = false;
  return args.filter((part) => {
    if (isCheckboxOption(part)) return false;
    if (!targetSeen) {
      targetSeen = true;
      return false;
    }
    return true;
  });
};

const getStaticInvalidArguments = (command, base) => {
  const commandParts = String(command || '').trim().split(/\s+/);
  const baseParts = String(base || '').trim().split(/\s+/);
  return commandParts.slice(baseParts.length).filter((part) => !isCheckboxOption(part));
};

const toCommandOptionName = (label, panel) => {
  const text = label.replace(/\s+/g, ' ').trim();
  if (/显示卡面/i.test(text)) return panel.id.startsWith('festival-') ? '星级' : '卡面';
  if (/高星合并低星/.test(text)) return '合并';
  if (/统计FES/i.test(text)) return 'FES';
  if (/分卡统计团分/.test(text)) return '团分';
  if (/WL配队/i.test(text)) return 'WL';
  if (/原v队/i.test(text)) return '原V';
  if (/曲绘/.test(text)) return '曲绘';
  if (/铺满/.test(text)) return '铺满';
  if (/删除曲目/.test(text)) return '删除';
  return getRequestedPanelOptions([text.replace(/^统计/, '')])[0] ?? null;
};

const getOptionHelp = async (source, optionRoot, panel) => {
  const labelsFor = (locator) => locator.evaluateAll((labels) => {
    const readLabelText = (label) => {
      if (!label) return '';
      const clone = label.cloneNode(true);
      clone.querySelectorAll('.ui-compact-label-short, .sr-only').forEach((node) => node.remove());
      const text = (clone.textContent || '').replace(/\s+/g, '').trim();
      if (text) return text;
      return (label.querySelector('.ui-compact-label')?.getAttribute('aria-label')
        || label.querySelector('input')?.getAttribute('aria-label') || '').replace(/\s+/g, '').trim();
    };
    return labels.filter((label) => label.querySelector('input[type="checkbox"]'))
      .map(readLabelText)
      .filter(Boolean);
  });
  const [localLabels, sharedLabels] = await Promise.all([
    labelsFor(source.locator('label')),
    labelsFor(optionRoot.locator(':scope > .section-head label')),
  ]);
  return [...new Set([...localLabels, ...sharedLabels]
    .map((label) => toCommandOptionName(label, panel))
    .filter(Boolean))];
};

const resolveStaticPanel = (command) => {
  const normalized = command.trim().toLowerCase();
  const parts = normalizeLineupAliasParts(normalized);
  const isDynamicTarget = (parts[0] === '节日' && getDynamicTargetArgument(parts, 1))
    || (parts[0] === '年份' && getDynamicTargetArgument(parts, 1))
    || (parts[0] === '配队' && ['日挑', '支援'].includes(parts[1]) && getDynamicTargetArgument(parts, 2))
    || (parts[0] === '花色技能' && getDynamicTargetArgument(parts, 1))
    || (parts[0] === '各团同池' && getDynamicTargetArgument(parts, 1));
  const key = getKnownCommandKeys()
    .sort((a, b) => b.length - a.length)
    .find((candidate) => {
      if (isDynamicTarget && ['节日', '年份', '年份统计', '配队 日挑', '配队 支援', '日挑', '支援', '花色', '花色技能', '各团同池', '双人 各团同池'].includes(candidate)) return false;
      return normalized === candidate.toLowerCase() || normalized.startsWith(`${candidate.toLowerCase()} `);
    });
  return key ? { panel: getCommandPanel(key), base: key } : null;
};

export const hasPanelCommand = (command) => Boolean(resolveStaticPanel(command));

export const isDynamicPanelCommand = (command) => {
  const parts = normalizeLineupAliasParts(command);
  return Boolean((parts[0] === '节日' && getDynamicTargetArgument(parts, 1))
    || (parts[0] === '年份' && getDynamicTargetArgument(parts, 1))
    || (parts[0] === '配队' && ['日挑', '支援'].includes(parts[1]) && getDynamicTargetArgument(parts, 2))
    || (parts[0] === '花色技能' && getDynamicTargetArgument(parts, 1))
    || (parts[0] === '各团同池' && getDynamicTargetArgument(parts, 1)));
};

export const resolveSinglePanelSpec = (command, options = {}) => {
  const staticMatch = resolveStaticPanel(command);
  const scale = getEffectiveExportScale(options);
  const renderTimeout = getEffectiveRenderTimeoutMs(options);
  const cutoff = options.cutoff ? Number(options.cutoff) : null;
  const withDims = (tab) => ({ scale, width: getEffectivePanelWidth(tab, options), renderTimeout, cutoff });
  if (staticMatch) {
    const id = staticMatch.panel.id;
    const args = String(command).trim().split(/\s+/).slice(staticMatch.base.trim().split(/\s+/).length);
    if (id === 'history-event-details') {
      const parsed = parseEventDetailsArgs(args);
      return { panel: id, tab: 'history', event: parsed.eventId, ...withDims('history'), parsed, staticMatch };
    }
    if (id === 'history-event-records') {
      const parsed = parseEventRecordsArgs(args);
      return { panel: id, tab: 'history', event: parsed.eventId, ...withDims('history'), parsed, staticMatch };
    }
    if (id === 'history-precedent-search') {
      const parsed = parsePrecedentSearchArgs(args);
      return { panel: id, tab: 'history', ...withDims('history'), parsed, staticMatch };
    }
    const tab = staticMatch.panel.tab || 'stats';
    return { panel: id, tab, ...withDims(tab), staticMatch };
  }

  const parts = normalizeLineupAliasParts(command);
  if (parts[0] === '年份') return { panel: 'panel-year', tab: 'stats', ...withDims('stats'), dynamicType: 'year' };
  if (parts[0] === '节日') return { panel: 'panel-festival', tab: 'stats', ...withDims('stats'), dynamicType: 'festival' };
  if (parts[0] === '花色技能') return { panel: 'panel-attr-summary', tab: 'stats', ...withDims('stats'), dynamicType: 'attr' };
  if (parts[0] === '各团同池') return { panel: 'panel-duo', tab: 'stats', ...withDims('stats'), dynamicType: 'duo-unit' };
  if (parts[0] === '配队' && parts[1] === '日挑') return { panel: 'panel-lineup', tab: 'stats', ...withDims('stats'), dynamicType: 'lineup' };
  if (parts[0] === '配队' && parts[1] === '支援') return { panel: 'panel-support', tab: 'stats', ...withDims('stats'), dynamicType: 'support' };
  return null;
};

const resolveDynamicPanel = async (page, command) => {
  const parts = normalizeLineupAliasParts(command);
  if (parts[0] === '年份') return configureYearPanel(page, command);
  const target = (startIndex) => getDynamicTargetArgument(parts, startIndex);
  const type = parts[0] === '节日' ? 'festival'
    : parts[0] === '花色技能' ? 'attr'
      : parts[0] === '各团同池' ? 'duo-unit'
        : parts[0] === '配队' && parts[1] === '日挑' ? 'lineup'
          : parts[0] === '配队' && parts[1] === '支援' ? 'support' : '';
  const targetArg = type === 'festival' || type === 'attr' || type === 'duo-unit' ? target(1) : target(2);
  if (!type || !targetArg) return null;
  const targetStartIndex = type === 'festival' || type === 'attr' || type === 'duo-unit' ? 1 : 2;
  const invalidArgs = getDynamicInvalidArguments(parts, targetStartIndex);
  const titles = {
    lineup: `日挑配队_${targetArg}`,
    support: `支援配队_${targetArg}`,
    attr: `花色技能统计_${targetArg}`,
    'duo-unit': `双人统计_${targetArg}_同池统计`,
  };
  let result;
  if (type === 'festival') {
    const festivals = await page.evaluate(() => [...document.querySelectorAll('.festival-card h3')]
      .map((element) => ({ name: element.textContent.trim(), id: element.closest('.festival-card')?.id || '' }))
      .filter((item) => item.name && item.id));
    const festival = festivals.find((item) => item.name === targetArg);
    result = festival
      ? { id: festival.id, title: `节日人选_${targetArg}`, tab: 'stats' }
      : { parameterError: `参数错误：未找到该节日。可用：${festivals.map((item) => item.name).join('、')}` };
  } else {
    const selectors = {
      lineup: '.lineup-card',
      support: '.support-card',
      attr: '.attr-summary-card',
      'duo-unit': '.duo-unit-row',
    };
    const candidates = await page.evaluate((selector) => [...document.querySelectorAll(selector)].map((element) => {
      const nameNode = element.querySelector('.lineup-char-name, .attr-summary-char-name, .attr-summary-name, .support-unit-title-logo');
      const name = nameNode?.getAttribute('title')
        || element.querySelector('img[alt]')?.getAttribute('alt')
        || nameNode?.textContent?.trim()
        || '';
      return {
        id: element.id,
        key: String(element.id || '').replace(/^(lineup-card|support-card|attr-summary|duo-unit)-/i, ''),
        name,
      };
    }).filter((item) => item.id), selectors[type]);
    const { match, ambiguous } = pickDynamicTarget(candidates, targetArg);
    if (match) {
      result = { id: match.id, title: titles[type], tab: 'stats' };
    } else {
      const label = (item) => (item.name && item.name.toLowerCase() !== item.key.toLowerCase() ? `${item.key}(${item.name})` : item.key);
      const names = { lineup: '角色名或角色缩写', support: '团体缩写', attr: '角色名或角色缩写', 'duo-unit': '团体缩写' };
      const typeLabels = { lineup: '日挑配队', support: '支援配队', attr: '花色技能统计', 'duo-unit': '双人同池统计' };
      result = {
        parameterError: ambiguous.length > 1
          ? `参数错误：该目标能对应多个对象：${ambiguous.map(label).join('、')}，请写完整。`
          : `参数错误：${typeLabels[type]}未找到匹配目标。请输入${names[type]}；可用：${candidates.map(label).join('、')}`,
      };
    }
  }
  if (result?.parameterError) throw new CommandParameterError(result.parameterError);
  return { ...result, invalidArgs, type };
};

const getRequestedOptions = (args, panel) => {
  const requested = getRequestedPanelOptions(args);
  if (panel.id === 'panel-another-vocal') {
    for (const token of ['曲绘', '铺满']) {
      if (!requested.includes(token)) requested.push(token);
    }
  }
  return requested;
};

const applyRequestedOptions = async (root, requestedOptions, sourceId) => {
  await root.evaluate((element, { options, requested, sourceId }) => {
    const readLabelText = (label) => {
      if (!label) return '';
      const clone = label.cloneNode(true);
      clone.querySelectorAll('.ui-compact-label-short, .sr-only').forEach((node) => node.remove());
      const text = (clone.textContent || '').replace(/\s+/g, '').trim();
      if (text) return text;
      return (label.querySelector('.ui-compact-label')?.getAttribute('aria-label')
        || label.querySelector('input')?.getAttribute('aria-label') || '').replace(/\s+/g, '').trim();
    };
    const normal = (value) => String(value || '').replace(/\s+/g, '').toLowerCase();
    const hasExplicitEventType = requested.includes('箱活') || requested.includes('混活');
    const displayOptions = options.filter(([token]) => token === '卡面' || token === '曲绘');
    const source = document.getElementById(sourceId) || element;
    const header = element.querySelector(':scope > .section-head');
    const inputs = new Set([...source.querySelectorAll('input[type="checkbox"]'), ...(header?.querySelectorAll('input[type="checkbox"]') || [])]);
    for (const input of inputs) {
      const label = input.closest('label');
      if (!label) continue;
      const labelText = normal(readLabelText(label));
      const matches = (term) => labelText === normal(term)
        || labelText.replace(/^统计/, '') === normal(term)
        || (normal(term) === 'wl' && labelText === 'wl配队')
        || (normal(term) === '团分' && labelText === '分卡统计团分');
      const relevant = options.some(([, terms]) => terms.some(matches));
      if (!relevant) continue;
      const isEventTypeFilter = label.classList.contains('head-filter-toggle')
        && (labelText.includes('箱活') || labelText.includes('混活'));
      if (isEventTypeFilter && !hasExplicitEventType) continue;
      const matchedOptions = requested
        .map((token) => options.find(([key]) => key === token))
        .filter(([, terms]) => terms.some(matches));
      const isDisplayControl = displayOptions
        .some(([, terms]) => terms.some(matches));
      if (!matchedOptions.length && !isDisplayControl && !(isEventTypeFilter && hasExplicitEventType)) continue;
      const desired = matchedOptions.length
        ? !matchedOptions.some(([, , inverse]) => inverse === true)
        : isDisplayControl;
      if (input.checked !== desired) input.click();
    }
  }, { options: checkboxOptions, requested: requestedOptions, sourceId });
};

const raceExportDownload = async (page, exportButton, {
  timeoutMs = 95_000,
  label = 'Export',
  allowPartialCapture = false,
  handleSearchConfirm = false,
} = {}) => {
  let outerTimer = null;
  let statusStopped = false;
  try {
    await page.evaluate(() => { window.__pjskLastExportStatus = null; }).catch(() => {});
    const eventFailedPromise = (async () => {
      while (!statusStopped) {
        const status = await page.evaluate(() => window.__pjskLastExportStatus).catch(() => null);
        if (status?.state === 'failed') {
          const detail = [status.title, status.message].filter(Boolean).join(' ').trim();
          throw new Error(`${label} failed: ${detail || 'export status failed'}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    })();
    eventFailedPromise.catch(() => {});

    const failedPromise = page.locator(EXPORT_FAILED_SELECTOR).first()
      .waitFor({ state: 'visible', timeout: timeoutMs })
      .then(async () => {
        const message = await page.locator(EXPORT_MSG_SELECTOR).first().textContent().catch(() => '');
        const closeBtn = page.locator(EXPORT_CLOSE_SELECTOR).first();
        if (await closeBtn.isVisible().catch(() => false)) await closeBtn.click().catch(() => {});
        throw new Error(`${label} failed: ${String(message || 'unknown export error').trim()}`);
      });

    const downloadPromise = page.waitForEvent('download', { timeout: timeoutMs });

    await exportButton.click();
    if (handleSearchConfirm) {
      const confirmBox = page.locator('.precedent-search-export-confirm').first();
      const confirmAppeared = await Promise.race([
        confirmBox.waitFor({ state: 'visible', timeout: 2_500 }).then(() => true).catch(() => false),
        downloadPromise.then(() => false).catch(() => false),
      ]);
      if (confirmAppeared) {
        const singleImageBtn = confirmBox.locator('.precedent-search-export-action').nth(1);
        if (await singleImageBtn.isVisible().catch(() => false)) {
          await singleImageBtn.click();
        }
      }
    }

    const download = await Promise.race([
      downloadPromise,
      failedPromise,
      eventFailedPromise,
      new Promise((_, reject) => {
        outerTimer = setTimeout(() => reject(new Error(`${label} timed out.`)), timeoutMs + 5_000);
      }),
    ]);

    const exportStatus = await page.evaluate(() => window.__pjskLastExportStatus).catch(() => null);
    if (!allowPartialCapture) {
      const warningVisible = exportStatus?.state === 'warning'
        || exportStatus?.partial === true
        || await page.locator(EXPORT_WARNING_SELECTOR).first().isVisible().catch(() => false);
      if (warningVisible) {
        const message = exportStatus?.message || await page.locator(EXPORT_MSG_SELECTOR).first().textContent().catch(() => '');
        const closeBtn = page.locator(EXPORT_CLOSE_SELECTOR).first();
        if (await closeBtn.isVisible().catch(() => false)) await closeBtn.click().catch(() => {});
        await download.delete().catch(() => {});
        throw new Error(`PARTIAL_CAPTURE: ${String(message || '部分图片加载失败').trim()}`);
      }
    }
    return download;
  } finally {
    statusStopped = true;
    if (outerTimer) clearTimeout(outerTimer);
  }
};

// JPEG 编码参数：默认 q94 + 4:4:4（与原来一致）。q90 + 4:2:0 体积约减半，QQ 首次上传明显更快。
const jpegSettings = (options = {}, env = process.env) => {
  const quality = Number.isFinite(options.jpegQuality) ? options.jpegQuality : Number.parseInt(env.PJSK_JPEG_QUALITY ?? '94', 10);
  const chroma = String(options.jpegChroma ?? env.PJSK_JPEG_CHROMA ?? '4:4:4').trim() === '4:2:0' ? '4:2:0' : '4:4:4';
  return {
    quality: Number.isFinite(quality) ? Math.max(50, Math.min(100, quality)) : 94,
    chromaSubsampling: chroma,
    mozjpeg: options.jpegMozjpeg ?? String(env.PJSK_JPEG_MOZJPEG ?? '0').trim() === '1',
  };
};

let resultCache;
const getResultCache = () => {
  if (resultCache === undefined) {
    const config = resultCacheConfig();
    resultCache = config ? createResultCache(config) : null;
    rendererStatus.resultCache.enabled = Boolean(resultCache);
  }
  return resultCache;
};

export const renderPanelCommand = async (command, options = {}) => {
  const renderStartedAt = performance.now();
  const timings = {};
  const mark = (name, startedAt) => {
    timings[name] = Math.round(performance.now() - startedAt);
  };

  const spec = resolveSinglePanelSpec(command, options);
  if (!spec) throw new Error(`Unsupported export command: ${command}`);
  const staticMatch = spec.staticMatch || null;
  let panel = staticMatch?.panel ?? null;
  const tab = spec.tab || 'stats';
  const baseUrl = String(options.plannerUrl ?? process.env.PJSK_PLANNER_URL ?? '').trim();
  if (!baseUrl) throw new Error('Missing PJSK_PLANNER_URL in .env.');
  const outputDir = resolve(options.outputDir || 'exports');
  const jpeg = jpegSettings(options);
  const safeCommand = String(command).replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 80);
  const timeoutMs = Number.isFinite(options.timeoutMs) ? Math.max(10_000, options.timeoutMs) : 95_000;
  const allowPartialCapture = options.allowPartialCapture === true || process.env.PJSK_ALLOW_PARTIAL_CAPTURE === '1';

  let stageStartedAt = performance.now();
  const [context, plannerBuildId] = await Promise.all([
    getSharedBrowserContext(options),
    getPlannerBuildId(baseUrl),
  ]);
  mark('runtimeAndVersion', stageStartedAt);

  // 成品图缓存（PJSK_RESULT_CACHE=1）：命中就跳过整次渲染。
  const cache = options.resultCache === false ? null : getResultCache();
  const cacheKey = cache ? cache.keyFor({
    command: String(command).trim().replace(/\s+/g, ' '),
    panel: spec.panel, event: spec.event ?? null, cutoff: spec.cutoff ?? null,
    scale: spec.scale ?? null, width: spec.width ?? null, renderTimeout: spec.renderTimeout ?? null,
    buildId: plannerBuildId, dataVersion: rendererStatus.mediaSync?.version ?? null, jpeg,
  }) : null;
  if (cacheKey) {
    await mkdir(outputDir, { recursive: true });
    const cachedPath = resolve(outputDir, `${Date.now()}-${safeCommand}-cached.jpg`);
    if (await cache.restore(cacheKey, cachedPath)) {
      rendererStatus.resultCache.hits += 1;
      timings.total = Math.round(performance.now() - renderStartedAt);
      console.log(`[render] ${command}: result cache hit (${timings.total}ms)`);
      return { outputPath: cachedPath, cached: true, panelId: spec.panel, scale: spec.scale ?? null, width: spec.width ?? null, timings };
    }
  }

  const releaseLock = await acquireRenderLock();
  let page = null;
  let outputPath = null;
  let completed = false;
  let stopNetworkDiagnostics = async () => ({ responses: 0, cacheHits: 0, serviceWorkerHits: 0, transferredBytes: 0 });
  try {
    stageStartedAt = performance.now();
    const opened = await ensureSinglePanelPage({ context, baseUrl, buildId: plannerBuildId, spec, tab });
    page = opened.page;
    const reusedPage = opened.reusedPage;
    stopNetworkDiagnostics = await startNetworkDiagnostics(context, page, options);
    mark('navigationAndReady', stageStartedAt);

    stageStartedAt = performance.now();
    const isHistory = HISTORY_PANEL_IDS.has(spec.panel);
    let source = null;
    let optionRoot = null;
    let exportButton = null;
    let controls = { checkboxes: [], selects: [] };

    if (isHistory) {
      if (spec.panel === 'history-event-details') {
        await configureEventDetailsPanel(page, spec.parsed);
      } else if (spec.panel === 'history-event-records') {
        await configureEventRecordsPanel(page, spec.parsed);
      } else if (spec.panel === 'history-precedent-search') {
        await configurePrecedentSearchPanel(page, spec.parsed);
      }
      source = page.locator('#history-precedent-panel');
      optionRoot = source;
      exportButton = source.locator('.precedent-export-btn').first();
    } else {
      const parts = normalizeLineupAliasParts(command);
      const isYear = parts[0] === '年份';
      if (spec.dynamicType === 'festival') {
        // Ensure festival cards are rendered in year view before locating a target card.
        const festivalRoot = page.locator('#panel-festival');
        await festivalRoot.waitFor({ state: 'visible', timeout: 30_000 });
        const hasFestivalCards = await festivalRoot.locator('.festival-card').count();
        if (!hasFestivalCards) {
          await configureFestivalPanel(page, [], { isSingleFestival: false });
        }
      }
      const dynamicResult = isYear ? await configureYearPanel(page, command) : panel ? null : await resolveDynamicPanel(page, command);
      if (isYear) panel = dynamicResult;
      panel ??= dynamicResult;
      if (!panel) throw new Error(`Unsupported export command: ${command}`);

      source = page.locator(`#${panel.id}`);
      await source.waitFor({ state: 'visible', timeout: 30_000 });
      const optionScopeId = panel.tab === 'songs'
        ? panel.id
        : await source.evaluate((element) => element.closest(
          '#panel-dist, #panel-festival, #panel-related, #panel-duo, #panel-special, #panel-lineup, #panel-support, #panel-attr-summary, #panel-matrix, #panel-vs-matrix, #panel-nuigurumi'
        )?.id || element.id);
      optionRoot = page.locator(`#${optionScopeId}`);
      await optionRoot.waitFor({ state: 'visible', timeout: 30_000 });

      const targetStart = ['lineup', 'support'].includes(dynamicResult?.type) ? 2 : 1;
      const targetArg = getDynamicTargetArgument(parts, targetStart);
      const optionArgs = staticMatch
        ? command.trim().split(/\s+/).slice(staticMatch.base.trim().split(/\s+/).length)
        : parts.slice(targetStart).filter(arg => arg !== targetArg && arg !== '总览');

      const isCoverAlbum = panel.id === 'panel-cover-album-stats';
      const isVsUnitScore = panel.id === 'rel-vs-unit-score';
      const isAttrSummary = panel.id === 'panel-attr-summary' || panel.id.startsWith('attr-summary-');
      const isFestival = panel.id === 'panel-festival' || panel.id.startsWith('festival-');
      const isBookRound = panel.id === 'panel-book-round-stats';
      const usesDedicatedConfigurator = isYear || isCoverAlbum || isVsUnitScore || isAttrSummary || isFestival || isBookRound;

      if (!usesDedicatedConfigurator) {
        const invalidArgs = staticMatch
          ? getStaticInvalidArguments(command, staticMatch.base)
          : dynamicResult?.invalidArgs ?? [];
        if (invalidArgs.length) {
          const availableOptions = await getOptionHelp(source, optionRoot, panel);
          const optionHelp = availableOptions.length ? `可配置参数：${availableOptions.join('、')}` : '该子项没有可配置参数。';
          const commandName = staticMatch?.base
            ?? (dynamicResult?.type === 'lineup' ? '日挑配队' : dynamicResult?.type === 'support' ? '支援配队' : panel.title);
          throw new CommandParameterError(`参数错误：${commandName}包含不支持的参数。${optionHelp}`);
        }
      }

      if (isCoverAlbum) {
        await configureCoverAlbumPanel(page, optionArgs);
      } else if (isVsUnitScore) {
        await configureVsUnitScorePanel(page, optionArgs);
      } else if (isAttrSummary) {
        await configureAttrSummaryPanel(page, optionArgs);
      } else if (isFestival) {
        await configureFestivalPanel(page, optionArgs, {
          isSingleFestival: panel.id.startsWith('festival-'),
          targetId: panel.id,
        });
      } else if (isBookRound) {
        await configureBookRoundPanel(page, optionArgs);
      } else if (!isYear) {
        await applyRequestedOptions(optionRoot, getRequestedOptions(optionArgs, panel), panel.id);
        await settleFrames(page);
        await applyRequestedOptions(optionRoot, getRequestedOptions(optionArgs, panel), panel.id);
        await settleFrames(page);
        await validatePanelOptions(source, optionRoot, optionArgs, panel);
      }

      await settleFrames(page);
      await page.waitForTimeout(250);
      controls = await optionRoot.evaluate(root => {
        const readLabelText = (label) => {
          if (!label) return '';
          const clone = label.cloneNode(true);
          clone.querySelectorAll('.ui-compact-label-short, .sr-only').forEach((node) => node.remove());
          const text = (clone.textContent || '').replace(/\s+/g, '').trim();
          if (text) return text;
          return (label.querySelector('.ui-compact-label')?.getAttribute('aria-label')
            || label.querySelector('input')?.getAttribute('aria-label') || '').replace(/\s+/g, '').trim();
        };
        return {
          checkboxes: [...root.querySelectorAll('label')].filter(label => label.querySelector('input[type="checkbox"]'))
            .map(label => ({ label: readLabelText(label), checked: label.querySelector('input').checked })),
          selects: [...root.querySelectorAll('select')].map(select => ({ label: select.getAttribute('aria-label'), value: select.value })),
        };
      });
      exportButton = source.locator('.card-export-btn').first();
    }
    mark('resolveAndOptions', stageStartedAt);

    stageStartedAt = performance.now();
    const download = await raceExportDownload(page, exportButton, {
      timeoutMs,
      label: `Exporting ${panel.title}`,
      allowPartialCapture,
      handleSearchConfirm: spec.panel === 'history-precedent-search',
    });
    await consumePlannerDownload(download, async downloadPath => {
      const png = await readFile(downloadPath);
      await mkdir(outputDir, { recursive: true });
      outputPath = resolve(outputDir, `${Date.now()}-${safeCommand}.jpg`);
      await sharp(png).jpeg(jpeg).toFile(outputPath);
    });
    mark('exportAndEncode', stageStartedAt);

    const network = await stopNetworkDiagnostics();
    const exportStatus = await page.evaluate(() => window.__pjskLastExportStatus).catch(() => null);
    timings.total = Math.round(performance.now() - renderStartedAt);
    rendererStatus.scale = spec.scale ?? null;
    rendererStatus.lastRender = {
      command,
      panelId: panel.id,
      scale: spec.scale ?? null,
      width: spec.width ?? null,
      renderTimeout: spec.renderTimeout ?? null,
      exportStatus,
      controls,
      buildId: plannerBuildId,
      reusedPage,
      timings,
      network,
    };
    console.log(`[render] ${command}: ${timings.total}ms `
      + `(single-panel ${reusedPage ? 'reused' : 'new'}, scale=${spec.scale ?? 'default'}, width=${spec.width ?? 'auto'}, `
      + `version/runtime ${timings.runtimeAndVersion}ms, ready ${timings.navigationAndReady}ms, `
      + `options ${timings.resolveAndOptions}ms, export ${timings.exportAndEncode}ms; `
      + (network.enabled ? `cache ${network.cacheHits}/${network.responses}, transfer ${Math.round(network.transferredBytes / 1024)}KiB)` : 'net stats off)'));
    completed = true;
    if (cacheKey && !exportStatus?.partial) {
      try {
        await cache.store(cacheKey, outputPath);
        rendererStatus.resultCache.stores += 1;
      } catch (error) {
        console.warn(`Result cache store failed: ${error.message}`);
      }
    }
    return { outputPath, panelId: panel.id, scale: spec.scale ?? null, width: spec.width ?? null, exportStatus, controls, timings, network };
  } catch (error) {
    if (!(error instanceof CommandParameterError)) {
      if (singlePageSession?.page === page) singlePageSession = null;
      await page?.close().catch(() => {});
    }
    throw error;
  } finally {
    if (outputPath && !completed) await unlink(outputPath).catch(() => {});
    await stopNetworkDiagnostics().catch(() => {});
    releaseLock();
  }
};

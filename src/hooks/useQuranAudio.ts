import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BISMILLAH_AYAH,
  DEFAULT_RECITER_ID,
  getReciterInfo,
  isValidReciterId,
  type AudioConfig,
  type AudioPlayMode,
  type AudioTarget,
  type ReciterId,
} from '../types/audio';
import type { MergedSurah } from '../types/quran';
import {
  getCachedSurahHusarySegments,
  loadSurahHusarySegments,
  resolveActiveAudioWordIndex,
  type SurahWordSegmentsMap,
} from '../utils/quranAudioTiming';

const AUDIO_CACHE_NAME = 'mukhtasar-quran-husary-v1';
const MAX_OBJECT_URLS = 32;
const STORAGE_AUDIO_CFG = 'quran_husary_audio_cfg_v1';

function pad3(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(3, '0');
}

export function getReciterAyahUrl(
  reciterId: ReciterId,
  surahId: number,
  ayah: number
): string {
  const reciter = getReciterInfo(reciterId);
  if (ayah === BISMILLAH_AYAH) {
    return `https://everyayah.com/data/${reciter.everyAyahFolder}/001001.mp3`;
  }
  return `https://everyayah.com/data/${reciter.everyAyahFolder}/${pad3(surahId)}${pad3(ayah)}.mp3`;
}

function getQueuePosition(queue: AudioTarget[], index: number, rangePass: number) {
  const total = queue.length;
  let ayahTotal = 0;
  let ayahIndex = 0;
  for (let i = 0; i < total; i++) {
    if (queue[i].ayah > 0) {
      ayahTotal += 1;
      if (i <= index) ayahIndex += 1;
    }
  }
  return { index, total, rangePass, ayahIndex, ayahTotal };
}

function buildRangeQueue(
  surahs: MergedSurah[],
  startSurahId: number,
  startAyah: number,
  endSurahId: number,
  endAyah: number
): AudioTarget[] {
  const queue: AudioTarget[] = [];
  const sStart = Math.min(startSurahId, endSurahId);
  const sEnd = Math.max(startSurahId, endSurahId);

  for (const surah of surahs) {
    if (surah.id < sStart || surah.id > sEnd) continue;
    const total = surah.ayahCount || surah.ayahs.length;
    const first = surah.id === sStart ? Math.max(1, Math.min(startAyah, total)) : 1;
    const last = surah.id === sEnd ? Math.max(first, Math.min(endAyah, total)) : total;
    const shouldPrependBismillah =
      surah.hasBismillah &&
      first === 1 &&
      (surah.id !== sStart || last === total);
    if (shouldPrependBismillah) {
      queue.push({ surahId: surah.id, ayah: BISMILLAH_AYAH });
    }
    for (let a = first; a <= last; a++) {
      queue.push({ surahId: surah.id, ayah: a });
    }
  }
  return queue;
}

export type QuranAudioErrorCode = 'no_ayah' | 'load_error' | 'playback_error';

interface UseQuranAudioArgs {
  surahs: MergedSurah[];
  currentSurahId: number;
  onNavigateForAudio: (surahId: number, ayah: number) => void;
  onErrorNotice: (code: QuranAudioErrorCode) => void;
}

export function useQuranAudio({
  surahs,
  currentSurahId,
  onNavigateForAudio,
  onErrorNotice,
}: UseQuranAudioArgs) {
  const [config, setConfig] = useState<AudioConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_AUDIO_CFG);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AudioConfig>;
        return {
          reciterId: isValidReciterId(parsed.reciterId)
            ? parsed.reciterId
            : DEFAULT_RECITER_ID,
          startSurahId: currentSurahId || 1,
          startAyah: 1,
          endSurahId: currentSurahId || 1,
          endAyah: 7,
          playbackRate: typeof parsed.playbackRate === 'number' ? parsed.playbackRate : 1,
          rangeRepeat: typeof parsed.rangeRepeat === 'number' ? parsed.rangeRepeat : 1,
          ayahRepeat: typeof parsed.ayahRepeat === 'number' ? parsed.ayahRepeat : 1,
          streamWithoutDownload: parsed.streamWithoutDownload !== false,
          scrollWhilePlaying: parsed.scrollWhilePlaying !== false,
        };
      }
    } catch {
      // Ignore storage error
    }
    return {
      reciterId: DEFAULT_RECITER_ID,
      startSurahId: 1,
      startAyah: 1,
      endSurahId: 1,
      endAyah: 7,
      playbackRate: 1,
      rangeRepeat: 1,
      ayahRepeat: 1,
      streamWithoutDownload: true,
      scrollWhilePlaying: true,
    };
  });

  const [mode, setMode] = useState<AudioPlayMode>('idle');
  const [showSingleMiniPlayer, setShowSingleMiniPlayer] = useState(false);
  const [activeTarget, setActiveTarget] = useState<AudioTarget | null>(null);
  const [activeWordIndex, setActiveWordIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [queuePosition, setQueuePosition] = useState({
    index: 0,
    total: 0,
    rangePass: 1,
    ayahIndex: 0,
    ayahTotal: 0,
  });
  const [prefetchProgress, setPrefetchProgress] = useState<{ done: number; total: number } | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<AudioTarget[]>([]);
  const queueIdxRef = useRef(0);
  const ayahPassRef = useRef(1);
  const rangePassRef = useRef(1);
  const modeRef = useRef<AudioPlayMode>('idle');
  const activeTargetRef = useRef<AudioTarget | null>(null);
  const progressRef = useRef(0);
  const progressListenersRef = useRef<Set<(ratio: number) => void>>(new Set());
  const configRef = useRef<AudioConfig>(config);
  const objectUrlCacheRef = useRef<Map<string, string>>(new Map());
  const inflightAudioCacheRef = useRef<Map<string, Promise<boolean>>>(new Map());
  const segmentsBySurahRef = useRef<Map<number, SurahWordSegmentsMap>>(new Map());
  const prefetchAbortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef(onNavigateForAudio);
  const errorNoticeRef = useRef(onErrorNotice);

  const emitProgress = useCallback((ratio: number) => {
    progressRef.current = ratio;
    for (const listener of progressListenersRef.current) {
      listener(ratio);
    }
  }, []);

  const subscribeProgress = useCallback((listener: (ratio: number) => void) => {
    progressListenersRef.current.add(listener);
    listener(progressRef.current);
    return () => {
      progressListenersRef.current.delete(listener);
    };
  }, []);

  const arabicPartTextMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const surah of surahs) {
      for (const ayah of surah.ayahs) {
        if (ayah.arabicParts && ayah.arabicParts.length > 0) {
          for (const part of ayah.arabicParts) {
            map.set(`${surah.id}:${part.ayah}`, part.text);
          }
        } else if (ayah.arabicText) {
          map.set(`${surah.id}:${ayah.ayah}`, ayah.arabicText);
        }
      }
    }
    return map;
  }, [surahs]);
  const arabicPartTextMapRef = useRef(arabicPartTextMap);
  arabicPartTextMapRef.current = arabicPartTextMap;

  scrollRef.current = onNavigateForAudio;
  errorNoticeRef.current = onErrorNotice;
  configRef.current = config;

  const syncActiveWordIndex = useCallback(
    (
      targetOverride?: AudioTarget | null,
      timeSecOverride?: number,
      durationSecOverride?: number
    ) => {
      if (modeRef.current === 'idle') {
        setActiveWordIndex((prev) => (prev === null ? prev : null));
        return;
      }
      const target = targetOverride !== undefined ? targetOverride : activeTargetRef.current;
      if (!target || target.ayah === BISMILLAH_AYAH) {
        setActiveWordIndex((prev) => (prev === null ? prev : null));
        return;
      }
      const audio = audioRef.current;
      const t =
        timeSecOverride !== undefined
          ? timeSecOverride
          : audio && Number.isFinite(audio.currentTime)
            ? audio.currentTime
            : 0;
      const d =
        durationSecOverride !== undefined
          ? durationSecOverride
          : audio && Number.isFinite(audio.duration)
            ? audio.duration
            : 0;

      const arabicText = arabicPartTextMapRef.current.get(
        `${target.surahId}:${target.ayah}`
      );
      const surahSegments =
        segmentsBySurahRef.current.get(target.surahId) ??
        getCachedSurahHusarySegments(target.surahId);

      const nextIdx = resolveActiveAudioWordIndex({
        reciterId: configRef.current.reciterId,
        arabicText,
        surahSegments,
        ayahNumber: target.ayah,
        currentTimeMs: Math.max(0, t) * 1000,
        durationMs: Math.max(0, d) * 1000,
      });

      setActiveWordIndex((prev) => (prev === nextIdx ? prev : nextIdx));
    },
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_AUDIO_CFG,
        JSON.stringify({
          reciterId: config.reciterId,
          playbackRate: config.playbackRate,
          rangeRepeat: config.rangeRepeat,
          ayahRepeat: config.ayahRepeat,
          streamWithoutDownload: config.streamWithoutDownload,
          scrollWhilePlaying: config.scrollWhilePlaying,
        })
      );
    } catch {
      // Ignore
    }
  }, [
    config.reciterId,
    config.playbackRate,
    config.rangeRepeat,
    config.ayahRepeat,
    config.streamWithoutDownload,
    config.scrollWhilePlaying,
  ]);

  const rememberObjectUrl = useCallback((remoteUrl: string, blob: Blob): string => {
    const map = objectUrlCacheRef.current;
    const existing = map.get(remoteUrl);
    if (existing) {
      // Refresh LRU insertion order
      map.delete(remoteUrl);
      map.set(remoteUrl, existing);
      return existing;
    }

    const typedBlob =
      blob.type && blob.type.length > 0
        ? blob
        : new Blob([blob], { type: 'audio/mpeg' });
    const objUrl = URL.createObjectURL(typedBlob);
    map.set(remoteUrl, objUrl);

    if (map.size > MAX_OBJECT_URLS) {
      const currentSrc = audioRef.current?.src ?? '';
      for (const [key, value] of map.entries()) {
        if (map.size <= MAX_OBJECT_URLS) break;
        if (key === remoteUrl || value === currentSrc) continue;
        URL.revokeObjectURL(value);
        map.delete(key);
      }
    }
    return objUrl;
  }, []);

  const cacheRemoteAudio = useCallback(
    (remoteUrl: string, signal?: AbortSignal): Promise<boolean> => {
      const existing = inflightAudioCacheRef.current.get(remoteUrl);
      if (existing) return existing;

      const task = (async (): Promise<boolean> => {
        if (typeof caches === 'undefined') return false;
        try {
          const cache = await caches.open(AUDIO_CACHE_NAME);
          const already = await cache.match(remoteUrl);
          if (already) return true;

          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              const res = await fetch(remoteUrl, { mode: 'cors', signal });
              if (res.ok) {
                await cache.put(remoteUrl, res);
                return true;
              }
            } catch {
              if (signal?.aborted) return false;
            }
          }
          return false;
        } catch {
          return false;
        } finally {
          inflightAudioCacheRef.current.delete(remoteUrl);
        }
      })();

      inflightAudioCacheRef.current.set(remoteUrl, task);
      return task;
    },
    []
  );

  const resolveAudioSrc = useCallback(
    async (
      reciterId: ReciterId,
      surahId: number,
      ayah: number,
      allowCache: boolean
    ): Promise<string> => {
      const remoteUrl = getReciterAyahUrl(reciterId, surahId, ayah);
      const cachedObj = objectUrlCacheRef.current.get(remoteUrl);
      if (cachedObj) return cachedObj;

      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(AUDIO_CACHE_NAME);
          // Cache-First: ALWAYS reuse previously cached audio even when streaming mode is enabled
          const match = await cache.match(remoteUrl);
          if (match) {
            const blob = await match.blob();
            return rememberObjectUrl(remoteUrl, blob);
          }

          if (allowCache) {
            const stored = await cacheRemoteAudio(remoteUrl);
            if (stored) {
              const saved = await cache.match(remoteUrl);
              if (saved) {
                const blob = await saved.blob();
                return rememberObjectUrl(remoteUrl, blob);
              }
            }
          }
        } catch {
          // Fall back to direct streaming if CORS/cache fails
        }
      }
      return remoteUrl;
    },
    [cacheRemoteAudio, rememberObjectUrl]
  );

  const stopAudio = useCallback(() => {
    if (prefetchAbortRef.current) {
      prefetchAbortRef.current.abort();
      prefetchAbortRef.current = null;
    }
    setPrefetchProgress(null);
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    queueRef.current = [];
    queueIdxRef.current = 0;
    ayahPassRef.current = 1;
    rangePassRef.current = 1;
    modeRef.current = 'idle';
    activeTargetRef.current = null;
    setMode('idle');
    setShowSingleMiniPlayer(false);
    setActiveTarget(null);
    setActiveWordIndex(null);
    setIsPlaying(false);
    setIsBuffering(false);
    setProgress(0);
    emitProgress(0);
    setQueuePosition({ index: 0, total: 0, rangePass: 1, ayahIndex: 0, ayahTotal: 0 });
  }, [emitProgress]);

  const ensureSurahSegments = useCallback(
    (surahId: number) => {
      const mem =
        segmentsBySurahRef.current.get(surahId) ??
        getCachedSurahHusarySegments(surahId);
      if (mem) {
        segmentsBySurahRef.current.set(surahId, mem);
        return;
      }
      void loadSurahHusarySegments(surahId).then((loaded) => {
        if (!loaded) return;
        segmentsBySurahRef.current.set(surahId, loaded);
        if (
          modeRef.current !== 'idle' &&
          activeTargetRef.current?.surahId === surahId
        ) {
          syncActiveWordIndex(activeTargetRef.current);
        }
      });
    },
    [syncActiveWordIndex]
  );

  const playTargetAt = useCallback(
    async (target: AudioTarget, shouldScroll: boolean) => {
      const audio = audioRef.current;
      if (!audio) return;

      activeTargetRef.current = target;
      setActiveTarget(target);
      setActiveWordIndex(null);
      setIsBuffering(true);
      setProgress(0);
      emitProgress(0);

      if (target.ayah !== BISMILLAH_AYAH) {
        ensureSurahSegments(target.surahId);
      }

      if (shouldScroll) {
        scrollRef.current(target.surahId, target.ayah);
      }

      const allowCache = !configRef.current.streamWithoutDownload;
      const requestedReciterId = configRef.current.reciterId;
      const src = await resolveAudioSrc(
        requestedReciterId,
        target.surahId,
        target.ayah,
        allowCache
      );

      // Guard against stale async resolution if user stopped or switched
      if (modeRef.current === 'idle') return;
      if (configRef.current.reciterId !== requestedReciterId) return;
      const expected = queueRef.current[queueIdxRef.current];
      if (!expected || expected.surahId !== target.surahId || expected.ayah !== target.ayah) {
        return;
      }

      audio.src = src;
      audio.playbackRate = configRef.current.playbackRate;
      try {
        await audio.play();
        setIsPlaying(true);
        syncActiveWordIndex(target, audio.currentTime, audio.duration);
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name !== 'AbortError') {
          setIsPlaying(false);
          setIsBuffering(false);
          errorNoticeRef.current('load_error');
        }
      }
    },
    [ensureSurahSegments, resolveAudioSrc, syncActiveWordIndex]
  );

  // Initialize shared <audio> element once
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;

    const handlePlaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
      syncActiveWordIndex(activeTargetRef.current, audio.currentTime, audio.duration);
    };
    const handlePause = () => {
      setIsPlaying(false);
      setProgress(progressRef.current);
    };
    const handleWaiting = () => {
      setIsBuffering(true);
    };
    const handleTimeUpdate = () => {
      const d = audio.duration;
      const t = audio.currentTime;
      const safeT = Number.isFinite(t) ? t : 0;
      const safeD = Number.isFinite(d) ? d : 0;
      emitProgress(safeD > 0 ? Math.min(1, safeT / safeD) : 0);
      syncActiveWordIndex(activeTargetRef.current, safeT, safeD);
    };
    const handleEnded = () => {
      const curMode = modeRef.current;
      const queue = queueRef.current;
      if (curMode === 'idle' || queue.length === 0) {
        stopAudio();
        return;
      }

      if (curMode === 'single') {
        // Advance through grouped parts if >1, otherwise finish cleanly
        if (queueIdxRef.current + 1 < queue.length) {
          queueIdxRef.current += 1;
          const nextTarget = queue[queueIdxRef.current];
          setQueuePosition(getQueuePosition(queue, queueIdxRef.current, 1));
          void playTargetAt(nextTarget, false);
        } else {
          stopAudio();
        }
        return;
      }

      // Range / Surah playback
      const cfg = configRef.current;
      const isBismillah = activeTargetRef.current?.ayah === BISMILLAH_AYAH;
      if (!isBismillah && ayahPassRef.current < cfg.ayahRepeat) {
        ayahPassRef.current += 1;
        audio.currentTime = 0;
        audio.playbackRate = cfg.playbackRate;
        syncActiveWordIndex(activeTargetRef.current, 0, audio.duration);
        void audio.play();
        return;
      }

      ayahPassRef.current = 1;
      if (queueIdxRef.current + 1 < queue.length) {
        queueIdxRef.current += 1;
        const nextTarget = queue[queueIdxRef.current];
        setQueuePosition(getQueuePosition(queue, queueIdxRef.current, rangePassRef.current));
        void playTargetAt(nextTarget, cfg.scrollWhilePlaying);
        return;
      }

      // End of selected range
      const unlimited = cfg.rangeRepeat === 0;
      if (unlimited || rangePassRef.current < cfg.rangeRepeat) {
        rangePassRef.current += 1;
        queueIdxRef.current = 0;
        const firstTarget = queue[0];
        setQueuePosition(getQueuePosition(queue, 0, rangePassRef.current));
        void playTargetAt(firstTarget, cfg.scrollWhilePlaying);
        return;
      }

      stopAudio();
    };
    const handleError = () => {
      setIsBuffering(false);
      setIsPlaying(false);
      if (modeRef.current !== 'idle') {
        errorNoticeRef.current('playback_error');
      }
    };

    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      for (const objUrl of objectUrlCacheRef.current.values()) {
        URL.revokeObjectURL(objUrl);
      }
      objectUrlCacheRef.current.clear();
    };
  }, [emitProgress, playTargetAt, stopAudio, syncActiveWordIndex]);

  // Keep playbackRate synced live if changed while playing
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = config.playbackRate;
    }
  }, [config.playbackRate]);

  // Smooth 60fps progress bar subscription + word-level timestamp tracking (no React re-render per frame)
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const audio = audioRef.current;
      if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
        const t = audio.currentTime;
        const d = audio.duration;
        emitProgress(Math.min(1, Math.max(0, t / d)));
        syncActiveWordIndex(activeTargetRef.current, t, d);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [emitProgress, isPlaying, syncActiveWordIndex]);

  const prefetchQueue = useCallback(
    async (queue: AudioTarget[], reciterId: ReciterId) => {
      if (prefetchAbortRef.current) {
        prefetchAbortRef.current.abort();
      }
      const ctrl = new AbortController();
      prefetchAbortRef.current = ctrl;
      const total = queue.length;
      setPrefetchProgress({ done: 0, total });

      let done = 0;
      const cache =
        typeof caches !== 'undefined'
          ? await caches.open(AUDIO_CACHE_NAME).catch(() => null)
          : null;

      for (const item of queue) {
        if (ctrl.signal.aborted) return;
        const url = getReciterAyahUrl(reciterId, item.surahId, item.ayah);
        try {
          const already =
            objectUrlCacheRef.current.has(url) ||
            (cache ? Boolean(await cache.match(url)) : false);
          if (!already) {
            await cacheRemoteAudio(url, ctrl.signal);
          }
        } catch {
          if (ctrl.signal.aborted) return;
        }
        if (ctrl.signal.aborted) return;
        done += 1;
        setPrefetchProgress({ done, total });
      }
      setPrefetchProgress(null);
    },
    [cacheRemoteAudio]
  );

  const playSingleAyah = useCallback(
    (surahId: number, ayahNumbers: number | number[], showMiniPlayer = false) => {
      const list = Array.isArray(ayahNumbers) ? ayahNumbers : [ayahNumbers];
      if (list.length === 0) return;

      if (prefetchAbortRef.current) {
        prefetchAbortRef.current.abort();
        prefetchAbortRef.current = null;
        setPrefetchProgress(null);
      }

      const targets: AudioTarget[] = list.map((a) => ({ surahId, ayah: a }));
      queueRef.current = targets;
      queueIdxRef.current = 0;
      ayahPassRef.current = 1;
      rangePassRef.current = 1;
      modeRef.current = 'single';
      setMode('single');
      setShowSingleMiniPlayer(showMiniPlayer);
      setQueuePosition(getQueuePosition(targets, 0, 1));
      void playTargetAt(targets[0], false);
    },
    [playTargetAt]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || modeRef.current === 'idle') return;
    if (audio.paused) {
      audio.playbackRate = configRef.current.playbackRate;
      void audio.play();
    } else {
      audio.pause();
    }
  }, []);

  const toggleAyahPlayPause = useCallback(
    (surahId: number, ayahNumbers: number[]) => {
      if (
        activeTarget &&
        activeTarget.surahId === surahId &&
        ayahNumbers.includes(activeTarget.ayah) &&
        modeRef.current !== 'idle'
      ) {
        togglePlayPause();
      } else {
        playSingleAyah(surahId, ayahNumbers);
      }
    },
    [activeTarget, playSingleAyah, togglePlayPause]
  );

  const startRangePlayback = useCallback(
    (nextConfig?: AudioConfig) => {
      const activeCfg = nextConfig ?? configRef.current;
      if (nextConfig) {
        setConfig(nextConfig);
        configRef.current = nextConfig;
      }

      const queue = buildRangeQueue(
        surahs,
        activeCfg.startSurahId,
        activeCfg.startAyah,
        activeCfg.endSurahId,
        activeCfg.endAyah
      );

      if (queue.length === 0) {
        errorNoticeRef.current('no_ayah');
        return;
      }

      queueRef.current = queue;
      queueIdxRef.current = 0;
      ayahPassRef.current = 1;
      rangePassRef.current = 1;
      modeRef.current = 'range';
      setMode('range');
      setShowSingleMiniPlayer(false);
      setQueuePosition(getQueuePosition(queue, 0, 1));

      if (!activeCfg.streamWithoutDownload) {
        void prefetchQueue(queue, activeCfg.reciterId);
      } else if (prefetchAbortRef.current) {
        prefetchAbortRef.current.abort();
        setPrefetchProgress(null);
      }

      void playTargetAt(queue[0], activeCfg.scrollWhilePlaying);
    },
    [playTargetAt, prefetchQueue, surahs]
  );

  const playFullSurah = useCallback(
    (surah: MergedSurah) => {
      const total = surah.ayahCount || surah.ayahs.length;
      const nextCfg: AudioConfig = {
        ...configRef.current,
        startSurahId: surah.id,
        startAyah: 1,
        endSurahId: surah.id,
        endAyah: total,
      };
      startRangePlayback(nextCfg);
    },
    [startRangePlayback]
  );

  const stepPrevAyah = useCallback(() => {
    const queue = queueRef.current;
    if (queue.length === 0 || modeRef.current === 'idle') return;
    const prevIdx = Math.max(0, queueIdxRef.current - 1);
    queueIdxRef.current = prevIdx;
    ayahPassRef.current = 1;
    setQueuePosition(getQueuePosition(queue, prevIdx, rangePassRef.current));
    void playTargetAt(queue[prevIdx], configRef.current.scrollWhilePlaying);
  }, [playTargetAt]);

  const stepNextAyah = useCallback(() => {
    const queue = queueRef.current;
    if (queue.length === 0 || modeRef.current === 'idle') return;
    if (queueIdxRef.current + 1 < queue.length) {
      const nextIdx = queueIdxRef.current + 1;
      queueIdxRef.current = nextIdx;
      ayahPassRef.current = 1;
      setQueuePosition(getQueuePosition(queue, nextIdx, rangePassRef.current));
      void playTargetAt(queue[nextIdx], configRef.current.scrollWhilePlaying);
    } else {
      stopAudio();
    }
  }, [playTargetAt, stopAudio]);

  const seekToRatio = useCallback(
    (ratio: number) => {
      const audio = audioRef.current;
      if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
      const clampedRatio = Math.max(0, Math.min(1, ratio));
      const nextTime = clampedRatio * audio.duration;
      audio.currentTime = nextTime;
      setProgress(clampedRatio);
      emitProgress(clampedRatio);
      syncActiveWordIndex(activeTargetRef.current, nextTime, audio.duration);
    },
    [emitProgress, syncActiveWordIndex]
  );

  const changeReciter = useCallback(
    (reciterId: ReciterId) => {
      if (configRef.current.reciterId === reciterId) return;
      const nextCfg = { ...configRef.current, reciterId };
      configRef.current = nextCfg;
      setConfig(nextCfg);

      const curMode = modeRef.current;
      const expected = queueRef.current[queueIdxRef.current];
      if (curMode !== 'idle' && expected) {
        const wasPlaying = audioRef.current ? !audioRef.current.paused : false;
        if (wasPlaying) {
          void playTargetAt(expected, false);
        } else {
          stopAudio();
        }
      }
    },
    [playTargetAt, stopAudio]
  );

  const isMiniPlayerVisible = Boolean(
    activeTarget && (mode === 'range' || (mode === 'single' && showSingleMiniPlayer))
  );

  return {
    config,
    setConfig,
    changeReciter,
    mode,
    isMiniPlayerVisible,
    activeTarget,
    activeWordIndex,
    scrollWhilePlaying: config.scrollWhilePlaying,
    isPlaying,
    isBuffering,
    progress,
    subscribeProgress,
    queuePosition,
    prefetchProgress,
    playSingleAyah,
    togglePlayPause,
    toggleAyahPlayPause,
    startRangePlayback,
    playFullSurah,
    stepPrevAyah,
    stepNextAyah,
    seekToRatio,
    stopAudio,
  };
}

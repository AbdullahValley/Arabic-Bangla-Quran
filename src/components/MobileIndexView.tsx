import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Edit2,
  GripVertical,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import type {
  ActiveView,
  BookmarkItem,
  FavoriteAyahItem,
  LastReadAyahItem,
  MergedSurah,
  ThemeMode,
} from '../types/quran';
import {
  DEFAULT_FAVORITE_AYAHS,
  MAX_FAVORITE_AYAHS,
  formatSurahAyahLabel,
} from '../utils/mobileReadingLists';
import {
  getSurahExtraInfo,
  toBengaliDigits,
} from '../utils/quranMerge';
import { RevelationIcon } from './RevelationIcon';

interface MobileIndexViewProps {
  open: boolean;
  onClose: () => void;
  activeTab: 'surahs' | 'bookmarks';
  onChangeTab: (tab: 'surahs' | 'bookmarks') => void;
  surahs: MergedSurah[];
  currentSurahId: number;
  activeView: ActiveView;
  lastReadAyahs: LastReadAyahItem[];
  favoriteAyahs: FavoriteAyahItem[];
  onUpdateFavoriteAyahs: (next: FavoriteAyahItem[]) => void;
  bookmarks: BookmarkItem[];
  onRemoveBookmark: (suraId: number, ayah: number) => void;
  onSelectSurah: (surahId: number, ayahNumber?: number) => void;
  theme: ThemeMode;
  onScrollVisibilityChange: (visible: boolean) => void;
  bottomNavVisible: boolean;
}

export const MobileIndexView: React.FC<MobileIndexViewProps> = ({
  open,
  onClose,
  activeTab,
  onChangeTab,
  surahs,
  currentSurahId,
  activeView,
  lastReadAyahs,
  favoriteAyahs,
  onUpdateFavoriteAyahs,
  bookmarks,
  onRemoveBookmark,
  onSelectSurah,
  theme,
  onScrollVisibilityChange,
  bottomNavVisible,
}) => {
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [filterType, setFilterType] = useState<'all' | 'মাক্কী' | 'মাদানী'>('all');
  const [manageOpen, setManageOpen] = useState(false);

  // Drag state for horizontal favorite strip
  const [stripDraggingIdx, setStripDraggingIdx] = useState<number | null>(null);
  const stripDragSessionRef = useRef<{
    pointerId: number;
    currentIdx: number;
  } | null>(null);
  const stripChipRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Drag state for vertical favorite list inside manager
  const [editorDraggingIdx, setEditorDraggingIdx] = useState<number | null>(null);
  const editorDragSessionRef = useRef<{
    pointerId: number;
    currentIdx: number;
  } | null>(null);
  const editorRowRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Editor state: change an item or add new item
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editSurahId, setEditSurahId] = useState<number>(1);
  const [editAyahNum, setEditAyahNum] = useState<number>(1);

  const [addSurahId, setAddSurahId] = useState<number>(1);
  const [addAyahNum, setAddAyahNum] = useState<number>(1);
  const [editorNotice, setEditorNotice] = useState<string | null>(null);

  const favoriteAyahsRef = useRef(favoriteAyahs);
  favoriteAyahsRef.current = favoriteAyahs;

  const onUpdateFavoriteRef = useRef(onUpdateFavoriteAyahs);
  onUpdateFavoriteRef.current = onUpdateFavoriteAyahs;

  const lastScrollTopRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => {
      setIsMobileViewport(mq.matches);
      if (!mq.matches) {
        setManageOpen(false);
      }
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useModalBackHandler(open && isMobileViewport && !manageOpen, onClose);
  useModalBackHandler(open && isMobileViewport && manageOpen, () =>
    setManageOpen(false)
  );

  // Reset scroll tracker when opened
  useEffect(() => {
    if (open) {
      lastScrollTopRef.current = 0;
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
      onScrollVisibilityChange(true);
    } else {
      setManageOpen(false);
      setEditingIdx(null);
      setEditorNotice(null);
    }
  }, [open, onScrollVisibilityChange]);

  // Horizontal strip pointer drag-and-drop
  useEffect(() => {
    if (stripDraggingIdx === null) return;

    const handlePointerMove = (e: PointerEvent) => {
      const session = stripDragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      const list = favoriteAyahsRef.current;
      if (list.length < 2) return;

      let targetIdx = session.currentIdx;
      let bestDist = Infinity;
      for (let i = 0; i < list.length; i++) {
        const el = stripChipRefs.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const midX = rect.left + rect.width / 2;
        const dist = Math.abs(e.clientX - midX);
        if (dist < bestDist) {
          bestDist = dist;
          targetIdx = i;
        }
      }

      if (targetIdx !== session.currentIdx) {
        const next = [...list];
        const [moved] = next.splice(session.currentIdx, 1);
        next.splice(targetIdx, 0, moved);
        session.currentIdx = targetIdx;
        setStripDraggingIdx(targetIdx);
        onUpdateFavoriteRef.current(next);
      }
    };

    const handlePointerEnd = (e: PointerEvent) => {
      const session = stripDragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;
      stripDragSessionRef.current = null;
      setStripDraggingIdx(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [stripDraggingIdx]);

  // Vertical editor pointer drag-and-drop
  useEffect(() => {
    if (editorDraggingIdx === null) return;

    const handlePointerMove = (e: PointerEvent) => {
      const session = editorDragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      const list = favoriteAyahsRef.current;
      if (list.length < 2) return;

      let targetIdx = session.currentIdx;
      let bestDist = Infinity;
      for (let i = 0; i < list.length; i++) {
        const el = editorRowRefs.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        const dist = Math.abs(e.clientY - midY);
        if (dist < bestDist) {
          bestDist = dist;
          targetIdx = i;
        }
      }

      if (targetIdx !== session.currentIdx) {
        const next = [...list];
        const [moved] = next.splice(session.currentIdx, 1);
        next.splice(targetIdx, 0, moved);
        session.currentIdx = targetIdx;
        setEditorDraggingIdx(targetIdx);
        onUpdateFavoriteRef.current(next);
      }
    };

    const handlePointerEnd = (e: PointerEvent) => {
      const session = editorDragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;
      editorDragSessionRef.current = null;
      setEditorDraggingIdx(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [editorDraggingIdx]);

  const filteredSurahs = useMemo(() => {
    if (filterType === 'all') return surahs;
    return surahs.filter((s) => s.revelationType === filterType);
  }, [surahs, filterType]);

  const editSurahObj = useMemo(
    () => surahs.find((s) => s.id === editSurahId) ?? surahs[0],
    [surahs, editSurahId]
  );

  const addSurahObj = useMemo(
    () => surahs.find((s) => s.id === addSurahId) ?? surahs[0],
    [surahs, addSurahId]
  );

  if (!open || !isMobileViewport) return null;

  const pageBgClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-white text-neutral-950'
        : 'bg-[#141210] text-[#EAE4D7]';

  const sectionBandClass =
    theme === 'paper'
      ? 'bg-[#F4EFE3] border-[#E2D8C5]'
      : theme === 'white'
        ? 'bg-neutral-50 border-neutral-200'
        : 'bg-[#1A1714] border-[#2D2823]';

  const borderClass =
    theme === 'paper'
      ? 'border-[#E2D8C5]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2D2823]';

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const chipClass =
    theme === 'paper'
      ? 'border-[#D7CCB8] bg-[#FBF8F1] text-[#14532D] active:bg-[#EFE8D8]'
      : theme === 'white'
        ? 'border-neutral-300 bg-white text-[#14532D] active:bg-neutral-100'
        : 'border-[#332E29] bg-[#1F1C19] text-emerald-300 active:bg-[#2A2520]';

  const accentTextClass =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const rowHoverClass =
    theme === 'paper'
      ? 'active:bg-[#F3EBD8]'
      : theme === 'white'
        ? 'active:bg-neutral-100'
        : 'active:bg-[#221E1A]';

  const selectClass =
    theme === 'paper'
      ? 'border-[#DFD5C3] bg-[#FBF8F1] text-[#1C1917]'
      : theme === 'white'
        ? 'border-neutral-300 bg-white text-neutral-900'
        : 'border-[#332E29] bg-[#1F1C19] text-[#EAE4D7]';

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const y = e.currentTarget.scrollTop;
    if (y <= 28) {
      onScrollVisibilityChange(true);
      lastScrollTopRef.current = y;
      return;
    }
    const delta = y - lastScrollTopRef.current;
    if (delta > 10) {
      onScrollVisibilityChange(false);
      lastScrollTopRef.current = y;
    } else if (delta < -8) {
      onScrollVisibilityChange(true);
      lastScrollTopRef.current = y;
    }
  };

  const startStripDrag = (
    e: React.PointerEvent<HTMLSpanElement>,
    idx: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    stripDragSessionRef.current = {
      pointerId: e.pointerId,
      currentIdx: idx,
    };
    setStripDraggingIdx(idx);
  };

  const startEditorDrag = (
    e: React.PointerEvent<HTMLSpanElement>,
    idx: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingIdx(null);
    editorDragSessionRef.current = {
      pointerId: e.pointerId,
      currentIdx: idx,
    };
    setEditorDraggingIdx(idx);
  };

  const handleSaveEditedFavorite = (idx: number) => {
    const duplicateIdx = favoriteAyahs.findIndex(
      (item, i) =>
        i !== idx &&
        item.surahId === editSurahId &&
        item.ayahNumber === editAyahNum
    );
    if (duplicateIdx !== -1) {
      setEditorNotice('এই আয়াতটি ইতিমধ্যে তালিকায় রয়েছে।');
      return;
    }
    const next = [...favoriteAyahs];
    next[idx] = { surahId: editSurahId, ayahNumber: editAyahNum };
    onUpdateFavoriteAyahs(next);
    setEditingIdx(null);
    setEditorNotice(null);
  };

  const handleRemoveFavorite = (idx: number) => {
    const next = favoriteAyahs.filter((_, i) => i !== idx);
    onUpdateFavoriteAyahs(next);
    if (editingIdx === idx) {
      setEditingIdx(null);
    } else if (editingIdx !== null && editingIdx > idx) {
      setEditingIdx(editingIdx - 1);
    }
    setEditorNotice(null);
  };

  const handleAddFavorite = () => {
    if (favoriteAyahs.length >= MAX_FAVORITE_AYAHS) {
      setEditorNotice('সর্বোচ্চ ১০টি প্রিয় আয়াত রাখা যাবে।');
      return;
    }
    const exists = favoriteAyahs.some(
      (item) => item.surahId === addSurahId && item.ayahNumber === addAyahNum
    );
    if (exists) {
      setEditorNotice('এই আয়াতটি ইতিমধ্যে তালিকায় রয়েছে।');
      return;
    }
    onUpdateFavoriteAyahs([
      ...favoriteAyahs,
      { surahId: addSurahId, ayahNumber: addAyahNum },
    ]);
    setEditorNotice(null);
  };

  const handleResetFavorites = () => {
    onUpdateFavoriteAyahs(DEFAULT_FAVORITE_AYAHS.map((item) => ({ ...item })));
    setEditingIdx(null);
    setEditorNotice(null);
  };

  return (
    <>
      <div
        ref={scrollContainerRef}
        data-scroll-lock-container="true"
        onScroll={handleScroll}
        className={`toc-scroll font-book-serif no-print fixed inset-0 z-30 overflow-y-auto pt-14 transition-[padding] duration-300 sm:hidden ${
          bottomNavVisible ? 'pb-20' : 'pb-6'
        } ${pageBgClass}`}
      >
        {/* Top Mobile Index Header Sections: Last Read (5) & My Favorites (10) */}
        <div className={`border-b ${sectionBandClass}`}>
          {/* Section 1: Last Read (Up to 5 ayahs) */}
          <div className={`border-b px-3.5 py-3 ${borderClass}`}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="font-book-serif text-xs font-semibold">
                আমার সর্বশেষ পঠিত
              </h2>
              <span className={`font-book-serif text-xs ${mutedClass}`}>
                সর্বোচ্চ ৫টি
              </span>
            </div>
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
              {lastReadAyahs.slice(0, 5).map((item) => {
                const label = formatSurahAyahLabel(
                  surahs,
                  item.surahId,
                  item.ayahNumber
                );
                return (
                  <button
                    key={`${item.surahId}:${item.ayahNumber}`}
                    type="button"
                    onClick={() => {
                      onSelectSurah(item.surahId, item.ayahNumber);
                      onClose();
                    }}
                    className={`font-book-serif inline-flex min-h-[36px] shrink-0 items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${chipClass}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: My Favorites (Up to 10 ayahs, default 10, drag & drop + changeable) */}
          <div className="px-3.5 py-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <h2 className="font-book-serif text-xs font-semibold">
                  আমার প্রিয় আয়াত
                </h2>
                <span className={`font-book-serif text-xs ${mutedClass}`}>
                  ({toBengaliDigits(favoriteAyahs.length)}/{toBengaliDigits(MAX_FAVORITE_AYAHS)})
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditorNotice(null);
                  setEditingIdx(null);
                  setManageOpen(true);
                }}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  theme === 'dark'
                    ? 'border-[#332E29] bg-[#221E1A] text-emerald-300'
                    : 'border-[#D7CCB8] bg-[#FBF8F1] text-[#14532D]'
                }`}
              >
                <Edit2 className="h-3 w-3" />
                <span>পরিবর্তন</span>
              </button>
            </div>

            {favoriteAyahs.length === 0 ? (
              <button
                type="button"
                onClick={() => setManageOpen(true)}
                className={`w-full rounded-md border border-dashed py-2.5 text-center text-xs ${borderClass} ${mutedClass}`}
              >
                + প্রিয় আয়াত যোগ করুন (সর্বোচ্চ ১০টি)
              </button>
            ) : (
              <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
                {favoriteAyahs.map((item, idx) => {
                  const isDragging = stripDraggingIdx === idx;
                  const label = formatSurahAyahLabel(
                    surahs,
                    item.surahId,
                    item.ayahNumber
                  );
                  return (
                    <div
                      key={`${item.surahId}:${item.ayahNumber}`}
                      ref={(el) => {
                        stripChipRefs.current[idx] = el;
                      }}
                      className={`inline-flex min-h-[36px] shrink-0 items-center rounded-full border transition-[transform,box-shadow] ${chipClass} ${
                        isDragging
                          ? theme === 'dark'
                            ? 'z-10 scale-[1.05] ring-2 ring-emerald-400/75 shadow-md'
                            : 'z-10 scale-[1.05] ring-2 ring-[#14532D]/50 shadow-md'
                          : ''
                      }`}
                    >
                      <span
                        role="button"
                        aria-label={`${label} টেনে ক্রম পরিবর্তন করুন`}
                        title="টেনে আগে-পরে সাজান"
                        onPointerDown={(e) => startStripDrag(e, idx)}
                        className={`flex touch-none items-center justify-center py-1.5 pl-2.5 pr-1 opacity-55 ${
                          isDragging ? 'cursor-grabbing opacity-100' : 'cursor-grab'
                        }`}
                      >
                        <GripVertical className="h-3.5 w-3.5" />
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSurah(item.surahId, item.ayahNumber);
                          onClose();
                        }}
                        className="font-book-serif py-1.5 pr-3.5 pl-0.5 text-xs font-semibold whitespace-nowrap"
                      >
                        {label}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Section 3: Surah / Bookmarks Switcher & List */}
        <div
          className={`flex items-center justify-between gap-2 border-b px-3.5 py-2.5 ${borderClass}`}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeTab('surahs')}
              className={`font-book-serif rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'surahs'
                  ? theme === 'dark'
                    ? 'bg-emerald-950/70 text-emerald-200 ring-1 ring-emerald-500/60'
                    : 'bg-[#14532D]/10 text-[#14532D] ring-1 ring-[#14532D]/30'
                  : mutedClass
              }`}
            >
              সূরাসমূহ ({toBengaliDigits(surahs.length)})
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('bookmarks')}
              className={`font-book-serif rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'bookmarks'
                  ? theme === 'dark'
                    ? 'bg-emerald-950/70 text-emerald-200 ring-1 ring-emerald-500/60'
                    : 'bg-[#14532D]/10 text-[#14532D] ring-1 ring-[#14532D]/30'
                  : mutedClass
              }`}
            >
              সংরক্ষিত ({toBengaliDigits(bookmarks.length)})
            </button>
          </div>

          {activeTab === 'surahs' && (
            <div className="flex items-center gap-1 text-[11px]">
              {(['all', 'মাক্কী', 'মাদানী'] as const).map((type) => {
                const label = type === 'all' ? 'সব' : type;
                const active = filterType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setFilterType(type)}
                    className={`rounded px-2 py-1 font-medium transition-colors ${
                      active
                        ? theme === 'dark'
                          ? 'bg-[#26221D] text-emerald-300'
                          : 'bg-[#EFE8D8] text-[#14532D]'
                        : mutedClass
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {activeTab === 'surahs' ? (
          <div className={`divide-y ${borderClass}`}>
            {filteredSurahs.map((surah) => {
              const isActive =
                activeView === 'reader' && surah.id === currentSurahId;
              const extra = getSurahExtraInfo(surah.id);
              return (
                <button
                  key={surah.id}
                  type="button"
                  onClick={() => {
                    onSelectSurah(surah.id);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${rowHoverClass} ${
                    isActive
                      ? theme === 'dark'
                        ? 'bg-[#221E1A]'
                        : theme === 'paper'
                          ? 'bg-[#F2E9D5]/75'
                          : 'bg-neutral-100'
                      : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span
                      className={`font-book-serif w-7 shrink-0 text-center text-sm font-semibold tabular-nums ${
                        isActive ? accentTextClass : mutedClass
                      }`}
                    >
                      {surah.serialBn}
                    </span>

                    <div className="min-w-0">
                      <div
                        className={`font-book-serif truncate text-[15px] font-semibold ${
                          isActive ? accentTextClass : ''
                        }`}
                      >
                        {surah.name}
                      </div>
                      <div
                        className={`mt-0.5 flex items-center gap-1.5 truncate text-xs ${mutedClass}`}
                      >
                        <span className="truncate">{surah.nameMeaning}</span>
                        <span aria-hidden="true">·</span>
                        <RevelationIcon
                          type={surah.revelationType}
                          theme={theme}
                          className="h-3.5 w-3.5 shrink-0"
                        />
                        <span className="shrink-0">{surah.revelationType}</span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {extra?.ar && (
                      <div
                        dir="rtl"
                        lang="ar"
                        className={`font-qpc-nastaleeq quran-text text-lg leading-none ${accentTextClass}`}
                      >
                        {extra.ar}
                      </div>
                    )}
                    <div
                      className={`font-book-serif mt-1 text-[11px] tabular-nums ${mutedClass}`}
                    >
                      {surah.ayahCountBn} আয়াত
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-3.5">
            {bookmarks.length === 0 ? (
              <div className={`py-14 text-center text-xs ${mutedClass}`}>
                <Bookmark className="mx-auto mb-2 h-6 w-6 opacity-50" />
                কোনো আয়াত এখনো সংরক্ষণ করা হয়নি। পড়ার সময় যেকোনো আয়াতের পাশে থাকা বুকমার্ক চিহ্নে ক্লিক করুন।
              </div>
            ) : (
              <div className="space-y-2.5">
                {bookmarks.map((bm) => (
                  <div
                    key={`${bm.suraId}-${bm.ayah}`}
                    className={`rounded-md border p-3 ${borderClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSurah(bm.suraId, bm.ayah);
                          onClose();
                        }}
                        className={`font-book-serif text-left text-xs font-semibold ${accentTextClass}`}
                      >
                        {bm.surahName} · আয়াত {bm.displayNumber}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBookmark(bm.suraId, bm.ayah)}
                        aria-label="বুকমার্ক সরান"
                        className={`rounded p-1.5 ${mutedClass}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p
                      onClick={() => {
                        onSelectSurah(bm.suraId, bm.ayah);
                        onClose();
                      }}
                      className={`mt-1 line-clamp-2 cursor-pointer text-xs ${mutedClass}`}
                    >
                      {bm.snippet}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Favorite Ayahs Manager Sheet (Reorder via Drag & Drop, Change Any Slot, Add/Remove up to 10) */}
      {manageOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="আমার প্রিয় আয়াত পরিচালনা"
          data-scroll-lock-container="true"
          className={`font-book-serif no-print fixed inset-0 z-50 flex flex-col sm:hidden ${pageBgClass}`}
        >
          <div
            className={`flex h-14 shrink-0 items-center justify-between border-b px-4 ${borderClass}`}
          >
            <div>
              <h3 className="font-book-serif text-sm font-semibold">
                আমার প্রিয় আয়াত ({toBengaliDigits(favoriteAyahs.length)}/{toBengaliDigits(MAX_FAVORITE_AYAHS)})
              </h3>
              <p className={`text-[11px] ${mutedClass}`}>
                টেনে এনে সাজান বা যেকোনো আয়াত পরিবর্তন করুন
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleResetFavorites}
                title="ডিফল্ট ১০টি আয়াত ফেরান"
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium ${borderClass} ${mutedClass}`}
              >
                <RotateCcw className="h-3 w-3" />
                <span>রিসেট</span>
              </button>
              <button
                type="button"
                onClick={() => setManageOpen(false)}
                aria-label="সম্পাদনা বন্ধ করুন"
                className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md ${mutedClass}`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="toc-scroll flex-1 overflow-y-auto p-4 pb-8">
            {editorNotice && (
              <div className="mb-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                {editorNotice}
              </div>
            )}

            <div className="space-y-2">
              {favoriteAyahs.map((item, idx) => {
                const isDragging = editorDraggingIdx === idx;
                const isEditing = editingIdx === idx;
                const label = formatSurahAyahLabel(
                  surahs,
                  item.surahId,
                  item.ayahNumber
                );
                const maxEditAyahs = editSurahObj?.ayahCount ?? 7;

                return (
                  <div
                    key={`${item.surahId}:${item.ayahNumber}`}
                    ref={(el) => {
                      editorRowRefs.current[idx] = el;
                    }}
                    className={`rounded-md border p-2.5 transition-[transform,box-shadow] ${borderClass} ${
                      isDragging
                        ? theme === 'dark'
                          ? 'scale-[1.02] bg-[#221E1A] ring-2 ring-emerald-400/75 shadow-lg'
                          : 'scale-[1.02] bg-[#F4EFE3] ring-2 ring-[#14532D]/50 shadow-lg'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          role="button"
                          aria-label={`${label} টেনে ক্রম পরিবর্তন করুন`}
                          onPointerDown={(e) => startEditorDrag(e, idx)}
                          className={`flex min-h-[36px] min-w-[32px] touch-none items-center justify-center rounded ${mutedClass} ${
                            isDragging ? 'cursor-grabbing' : 'cursor-grab'
                          }`}
                        >
                          <GripVertical className="h-4 w-4" />
                        </span>
                        <span className={`font-book-serif text-sm font-semibold ${mutedClass}`}>
                          {toBengaliDigits(idx + 1)}.
                        </span>
                        <span className="font-book-serif truncate text-sm font-semibold">
                          {label}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingIdx(null);
                            } else {
                              setEditingIdx(idx);
                              setEditSurahId(item.surahId);
                              setEditAyahNum(item.ayahNumber);
                            }
                            setEditorNotice(null);
                          }}
                          className={`inline-flex min-h-[34px] items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${borderClass} ${accentTextClass}`}
                        >
                          <Edit2 className="h-3 w-3" />
                          <span>{isEditing ? 'বাতিল' : 'বদলান'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveFavorite(idx)}
                          aria-label={`${label} সরান`}
                          className={`flex min-h-[34px] min-w-[34px] items-center justify-center rounded border ${borderClass} ${mutedClass}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className={`mt-2.5 border-t pt-2.5 ${borderClass}`}>
                        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
                          <select
                            aria-label="সূরা নির্বাচন করুন"
                            value={editSurahId}
                            onChange={(e) => {
                              const nextSurahId = Number(e.target.value);
                              setEditSurahId(nextSurahId);
                              setEditAyahNum(1);
                            }}
                            className={`font-book-serif min-w-0 rounded border px-2 py-1.5 text-xs outline-none ${selectClass}`}
                          >
                            {surahs.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.serialBn}. {s.name}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label="আয়াত নম্বর নির্বাচন করুন"
                            value={editAyahNum}
                            onChange={(e) => setEditAyahNum(Number(e.target.value))}
                            className={`font-book-serif rounded border px-2 py-1.5 text-xs outline-none ${selectClass}`}
                          >
                            {Array.from(
                              { length: maxEditAyahs },
                              (_, n) => n + 1
                            ).map((num) => (
                              <option key={num} value={num}>
                                আয়াত {toBengaliDigits(num)}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => handleSaveEditedFavorite(idx)}
                            className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-semibold text-white ${
                              theme === 'dark'
                                ? 'bg-emerald-600'
                                : 'bg-[#14532D]'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>ঠিক</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {favoriteAyahs.length < MAX_FAVORITE_AYAHS && (
              <div className={`mt-5 rounded-md border p-3 ${sectionBandClass}`}>
                <div className="mb-2 text-xs font-semibold">
                  নতুন প্রিয় আয়াত যোগ করুন
                </div>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <select
                    aria-label="যোগ করার জন্য সূরা"
                    value={addSurahId}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      setAddSurahId(nextId);
                      setAddAyahNum(1);
                    }}
                    className={`font-book-serif min-w-0 rounded border px-2.5 py-2 text-xs outline-none ${selectClass}`}
                  >
                    {surahs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.serialBn}. {s.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="যোগ করার জন্য আয়াত নম্বর"
                    value={addAyahNum}
                    onChange={(e) => setAddAyahNum(Number(e.target.value))}
                    className={`font-book-serif rounded border px-2.5 py-2 text-xs outline-none ${selectClass}`}
                  >
                    {Array.from(
                      { length: addSurahObj?.ayahCount ?? 7 },
                      (_, n) => n + 1
                    ).map((num) => (
                      <option key={num} value={num}>
                        আয়াত {toBengaliDigits(num)}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleAddFavorite}
                  className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold text-white ${
                    theme === 'dark' ? 'bg-emerald-600' : 'bg-[#14532D]'
                  }`}
                >
                  <Plus className="h-4 w-4" />
                  <span>তালিকায় যোগ করুন</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

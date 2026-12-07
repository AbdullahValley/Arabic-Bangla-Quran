import type { MergedSurah, ReadingLayout } from '../types/quran';

function escHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function revelationIconSvg(type: string): string {
  if (type === 'মাদানী') {
    return `<svg class="rev-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.5 2V3.8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path fill-rule="evenodd" clip-rule="evenodd" d="M2.2 9.2C2.2 6.5 4.1 4.4 6.5 3.8C8.9 4.4 10.8 6.5 10.8 9.2V13.6H2.2V9.2ZM5.6 13.6V10.8C5.6 10.2 7.4 10.2 7.4 10.8V13.6H5.6Z" fill="currentColor"/><path d="M12.9 2L13.9 4.3V13.6H11.9V4.3L12.9 2Z" fill="currentColor"/></svg>`;
  }
  return `<svg class="rev-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M2.5 2.5H13.5V13.5H2.5V2.5ZM2.5 4.8H13.5V6.1H2.5V4.8ZM8.5 8.6H10.6V13.5H8.5V8.6Z" fill="currentColor"/></svg>`;
}

export interface StandaloneHtmlOptions {
  nastaleeqFontDataUrl?: string;
  initialShowArabic?: boolean;
  initialShowBengali?: boolean;
  initialArabicFontSize?: number;
  initialBengaliFontSize?: number;
  initialReadingLayout?: ReadingLayout;
}

export function buildStandaloneBookHtml(
  surahs: MergedSurah[],
  options: StandaloneHtmlOptions = {}
): string {
  const initShowArabic = options.initialShowArabic !== false;
  const initShowBengali = options.initialShowBengali !== false;
  const initArabicFont = options.initialArabicFontSize ?? 50;
  const initBengaliFont = options.initialBengaliFontSize ?? 25;
  const initLayout: ReadingLayout = options.initialReadingLayout === 'verse' ? 'verse' : 'book';
  const nastaleeqSrcCss = options.nastaleeqFontDataUrl
    ? `url('${options.nastaleeqFontDataUrl}') format('truetype'), url('https://static-cdn.tarteel.ai/qul/fonts/nastaleeq/KFGQPCNastaleeq-Regular.ttf') format('truetype')`
    : `url('https://static-cdn.tarteel.ai/qul/fonts/nastaleeq/KFGQPCNastaleeq-Regular.ttf') format('truetype')`;

  const sidebarItemsHtml = surahs
    .map(
      (s) =>
        `<button type="button" class="surah-item" data-surah-nav="${s.id}" data-search="${escHtml(
          `${s.id} ${s.serialBn} ${s.name} ${s.nameMeaning} ${s.revelationType}`.toLowerCase()
        )}">` +
        `<div class="surah-item-main">` +
        `<div class="surah-item-title">${escHtml(s.serialBn)}. ${escHtml(s.name)}</div>` +
        `<div class="surah-item-sub">${escHtml(s.nameMeaning)} · ${revelationIconSvg(s.revelationType)}${escHtml(s.revelationType)}</div>` +
        `</div>` +
        `<span class="surah-item-sub">${escHtml(s.ayahCountBn)}</span>` +
        `</button>`
    )
    .join('\n');

  const indexCardsHtml = surahs
    .map(
      (s) =>
        `<button type="button" class="index-card" data-surah-nav="${s.id}" data-revelation="${escHtml(
          s.revelationType
        )}" data-search="${escHtml(
          `${s.id} ${s.serialBn} ${s.name} ${s.nameMeaning} ${s.revelationType}`.toLowerCase()
        )}">` +
        `<div class="index-card-title">${escHtml(s.serialBn)}. ${escHtml(s.name)}</div>` +
        `<div class="surah-item-sub">${escHtml(s.nameMeaning)} · ${revelationIconSvg(s.revelationType)}${escHtml(s.revelationType)} · ${escHtml(s.ayahCountBn)} আয়াত</div>` +
        `</button>`
    )
    .join('\n');

  const surahSectionsHtml = surahs
    .map((s) => {
      const bismillahHtml = s.hasBismillah
        ? `<div class="bismillah-line quran-text" dir="rtl" lang="ar">بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ</div>`
        : '';

      const verses = s.ayahs
        .map((v) => {
          const bmKey = `${s.id}:${v.ayah}`;
          const arabicInner =
            v.arabicParts && v.arabicParts.length > 0
              ? v.arabicParts
                  .map(
                    (part) =>
                      `<span>${escHtml(part.text)}</span> <button type="button" class="ayah-end-badge${part.ayahAr.length >= 3 ? ' ayah-end-badge-wide' : ''}" data-meaning-btn="1" title="ক্লিক করে বাংলা অর্থ দেখুন" aria-label="আয়াত ${escHtml(part.ayahAr)} এর বাংলা অর্থ দেখুন">${escHtml(part.ayahAr)}</button>`
                  )
                  .join(' ')
              : v.arabicText
                ? `<span>${escHtml(v.arabicText)}</span>`
                : '';

          const arabicBlockHtml = arabicInner
            ? `<div class="ayah-arabic quran-text" dir="rtl" lang="ar">${arabicInner}</div>`
            : '';

          return (
            `<div class="ayah-item" data-ayah-key="${bmKey}" data-surah-name="${escHtml(s.name)}" data-surah-serial="${escHtml(s.serialBn)}" data-ayah-num="${escHtml(v.displayNumber)}">` +
            arabicBlockHtml +
            `<div class="ayah-bengali">` +
            `<span class="verse-num">${escHtml(v.displayNumber)}.</span>` +
            `<span class="verse-text">${escHtml(v.text)}</span>` +
            `<button type="button" class="bookmark-btn" data-bm="${bmKey}" title="সংরক্ষণ করুন">☆</button>` +
            `<button type="button" class="copy-btn" data-copy="1" title="আয়াত কপি করুন" aria-label="আয়াত কপি করুন">কপি</button>` +
            `</div>` +
            `<div class="arabic-only-meta">` +
            `<span class="arabic-only-num">আয়াত ${escHtml(v.displayNumber)}</span>` +
            `<span>` +
            `<button type="button" class="bookmark-btn" data-bm="${bmKey}" title="সংরক্ষণ করুন">☆</button>` +
            `<button type="button" class="copy-btn" data-copy="1" title="আয়াত কপি করুন" aria-label="আয়াত কপি করুন">কপি</button>` +
            `</span>` +
            `</div>` +
            `</div>`
          );
        })
        .join('');

      const prevBtn =
        s.id > 1
          ? `<button type="button" data-surah-nav="${s.id - 1}">← পূর্ববর্তী সূরা</button>`
          : `<span></span>`;
      const nextBtn =
        s.id < surahs.length
          ? `<button type="button" data-surah-nav="${s.id + 1}">পরবর্তী সূরা →</button>`
          : `<span></span>`;

      return (
        `<section class="surah-chapter" id="surah-${s.id}" data-surah-id="${s.id}">` +
        `<div class="running-head"><span>সূরা ${escHtml(s.serialBn)} / ১১৪</span><span>${revelationIconSvg(s.revelationType)}${escHtml(s.revelationType)} · ${escHtml(s.ayahCountBn)} আয়াত</span></div>` +
        `<div class="surah-plate">` +
        `<div class="surah-kicker">সূরা ${escHtml(s.serialBn)}</div>` +
        `<h2 class="surah-title">${escHtml(s.name)}</h2>` +
        `<div class="surah-meta">নামের অর্থ: ${escHtml(s.nameMeaning)} · ${revelationIconSvg(s.revelationType)}${escHtml(s.revelationType)} · ${escHtml(s.ayahCountBn)}টি আয়াত</div>` +
        `</div>` +
        bismillahHtml +
        `<div class="prose-book">${verses}</div>` +
        `<div class="book-footer">${prevBtn}<button type="button" data-open-index="1">সূচিপত্র</button>${nextBtn}</div>` +
        `</section>`
      );
    })
    .join('\n');

  const inlineScript = String.raw`
    (function() {
      var STORAGE_SURAH = 'alquran_book_last_surah';
      var STORAGE_THEME = 'alquran_book_theme_v2';
      var STORAGE_FONT = 'alquran_book_font_v3';
      var STORAGE_ARABIC_FONT = 'alquran_book_arabic_font_v3';
      var STORAGE_SHOW_ARABIC = 'alquran_book_show_arabic';
      var STORAGE_SHOW_BENGALI = 'alquran_book_show_bengali';
      var STORAGE_MARKS = 'alquran_book_bookmarks';
      var STORAGE_LAYOUT = 'alquran_book_layout_v4';

      function safeGet(key, fallback) {
        try {
          var v = window.localStorage.getItem(key);
          return v !== null ? v : fallback;
        } catch (e) {
          return fallback;
        }
      }

      function safeSet(key, val) {
        try {
          window.localStorage.setItem(key, val);
        } catch (e) {}
      }

      function getBdDefaultTheme() {
        try {
          var hStr = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Dhaka',
            hour: 'numeric',
            hour12: false
          }).format(new Date());
          var h = Number(hStr) % 24;
          return h >= 7 && h < 19 ? 'paper' : 'dark';
        } catch (e) {
          var d = new Date();
          var dh = (d.getUTCHours() + 6) % 24;
          return dh >= 7 && dh < 19 ? 'paper' : 'dark';
        }
      }

      var totalSurahs = document.querySelectorAll('.surah-chapter').length || 114;
      var currentSurahId = Number(safeGet(STORAGE_SURAH, '1')) || 1;
      if (currentSurahId < 1 || currentSurahId > totalSurahs) currentSurahId = 1;

      var viewMode = 'reader';
      var showAllSurahs = false;
      var readingLayout = safeGet(STORAGE_LAYOUT, '${initLayout}') === 'verse' ? 'verse' : 'book';
      var fontSize = Number(safeGet(STORAGE_FONT, '${initBengaliFont}')) || ${initBengaliFont};
      var arabicFontSize = Number(safeGet(STORAGE_ARABIC_FONT, '${initArabicFont}')) || ${initArabicFont};
      var showArabic = safeGet(STORAGE_SHOW_ARABIC, '${initShowArabic ? 'true' : 'false'}') !== 'false';
      var showBengali = safeGet(STORAGE_SHOW_BENGALI, '${initShowBengali ? 'true' : 'false'}') !== 'false';
      var savedTheme = safeGet(STORAGE_THEME, '');
      var theme = (savedTheme === 'paper' || savedTheme === 'white' || savedTheme === 'dark') ? savedTheme : getBdDefaultTheme();
      var bookmarks = {};
      try {
        bookmarks = JSON.parse(safeGet(STORAGE_MARKS, '{}')) || {};
      } catch (e) {
        bookmarks = {};
      }

      var sidebar = document.getElementById('sidebar');
      var bookPageEl = document.getElementById('bookPage');
      var indexSection = document.getElementById('indexSection');
      var chaptersWrap = document.getElementById('chaptersWrap');
      var bothHiddenNotice = document.getElementById('bothHiddenNotice');
      var searchInput = document.getElementById('surahSearch');
      var searchWrap = document.getElementById('searchWrap');
      var surahListEl = document.getElementById('surahList');
      var bookmarkListEl = document.getElementById('bookmarkList');
      var tabSurahsBtn = document.getElementById('tabSurahs');
      var tabBookmarksBtn = document.getElementById('tabBookmarks');
      var openBookmarksBtn = document.getElementById('openBookmarksBtn');
      var controlsPanel = document.getElementById('controlsPanel');
      var mobileMenuBtn = document.getElementById('mobileMenuBtn');
      var toggleArabicBtn = document.getElementById('toggleArabic');
      var toggleBengaliBtn = document.getElementById('toggleBengali');
      var meaningModal = document.getElementById('meaningModal');
      var meaningModalTitle = document.getElementById('meaningModalTitle');
      var meaningAyahNum = document.getElementById('meaningAyahNum');
      var meaningAyahText = document.getElementById('meaningAyahText');
      var meaningBookmarkBtn = document.getElementById('meaningBookmarkBtn');
      var meaningCopyBtn = document.getElementById('meaningCopyBtn');
      var meaningCloseX = document.getElementById('meaningCloseX');
      var meaningCloseBtn = document.getElementById('meaningCloseBtn');
      var activeMeaning = null;
      var sidebarTab = 'surahs';
      var indexFilterType = 'all';
      var indexSearchInput = document.getElementById('indexSearchInput');
      var indexEmptyMsg = document.getElementById('indexEmptyMsg');
      var indexFilterBtns = Array.prototype.slice.call(document.querySelectorAll('[data-index-filter]'));
      var indexCards = Array.prototype.slice.call(document.querySelectorAll('#indexSection .index-card'));
      var chapters = Array.prototype.slice.call(document.querySelectorAll('.surah-chapter'));
      var sidebarButtons = Array.prototype.slice.call(document.querySelectorAll('#surahList .surah-item'));

      if (window.innerWidth <= 860 && sidebar) {
        sidebar.classList.add('hidden');
      }

      var bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
      function toBnDigits(num) {
        return String(num).replace(/[0-9]/g, function(d) {
          return bnDigits[Number(d)] || d;
        });
      }

      function applyTheme(next, persistManual) {
        theme = next;
        document.body.classList.remove('theme-white', 'theme-dark');
        if (next === 'white') document.body.classList.add('theme-white');
        if (next === 'dark') document.body.classList.add('theme-dark');
        if (persistManual) safeSet(STORAGE_THEME, next);
        var keys = ['Paper', 'White', 'Dark'];
        for (var i = 0; i < keys.length; i++) {
          var btn = document.getElementById('theme' + keys[i]);
          if (btn) btn.classList.toggle('active', keys[i].toLowerCase() === next);
        }
      }

      function applyFont(size) {
        fontSize = Math.max(15, Math.min(40, size));
        document.documentElement.style.setProperty('--font-size', fontSize + 'px');
        safeSet(STORAGE_FONT, String(fontSize));
      }

      function applyArabicFont(size) {
        arabicFontSize = Math.max(20, Math.min(60, size));
        document.documentElement.style.setProperty('--arabic-font-size', arabicFontSize + 'px');
        safeSet(STORAGE_ARABIC_FONT, String(arabicFontSize));
      }

      function syncMeaningBookmarkBtn() {
        if (!meaningBookmarkBtn || !activeMeaning) return;
        var isSaved = !!bookmarks[activeMeaning.key];
        meaningBookmarkBtn.classList.toggle('saved', isSaved);
        meaningBookmarkBtn.textContent = isSaved ? '★ সংরক্ষিত' : '☆ সংরক্ষণ করুন';
      }

      function closeMeaningModal() {
        activeMeaning = null;
        if (meaningModal) meaningModal.classList.add('is-hidden');
      }

      function openMeaningModalFromItem(item) {
        if (!item || !meaningModal) return;
        var key = item.getAttribute('data-ayah-key') || '';
        var sName = item.getAttribute('data-surah-name') || '';
        var sSerial = item.getAttribute('data-surah-serial') || '';
        var aNum = item.getAttribute('data-ayah-num') || '';
        var vEl = item.querySelector('.verse-text');
        var bnText = vEl ? vEl.textContent.trim() : '';
        activeMeaning = { key: key, sName: sName, sSerial: sSerial, aNum: aNum, bnText: bnText };
        if (meaningModalTitle) meaningModalTitle.textContent = 'সূরা ' + sName + ' · আয়াত ' + aNum;
        if (meaningAyahNum) meaningAyahNum.textContent = aNum + '.';
        if (meaningAyahText) meaningAyahText.textContent = bnText;
        if (meaningCopyBtn) {
          meaningCopyBtn.textContent = 'কপি করুন';
          meaningCopyBtn.classList.remove('copied');
        }
        syncMeaningBookmarkBtn();
        meaningModal.classList.remove('is-hidden');
      }

      function applyVisibility() {
        document.body.classList.toggle('hide-arabic', !showArabic);
        document.body.classList.toggle('hide-bengali', !showBengali);
        if (showBengali) closeMeaningModal();
        if (toggleArabicBtn) {
          toggleArabicBtn.classList.toggle('active', showArabic);
          toggleArabicBtn.textContent = showArabic ? 'আরবি ✓' : 'আরবি';
        }
        if (toggleBengaliBtn) {
          toggleBengaliBtn.classList.toggle('active', showBengali);
          toggleBengaliBtn.textContent = showBengali ? 'বাংলা ✓' : 'বাংলা';
        }
        if (bothHiddenNotice) {
          bothHiddenNotice.classList.toggle('is-hidden', showArabic || showBengali || viewMode !== 'reader');
        }
        safeSet(STORAGE_SHOW_ARABIC, String(showArabic));
        safeSet(STORAGE_SHOW_BENGALI, String(showBengali));
      }

      function applyLayout(layout) {
        readingLayout = layout;
        safeSet(STORAGE_LAYOUT, layout);
        bookPageEl.classList.toggle('layout-verse', layout === 'verse');
        var btnBook = document.getElementById('modeBook');
        var btnVerse = document.getElementById('modeVerse');
        if (btnBook) btnBook.classList.toggle('active', layout === 'book');
        if (btnVerse) btnVerse.classList.toggle('active', layout === 'verse');
      }

      function setSidebarTab(nextTab) {
        sidebarTab = nextTab === 'bookmarks' ? 'bookmarks' : 'surahs';
        var isBm = sidebarTab === 'bookmarks';
        if (tabSurahsBtn) tabSurahsBtn.classList.toggle('active', !isBm);
        if (tabBookmarksBtn) tabBookmarksBtn.classList.toggle('active', isBm);
        if (searchWrap) searchWrap.classList.toggle('is-hidden', isBm);
        if (surahListEl) surahListEl.classList.toggle('is-hidden', isBm);
        if (bookmarkListEl) bookmarkListEl.classList.toggle('is-hidden', !isBm);
      }

      function renderBookmarksPanel() {
        if (!bookmarkListEl) return;
        var keys = Object.keys(bookmarks).filter(function(k) { return !!bookmarks[k]; });
        var bnCount = toBnDigits(keys.length);
        if (tabBookmarksBtn) tabBookmarksBtn.textContent = 'সংরক্ষিত (' + bnCount + ')';
        if (openBookmarksBtn) openBookmarksBtn.textContent = '★ সংরক্ষিত (' + bnCount + ')';

        bookmarkListEl.innerHTML = '';
        if (keys.length === 0) {
          var emptyDiv = document.createElement('div');
          emptyDiv.className = 'bookmark-empty';
          emptyDiv.textContent = 'কোনো আয়াত এখনো সংরক্ষণ করা হয়নি। পড়ার সময় যেকোনো আয়াতের পাশে ☆ চিহ্নে ক্লিক করুন।';
          bookmarkListEl.appendChild(emptyDiv);
          return;
        }

        keys.sort(function(a, b) {
          var pa = a.split(':');
          var pb = b.split(':');
          var sa = Number(pa[0]) - Number(pb[0]);
          return sa !== 0 ? sa : Number(pa[1]) - Number(pb[1]);
        });

        for (var i = 0; i < keys.length; i++) {
          var key = keys[i];
          var ayahEl = document.querySelector('.ayah-item[data-ayah-key="' + key + '"]');
          if (!ayahEl) continue;

          var sName = ayahEl.getAttribute('data-surah-name') || '';
          var sSerial = ayahEl.getAttribute('data-surah-serial') || '';
          var aNum = ayahEl.getAttribute('data-ayah-num') || '';
          var vTextEl = ayahEl.querySelector('.verse-text');
          var vText = vTextEl ? vTextEl.textContent : '';

          var card = document.createElement('div');
          card.className = 'bm-card';

          var head = document.createElement('div');
          head.className = 'bm-card-head';

          var jumpBtn = document.createElement('button');
          jumpBtn.type = 'button';
          jumpBtn.className = 'bm-jump-btn';
          jumpBtn.setAttribute('data-jump-ayah', key);
          jumpBtn.textContent = sSerial + '. ' + sName + ' · আয়াত ' + aNum;

          var rmBtn = document.createElement('button');
          rmBtn.type = 'button';
          rmBtn.className = 'bm-remove-btn';
          rmBtn.setAttribute('data-bm-remove', key);
          rmBtn.setAttribute('title', 'সংরক্ষিত তালিকা থেকে সরান');
          rmBtn.textContent = '✕';

          head.appendChild(jumpBtn);
          head.appendChild(rmBtn);

          var snippet = document.createElement('div');
          snippet.className = 'bm-snippet';
          snippet.setAttribute('data-jump-ayah', key);
          snippet.textContent = vText.length > 110 ? vText.slice(0, 110) + '...' : vText;

          card.appendChild(head);
          card.appendChild(snippet);
          bookmarkListEl.appendChild(card);
        }
      }

      function syncBookmarksUI() {
        var bmBtns = document.querySelectorAll('.bookmark-btn[data-bm]');
        for (var i = 0; i < bmBtns.length; i++) {
          var btn = bmBtns[i];
          var key = btn.getAttribute('data-bm');
          var saved = !!bookmarks[key];
          btn.classList.toggle('saved', saved);
          btn.textContent = saved ? '★ সংরক্ষিত' : '☆';
        }
        syncMeaningBookmarkBtn();
        renderBookmarksPanel();
      }

      function updateSidebarActive() {
        for (var i = 0; i < sidebarButtons.length; i++) {
          var btn = sidebarButtons[i];
          var id = Number(btn.getAttribute('data-surah-nav'));
          btn.classList.toggle('current', viewMode === 'reader' && !showAllSurahs && id === currentSurahId);
        }
      }

      function showIndex() {
        document.body.classList.remove('topbar-hidden');
        closeMeaningModal();
        viewMode = 'index';
        showAllSurahs = false;
        indexSection.classList.remove('is-hidden');
        chaptersWrap.classList.add('is-hidden');
        if (bothHiddenNotice) bothHiddenNotice.classList.add('is-hidden');
        var btnAll = document.getElementById('modeAll');
        if (btnAll) btnAll.classList.remove('active');
        updateSidebarActive();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      function showAllMode() {
        document.body.classList.remove('topbar-hidden');
        closeMeaningModal();
        viewMode = 'reader';
        showAllSurahs = true;
        indexSection.classList.add('is-hidden');
        chaptersWrap.classList.remove('is-hidden');
        for (var i = 0; i < chapters.length; i++) {
          chapters[i].classList.remove('is-hidden');
        }
        var btnAll = document.getElementById('modeAll');
        if (btnAll) btnAll.classList.add('active');
        applyVisibility();
        updateSidebarActive();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      function showSurah(id) {
        document.body.classList.remove('topbar-hidden');
        closeMeaningModal();
        viewMode = 'reader';
        showAllSurahs = false;
        if (id < 1 || id > totalSurahs) id = 1;
        currentSurahId = id;
        safeSet(STORAGE_SURAH, String(id));
        indexSection.classList.add('is-hidden');
        chaptersWrap.classList.remove('is-hidden');
        for (var i = 0; i < chapters.length; i++) {
          var ch = chapters[i];
          var chId = Number(ch.getAttribute('data-surah-id'));
          ch.classList.toggle('is-hidden', chId !== id);
        }
        var btnAll = document.getElementById('modeAll');
        if (btnAll) btnAll.classList.remove('active');
        applyVisibility();
        updateSidebarActive();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      function filterSidebar(query) {
        var q = (query || '').trim().toLowerCase();
        for (var i = 0; i < sidebarButtons.length; i++) {
          var btn = sidebarButtons[i];
          var hay = btn.getAttribute('data-search') || '';
          btn.style.display = !q || hay.indexOf(q) !== -1 ? '' : 'none';
        }
      }

      function filterIndexCards() {
        var q = indexSearchInput ? (indexSearchInput.value || '').trim().toLowerCase() : '';
        var visibleCount = 0;
        for (var i = 0; i < indexCards.length; i++) {
          var card = indexCards[i];
          var rev = card.getAttribute('data-revelation') || '';
          var hay = card.getAttribute('data-search') || '';
          var matchType = indexFilterType === 'all' || rev === indexFilterType;
          var matchQuery = !q || hay.indexOf(q) !== -1;
          var show = matchType && matchQuery;
          card.style.display = show ? '' : 'none';
          if (show) visibleCount++;
        }
        if (indexEmptyMsg) {
          indexEmptyMsg.classList.toggle('is-hidden', visibleCount > 0);
        }
      }

      function fallbackCopy(str, onDone) {
        try {
          var ta = document.createElement('textarea');
          ta.value = str;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          document.body.appendChild(ta);
          ta.select();
          var ok = document.execCommand('copy');
          document.body.removeChild(ta);
          if (ok && onDone) onDone();
        } catch (e) {}
      }

      function copyText(str, onDone) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(str).then(
            function() { if (onDone) onDone(); },
            function() { fallbackCopy(str, onDone); }
          );
        } else {
          fallbackCopy(str, onDone);
        }
      }

      document.body.addEventListener('click', function(e) {
        var target = e.target;
        if (!target || !target.closest) return;

        var meaningBtn = target.closest('[data-meaning-btn]');
        if (meaningBtn && !showBengali) {
          e.stopPropagation();
          var mItem = meaningBtn.closest('.ayah-item');
          openMeaningModalFromItem(mItem);
          return;
        }

        var navBtn = target.closest('[data-surah-nav]');
        if (navBtn) {
          var id = Number(navBtn.getAttribute('data-surah-nav'));
          showSurah(id);
          if (window.innerWidth <= 860 && sidebar) {
            sidebar.classList.add('hidden');
          }
          return;
        }

        var idxBtn = target.closest('[data-open-index]');
        if (idxBtn) {
          showIndex();
          return;
        }

        var jumpEl = target.closest('[data-jump-ayah]');
        if (jumpEl) {
          var jKey = jumpEl.getAttribute('data-jump-ayah');
          var parts = jKey.split(':');
          var targetSurahId = Number(parts[0]);
          showSurah(targetSurahId);
          var targetAyah = document.querySelector('.ayah-item[data-ayah-key="' + jKey + '"]');
          if (targetAyah) {
            targetAyah.scrollIntoView({ behavior: 'smooth', block: 'center' });
            targetAyah.classList.add('ayah-highlight');
            setTimeout(function() {
              targetAyah.classList.remove('ayah-highlight');
            }, 2200);
          }
          if (window.innerWidth <= 860 && sidebar) {
            sidebar.classList.add('hidden');
          }
          return;
        }

        var rmBmBtn = target.closest('[data-bm-remove]');
        if (rmBmBtn) {
          var rKey = rmBmBtn.getAttribute('data-bm-remove');
          delete bookmarks[rKey];
          safeSet(STORAGE_MARKS, JSON.stringify(bookmarks));
          syncBookmarksUI();
          return;
        }

        var bmBtn = target.closest('.bookmark-btn[data-bm]');
        if (bmBtn) {
          var key = bmBtn.getAttribute('data-bm');
          if (bookmarks[key]) {
            delete bookmarks[key];
          } else {
            bookmarks[key] = true;
          }
          safeSet(STORAGE_MARKS, JSON.stringify(bookmarks));
          syncBookmarksUI();
          return;
        }

        var cpBtn = target.closest('.copy-btn[data-copy]');
        if (cpBtn) {
          var item = cpBtn.closest('.ayah-item');
          if (!item) return;
          var arabicEl = item.querySelector('.ayah-arabic');
          var verseTextEl = item.querySelector('.verse-text');
          var arText = arabicEl ? arabicEl.textContent.trim() : '';
          var bnText = verseTextEl ? verseTextEl.textContent.trim() : '';
          var sName = item.getAttribute('data-surah-name') || '';
          var sSerial = item.getAttribute('data-surah-serial') || '';
          var aNum = item.getAttribute('data-ayah-num') || '';
          var copyParts = [];
          if (showArabic && arText) copyParts.push(arText);
          if (showBengali && bnText) copyParts.push(aNum + '. ' + bnText);
          if (copyParts.length === 0) copyParts.push(bnText || arText);
          var formatted = copyParts.join('\n') + '\n— সূরা ' + sName + ' (' + sSerial + ':' + aNum + ')';
          copyText(formatted, function() {
            cpBtn.textContent = '✓ কপি হয়েছে';
            cpBtn.classList.add('copied');
            setTimeout(function() {
              cpBtn.textContent = 'কপি';
              cpBtn.classList.remove('copied');
            }, 1600);
          });
        }
      });

      function closeMobileMenu() {
        if (controlsPanel) controlsPanel.classList.remove('mobile-open');
      }

      if (mobileMenuBtn && controlsPanel) {
        mobileMenuBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          controlsPanel.classList.toggle('mobile-open');
        });
        document.addEventListener('click', function(e) {
          if (!controlsPanel.classList.contains('mobile-open')) return;
          if (!controlsPanel.contains(e.target) && e.target !== mobileMenuBtn) {
            closeMobileMenu();
          }
        });
      }

      document.getElementById('toggleSidebar').addEventListener('click', function() {
        sidebar.classList.toggle('hidden');
        closeMobileMenu();
      });
      if (tabSurahsBtn) {
        tabSurahsBtn.addEventListener('click', function() {
          setSidebarTab('surahs');
        });
      }
      if (tabBookmarksBtn) {
        tabBookmarksBtn.addEventListener('click', function() {
          setSidebarTab('bookmarks');
        });
      }
      if (openBookmarksBtn) {
        openBookmarksBtn.addEventListener('click', function() {
          closeMobileMenu();
          if (sidebar.classList.contains('hidden')) {
            sidebar.classList.remove('hidden');
            setSidebarTab('bookmarks');
          } else if (sidebarTab === 'bookmarks') {
            sidebar.classList.add('hidden');
          } else {
            setSidebarTab('bookmarks');
          }
        });
      }
      document.getElementById('goIndex').addEventListener('click', function() {
        closeMobileMenu();
        showIndex();
      });
      document.getElementById('modeBook').addEventListener('click', function() {
        applyLayout('book');
        closeMobileMenu();
      });
      document.getElementById('modeVerse').addEventListener('click', function() {
        applyLayout('verse');
        closeMobileMenu();
      });
      document.getElementById('modeAll').addEventListener('click', function() {
        if (showAllSurahs) {
          showSurah(currentSurahId);
        } else {
          showAllMode();
        }
        closeMobileMenu();
      });
      if (toggleArabicBtn) {
        toggleArabicBtn.addEventListener('click', function() {
          showArabic = !showArabic;
          applyVisibility();
        });
      }
      if (toggleBengaliBtn) {
        toggleBengaliBtn.addEventListener('click', function() {
          showBengali = !showBengali;
          applyVisibility();
        });
      }
      var restoreArabicBtn = document.getElementById('restoreArabicBtn');
      if (restoreArabicBtn) {
        restoreArabicBtn.addEventListener('click', function() {
          showArabic = true;
          applyVisibility();
        });
      }
      var restoreBengaliBtn = document.getElementById('restoreBengaliBtn');
      if (restoreBengaliBtn) {
        restoreBengaliBtn.addEventListener('click', function() {
          showBengali = true;
          applyVisibility();
        });
      }
      var arMinusBtn = document.getElementById('arFontMinus');
      if (arMinusBtn) {
        arMinusBtn.addEventListener('click', function() {
          applyArabicFont(arabicFontSize - 2);
        });
      }
      var arPlusBtn = document.getElementById('arFontPlus');
      if (arPlusBtn) {
        arPlusBtn.addEventListener('click', function() {
          applyArabicFont(arabicFontSize + 2);
        });
      }
      document.getElementById('fontMinus').addEventListener('click', function() {
        applyFont(fontSize - 1);
      });
      document.getElementById('fontPlus').addEventListener('click', function() {
        applyFont(fontSize + 1);
      });
      if (meaningModal) {
        meaningModal.addEventListener('click', function(e) {
          if (e.target === meaningModal) closeMeaningModal();
        });
      }
      if (meaningCloseX) {
        meaningCloseX.addEventListener('click', closeMeaningModal);
      }
      if (meaningCloseBtn) {
        meaningCloseBtn.addEventListener('click', closeMeaningModal);
      }
      if (meaningBookmarkBtn) {
        meaningBookmarkBtn.addEventListener('click', function() {
          if (!activeMeaning || !activeMeaning.key) return;
          if (bookmarks[activeMeaning.key]) {
            delete bookmarks[activeMeaning.key];
          } else {
            bookmarks[activeMeaning.key] = true;
          }
          safeSet(STORAGE_MARKS, JSON.stringify(bookmarks));
          syncBookmarksUI();
        });
      }
      if (meaningCopyBtn) {
        meaningCopyBtn.addEventListener('click', function() {
          if (!activeMeaning) return;
          var formatted = activeMeaning.aNum + '. ' + activeMeaning.bnText + '\n— সূরা ' + activeMeaning.sName + ' (' + activeMeaning.sSerial + ':' + activeMeaning.aNum + ')';
          copyText(formatted, function() {
            meaningCopyBtn.textContent = '✓ কপি হয়েছে';
            meaningCopyBtn.classList.add('copied');
            setTimeout(function() {
              if (meaningCopyBtn) {
                meaningCopyBtn.textContent = 'কপি করুন';
                meaningCopyBtn.classList.remove('copied');
              }
            }, 1600);
          });
        });
      }

      document.getElementById('themePaper').addEventListener('click', function() {
        applyTheme('paper', true);
      });
      document.getElementById('themeWhite').addEventListener('click', function() {
        applyTheme('white', true);
      });
      document.getElementById('themeDark').addEventListener('click', function() {
        applyTheme('dark', true);
      });
      searchInput.addEventListener('input', function() {
        filterSidebar(searchInput.value);
      });
      if (indexSearchInput) {
        indexSearchInput.addEventListener('input', function() {
          filterIndexCards();
        });
      }
      for (var fi = 0; fi < indexFilterBtns.length; fi++) {
        indexFilterBtns[fi].addEventListener('click', function() {
          indexFilterType = this.getAttribute('data-index-filter') || 'all';
          for (var j = 0; j < indexFilterBtns.length; j++) {
            indexFilterBtns[j].classList.toggle('active', indexFilterBtns[j] === this);
          }
          filterIndexCards();
        });
      }

      var lastScrollY = window.scrollY || 0;
      window.addEventListener('scroll', function() {
        var y = window.scrollY || 0;
        if (controlsPanel && controlsPanel.classList.contains('mobile-open')) {
          document.body.classList.remove('topbar-hidden');
          lastScrollY = y;
          return;
        }
        if (y <= 32) {
          document.body.classList.remove('topbar-hidden');
          lastScrollY = y;
          return;
        }
        var delta = y - lastScrollY;
        if (delta > 10) {
          document.body.classList.add('topbar-hidden');
          lastScrollY = y;
        } else if (delta < -8) {
          document.body.classList.remove('topbar-hidden');
          lastScrollY = y;
        }
      }, { passive: true });

      document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && meaningModal && !meaningModal.classList.contains('is-hidden')) {
          closeMeaningModal();
          return;
        }
        if (document.activeElement === searchInput || document.activeElement === indexSearchInput || viewMode !== 'reader' || showAllSurahs) return;
        if (e.key === 'ArrowRight' && currentSurahId < totalSurahs) showSurah(currentSurahId + 1);
        if (e.key === 'ArrowLeft' && currentSurahId > 1) showSurah(currentSurahId - 1);
      });

      applyTheme(theme, false);
      applyFont(fontSize);
      applyArabicFont(arabicFontSize);
      applyVisibility();
      applyLayout(readingLayout);
      syncBookmarksUI();
      showSurah(currentSurahId);
    })();
  `;

  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2314532D' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 7v14'/%3E%3Cpath d='M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z'/%3E%3C/svg%3E" />
  <title>মুখতাসার বাংলা কুরআন - Mukhtasar Bangla Quran | আল-মুখতাসার ফি তাফসীরিল কুরআনিল কারীম</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Serif+Bengali:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @font-face {
      font-family: 'qpc-nastaleeq';
      src: ${nastaleeqSrcCss};
      font-weight: 400;
      font-style: normal;
      font-display: swap;
    }
    :root {
      --desk: #f3ede0;
      --page: #fbf8f1;
      --sidebar: #f6f1e6;
      --ink: #1c1917;
      --muted: #6b6257;
      --line: #e2d8c5;
      --accent: #14532d;
      --gold: #855e22;
      --hover: #efe8d8;
      --shadow: 0 20px 50px -18px rgba(45, 34, 18, 0.16);
      --font-size: ${initBengaliFont}px;
      --arabic-font-size: ${initArabicFont}px;
    }
    body.theme-white {
      --desk: #f4f4f5;
      --page: #ffffff;
      --sidebar: #fafafa;
      --ink: #0a0a0a;
      --muted: #666666;
      --line: #e5e5e5;
      --accent: #14532d;
      --gold: #78350f;
      --hover: #f3f4f6;
      --shadow: 0 18px 45px -20px rgba(0, 0, 0, 0.1);
    }
    body.theme-dark {
      --desk: #0f0e0d;
      --page: #181614;
      --sidebar: #141210;
      --ink: #eae4d7;
      --muted: #a39a8c;
      --line: #2d2823;
      --accent: #6ee7b7;
      --gold: #d4a853;
      --hover: #24201c;
      --shadow: 0 22px 55px -18px rgba(0, 0, 0, 0.65);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--desk);
      color: var(--ink);
      font-family: 'Hind Siliguri', 'Noto Serif Bengali', system-ui, -apple-system, sans-serif;
      line-height: 1.75;
      transition: background-color .2s ease, color .2s ease;
    }
    .is-hidden { display: none !important; }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 40;
      height: 56px;
      background: var(--page);
      border-bottom: 1px solid var(--line);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 16px;
      gap: 12px;
      transition: transform .28s ease-out;
    }
    body.topbar-hidden .topbar {
      transform: translateY(-100%);
    }
    .brand-group {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .brand {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      font-weight: 700;
      font-size: 18px;
      white-space: nowrap;
      cursor: pointer;
    }
    .controls {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: nowrap;
      overflow-x: auto;
    }
    .mobile-menu-btn {
      display: none;
      flex-shrink: 0;
    }
    button {
      font-family: inherit;
      cursor: pointer;
      border: 1px solid var(--line);
      background: transparent;
      color: var(--ink);
      padding: 6px 10px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      white-space: nowrap;
      transition: background .15s ease, border-color .15s ease;
    }
    button:hover { background: var(--hover); }
    button.active {
      background: var(--accent);
      color: #ffffff;
      border-color: var(--accent);
    }
    body.theme-dark button.active {
      color: #0f0e0d;
    }
    .layout {
      display: flex;
      min-height: calc(100vh - 56px);
    }
    .sidebar {
      width: 300px;
      flex-shrink: 0;
      background: var(--sidebar);
      border-right: 1px solid var(--line);
      height: calc(100vh - 56px);
      position: sticky;
      top: 56px;
      display: flex;
      flex-direction: column;
      transition: top .28s ease-out, height .28s ease-out;
    }
    body.topbar-hidden .sidebar {
      top: 0;
      height: 100vh;
    }
    .sidebar.hidden { display: none; }
    .sidebar-tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      border-bottom: 1px solid var(--line);
    }
    .sidebar-tab {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      border: none;
      border-radius: 0;
      padding: 10px 8px;
      font-size: 13px;
      font-weight: 600;
      color: var(--muted);
      border-bottom: 2px solid transparent;
    }
    .sidebar-tab.active {
      color: var(--accent);
      border-bottom-color: var(--accent);
      background: transparent;
    }
    body.theme-dark .sidebar-tab.active {
      color: var(--accent);
    }
    .bookmark-list {
      overflow-y: auto;
      flex: 1;
      padding: 10px;
    }
    .bookmark-empty {
      padding: 36px 14px;
      text-align: center;
      font-size: 13px;
      color: var(--muted);
      line-height: 1.7;
    }
    .bm-card {
      border: 1px solid var(--line);
      border-radius: 6px;
      padding: 10px;
      margin-bottom: 8px;
      background: var(--page);
    }
    .bm-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .bm-jump-btn {
      border: none;
      padding: 0;
      text-align: left;
      font-family: 'Noto Serif Bengali', Georgia, serif;
      font-size: 13px;
      font-weight: 700;
      color: var(--ink);
      white-space: normal;
    }
    .bm-jump-btn:hover {
      background: transparent;
      text-decoration: underline;
    }
    .bm-remove-btn {
      border: none;
      padding: 2px 6px;
      font-size: 12px;
      color: var(--muted);
    }
    .bm-snippet {
      margin-top: 5px;
      font-size: 12px;
      color: var(--muted);
      cursor: pointer;
      line-height: 1.55;
    }
    .ayah-highlight {
      background: #f5ead0;
      padding: 6px 10px;
      border-radius: 4px;
    }
    body.theme-dark .ayah-highlight {
      background: #292318;
    }
    .search-wrap {
      padding: 12px;
      border-bottom: 1px solid var(--line);
    }
    .search-input {
      width: 100%;
      padding: 8px 10px;
      border-radius: 6px;
      border: 1px solid var(--line);
      background: var(--page);
      color: var(--ink);
      font-family: inherit;
      font-size: 14px;
      outline: none;
    }
    .surah-list {
      overflow-y: auto;
      flex: 1;
      padding: 6px;
    }
    .surah-item {
      width: 100%;
      text-align: left;
      border: none;
      padding: 9px 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      border-radius: 6px;
      background: transparent;
    }
    .surah-item:hover { background: var(--hover); }
    .surah-item.current {
      background: var(--hover);
      font-weight: 600;
    }
    .surah-item-main { min-width: 0; }
    .surah-item-title {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .surah-item-sub {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      font-size: 12px;
      color: var(--muted);
      font-weight: 400;
    }
    .main {
      flex: 1;
      padding: 28px 16px 64px;
      display: flex;
      justify-content: center;
    }
    .book-page {
      width: 100%;
      max-width: 740px;
      background: var(--page);
      border: 1px solid var(--line);
      box-shadow: var(--shadow);
      padding: 36px 40px 44px;
      border-radius: 4px;
    }
    .surah-chapter + .surah-chapter {
      margin-top: 56px;
      padding-top: 48px;
      border-top: 2px solid var(--line);
    }
    .running-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: 'Noto Serif Bengali', Georgia, serif;
      font-size: 14px;
      color: #000000;
      border-bottom: 1px solid var(--line);
      padding-bottom: 10px;
      margin-bottom: 28px;
    }
    body.theme-dark .running-head {
      color: #eae4d7;
    }
    .surah-plate {
      text-align: center;
      padding: 24px 16px;
      border-top: 1px solid var(--line);
      border-bottom: 1px solid var(--line);
      margin-bottom: 24px;
    }
    .surah-kicker {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      font-size: 15px;
      letter-spacing: 0.04em;
      color: #000000;
      font-weight: 700;
      margin-bottom: 6px;
    }
    body.theme-dark .surah-kicker {
      color: #eae4d7;
    }
    .rev-icon {
      display: inline-block;
      width: 13px;
      height: 13px;
      color: #000000;
      vertical-align: -2px;
      margin-right: 4px;
    }
    body.theme-dark .rev-icon {
      color: #eae4d7;
    }
    .surah-title {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      font-size: 32px;
      font-weight: 700;
      margin: 0 0 6px;
      line-height: 1.25;
    }
    .surah-meta {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      font-size: 15px;
      color: #000000;
    }
    body.theme-dark .surah-meta {
      color: #eae4d7;
    }
    .quran-text {
      font-family: 'qpc-nastaleeq', 'Amiri', serif;
      direction: rtl;
      font-feature-settings: "kern" 1, "liga" 1, "calt" 1;
      text-rendering: optimizeLegibility;
    }
    .bismillah-line {
      text-align: center;
      font-size: calc(var(--arabic-font-size) + 2px);
      line-height: 2.1;
      color: var(--accent);
      margin-bottom: 24px;
    }
    body.theme-dark .bismillah-line {
      color: #f3ede0;
    }
    .prose-book {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      font-size: var(--font-size);
      line-height: 1.92;
    }
    .ayah-item {
      margin-bottom: 22px;
    }
    .book-page.layout-verse .ayah-item {
      margin-bottom: 0;
      padding: 20px 0;
      border-bottom: 1px solid var(--line);
    }
    .book-page.layout-verse .ayah-item:last-child {
      border-bottom: none;
    }
    .ayah-arabic {
      text-align: right;
      font-size: var(--arabic-font-size);
      line-height: 2.25;
      color: var(--ink);
    }
    button.ayah-end-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 1.18em;
      min-width: 1.18em;
      padding: 0 0.18em;
      border-radius: 999px;
      border: 1px solid #c9dbd0;
      background: #eaf2ec;
      color: #6a9478;
      font-family: 'Amiri', 'Traditional Arabic', 'Noto Naskh Arabic', 'Geeza Pro', serif;
      font-size: 0.68em;
      font-weight: 400;
      line-height: 1;
      vertical-align: middle;
      margin: 0 0.2em;
      pointer-events: none;
      cursor: default;
      transition: transform .15s ease, background-color .15s ease;
    }
    button.ayah-end-badge.ayah-end-badge-wide {
      height: 1.38em;
      min-width: 1.38em;
      padding: 0 0.26em;
      font-size: 0.58em;
    }
    body.theme-dark button.ayah-end-badge {
      background: rgba(2, 44, 34, 0.6);
      border-color: rgba(6, 95, 70, 0.7);
      color: #6ee7b7;
    }
    body.hide-bengali button.ayah-end-badge {
      pointer-events: auto;
      cursor: pointer;
    }
    body.hide-bengali button.ayah-end-badge:hover {
      background: #dcebdf;
      transform: scale(1.06);
    }
    body.theme-dark.hide-bengali button.ayah-end-badge:hover {
      background: rgba(6, 78, 59, 0.7);
    }
    .ayah-bengali {
      margin-top: 10px;
      text-align: justify;
    }
    body.hide-arabic .ayah-arabic,
    body.hide-arabic .bismillah-line {
      display: none !important;
    }
    body.hide-arabic .ayah-bengali {
      margin-top: 0;
    }
    .arabic-only-meta {
      display: none;
      align-items: center;
      justify-content: space-between;
      margin-top: 6px;
      font-size: 12px;
      color: var(--muted);
    }
    .arabic-only-num {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      font-weight: 600;
    }
    body.hide-bengali .ayah-bengali {
      display: none !important;
    }
    body.hide-bengali:not(.hide-arabic) .arabic-only-meta {
      display: flex;
    }
    body.hide-bengali .book-page:not(.layout-verse) .prose-book {
      direction: rtl;
      text-align: justify;
    }
    body.hide-bengali .book-page:not(.layout-verse) .ayah-item,
    body.hide-bengali .book-page:not(.layout-verse) .ayah-arabic {
      display: inline;
      margin-bottom: 0;
    }
    body.hide-bengali .book-page:not(.layout-verse) .arabic-only-meta {
      display: none !important;
    }
    body.hide-arabic .book-page:not(.layout-verse) .prose-book {
      text-align: justify;
    }
    body.hide-arabic .book-page:not(.layout-verse) .ayah-item,
    body.hide-arabic .book-page:not(.layout-verse) .ayah-bengali {
      display: inline;
      margin-bottom: 0;
      margin-right: 6px;
    }
    body.hide-arabic.hide-bengali .prose-book,
    body.hide-arabic.hide-bengali .bismillah-line {
      display: none !important;
    }
    .both-hidden-notice {
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 24px 16px;
      text-align: center;
      margin: 28px 0;
    }
    .both-hidden-actions {
      margin-top: 14px;
      display: flex;
      justify-content: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .verse-num {
      display: inline;
      color: #000000;
      font-weight: 700;
      margin-right: 6px;
    }
    body.theme-dark .verse-num {
      color: #eae4d7;
    }
    .bookmark-btn, .copy-btn {
      border: none;
      padding: 2px 6px;
      font-size: 12px;
      color: var(--muted);
      margin-left: 6px;
      vertical-align: middle;
    }
    .bookmark-btn.saved { color: var(--gold); font-weight: 700; }
    .copy-btn.copied { color: var(--accent); font-weight: 600; }
    .book-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-top: 36px;
      padding-top: 20px;
      border-top: 1px solid var(--line);
    }
    .index-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 16px 0;
      border-bottom: 1px solid var(--line);
    }
    .index-filter-tabs {
      display: flex;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
    }
    .index-filter-btn {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      border: none;
      border-bottom: 2px solid transparent;
      border-radius: 0;
      padding: 6px 2px;
      background: transparent;
      color: var(--muted);
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 15px;
      font-weight: 500;
    }
    .index-filter-btn .rev-icon {
      margin-right: 0;
    }
    .index-filter-btn:hover {
      background: transparent;
      color: var(--ink);
    }
    .index-filter-btn.active {
      background: transparent;
      color: var(--accent);
      border-bottom-color: var(--accent);
      font-weight: 600;
    }
    body.theme-dark .index-filter-btn.active {
      background: transparent;
      color: var(--ink);
      border-bottom-color: var(--accent);
    }
    .index-search-box {
      position: relative;
      width: 250px;
      max-width: 100%;
    }
    .index-search-icon {
      position: absolute;
      left: 10px;
      top: 50%;
      transform: translateY(-50%);
      width: 15px;
      height: 15px;
      color: var(--muted);
      pointer-events: none;
    }
    .index-search-input {
      width: 100%;
      padding: 7px 12px 7px 32px;
      border-radius: 6px;
      border: 1px solid var(--line);
      background: var(--sidebar);
      color: var(--ink);
      font-family: inherit;
      font-size: 13px;
      outline: none;
    }
    .index-search-input:focus {
      border-color: var(--accent);
    }
    .index-empty {
      text-align: center;
      padding: 28px 12px;
      color: var(--muted);
      font-size: 14px;
    }
    #indexSection .surah-plate {
      margin-bottom: 0;
    }
    .index-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-top: 20px;
    }
    .index-card {
      text-align: left;
      padding: 12px 14px;
      border: 1px solid var(--line);
      border-radius: 6px;
      display: block;
      width: 100%;
      min-width: 0;
      white-space: normal;
      overflow-wrap: anywhere;
    }
    .index-card-title {
      font-weight: 700;
      font-family: 'Noto Serif Bengali', Georgia, serif;
    }
    @media (max-width: 640px) {
      .index-grid {
        grid-template-columns: 1fr;
      }
      .index-toolbar {
        flex-direction: column;
        align-items: stretch;
      }
      .index-search-box {
        width: 100%;
      }
    }
    @media (max-width: 860px) {
      .topbar { padding: 0 12px; gap: 8px; }
      .brand-group { gap: 8px; flex: 1; min-width: 0; }
      .brand { font-size: 16px; overflow: hidden; text-overflow: ellipsis; }
      .mobile-menu-btn { display: inline-flex; align-items: center; gap: 4px; }
      .controls {
        display: none;
      }
      .controls.mobile-open {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
        position: fixed;
        top: 62px;
        right: 12px;
        width: min(300px, calc(100vw - 24px));
        background: var(--page);
        border: 1px solid var(--line);
        border-radius: 8px;
        padding: 12px;
        box-shadow: var(--shadow);
        z-index: 45;
      }
      .controls.mobile-open button {
        width: 100%;
        text-align: center;
        padding: 8px 10px;
      }
      .controls.mobile-open #openBookmarksBtn {
        grid-column: span 2;
        order: 1;
      }
      .controls.mobile-open #toggleArabic { order: 2; }
      .controls.mobile-open #toggleBengali { order: 3; }
      .controls.mobile-open #arFontMinus { order: 4; }
      .controls.mobile-open #arFontPlus { order: 5; }
      .controls.mobile-open #fontMinus { order: 6; }
      .controls.mobile-open #fontPlus { order: 7; }
      .controls.mobile-open #modeBook { order: 8; }
      .controls.mobile-open #modeVerse { order: 9; }
      .controls.mobile-open #modeAll { grid-column: span 2; order: 10; }
      .controls.mobile-open #themePaper { order: 11; }
      .controls.mobile-open #themeWhite { order: 12; }
      .controls.mobile-open #themeDark { grid-column: span 2; order: 13; }
      .sidebar {
        position: fixed;
        left: 0;
        top: 56px;
        z-index: 35;
        box-shadow: 0 12px 32px rgba(0,0,0,0.25);
      }
      .book-page { padding: 24px 18px 32px; }
      .surah-title { font-size: 26px; }
    }
    .meaning-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 60;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      background: rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(2px);
    }
    @media (min-width: 640px) {
      .meaning-modal-backdrop {
        align-items: center;
        padding: 16px;
      }
    }
    .meaning-modal-card {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      display: flex;
      flex-direction: column;
      max-height: 88vh;
      width: 100%;
      max-width: 520px;
      overflow: hidden;
      background: var(--page);
      color: var(--ink);
      border: 1px solid var(--line);
      border-radius: 16px 16px 0 0;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.35);
    }
    @media (min-width: 640px) {
      .meaning-modal-card {
        border-radius: 16px;
      }
    }
    .meaning-modal-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 20px;
      border-bottom: 1px solid var(--line);
    }
    .meaning-modal-head-text {
      min-width: 0;
    }
    .meaning-modal-title {
      margin: 0;
      font-size: 17px;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .meaning-modal-sub {
      margin-top: 2px;
      font-size: 12px;
      color: var(--muted);
    }
    .meaning-close-x {
      border: none;
      border-radius: 999px;
      width: 30px;
      height: 30px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--muted);
      flex-shrink: 0;
    }
    .meaning-modal-body {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
      font-size: clamp(16px, var(--font-size), 22px);
      line-height: 1.9;
      text-align: justify;
    }
    .meaning-ayah-num {
      font-weight: 700;
      color: var(--gold);
      margin-right: 8px;
    }
    .meaning-modal-foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 14px 20px;
      border-top: 1px solid var(--line);
    }
    .meaning-foot-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .meaning-sec-btn {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 500;
    }
    .meaning-sec-btn.saved {
      color: var(--gold);
      font-weight: 700;
    }
    .meaning-sec-btn.copied {
      color: var(--accent);
      font-weight: 600;
    }
    .meaning-primary-btn {
      font-family: 'Noto Serif Bengali', Georgia, serif;
      border-radius: 999px;
      padding: 7px 16px;
      font-size: 13px;
      font-weight: 600;
      background: #1f6b3b;
      border-color: #1f6b3b;
      color: #ffffff;
    }
    .meaning-primary-btn:hover {
      background: #16532d;
    }
    body.theme-dark .meaning-primary-btn {
      background: #059669;
      border-color: #059669;
      color: #ffffff;
    }
    #openBookmarksBtn, .bookmark-btn {
      font-family: 'Noto Serif Bengali', Georgia, serif;
    }
    @media print {
      .topbar, .sidebar, .book-footer, .bookmark-btn, .copy-btn, .arabic-only-meta, .meaning-modal-backdrop { display: none !important; }
      body { background: #ffffff !important; color: #000000 !important; }
      .main { padding: 0; }
      .book-page { box-shadow: none; border: none; background: #ffffff !important; max-width: 100%; padding: 0; }
      .surah-kicker, .surah-title, .surah-meta, .running-head, .verse-num, .verse-text, .rev-icon, .ayah-arabic, .bismillah-line { color: #000000 !important; }
      .surah-chapter { display: block !important; page-break-after: always; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand-group">
      <button id="toggleSidebar" type="button">সূচিপত্র</button>
      <div class="brand" id="goIndex">মুখতাসার বাংলা কুরআন</div>
    </div>
    <button id="mobileMenuBtn" class="mobile-menu-btn" type="button">☰ মেনু</button>
    <div class="controls" id="controlsPanel">
      <button id="openBookmarksBtn" type="button">★ সংরক্ষিত (০)</button>
      <button id="toggleArabic" type="button" class="active">আরবি ✓</button>
      <button id="toggleBengali" type="button" class="active">বাংলা ✓</button>
      <button id="arFontMinus" type="button" title="আরবি ছোট করুন">ع-</button>
      <button id="arFontPlus" type="button" title="আরবি বড় করুন">ع+</button>
      <button id="fontMinus" type="button" title="বাংলা ছোট করুন">অ-</button>
      <button id="fontPlus" type="button" title="বাংলা বড় করুন">অ+</button>
      <button id="modeBook" type="button" class="active">বই ধারা</button>
      <button id="modeVerse" type="button">আয়াত তালিকা</button>
      <button id="modeAll" type="button">সব সূরা</button>
      <button id="themePaper" type="button" class="active">কাগজ</button>
      <button id="themeWhite" type="button">সাদা</button>
      <button id="themeDark" type="button">রাত</button>
    </div>
  </header>

  <div class="layout">
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-tabs">
        <button id="tabSurahs" type="button" class="sidebar-tab active">সূরাসমূহ (১১৪)</button>
        <button id="tabBookmarks" type="button" class="sidebar-tab">সংরক্ষিত (০)</button>
      </div>
      <div class="search-wrap" id="searchWrap">
        <input id="surahSearch" class="search-input" type="search" placeholder="সূরা খুঁজুন..." />
      </div>
      <div class="surah-list" id="surahList">
        ${sidebarItemsHtml}
      </div>
      <div class="bookmark-list is-hidden" id="bookmarkList"></div>
    </aside>

    <main class="main">
      <article class="book-page" id="bookPage">
        <section id="indexSection" class="is-hidden">
          <div class="surah-plate">
            <div class="surah-kicker">আল-মুখতাসার ফি তাফসীরিল কুরআনিল কারীম</div>
            <h1 class="surah-title">মুখতাসার বাংলা কুরআন</h1>
            <div class="surah-meta">১১৪টি সূরা</div>
          </div>
          <div class="index-toolbar">
            <div class="index-filter-tabs" role="tablist">
              <button type="button" class="index-filter-btn active" data-index-filter="all">সব সূরা (১১৪)</button>
              <button type="button" class="index-filter-btn" data-index-filter="মাক্কী">${revelationIconSvg('মাক্কী')}<span>মাক্কী</span></button>
              <button type="button" class="index-filter-btn" data-index-filter="মাদানী">${revelationIconSvg('মাদানী')}<span>মাদানী</span></button>
            </div>
            <div class="index-search-box">
              <svg class="index-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              <input id="indexSearchInput" class="index-search-input" type="search" placeholder="সূরার নাম বা নম্বর খুঁজুন..." />
            </div>
          </div>
          <div class="index-grid">
            ${indexCardsHtml}
          </div>
          <div id="indexEmptyMsg" class="index-empty is-hidden">কোনো সূরা পাওয়া যায়নি।</div>
        </section>

        <div id="bothHiddenNotice" class="both-hidden-notice is-hidden">
          <div style="font-weight:700;font-size:16px;">আরবি ও বাংলা দুটি প্রদর্শনই বর্তমানে বন্ধ রাখা হয়েছে।</div>
          <div style="font-size:13px;color:var(--muted);margin-top:6px;">পড়া চালিয়ে যেতে নিচ থেকে অথবা উপরের মেনু থেকে যেকোনো একটি বা উভয় ভাষা চালু করুন।</div>
          <div class="both-hidden-actions">
            <button id="restoreArabicBtn" type="button" class="active">আরবি দেখান</button>
            <button id="restoreBengaliBtn" type="button">বাংলা দেখান</button>
          </div>
        </div>

        <div id="chaptersWrap">
          ${surahSectionsHtml}
        </div>
      </article>
    </main>
  </div>

  <div id="meaningModal" class="meaning-modal-backdrop is-hidden" role="dialog" aria-modal="true" aria-labelledby="meaningModalTitle">
    <div class="meaning-modal-card">
      <div class="meaning-modal-head">
        <div class="meaning-modal-head-text">
          <h2 id="meaningModalTitle" class="meaning-modal-title"></h2>
          <div class="meaning-modal-sub">বাংলা অনুবাদ ও তাফসীর</div>
        </div>
        <button type="button" id="meaningCloseX" class="meaning-close-x" aria-label="বন্ধ করুন">✕</button>
      </div>
      <div class="meaning-modal-body">
        <span id="meaningAyahNum" class="meaning-ayah-num"></span>
        <span id="meaningAyahText"></span>
      </div>
      <div class="meaning-modal-foot">
        <div class="meaning-foot-left">
          <button type="button" id="meaningBookmarkBtn" class="meaning-sec-btn">☆ সংরক্ষণ করুন</button>
          <button type="button" id="meaningCopyBtn" class="meaning-sec-btn">কপি করুন</button>
        </div>
        <button type="button" id="meaningCloseBtn" class="meaning-primary-btn">বন্ধ করুন</button>
      </div>
    </div>
  </div>

  <script>${inlineScript}</script>
</body>
</html>`;
}

let cachedNastaleeqDataUrl: string | null = null;

async function getNastaleeqFontDataUrl(): Promise<string | undefined> {
  if (cachedNastaleeqDataUrl) return cachedNastaleeqDataUrl;
  try {
    const res = await fetch('/fonts/KFGQPCNastaleeq-Regular.ttf?v=3');
    if (!res.ok) return undefined;
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    cachedNastaleeqDataUrl = `data:font/ttf;base64,${btoa(binary)}`;
    return cachedNastaleeqDataUrl;
  } catch {
    return undefined;
  }
}

export async function downloadStandaloneBookHtml(
  surahs: MergedSurah[],
  options: Omit<StandaloneHtmlOptions, 'nastaleeqFontDataUrl'> = {}
): Promise<void> {
  const nastaleeqFontDataUrl = await getNastaleeqFontDataUrl();
  const html = buildStandaloneBookHtml(surahs, {
    ...options,
    nastaleeqFontDataUrl,
  });
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Mukhtasar-Bangla-Quran.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

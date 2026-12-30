(function () {
  'use strict';

  const { FACTIONS, DEFAULT_HEROES, INITIAL_MEMO_TEXT } = window.STZB_DATA;
  const { formatTodayCN, parseLine, parseBatch, computeStats, isSpecialRecord, predictNextPity } =
    window.STZB_PARSER;

  const STORAGE_KEY = 'stzb_gacha_state_v1';
  const DEFAULT_YEAR = 2026;

  // ==================== 工具函数 ====================
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function factionMeta(id) {
    return FACTIONS.find((f) => f.id === id) || { id: '', name: '未知', color: '#8896ab' };
  }

  function pityLabel(pity) {
    if (pity === 'big') return '大保底';
    if (pity === 'small') return '小保底';
    return '待判定';
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr) return '早期记录';
    const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return dateStr;
    return `${m[1]}-${m[2]}-${m[3]}`;
  }

  function isSpecialPack(rec) {
    return isSpecialRecord(rec);
  }

  function buildInitialRecords(heroes) {
    const parsed = parseBatch(INITIAL_MEMO_TEXT, heroes, { defaultYear: DEFAULT_YEAR });
    return parsed
      .filter((it) => it.status === 'matched' && it.hero)
      .map((it, idx) => ({
        id: `init_${idx + 1}`,
        seq: idx + 1,
        date: it.date || '',
        pack: it.pack || '名将/常规',
        heroId: it.hero.id,
        note: it.note || '',
        conflictWarning: it.conflictWarning || '',
        declaredPity: it.declaredPity || null,
        createdAt: 1700000000000 + idx,
      }));
  }

  // ==================== 状态管理 ====================
  let state = loadState();
  let currentTab = 'records';
  let recordFilter = 'all';
  let recordSearch = '';
  let galleryFaction = 'all';
  let galleryOwnFilter = 'all';
  let gallerySearch = '';
  let poolSearch = '';

  // 实时预览与消歧选择（index -> heroId）
  let previewItems = [];
  let previewSelections = new Map();

  // 批量导入预览（index -> heroId）
  let batchItems = [];
  let batchSelections = new Map();

  // Undo 回调与 toast 定时器
  let toastTimer = null;
  let undoAction = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.heroes) && Array.isArray(parsed.records)) {
          return {
            version: 1,
            heroes: parsed.heroes,
            records: parsed.records,
            nextSeq: parsed.nextSeq || parsed.records.length + 1,
          };
        }
      }
    } catch (_) {
      // 忽略损坏的本地缓存，自动初始化
    }
    const heroes = clone(DEFAULT_HEROES);
    const records = buildInitialRecords(heroes);
    const initial = { version: 1, heroes, records, nextSeq: records.length + 1 };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    } catch (_) {}
    return initial;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      showToast('本地存储空间不足，请及时导出 JSON 备份');
    }
  }

  function heroById(id) {
    return state.heroes.find((h) => h.id === id) || null;
  }

  // ==================== DOM 引用 ====================
  const el = {
    poolSummaryText: document.getElementById('poolSummaryText'),
    quickInput: document.getElementById('quickInput'),
    quickDate: document.getElementById('quickDate'),
    quickPack: document.getElementById('quickPack'),
    quickNote: document.getElementById('quickNote'),
    btnSubmitQuick: document.getElementById('btnSubmitQuick'),
    btnToggleMeta: document.getElementById('btnToggleMeta'),
    composerExtras: document.getElementById('composerExtras'),
    btnVoice: document.getElementById('btnVoice'),
    livePreview: document.getElementById('livePreview'),

    predictCard: document.getElementById('predictCard'),
    predictResult: document.getElementById('predictResult'),
    predictCycle: document.getElementById('predictCycle'),
    predictRecent: document.getElementById('predictRecent'),
    predictNote: document.getElementById('predictNote'),

    kpiTotal: document.getElementById('kpiTotal'),
    kpiTotalSub: document.getElementById('kpiTotalSub'),
    kpiBig: document.getElementById('kpiBig'),
    kpiBigRate: document.getElementById('kpiBigRate'),
    kpiSmall: document.getElementById('kpiSmall'),
    kpiSmallRate: document.getElementById('kpiSmallRate'),
    kpiOwned: document.getElementById('kpiOwned'),
    kpiPoolTotal: document.getElementById('kpiPoolTotal'),
    kpiOwnedBar: document.getElementById('kpiOwnedBar'),

    legendBigPct: document.getElementById('legendBigPct'),
    legendSmallPct: document.getElementById('legendSmallPct'),
    ratioBigBar: document.getElementById('ratioBigBar'),
    ratioSmallBar: document.getElementById('ratioSmallBar'),
    factionGrid: document.getElementById('factionGrid'),

    filterChips: document.getElementById('filterChips'),
    historySearch: document.getElementById('historySearch'),
    filteredCountBadge: document.getElementById('filteredCountBadge'),
    recordsList: document.getElementById('recordsList'),

    galleryFactionChips: document.getElementById('galleryFactionChips'),
    galleryOwnFilter: document.getElementById('galleryOwnFilter'),
    gallerySearch: document.getElementById('gallerySearch'),
    galleryContainer: document.getElementById('galleryContainer'),

    batchYear: document.getElementById('batchYear'),
    batchTextarea: document.getElementById('batchTextarea'),
    btnFillInitialMemo: document.getElementById('btnFillInitialMemo'),
    btnBatchParse: document.getElementById('btnBatchParse'),
    btnBatchAppend: document.getElementById('btnBatchAppend'),
    btnBatchReplace: document.getElementById('btnBatchReplace'),
    batchPreviewArea: document.getElementById('batchPreviewArea'),

    btnOpenPool: document.getElementById('btnOpenPool'),
    btnOpenIO: document.getElementById('btnOpenIO'),

    editModal: document.getElementById('editModal'),
    editForm: document.getElementById('editForm'),
    editRecId: document.getElementById('editRecId'),
    editHeroId: document.getElementById('editHeroId'),
    editDate: document.getElementById('editDate'),
    editPack: document.getElementById('editPack'),
    editNote: document.getElementById('editNote'),
    editWarningBox: document.getElementById('editWarningBox'),
    btnDeleteInModal: document.getElementById('btnDeleteInModal'),

    poolModal: document.getElementById('poolModal'),
    addHeroForm: document.getElementById('addHeroForm'),
    newHeroName: document.getElementById('newHeroName'),
    newHeroFaction: document.getElementById('newHeroFaction'),
    newHeroPity: document.getElementById('newHeroPity'),
    newHeroAliases: document.getElementById('newHeroAliases'),
    poolSearch: document.getElementById('poolSearch'),
    btnResetPool: document.getElementById('btnResetPool'),
    poolTableWrap: document.getElementById('poolTableWrap'),

    ioModal: document.getElementById('ioModal'),
    btnExportCSV: document.getElementById('btnExportCSV'),
    btnExportJSON: document.getElementById('btnExportJSON'),
    importJsonFile: document.getElementById('importJsonFile'),
    btnCopyMarkdown: document.getElementById('btnCopyMarkdown'),
    btnClearRecords: document.getElementById('btnClearRecords'),
    btnResetAllData: document.getElementById('btnResetAllData'),

    confirmModal: document.getElementById('confirmModal'),
    confirmModalTitle: document.getElementById('confirmModalTitle'),
    confirmModalMessage: document.getElementById('confirmModalMessage'),
    btnConfirmCancel: document.getElementById('btnConfirmCancel'),
    btnConfirmOk: document.getElementById('btnConfirmOk'),

    toast: document.getElementById('toast'),
    toastText: document.getElementById('toastText'),
    toastUndoBtn: document.getElementById('toastUndoBtn'),
  };

  // ==================== Toast ====================
  function showToast(message, onUndo) {
    if (toastTimer) clearTimeout(toastTimer);
    undoAction = typeof onUndo === 'function' ? onUndo : null;
    el.toastText.textContent = message;
    el.toastUndoBtn.classList.toggle('hidden', !undoAction);
    el.toast.classList.remove('hidden');
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
      undoAction = null;
    }, onUndo ? 4500 : 2800);
  }

  el.toastUndoBtn.addEventListener('click', () => {
    if (undoAction) {
      const fn = undoAction;
      undoAction = null;
      el.toast.classList.add('hidden');
      fn();
    }
  });

  // ==================== Tab 切换 ====================
  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `view-${tab}`);
    });
    if (tab === 'gallery') renderGallery();
  }

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ==================== 实时输入解析预览 ====================
  function refreshLivePreview() {
    const text = el.quickInput.value.trim();
    if (!text) {
      previewItems = [];
      previewSelections.clear();
      el.livePreview.classList.add('hidden');
      el.livePreview.innerHTML = '';
      return;
    }

    const defaultDate = el.quickDate.value || formatTodayCN();
    previewItems = parseLine(text, state.heroes, {
      defaultDate,
      defaultYear: Number(el.batchYear.value) || DEFAULT_YEAR,
    });

    // 清理过期的手动消歧选择
    for (const k of Array.from(previewSelections.keys())) {
      if (k >= previewItems.length || previewItems[k].status !== 'ambiguous') {
        previewSelections.delete(k);
      }
    }

    if (!previewItems.length) {
      el.livePreview.classList.add('hidden');
      return;
    }

    const overridePack = el.quickPack.value.trim();
    const overrideNote = el.quickNote.value.trim();

    const rowsHtml = previewItems
      .map((item, idx) => {
        if (item.status === 'matched' && item.hero) {
          const fm = factionMeta(item.hero.faction);
          const packText = overridePack || item.pack;
          const noteText = [item.note, overrideNote].filter(Boolean).join(' · ');
          const warnHtml = item.conflictWarning
            ? `<div class="preview-item-warn">⚠ ${escapeHtml(item.conflictWarning)}</div>`
            : '';
          return `
            <div class="preview-item">
              <span class="pity-badge pity-${item.hero.pity}">${pityLabel(item.hero.pity)}</span>
              <strong>${escapeHtml(item.hero.name)}</strong>
              <span class="faction-tag"><i class="faction-dot" style="background:${fm.color}"></i>${escapeHtml(fm.name)}</span>
              <span class="meta-pill">${escapeHtml(packText)}</span>
              ${noteText ? `<span class="meta-pill">${escapeHtml(noteText)}</span>` : ''}
            </div>
            ${warnHtml}
          `;
        }

        if (item.status === 'ambiguous') {
          const chosenId = previewSelections.get(idx);
          const candBtns = item.candidates
            .map((c) => {
              const fm = factionMeta(c.faction);
              const selected = chosenId === c.id ? 'selected' : '';
              return `<button type="button" class="preview-cand-btn ${selected}" data-pidx="${idx}" data-cid="${escapeHtml(c.id)}">
                <i class="faction-dot" style="background:${fm.color}"></i>${escapeHtml(fm.name)}·${escapeHtml(c.name)}（${pityLabel(c.pity)}）
              </button>`;
            })
            .join('');
          return `
            <div class="preview-item">
              <span class="pity-badge pity-warn">同名待选</span>
              <span>「${escapeHtml(item.rawToken)}」请选择阵营版本：</span>
              ${candBtns}
            </div>
          `;
        }

        return `
          <div class="preview-item">
            <span class="pity-badge pity-unknown">未收录</span>
            <span>「${escapeHtml(item.rawToken)}」不在当前图鉴中</span>
            <button type="button" class="preview-cand-btn" data-add-hero="${escapeHtml(item.rawToken)}">+ 加入卡池</button>
          </div>
        `;
      })
      .join('');

    el.livePreview.innerHTML = rowsHtml;
    el.livePreview.classList.remove('hidden');
  }

  el.livePreview.addEventListener('click', (e) => {
    const candBtn = e.target.closest('[data-pidx][data-cid]');
    if (candBtn) {
      previewSelections.set(Number(candBtn.dataset.pidx), candBtn.dataset.cid);
      refreshLivePreview();
      return;
    }
    const addBtn = e.target.closest('[data-add-hero]');
    if (addBtn) {
      openPoolModal(addBtn.dataset.addHero);
    }
  });

  function submitQuickEntry() {
    const text = el.quickInput.value.trim();
    if (!text) {
      el.quickInput.focus();
      showToast('请输入抽到的武将名称');
      return;
    }
    refreshLivePreview();
    if (!previewItems.length) {
      showToast('未能识别到有效武将，请检查输入');
      return;
    }

    const unresolvedAmbiguous = previewItems.filter(
      (it, idx) => it.status === 'ambiguous' && !previewSelections.get(idx)
    );
    if (unresolvedAmbiguous.length > 0) {
      showToast(`「${unresolvedAmbiguous[0].rawToken}」存在多个阵营版本，请先在预览区点击选择`);
      return;
    }

    const unknownItems = previewItems.filter((it) => it.status === 'unknown');
    if (unknownItems.length > 0 && unknownItems.length === previewItems.length) {
      showToast(`「${unknownItems[0].rawToken}」未在图鉴中收录，可点击「+ 加入卡池」`);
      return;
    }

    const overridePack = el.quickPack.value.trim();
    const overrideNote = el.quickNote.value.trim();
    const added = [];
    const skippedUnknown = [];

    previewItems.forEach((it, idx) => {
      let hero = it.hero;
      if (it.status === 'ambiguous') {
        hero = heroById(previewSelections.get(idx));
      }
      if (!hero) {
        if (it.status === 'unknown') skippedUnknown.push(it.rawToken);
        return;
      }
      const rec = {
        id: uid('rec'),
        seq: state.nextSeq++,
        date: it.date || el.quickDate.value || formatTodayCN(),
        pack: overridePack || it.pack || '名将/常规',
        heroId: hero.id,
        note: [it.note, overrideNote].filter(Boolean).join(' · '),
        conflictWarning: it.conflictWarning || '',
        declaredPity: it.declaredPity || null,
        createdAt: Date.now(),
      };
      state.records.push(rec);
      added.push({ rec, hero });
    });

    if (!added.length) {
      showToast('没有可录入的已识别武将');
      return;
    }

    saveState();
    el.quickInput.value = '';
    el.quickNote.value = '';
    previewItems = [];
    previewSelections.clear();
    el.livePreview.classList.add('hidden');
    el.livePreview.innerHTML = '';

    renderAll();

    const addedIds = new Set(added.map((a) => a.rec.id));
    let summary = '';
    if (added.length === 1) {
      const h = added[0].hero;
      summary = `已录入「${h.name}」→ ${pityLabel(h.pity)}（${factionMeta(h.faction).name}）`;
    } else {
      const bigC = added.filter((a) => a.hero.pity === 'big').length;
      const smallC = added.length - bigC;
      summary = `已录入 ${added.length} 条记录（大保底 ${bigC} / 小保底 ${smallC}）`;
    }
    if (skippedUnknown.length) {
      summary += `，跳过未收录：${skippedUnknown.join('、')}`;
    }

    showToast(summary, () => {
      state.records = state.records.filter((r) => !addedIds.has(r.id));
      saveState();
      renderAll();
      showToast('已撤销本次录入');
    });
  }

  el.quickInput.addEventListener('input', refreshLivePreview);
  el.quickDate.addEventListener('change', refreshLivePreview);
  el.quickPack.addEventListener('change', refreshLivePreview);
  el.quickNote.addEventListener('input', refreshLivePreview);
  el.quickInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitQuickEntry();
    }
  });
  el.btnSubmitQuick.addEventListener('click', submitQuickEntry);

  if (el.btnToggleMeta && el.composerExtras) {
    el.btnToggleMeta.addEventListener('click', () => {
      const open = el.composerExtras.classList.toggle('is-open');
      el.btnToggleMeta.setAttribute('aria-expanded', String(open));
      el.btnToggleMeta.textContent = open ? '收起' : '选项';
    });
  }

  document.querySelectorAll('.hint-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      el.quickInput.value = chip.dataset.sample || '';
      refreshLivePreview();
      el.quickInput.focus();
    });
  });

  // 语音输入（可选浏览器能力）
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let activeRecognition = null;
  el.btnVoice.addEventListener('click', () => {
    if (!SpeechRec) {
      showToast('当前浏览器不支持原生语音识别，可直接使用手机/电脑输入法语音');
      return;
    }
    if (activeRecognition) {
      activeRecognition.stop();
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'zh-CN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    activeRecognition = rec;
    el.btnVoice.classList.add('recording');
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        el.quickInput.value = transcript.replace(/[。！!，,]+$/g, '');
        refreshLivePreview();
      }
    };
    rec.onerror = () => {
      showToast('语音识别失败，请检查麦克风权限');
    };
    rec.onend = () => {
      activeRecognition = null;
      el.btnVoice.classList.remove('recording');
    };
    try {
      rec.start();
    } catch (_) {
      activeRecognition = null;
      el.btnVoice.classList.remove('recording');
    }
  });

  // ==================== 下一次抽卡预测（两小保底一大保底，仅计常规卡池） ====================
  function renderPrediction() {
    const p = predictNextPity(state.records, state.heroes, { excludeSpecial: true });
    const isBig = p.predicted === 'big';

    el.predictCard.classList.toggle('is-big', isBig);
    el.predictCard.classList.toggle('is-small', !isBig);

    const badgeText = isBig ? '大保底' : '小保底';
    const subText = isBig
      ? `连小 ${p.streakSmall} 次`
      : `连小 ${p.streakSmall} / 2`;
    el.predictResult.innerHTML = `
      <span class="predict-badge pity-${p.predicted}">${badgeText}</span>
      <span class="predict-sub">${escapeHtml(subText)}</span>
    `;

    // 周期 3 格进度：小 → 小 → 大
    const s1Cls = p.streakSmall >= 1 ? 'done' : 'next';
    const s2Cls = p.streakSmall >= 2 ? 'done' : p.streakSmall === 1 ? 'next' : '';
    const bigCls = p.streakSmall >= 2 ? 'big-next' : 'big-target';
    el.predictCycle.innerHTML = `
      <span class="cycle-step ${s1Cls}">小</span>
      <span class="cycle-arrow">→</span>
      <span class="cycle-step ${s2Cls}">小</span>
      <span class="cycle-arrow">→</span>
      <span class="cycle-step ${bigCls}">大</span>
    `;

    // 仅简洁展示前两次抽到的人物（最新在前：上1次 / 上2次）
    const lastTwo = p.recent.slice(-2).reverse();
    if (lastTwo.length > 0) {
      el.predictRecent.innerHTML = lastTwo
        .map(
          (it, idx) => `
            <div class="last2-row" title="${escapeHtml(it.date || '早期记录')} · ${escapeHtml(it.pack)}">
              <span class="last2-label">上${idx + 1}次</span>
              <span class="last2-name">${escapeHtml(it.name || '未知')}</span>
              <span class="last2-pill ${it.pity}">${it.pity === 'big' ? '大' : '小'}</span>
            </div>
          `
        )
        .join('');
    } else {
      el.predictRecent.innerHTML = `<div class="last2-empty">暂无常规记录</div>`;
    }

    if (p.streakHasConflict) {
      el.predictNote.textContent = '⚠ 含备注冲突记录';
      el.predictNote.classList.remove('hidden');
    } else {
      el.predictNote.textContent = '';
      el.predictNote.classList.add('hidden');
    }
  }

  // ==================== 统计与看板渲染 ====================
  function renderStats() {
    const stats = computeStats(state.records, state.heroes);
    const poolTotal = state.heroes.length;
    const poolSmall = state.heroes.filter((h) => h.pity === 'small').length;
    const poolBig = poolTotal - poolSmall;

    el.poolSummaryText.textContent = `内置 ${poolTotal} 位图鉴（大 ${poolBig} / 小 ${poolSmall}）· 自动判定大小保底`;
    el.kpiTotal.textContent = String(stats.total);
    const warnCount = state.records.filter((r) => Boolean(r.conflictWarning)).length;
    el.kpiTotalSub.textContent = warnCount > 0 ? `${warnCount} 条冲突提醒` : '全部一致';

    el.kpiBig.textContent = String(stats.big);
    el.kpiBigRate.textContent = `占比 ${stats.bigRate.toFixed(1)}%`;

    el.kpiSmall.textContent = String(stats.small);
    el.kpiSmallRate.textContent = `占比 ${stats.smallRate.toFixed(1)}%`;

    el.kpiOwned.textContent = String(stats.uniqueOwned);
    el.kpiPoolTotal.textContent = ` / ${poolTotal}`;
    const ownedPct = poolTotal > 0 ? (stats.uniqueOwned / poolTotal) * 100 : 0;
    el.kpiOwnedBar.style.width = `${ownedPct.toFixed(1)}%`;

    el.legendBigPct.textContent = `${stats.bigRate.toFixed(1)}%`;
    el.legendSmallPct.textContent = `${stats.smallRate.toFixed(1)}%`;
    el.ratioBigBar.style.width = `${stats.bigRate.toFixed(2)}%`;
    el.ratioSmallBar.style.width = `${stats.smallRate.toFixed(2)}%`;

    el.factionGrid.innerHTML = FACTIONS.map((f) => {
      const s = stats.byFaction[f.id] || { total: 0, big: 0, small: 0 };
      const bPct = s.total > 0 ? (s.big / s.total) * 100 : 0;
      const smPct = s.total > 0 ? (s.small / s.total) * 100 : 0;
      return `
        <div class="faction-stat">
          <div class="faction-stat-top">
            <span class="faction-stat-name"><i class="faction-dot" style="background:${f.color}"></i>${escapeHtml(f.name)}</span>
            <span class="faction-stat-total">${s.total}</span>
          </div>
          <div class="faction-stat-detail">
            <span>大保底 ${s.big}</span>
            <span>小保底 ${s.small}</span>
          </div>
          <div class="faction-stat-bar">
            <div class="ratio-seg ratio-seg-big" style="width:${bPct.toFixed(1)}%"></div>
            <div class="ratio-seg ratio-seg-small" style="width:${smPct.toFixed(1)}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // ==================== 历史流水渲染 ====================
  function sortedRecords() {
    return [...state.records].sort((a, b) => {
      const da = a.date || '';
      const db = b.date || '';
      if (da && !db) return -1;
      if (!da && db) return 1;
      if (da !== db) return db.localeCompare(da);
      return (b.seq || 0) - (a.seq || 0);
    });
  }

  function renderRecordsList() {
    const q = recordSearch.trim().toLowerCase();
    const list = sortedRecords().filter((rec) => {
      const h = heroById(rec.heroId);
      const pity = h ? h.pity : 'unknown';
      const faction = h ? h.faction : '';

      if (recordFilter === 'big' && pity !== 'big') return false;
      if (recordFilter === 'small' && pity !== 'small') return false;
      if (['qun', 'shu', 'wei', 'wu'].includes(recordFilter) && faction !== recordFilter) return false;
      if (recordFilter === 'special' && !isSpecialPack(rec)) return false;
      if (recordFilter === 'warning' && !rec.conflictWarning) return false;

      if (q) {
        const hay = [
          h ? h.name : '',
          h ? factionMeta(h.faction).name : '',
          h && Array.isArray(h.aliases) ? h.aliases.join(' ') : '',
          rec.date || '',
          rec.pack || '',
          rec.note || '',
          pityLabel(pity),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    el.filteredCountBadge.textContent = String(list.length);

    if (!list.length) {
      el.recordsList.innerHTML = `<div class="empty-state">没有匹配的抽卡记录，换个筛选词或直接录入一条试试。</div>`;
      return;
    }

    el.recordsList.innerHTML = list
      .map((rec) => {
        const h = heroById(rec.heroId);
        const heroName = h ? h.name : '已删除武将';
        const pity = h ? h.pity : 'unknown';
        const fm = h ? factionMeta(h.faction) : factionMeta('');
        const hasWarn = Boolean(rec.conflictWarning);
        const isSpec = isSpecialPack(rec);
        const shortDate = rec.date && rec.date.length >= 10 ? rec.date.slice(5) : '早期';
        return `
          <div class="record-row ${hasWarn ? 'has-warning' : ''}" data-rec-id="${escapeHtml(rec.id)}">
            <div class="rec-date">${escapeHtml(formatDisplayDate(rec.date))}</div>
            <div class="rec-main">
              <div class="rec-title-line">
                <span class="rec-hero-name">${escapeHtml(heroName)}</span>
                <span class="rec-short-date mob-only">${escapeHtml(shortDate)}</span>
                <span class="faction-tag"><i class="faction-dot" style="background:${fm.color}"></i>${escapeHtml(fm.name)}</span>
                <span class="meta-pill">${escapeHtml(rec.pack || '名将/常规')}</span>
                ${rec.note ? `<span class="meta-pill">${escapeHtml(rec.note)}</span>` : ''}
                ${isSpec ? `<span class="meta-pill meta-pill-spec" title="不计入两小一大保底规则">不计保底</span>` : ''}
              </div>
              ${hasWarn ? `<div class="rec-warning-line">⚠ ${escapeHtml(rec.conflictWarning)}</div>` : ''}
            </div>
            <div>
              <span class="pity-badge pity-${pity}">${pityLabel(pity)}</span>
            </div>
            <div class="rec-actions">
              <button class="icon-btn" type="button" data-action="edit" data-id="${escapeHtml(rec.id)}" title="编辑" aria-label="编辑">✎</button>
              <button class="icon-btn" type="button" data-action="delete" data-id="${escapeHtml(rec.id)}" title="删除" aria-label="删除">🗑</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  el.filterChips.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-filter]');
    if (!chip) return;
    recordFilter = chip.dataset.filter;
    el.filterChips.querySelectorAll('.filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
    renderRecordsList();
  });

  el.historySearch.addEventListener('input', () => {
    recordSearch = el.historySearch.value;
    renderRecordsList();
  });

  el.recordsList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action][data-id]');
    if (btn) {
      const id = btn.dataset.id;
      if (btn.dataset.action === 'edit') {
        openEditModal(id);
      } else if (btn.dataset.action === 'delete') {
        deleteRecordWithUndo(id);
      }
      return;
    }
    // 手机端直接点整行打开编辑（弹窗内可删除）
    if (window.matchMedia('(max-width: 680px)').matches) {
      const row = e.target.closest('.record-row[data-rec-id]');
      if (row) openEditModal(row.dataset.recId);
    }
  });

  function deleteRecordWithUndo(id) {
    const idx = state.records.findIndex((r) => r.id === id);
    if (idx === -1) return;
    const [removed] = state.records.splice(idx, 1);
    const h = heroById(removed.heroId);
    saveState();
    renderAll();
    showToast(`已删除「${h ? h.name : '记录'}」`, () => {
      state.records.splice(Math.min(idx, state.records.length), 0, removed);
      saveState();
      renderAll();
      showToast('已恢复该条记录');
    });
  }

  // ==================== 四阵营图鉴视图 ====================
  function renderGallery() {
    const stats = computeStats(state.records, state.heroes);
    const q = gallerySearch.trim().toLowerCase();

    const targetFactions = galleryFaction === 'all' ? FACTIONS : FACTIONS.filter((f) => f.id === galleryFaction);
    const html = targetFactions
      .map((f) => {
        const heroesInFaction = state.heroes.filter((h) => h.faction === f.id);
        const matchHero = (h) => {
          const cnt = stats.heroCounts.get(h.id) || 0;
          if (galleryOwnFilter === 'owned' && cnt === 0) return false;
          if (galleryOwnFilter === 'missing' && cnt > 0) return false;
          if (galleryOwnFilter === 'big' && h.pity !== 'big') return false;
          if (galleryOwnFilter === 'small' && h.pity !== 'small') return false;
          if (q) {
            const hay = `${h.name} ${(h.aliases || []).join(' ')}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        };

        const smallAll = heroesInFaction.filter((h) => h.pity === 'small');
        const bigAll = heroesInFaction.filter((h) => h.pity === 'big');
        const ownedInFaction = heroesInFaction.filter((h) => (stats.heroCounts.get(h.id) || 0) > 0).length;

        const smallList = smallAll.filter(matchHero);
        const bigList = bigAll.filter(matchHero);

        if (!smallList.length && !bigList.length) return '';

        const renderTiles = (arr) =>
          arr
            .map((h) => {
              const cnt = stats.heroCounts.get(h.id) || 0;
              const cls = cnt > 0 ? `owned ${h.pity}` : '';
              return `
                <div class="hero-tile ${cls}" title="${escapeHtml(h.name)}（${escapeHtml(f.name)}·${pityLabel(h.pity)}）">
                  <span class="hero-tile-num">${escapeHtml(h.order || '')}</span>
                  <span>${escapeHtml(h.name)}</span>
                </div>
              `;
            })
            .join('');

        return `
          <div class="gallery-faction-card">
            <div class="gf-header">
              <h3 class="gf-title"><i class="faction-dot" style="background:${f.color};width:10px;height:10px;"></i>${escapeHtml(f.name)}</h3>
              <span class="gf-meta">小保底 ${smallAll.length} 位 · 大保底 ${bigAll.length} 位 · 已点亮 ${ownedInFaction}/${heroesInFaction.length}</span>
            </div>
            ${
              smallList.length
                ? `<div class="gf-group-title small"><span>小保底</span><span>${smallList.length} 位</span></div>
                   <div class="gf-grid">${renderTiles(smallList)}</div>`
                : ''
            }
            ${
              bigList.length
                ? `<div class="gf-group-title big"><span>大保底</span><span>${bigList.length} 位</span></div>
                   <div class="gf-grid">${renderTiles(bigList)}</div>`
                : ''
            }
          </div>
        `;
      })
      .join('');

    el.galleryContainer.innerHTML = html || `<div class="card empty-state">没有匹配的图鉴武将。</div>`;
  }

  el.galleryFactionChips.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-gfaction]');
    if (!chip) return;
    galleryFaction = chip.dataset.gfaction;
    el.galleryFactionChips.querySelectorAll('.filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
    renderGallery();
  });

  el.galleryOwnFilter.addEventListener('change', () => {
    galleryOwnFilter = el.galleryOwnFilter.value;
    renderGallery();
  });

  el.gallerySearch.addEventListener('input', () => {
    gallerySearch = el.gallerySearch.value;
    renderGallery();
  });

  // ==================== 批量导入备忘录 ====================
  el.btnFillInitialMemo.addEventListener('click', () => {
    el.batchTextarea.value = INITIAL_MEMO_TEXT;
    runBatchParse();
  });

  function runBatchParse() {
    const text = el.batchTextarea.value.trim();
    if (!text) {
      batchItems = [];
      batchSelections.clear();
      el.batchPreviewArea.classList.add('hidden');
      el.btnBatchAppend.disabled = true;
      el.btnBatchReplace.disabled = true;
      showToast('请先粘贴备忘录内容');
      return;
    }

    batchItems = parseBatch(text, state.heroes, {
      defaultYear: Number(el.batchYear.value) || DEFAULT_YEAR,
    });
    batchSelections.clear();
    renderBatchPreview();
  }

  function renderBatchPreview() {
    if (!batchItems.length) {
      el.batchPreviewArea.classList.add('hidden');
      el.btnBatchAppend.disabled = true;
      el.btnBatchReplace.disabled = true;
      return;
    }

    const matched = batchItems.filter((i, idx) => i.status === 'matched' || batchSelections.get(idx)).length;
    const ambiguous = batchItems.filter((i, idx) => i.status === 'ambiguous' && !batchSelections.get(idx)).length;
    const unknown = batchItems.filter((i) => i.status === 'unknown').length;
    const warns = batchItems.filter((i) => Boolean(i.conflictWarning)).length;

    el.btnBatchAppend.disabled = matched === 0;
    el.btnBatchReplace.disabled = matched === 0;

    const rowsHtml = batchItems
      .map((it, idx) => {
        const chosenId = batchSelections.get(idx);
        const resolved = it.status === 'matched' ? it.hero : chosenId ? heroById(chosenId) : null;
        if (resolved) {
          const fm = factionMeta(resolved.faction);
          return `
            <div class="batch-row ${it.conflictWarning ? 'warn' : ''}">
              <span class="rec-date">${escapeHtml(it.date || '早期记录')}</span>
              <div class="rec-main">
                <div class="rec-title-line">
                  <strong>${escapeHtml(resolved.name)}</strong>
                  <span class="faction-tag"><i class="faction-dot" style="background:${fm.color}"></i>${escapeHtml(fm.name)}</span>
                  <span class="meta-pill">${escapeHtml(it.pack)}</span>
                  ${it.note ? `<span class="meta-pill">${escapeHtml(it.note)}</span>` : ''}
                </div>
                ${it.conflictWarning ? `<div class="rec-warning-line">⚠ ${escapeHtml(it.conflictWarning)}</div>` : ''}
              </div>
              <span class="pity-badge pity-${resolved.pity}">${pityLabel(resolved.pity)}</span>
            </div>
          `;
        }
        if (it.status === 'ambiguous') {
          const opts = it.candidates
            .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(factionMeta(c.faction).name)}·${escapeHtml(c.name)}（${pityLabel(c.pity)}）</option>`)
            .join('');
          return `
            <div class="batch-row warn">
              <span class="rec-date">${escapeHtml(it.date || '早期记录')}</span>
              <div>同名「${escapeHtml(it.rawToken)}」请选择版本：
                <select class="meta-control" data-batch-select="${idx}">
                  <option value="">-- 请选择 --</option>
                  ${opts}
                </select>
              </div>
              <span class="pity-badge pity-warn">待选</span>
            </div>
          `;
        }
        return `
          <div class="batch-row error">
            <span class="rec-date">${escapeHtml(it.date || '早期记录')}</span>
            <div>未收录词条：「${escapeHtml(it.rawToken)}」（导入时将跳过）</div>
            <span class="pity-badge pity-unknown">跳过</span>
          </div>
        `;
      })
      .join('');

    el.batchPreviewArea.innerHTML = `
      <div class="batch-summary">
        <span>共解析 <strong>${batchItems.length}</strong> 条</span>
        <span>可导入 <strong style="color:var(--big-text)">${matched}</strong></span>
        ${ambiguous ? `<span style="color:#ffd38a">待消歧 ${ambiguous}</span>` : ''}
        ${unknown ? `<span style="color:var(--danger)">未收录 ${unknown}</span>` : ''}
        ${warns ? `<span style="color:#ffd38a">备注冲突提醒 ${warns}</span>` : ''}
      </div>
      <div class="batch-table">${rowsHtml}</div>
    `;
    el.batchPreviewArea.classList.remove('hidden');
  }

  el.batchPreviewArea.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-batch-select]');
    if (!sel) return;
    const idx = Number(sel.dataset.batchSelect);
    if (sel.value) batchSelections.set(idx, sel.value);
    else batchSelections.delete(idx);
    renderBatchPreview();
  });

  function commitBatchImport(replaceAll) {
    const recordsToAdd = [];
    batchItems.forEach((it, idx) => {
      const hero = it.status === 'matched' ? it.hero : batchSelections.get(idx) ? heroById(batchSelections.get(idx)) : null;
      if (!hero) return;
      recordsToAdd.push({
        id: uid('rec'),
        seq: idx + 1,
        date: it.date || '',
        pack: it.pack || '名将/常规',
        heroId: hero.id,
        note: it.note || '',
        conflictWarning: it.conflictWarning || '',
        declaredPity: it.declaredPity || null,
        createdAt: Date.now() + idx,
      });
    });

    if (!recordsToAdd.length) {
      showToast('没有可导入的已匹配记录');
      return;
    }

    if (replaceAll) {
      openConfirmDialog({
        title: '覆盖全部记录',
        message: `确定要用这 ${recordsToAdd.length} 条记录覆盖现有的 ${state.records.length} 条记录吗？建议先导出 JSON 备份。`,
        confirmText: '确认覆盖',
        danger: true,
        onConfirm: () => {
          state.records = recordsToAdd;
          state.nextSeq = recordsToAdd.length + 1;
          saveState();
          renderAll();
          switchTab('records');
          showToast(`已覆盖导入 ${recordsToAdd.length} 条记录`);
        },
      });
      return;
    }
    const baseSeq = state.nextSeq;
    recordsToAdd.forEach((r, i) => {
      r.seq = baseSeq + i;
      state.records.push(r);
    });
    state.nextSeq = baseSeq + recordsToAdd.length;

    saveState();
    renderAll();
    switchTab('records');
    showToast(`已追加导入 ${recordsToAdd.length} 条记录`);
  }

  el.btnBatchParse.addEventListener('click', runBatchParse);
  el.btnBatchAppend.addEventListener('click', () => commitBatchImport(false));
  el.btnBatchReplace.addEventListener('click', () => commitBatchImport(true));

  // ==================== 通用确认弹窗 ====================
  let confirmCallback = null;
  function openConfirmDialog({ title, message, confirmText, danger, onConfirm }) {
    el.confirmModalTitle.textContent = title || '请确认';
    el.confirmModalMessage.textContent = message || '';
    el.btnConfirmOk.textContent = confirmText || '确认';
    el.btnConfirmOk.className = danger ? 'btn btn-danger' : 'btn btn-primary';
    confirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
    openModal('confirmModal');
  }

  el.btnConfirmCancel.addEventListener('click', () => {
    confirmCallback = null;
    closeModal('confirmModal');
  });

  el.btnConfirmOk.addEventListener('click', () => {
    const fn = confirmCallback;
    confirmCallback = null;
    closeModal('confirmModal');
    if (fn) fn();
  });

  // ==================== 弹窗管理 ====================
  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }
  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-backdrop').forEach((bd) => {
    bd.addEventListener('click', (e) => {
      if (e.target === bd) bd.classList.add('hidden');
    });
  });

  // 编辑记录弹窗
  function openEditModal(id) {
    const rec = state.records.find((r) => r.id === id);
    if (!rec) return;
    el.editRecId.value = rec.id;

    const optionsHtml = FACTIONS.map((f) => {
      const group = state.heroes
        .filter((h) => h.faction === f.id)
        .map(
          (h) =>
            `<option value="${escapeHtml(h.id)}">${escapeHtml(h.name)}（${pityLabel(h.pity)}）</option>`
        )
        .join('');
      return `<optgroup label="${escapeHtml(f.name)}">${group}</optgroup>`;
    }).join('');
    el.editHeroId.innerHTML = optionsHtml;
    el.editHeroId.value = rec.heroId;
    el.editDate.value = rec.date || '';
    el.editPack.value = rec.pack || '名将/常规';
    el.editNote.value = rec.note || '';

    if (rec.conflictWarning) {
      el.editWarningBox.textContent = `⚠ ${rec.conflictWarning}（保存后如与当前图鉴一致将自动消除提醒）`;
      el.editWarningBox.classList.remove('hidden');
    } else {
      el.editWarningBox.classList.add('hidden');
    }
    openModal('editModal');
  }

  el.editForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = el.editRecId.value;
    const rec = state.records.find((r) => r.id === id);
    if (!rec) return;
    rec.heroId = el.editHeroId.value;
    rec.date = el.editDate.value;
    rec.pack = el.editPack.value.trim() || '名将/常规';
    rec.note = el.editNote.value.trim();

    const h = heroById(rec.heroId);
    if (h && rec.declaredPity && rec.declaredPity !== h.pity) {
      rec.conflictWarning = `原备注写「${pityLabel(rec.declaredPity)}」，但图鉴中「${h.name}」为「${pityLabel(h.pity)}」`;
    } else {
      rec.conflictWarning = '';
      rec.declaredPity = null;
    }

    saveState();
    renderAll();
    closeModal('editModal');
    showToast('已更新该条记录');
  });

  el.btnDeleteInModal.addEventListener('click', () => {
    const id = el.editRecId.value;
    closeModal('editModal');
    deleteRecordWithUndo(id);
  });

  // 卡池管理弹窗
  function openPoolModal(prefillName) {
    if (typeof prefillName === 'string' && prefillName) {
      el.newHeroName.value = prefillName;
    }
    renderPoolTable();
    openModal('poolModal');
  }

  function renderPoolTable() {
    const q = poolSearch.trim().toLowerCase();
    const list = state.heroes.filter((h) => {
      if (!q) return true;
      const hay = `${h.name} ${factionMeta(h.faction).name} ${(h.aliases || []).join(' ')} ${pityLabel(h.pity)}`.toLowerCase();
      return hay.includes(q);
    });

    el.poolTableWrap.innerHTML = list
      .map((h) => {
        const fm = factionMeta(h.faction);
        const isCustom = Boolean(h.custom);
        return `
          <div class="pool-row">
            <div>
              <span class="pool-name">${escapeHtml(h.name)}</span>
              ${h.aliases && h.aliases.length ? `<span class="pool-alias">${escapeHtml(h.aliases.join(' / '))}</span>` : ''}
            </div>
            <span class="faction-tag"><i class="faction-dot" style="background:${fm.color}"></i>${escapeHtml(fm.name)}</span>
            <button type="button" class="btn btn-ghost btn-sm" data-toggle-pity="${escapeHtml(h.id)}">
              ${h.pity === 'big' ? '大保底 → 改小' : '小保底 → 改大'}
            </button>
            ${
              isCustom
                ? `<button type="button" class="icon-btn" data-remove-hero="${escapeHtml(h.id)}" title="删除自定义武将">🗑</button>`
                : `<span></span>`
            }
          </div>
        `;
      })
      .join('');
  }

  el.btnOpenPool.addEventListener('click', () => openPoolModal(''));
  el.poolSearch.addEventListener('input', () => {
    poolSearch = el.poolSearch.value;
    renderPoolTable();
  });

  el.poolTableWrap.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-toggle-pity]');
    if (toggleBtn) {
      const h = heroById(toggleBtn.dataset.togglePity);
      if (!h) return;
      h.pity = h.pity === 'big' ? 'small' : 'big';
      // 同步刷新关联记录的冲突提醒
      state.records.forEach((r) => {
        if (r.heroId === h.id) {
          if (r.declaredPity && r.declaredPity !== h.pity) {
            r.conflictWarning = `原备注写「${pityLabel(r.declaredPity)}」，但图鉴中「${h.name}」为「${pityLabel(h.pity)}」`;
          } else {
            r.conflictWarning = '';
          }
        }
      });
      saveState();
      renderPoolTable();
      renderAll();
      refreshLivePreview();
      showToast(`已将「${h.name}」切换为 ${pityLabel(h.pity)}`);
      return;
    }

    const delBtn = e.target.closest('[data-remove-hero]');
    if (delBtn) {
      const id = delBtn.dataset.removeHero;
      const h = heroById(id);
      if (!h) return;
      state.heroes = state.heroes.filter((x) => x.id !== id);
      saveState();
      renderPoolTable();
      renderAll();
      showToast(`已移除自定义武将「${h.name}」`);
    }
  });

  el.addHeroForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.newHeroName.value.trim();
    if (!name) return;
    const faction = el.newHeroFaction.value;
    const pity = el.newHeroPity.value;
    const aliases = el.newHeroAliases.value
      .split(/[,，、\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const sameCount = state.heroes.filter((h) => h.faction === faction && h.pity === pity).length;
    state.heroes.push({
      id: uid('custom'),
      name,
      faction,
      pity,
      order: sameCount + 1,
      aliases,
      custom: true,
    });
    saveState();
    el.newHeroName.value = '';
    el.newHeroAliases.value = '';
    renderPoolTable();
    renderAll();
    refreshLivePreview();
    showToast(`已添加「${name}」（${factionMeta(faction).name}·${pityLabel(pity)}）`);
  });

  el.btnResetPool.addEventListener('click', () => {
    openConfirmDialog({
      title: '恢复默认图鉴',
      message: '确定恢复默认 132 位武将图鉴吗？（已录抽卡记录会保留）',
      confirmText: '确认恢复',
      danger: false,
      onConfirm: () => {
        state.heroes = clone(DEFAULT_HEROES);
        saveState();
        renderPoolTable();
        renderAll();
        refreshLivePreview();
        showToast('已恢复默认 132 位图鉴');
      },
    });
  });

  // 导入导出弹窗
  el.btnOpenIO.addEventListener('click', () => openModal('ioModal'));

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function csvCell(v) {
    const s = String(v == null ? '' : v);
    if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  el.btnExportCSV.addEventListener('click', () => {
    const header = ['序号', '日期', '武将', '阵营', '保底类型', '卡包', '备注', '冲突提醒'];
    const rows = sortedRecords().map((rec, i) => {
      const h = heroById(rec.heroId);
      return [
        i + 1,
        rec.date || '早期记录',
        h ? h.name : '已删除',
        h ? factionMeta(h.faction).name : '',
        h ? pityLabel(h.pity) : '',
        rec.pack || '名将/常规',
        rec.note || '',
        rec.conflictWarning || '',
      ]
        .map(csvCell)
        .join(',');
    });
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\r\n');
    downloadFile(`率土抽卡记录_${formatTodayCN()}.csv`, csv, 'text/csv;charset=utf-8');
    showToast('已导出 Excel CSV（UTF-8 BOM）');
  });

  el.btnExportJSON.addEventListener('click', () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'stzb-gacha-tracker',
        ...state,
      },
      null,
      2
    );
    downloadFile(`stzb-gacha-backup_${formatTodayCN()}.json`, payload, 'application/json');
    showToast('已导出 JSON 备份文件');
  });

  el.importJsonFile.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!Array.isArray(parsed.heroes) || !Array.isArray(parsed.records)) {
          throw new Error('格式无效');
        }
        state = {
          version: 1,
          heroes: parsed.heroes,
          records: parsed.records,
          nextSeq: parsed.nextSeq || parsed.records.length + 1,
        };
        saveState();
        renderAll();
        closeModal('ioModal');
        showToast(`已成功恢复 ${state.records.length} 条记录`);
      } catch (_) {
        showToast('JSON 备份文件格式无效，导入失败');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  });

  el.btnCopyMarkdown.addEventListener('click', async () => {
    const stats = computeStats(state.records, state.heroes);
    const lines = [
      `# 率土抽卡保底统计（${formatTodayCN()}）`,
      '',
      `- 总抽数：**${stats.total}**`,
      `- 大保底：**${stats.big}**（${stats.bigRate.toFixed(1)}%）`,
      `- 小保底：**${stats.small}**（${stats.smallRate.toFixed(1)}%）`,
      `- 图鉴点亮：**${stats.uniqueOwned} / ${state.heroes.length}**`,
      '',
      '| 日期 | 武将 | 阵营 | 保底 | 卡包 | 备注 |',
      '| --- | --- | --- | --- | --- | --- |',
      ...sortedRecords().map((r) => {
        const h = heroById(r.heroId);
        return `| ${r.date || '早期记录'} | ${h ? h.name : '已删除'} | ${h ? factionMeta(h.faction).name : ''} | ${h ? pityLabel(h.pity) : ''} | ${r.pack || '名将/常规'} | ${r.note || ''} |`;
      }),
    ];
    const md = lines.join('\n');
    try {
      await navigator.clipboard.writeText(md);
      showToast('已复制 Markdown 汇总表到剪贴板');
    } catch (_) {
      downloadFile(`率土抽卡汇总_${formatTodayCN()}.md`, md, 'text/markdown;charset=utf-8');
      showToast('浏览器限制剪贴板，已改为下载 Markdown 文件');
    }
  });

  el.btnClearRecords.addEventListener('click', () => {
    if (!state.records.length) {
      showToast('当前已经是空白记录了');
      return;
    }
    openConfirmDialog({
      title: '初始化为空白账本',
      message: `确定清空全部 ${state.records.length} 条抽卡记录吗？（132 位图鉴会保留，清空后也支持撤销）`,
      confirmText: '确认清空',
      danger: true,
      onConfirm: () => {
        const prevRecords = clone(state.records);
        const prevNextSeq = state.nextSeq;
        state.records = [];
        state.nextSeq = 1;
        saveState();
        renderAll();
        showToast(`已清空 ${prevRecords.length} 条记录，当前为空白账本`, () => {
          state.records = prevRecords;
          state.nextSeq = prevNextSeq;
          saveState();
          renderAll();
          showToast('已撤销清空，记录已恢复');
        });
      },
    });
  });

  el.btnResetAllData.addEventListener('click', () => {
    openConfirmDialog({
      title: '恢复预设初始数据',
      message: '确定清空当前改动并恢复为初始 25 条历史备忘录记录与默认 132 位图鉴吗？',
      confirmText: '确认恢复',
      danger: true,
      onConfirm: () => {
        const heroes = clone(DEFAULT_HEROES);
        const records = buildInitialRecords(heroes);
        state = { version: 1, heroes, records, nextSeq: records.length + 1 };
        saveState();
        renderAll();
        closeModal('ioModal');
        showToast('已恢复初始 25 条备忘录记录');
      },
    });
  });

  // ==================== 总渲染 ====================
  function renderAll() {
    renderPrediction();
    renderStats();
    renderRecordsList();
    if (currentTab === 'gallery') renderGallery();
  }

  // 启动渲染
  renderAll();
})();

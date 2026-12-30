(function (root) {
  'use strict';

  /**
   * 率土抽卡自然语言解析器 & 大小保底判定引擎
   * 兼容浏览器 (<script>) 与 Node.js (require) 双环境。
   */

  function normalizeText(str) {
    return String(str || '')
      .replace(/[\u3000\t]+/g, ' ')
      .replace(/[：]/g, ':')
      .replace(/[（]/g, '(')
      .replace(/[）]/g, ')')
      .replace(/[，、]/g, ',')
      .replace(/【/g, '[')
      .replace(/】/g, ']')
      .trim();
  }

  function formatTodayCN() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function pad2(n) {
    return String(Number(n)).padStart(2, '0');
  }

  /**
   * 从文本行中提取日期，返回 { date: 'YYYY-MM-DD' | '', label: string, rest: string }
   */
  function extractDate(line, defaultYear) {
    const yr = defaultYear || new Date().getFullYear();
    // 2026-12-30 or 2026/12/30 or 2026年12月30日
    let m = line.match(/^(?:(\d{4})[-/年])?(\d{1,2})[-/月](\d{1,2})(?:[日号])?\s*[:,\s]?\s*/);
    if (m) {
      const y = m[1] ? m[1] : String(yr);
      const mo = Number(m[2]);
      const da = Number(m[3]);
      if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
        return {
          date: `${y}-${pad2(mo)}-${pad2(da)}`,
          label: `${mo}月${da}日`,
          rest: line.slice(m[0].length).trim(),
        };
      }
    }
    return { date: '', label: '未填日期', rest: line };
  }

  /**
   * 从文本中提取卡包标签，如 周年庆包 / 征服卡包 / [活动卡包]
   */
  function extractPackTag(text) {
    let pack = '';
    let rest = text;

    // [活动卡包] 等方括号标签
    const bracketRe = /\[([^\]]{1,16})\]/g;
    const brackets = [];
    rest = rest.replace(bracketRe, (_, inner) => {
      const val = inner.trim();
      if (val && !pack) pack = val;
      else if (val) brackets.push(val);
      return ' ';
    });

    // 常见卡包词缀
    const packRe = /(周年庆包|征服卡包|活动卡包|赛季卡包|割据卡包|乱世卡包|名将卡包|天下卡包|限时卡包|EX卡包|ex卡包)/;
    const pm = rest.match(packRe);
    if (pm) {
      if (!pack) pack = pm[1];
      rest = rest.replace(pm[0], ' ');
    }

    return {
      pack: pack || '名将/常规',
      extraNotes: brackets,
      rest: rest.replace(/^[:,\s]+/, '').trim(),
    };
  }

  /**
   * 从文本中提取原备注里的保底声明或杂项词（如 "(大保底)", "金币"）
   */
  function extractNotes(text) {
    let declaredPity = null; // 'big' | 'small' | null
    const notes = [];
    let rest = text;

    rest = rest.replace(/\(([^)]*)\)/g, (_, inner) => {
      const s = inner.trim();
      if (s.includes('大保底')) declaredPity = 'big';
      else if (s.includes('小保底')) declaredPity = 'small';
      if (s) notes.push(s);
      return ' ';
    });

    // 常见非武将修饰词（如 金币）
    rest = rest.replace(/[,;\s]*(金币|免费|半价|五连|单抽|保底|大保底|小保底)[,;\s]*/g, (all, kw) => {
      if (kw === '大保底' && !declaredPity) declaredPity = 'big';
      else if (kw === '小保底' && !declaredPity) declaredPity = 'small';
      notes.push(kw);
      return ' ';
    });

    return { declaredPity, notes, rest: rest.trim() };
  }

  /**
   * 建立按长度降序的精确/别名匹配索引，避免短名误截长名（如「周瑜」抢匹配「XP周瑜」）
   */
  function buildHeroIndex(heroes) {
    const tokenMap = new Map(); // normalizedToken -> Hero[]
    const push = (token, hero) => {
      const key = token.trim().toLowerCase();
      if (!key) return;
      if (!tokenMap.has(key)) tokenMap.set(key, []);
      const list = tokenMap.get(key);
      if (!list.some((h) => h.id === hero.id)) list.push(hero);
    };

    for (const hero of heroes) {
      push(hero.name, hero);
      if (Array.isArray(hero.aliases)) {
        for (const al of hero.aliases) push(al, hero);
      }
    }

    const keys = Array.from(tokenMap.keys()).sort((a, b) => b.length - a.length);
    return { tokenMap, keys };
  }

  /**
   * 解析单行文本中的武将与数量，返回抽卡条目数组
   * 每条含：{ date, dateLabel, pack, rawToken, count, status, hero, candidates, note, conflictWarning }
   * - status: 'matched' | 'ambiguous' | 'unknown'
   */
  function parseLine(rawLine, heroes, options) {
    const opts = options || {};
    const defaultDate = opts.defaultDate || '';
    const defaultYear = opts.defaultYear || new Date().getFullYear();

    const cleaned = normalizeText(rawLine)
      .replace(
        /^(?:我|咱|本人)?\s*(?:今天|昨天|前天|刚才|刚刚才?|刚|又|今天又)?\s*(?:抽到了?|抽中了?|出了?|抽了|歪了|喜提|出货了?|拿到|开出)(?:一?[个张位发])?\s*/,
        ''
      )
      .trim();
    if (!cleaned) return [];

    const dateInfo = extractDate(cleaned, defaultYear);
    const packInfo = extractPackTag(dateInfo.rest);
    const noteInfo = extractNotes(packInfo.rest);

    const date = dateInfo.date || defaultDate;
    const dateLabel = dateInfo.date ? dateInfo.label : defaultDate ? '今天' : '未填日期';
    const noteParts = [...packInfo.extraNotes, ...noteInfo.notes];

    const index = buildHeroIndex(heroes);
    const source = noteInfo.rest.replace(/^[:,\s]+/, '');

    // 先去掉分隔符做流式扫描，同时识别前置数量如 "2个羊沽" / "2只" / "1周仓" / "x2"
    const results = [];
    let i = 0;
    const len = source.length;

    while (i < len) {
      // 跳过分隔符和常见连接词
      const ch = source[i];
      if (/[\s,;。!！?？·+]/.test(ch)) {
        i += 1;
        continue;
      }

      // 识别数量前缀，如 "2个", "2张", "2位", "2", "一张", "一个"
      let count = 1;
      const qtyMatch = source
        .slice(i)
        .match(/^(?:(\d{1,2})\s*(?:个|张|位|发|次|x|X|\*)?|一\s*(?:个|张|位|发|次))\s*/);
      let afterQtyIdx = i;
      if (qtyMatch && qtyMatch[0].length > 0) {
        const afterNum = source.slice(i + qtyMatch[0].length);
        // 避免误吃纯数字或结尾数字
        if (afterNum.length > 0) {
          count = qtyMatch[1] ? Math.max(1, Math.min(20, Number(qtyMatch[1]) || 1)) : 1;
          afterQtyIdx = i + qtyMatch[0].length;
        }
      }

      const sliceLower = source.slice(afterQtyIdx).toLowerCase();
      let matchedKey = null;
      for (const k of index.keys) {
        if (sliceLower.startsWith(k)) {
          matchedKey = k;
          break;
        }
      }

      if (matchedKey) {
        const candidates = index.tokenMap.get(matchedKey) || [];
        const rawToken = source.slice(afterQtyIdx, afterQtyIdx + matchedKey.length);
        let nextIdx = afterQtyIdx + matchedKey.length;

        // 识别后置数量，如 "羊祜x2" / "羊祜*2"
        const postQty = source.slice(nextIdx).match(/^\s*[xX\*×]\s*(\d{1,2})/);
        if (postQty) {
          count = Math.max(1, Math.min(20, Number(postQty[1]) || count));
          nextIdx += postQty[0].length;
        }

        const isUnique = candidates.length === 1;
        const hero = isUnique ? candidates[0] : null;
        let conflictWarning = '';
        if (hero && noteInfo.declaredPity && noteInfo.declaredPity !== hero.pity) {
          const declaredCN = noteInfo.declaredPity === 'big' ? '大保底' : '小保底';
          const actualCN = hero.pity === 'big' ? '大保底' : '小保底';
          conflictWarning = `原备注写「${declaredCN}」，但图鉴中「${hero.name}」为「${actualCN}」`;
        }

        for (let c = 0; c < count; c++) {
          results.push({
            date,
            dateLabel,
            pack: packInfo.pack,
            rawToken,
            status: isUnique ? 'matched' : 'ambiguous',
            hero,
            candidates: isUnique ? [hero] : candidates,
            note: noteParts.join(' · '),
            declaredPity: noteInfo.declaredPity,
            conflictWarning,
          });
        }
        i = nextIdx;
        continue;
      }

      // 未匹配：读取到下一个分隔符或下一个已知武将前缀前
      let endIdx = afterQtyIdx + 1;
      while (endIdx < len && !/[\s,;。!！?？·+]/.test(source[endIdx])) {
        const sub = source.slice(endIdx).toLowerCase();
        if (index.keys.some((k) => sub.startsWith(k))) break;
        endIdx += 1;
      }
      const unknownToken = source.slice(i, endIdx).trim();
      if (
        unknownToken &&
        !/^(我|的|了|抽到|抽中|出了|抽|和|与|及|还有|又|今天|昨天|刚才|刚刚|一个|一张|一位)$/.test(
          unknownToken
        )
      ) {
        results.push({
          date,
          dateLabel,
          pack: packInfo.pack,
          rawToken: unknownToken,
          status: 'unknown',
          hero: null,
          candidates: [],
          note: noteParts.join(' · '),
          declaredPity: noteInfo.declaredPity,
          conflictWarning: '',
        });
      }
      i = endIdx;
    }

    return results;
  }

  /**
   * 批量解析多行备忘录文本
   */
  function parseBatch(multiLineText, heroes, options) {
    const lines = String(multiLineText || '').split(/\r?\n/);
    const all = [];
    for (const ln of lines) {
      const trimmed = ln.trim();
      if (!trimmed) continue;
      const items = parseLine(trimmed, heroes, options);
      for (const it of items) all.push(it);
    }
    return all;
  }

  /**
   * 计算抽卡统计看板数据
   */
  function computeStats(records, heroes) {
    const heroMap = new Map();
    for (const h of heroes) heroMap.set(h.id, h);

    const byFaction = {
      qun: { total: 0, big: 0, small: 0 },
      shu: { total: 0, big: 0, small: 0 },
      wei: { total: 0, big: 0, small: 0 },
      wu: { total: 0, big: 0, small: 0 },
    };
    const heroCounts = new Map();
    let total = 0;
    let big = 0;
    let small = 0;
    let unknown = 0;

    for (const rec of records) {
      total += 1;
      const h = rec.heroId ? heroMap.get(rec.heroId) : null;
      const pity = h ? h.pity : rec.pity || 'unknown';
      const faction = h ? h.faction : rec.faction || '';
      if (pity === 'big') big += 1;
      else if (pity === 'small') small += 1;
      else unknown += 1;

      if (faction && byFaction[faction]) {
        byFaction[faction].total += 1;
        if (pity === 'big') byFaction[faction].big += 1;
        else if (pity === 'small') byFaction[faction].small += 1;
      }

      if (h) {
        heroCounts.set(h.id, (heroCounts.get(h.id) || 0) + 1);
      }
    }

    const known = big + small;
    return {
      total,
      big,
      small,
      unknown,
      bigRate: known > 0 ? (big / known) * 100 : 0,
      smallRate: known > 0 ? (small / known) * 100 : 0,
      uniqueOwned: heroCounts.size,
      byFaction,
      heroCounts,
    };
  }

  const SPECIAL_PACK_KEYWORDS = [
    '金币',
    '征服卡包',
    '活动卡包',
    '天下卡包',
    '割据卡包',
    '乱世卡包',
    '周年庆包',
    '赛季卡包',
    'EX卡包',
    'ex卡包',
    '限时卡包',
  ];

  function isSpecialPackName(pack) {
    const p = String(pack || '').trim();
    if (!p || p === '名将/常规') return false;
    return true;
  }

  /**
   * 判断一条抽卡记录是否属于特殊卡包（不计入「两小一大」主卡池保底规则）
   * 规则：卡包非「名将/常规」，或卡包/备注中包含 金币、征服卡包、活动卡包、天下卡包、割据卡包、乱世卡包 等
   */
  function isSpecialRecord(rec) {
    if (!rec) return false;
    if (isSpecialPackName(rec.pack)) return true;
    const text = `${rec.pack || ''} ${rec.note || ''}`;
    return SPECIAL_PACK_KEYWORDS.some((kw) => text.includes(kw));
  }

  /**
   * 按「两小保底一大保底」（小 → 小 → 大）规则预测下一抽。
   * - 按时间正序（早期记录在前，日期升序，同日按 seq 升序）遍历
   * - 遇到「大保底」重置连续小保底计数；连续 2 次及以上「小保底」则预测下一抽为「大保底」
   * - options.excludeSpecial: 默认 true，自动跳过特殊卡包（含金币、征服/活动/天下/割据/乱世等）
   */
  function predictNextPity(records, heroes, options) {
    const opts = options || {};
    const excludeSpecial = opts.excludeSpecial !== undefined ? Boolean(opts.excludeSpecial) : true;
    const heroMap = new Map();
    for (const h of heroes) heroMap.set(h.id, h);

    const chronological = [...(records || [])].sort((a, b) => {
      const da = a.date || '';
      const db = b.date || '';
      if (!da && db) return -1;
      if (da && !db) return 1;
      if (da !== db) return da.localeCompare(db);
      return (a.seq || 0) - (b.seq || 0);
    });

    const effective = [];
    let skippedSpecialCount = 0;
    for (const rec of chronological) {
      if (excludeSpecial && isSpecialRecord(rec)) {
        skippedSpecialCount += 1;
        continue;
      }
      const h = rec.heroId ? heroMap.get(rec.heroId) : null;
      const pity = h ? h.pity : rec.pity;
      if (pity !== 'big' && pity !== 'small') continue;
      effective.push({
        id: rec.id,
        date: rec.date || '',
        pack: rec.pack || '名将/常规',
        name: h ? h.name : '',
        pity,
        conflictWarning: rec.conflictWarning || '',
      });
    }

    let streakSmall = 0;
    let sinceLastBig = 0;
    for (let i = effective.length - 1; i >= 0; i -= 1) {
      if (effective[i].pity === 'small') {
        streakSmall += 1;
        sinceLastBig += 1;
      } else {
        break;
      }
    }

    const lastBigItem = [...effective].reverse().find((it) => it.pity === 'big') || null;
    const predicted = streakSmall >= 2 ? 'big' : 'small';
    const smallsUntilBig = Math.max(0, 2 - streakSmall);
    const recent = effective.slice(-6);
    const streakHasConflict =
      streakSmall > 0 && effective.slice(-streakSmall).some((it) => Boolean(it.conflictWarning));

    return {
      predicted,
      streakSmall,
      sinceLastBig,
      smallsUntilBig,
      cycleStep: Math.min(2, streakSmall),
      lastBig: lastBigItem,
      lastDraw: effective.length ? effective[effective.length - 1] : null,
      recent,
      totalConsidered: effective.length,
      skippedSpecialCount,
      excludeSpecial,
      streakHasConflict,
    };
  }

  const api = {
    normalizeText,
    formatTodayCN,
    parseLine,
    parseBatch,
    computeStats,
    SPECIAL_PACK_KEYWORDS,
    isSpecialRecord,
    predictNextPity,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.STZB_PARSER = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

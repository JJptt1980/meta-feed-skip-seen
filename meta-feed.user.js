// ==UserScript==
// @name         Meta 動態：快速下拉、跳過看過的
// @namespace    jjptt.phone-cleanup
// @version      1.18.12
// @description  Facebook、Instagram、Threads 首頁動態（手機和電腦的 Firefox 都能用）：藏掉廣告（贊助貼文）；記住看過的貼文，下次出現自動藏起來；在最上面下拉時不重新載入整頁：FB、IG 直接藏掉看過的、露出後面還沒看的；Threads 會抓一批新串文、看過的照樣藏掉。
// @match        https://m.facebook.com/*
// @match        https://www.facebook.com/*
// @match        https://www.instagram.com/*
// @match        https://www.threads.com/*
// @match        https://www.threads.net/*
// @run-at       document-start
// @homepageURL  https://github.com/JJptt1980/meta-feed-skip-seen
// @updateURL    https://raw.githubusercontent.com/JJptt1980/meta-feed-skip-seen/main/meta-feed.user.js
// @downloadURL  https://raw.githubusercontent.com/JJptt1980/meta-feed-skip-seen/main/meta-feed.user.js
// @license      PolyForm-Noncommercial-1.0.0
// @grant        GM_registerMenuCommand
// ==/UserScript==

/*
看過的定義：貼文有一半以上在畫面上超過 1 秒。
看過的記錄存在各網站自己的 localStorage（jjSeen），最多 4000 筆，只在這支手機的 Firefox 裡。
只在首頁動態作用；個人頁、單篇貼文頁不藏。
*/
(function () {
  'use strict';
  const host = location.hostname;
  const SITE = host.includes('facebook') ? 'fb' : host.includes('instagram') ? 'ig' : 'th';
  const FB_DESKTOP = host === 'www.facebook.com';
  // 1.17.1：量滑動順不順。網址加 #jjFps 顯示流暢度；#jjFpsOff 同時把腳本其他功能全關，用來對照
  const FPS = /jjFps/.test(location.hash);
  let costMs = 0, costMax = 0;
  const cost = f => { if (!FPS) return f(); const t = performance.now(); try { return f(); } finally { const d = performance.now() - t; costMs += d; if (d > costMax) costMax = d; } };
  if (FPS) {
    let prev = 0, sc = 0, n = 0, sum = 0, slow = 0, worst = 0, jump = 0, box = null;
    const off = /jjFpsOff/.test(location.hash);
    addEventListener('scroll', () => { sc = performance.now(); }, { passive: true, capture: true });
    const f = t => {
      if (prev && performance.now() - sc < 120) { const d = t - prev; n++; sum += d; if (d > 34) slow++; if (d > 100) jump++; if (d > worst) worst = d; }
      prev = t; requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    setInterval(() => {
      if (!document.body || performance.now() - sc < 400) return;
      if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483647;background:#ff0;color:#000;font:15px/1.3 monospace;padding:6px'; document.body.appendChild(box); }
      box.textContent = (off ? '腳本關' : '腳本開') + ' 滑動' + n + '格 每秒' + (n ? (1000 * n / sum).toFixed(0) : 0) + '格 卡(>34ms)' + (n ? (100 * slow / n).toFixed(1) : 0) + '% 大卡(>100ms)' + jump + '次 最久' + worst.toFixed(0) + 'ms 腳本共' + costMs.toFixed(0) + 'ms 單次最久' + costMax.toFixed(0) + 'ms';
      // 畫面中間是什麼：由內往外的元素與高度，用來查空白
      const S = document.scrollingElement, arts = [...document.querySelectorAll('article')], H = e => Math.round(e.getBoundingClientRect().height), T = e => Math.round(e.getBoundingClientRect().top);
      let e = document.elementFromPoint(innerWidth / 2, innerHeight / 2), ch = [];
      for (; e && e !== document.body && ch.length < 9; e = e.parentElement) { const c = getComputedStyle(e); ch.push(e.tagName + H(e) + '@' + T(e) + (c.paddingTop !== '0px' && parseFloat(c.paddingTop) > 60 ? 'pt' + parseInt(c.paddingTop) : '') + (parseFloat(c.paddingBottom) > 60 ? 'pb' + parseInt(c.paddingBottom) : '')); }
      box.textContent += ' | 捲' + Math.round(S.scrollTop) + '/' + S.scrollHeight + ' 貼文' + arts.map(x => (x.hasAttribute('data-jj-ad') ? '推' : x.hasAttribute('data-jj-seen-hidden') ? '看' : '') + H(x) + '@' + T(x)).join(',') + ' | 中間 ' + ch.join('<') + ' | 子 ' + (arts[0] ? [...arts[0].parentElement.parentElement.children].slice(-14).map(x => x.tagName[0] + H(x)).join(',') : '');
    }, 1000);
    if (off) return;
  }
  const KEY = 'jjSeen';
  const MAX = 4000;
  const SEEN_MS = 1000;

  // ---------- 看過的記錄 ----------
  let seenList = [];
  try { seenList = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { seenList = []; }
  const seen = new Set(seenList);
  let saveTimer = 0;
  function markSeen(id) {
    if (!id || seen.has(id)) return;
    seen.add(id); seenList.push(id);
    if (seenList.length > MAX) { const drop = seenList.splice(0, seenList.length - MAX); drop.forEach(d => seen.delete(d)); }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(seenList)); } catch (e) {} }, 500);
  }
  // 只藏「這次打開頁面之前」看過的，和按下拉時一起算進來的；邊滑邊看的不會當場消失
  const hideSet = new Set(seenList);
  let paused = false, showAds = false;
  try { paused = localStorage.getItem('jjSeenPaused') === '1'; showAds = localStorage.getItem('jjShowAds') === '1'; } catch (e) {}

  // 1.9.0：藏起來的用 CSS 規則，屬性一加上去當下就不畫，不會先冒出來
  // 1.10.1：document-start 時 head、甚至 <html> 可能還沒出來（無頭 Chromium 會這樣），等到有再插
  function addStyle(text) {
    const el = document.createElement('style');
    el.textContent = text;
    (function put() { const p = document.head || document.documentElement; if (p) p.appendChild(el); else setTimeout(put, 0); })();
    return el;
  }
  // 1.17.1：IG 只畫十幾篇、下面墊空白，等最後幾篇「出現在畫面上」才補下一批。藏的若用 display:none 就永遠不算出現，
  // 會滑進一整片空白；所以 IG 改成壓到 1px 高、看不見，但還在原位
  const HIDE_CSS = SITE === 'ig' ? 'display:block!important;height:1px!important;min-height:0!important;max-height:1px!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important;visibility:hidden!important;pointer-events:none!important' : 'display:none!important';
  addStyle('[data-jj-seen-hidden],[data-jj-ad]{' + HIDE_CSS + '}[data-jj-seen-hidden] *,[data-jj-ad] *{' + (SITE === 'ig' ? 'visibility:hidden!important' : '') + '}');
  const hideEl = el => { if (SITE !== 'ig') el.style.display = 'none'; };
  const isHid = el => el.hasAttribute('data-jj-seen-hidden') || el.hasAttribute('data-jj-ad');
  // 1.10.0：版面 A（緊湊）／B（寬鬆），數字照 Gemini 看改前截圖給的建議；預設 A（1.11.0 起），選單切換
  const LAYOUTS = {
    // 1.14.0：字改成「照原本大小放大幾倍」（JS 逐一調），不再猜網站用哪個元素放內文
    A: { scale: 1.2, avatar: 0.9, lh: 1.4, // 使用者 12-22：1.5 倍太大，改 1.2 倍
     gap: 12, pad: 12, sub: '#777', line: '0.5px solid #262626' },
    B: { scale: 1.07, lh: 1.7, gap: 24, pad: 16, sub: '#999', line: 'none' },
  };
  // 1.11.0：使用者 12-22 選 A 緊湊當預設；要原本就用選單或網址 #jjLayout=0（存成 '0'）
  let layout = 'A';
  try { const v = localStorage.getItem('jjLayout'); if (v !== null) layout = v === '0' ? '' : v; } catch (e) {}
  // 1.10.2：網址後面加 #jjLayout=A／B／0 也能切版面（0＝原本），切完把 # 拿掉
  const hm = location.hash.match(/jjLayout=([AB0])/);
  if (hm) {
    layout = hm[1] === '0' ? '' : hm[1];
    try { localStorage.setItem('jjLayout', hm[1]); } catch (e) {}
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  // 1.10.3：只改 # 不會重新載入頁面，所以聽 hashchange，有 jjLayout 就重新載入套用
  addEventListener('hashchange', () => { if (/jjLayout=[AB0]/.test(location.hash)) location.reload(); });
  const L = LAYOUTS[layout];
  // 1.16.0（使用者 12-23）：Threads 字再縮 10%（1.2→1.08）、行距多出的部分減半（1.4→1.2）、內文排滿整行；
  // Threads 自己左右已有 12px，不再多加
  if (L && layout === 'A' && SITE === 'th') Object.assign(L, { scale: 1.08, lh: 1.2, pad: 0, wide: true });
  // 1.18.0（使用者 12-23「看fb捷徑」「有什麼可以改」）：手機版 FB 的寬度和文字框高度都是寫死的，
  // 左右加留白會把整篇推出右邊、字放大會被裁半行又跟「關注」疊住；所以 FB 不加留白、不放大、不縮頭像，只留貼文間距
  if (L && SITE === 'fb') Object.assign(L, { scale: 1, pad: 0, avatar: 1 });
  if (L && !FB_DESKTOP) {
    const P = SITE === 'th' ? '[data-pagelet^="threads_feed_"]' : SITE === 'ig' ? 'article' : '[data-tracking-duration-id]';
    addStyle(
      P + '{' + (SITE === 'fb' ? '' : 'padding-left:' + L.pad + 'px!important;padding-right:' + L.pad + 'px!important;') + 'margin-bottom:' + L.gap + 'px!important;border-bottom:' + L.line + '!important}' +
      P + ' time,' + P + ' abbr{color:' + L.sub + '!important}' +
      // 1.15.0：頭像縮小 10%（使用者 12-22）
      P + ' img[alt*="大頭貼照"],' + P + ' img[alt*="profile picture" i]{transform:scale(' + (L.avatar || 1) + ');border-radius:50%!important}' +
      P + ' [data-jj-num]{white-space:nowrap!important}' +
      (L.wide ? '[data-jj-g="head"]{grid-row:1/span 2!important;align-self:center!important}' +
        '[data-jj-g="body"]{grid-column:1/-1!important;grid-row:3/span 2!important}' +
        '[data-jj-g="line"]{display:none!important}' : ''));
  }
  // 1.16.0（使用者 12-23）：Threads 深色模式整頁純黑（原本是 #101010），最上面狀態列、最下面導覽列也要黑
  // 1.17.0：IG 也一樣（原本底色 rgb(12,16,20)、上下邊條白色）
  if (L && !FB_DESKTOP && matchMedia('(prefers-color-scheme:dark)').matches) {
    addStyle((SITE === 'ig' ? ':root,.__fb-dark-mode,.__ig-dark-mode{--ig-primary-background:0,0,0!important;--background-primary:#000!important}' : '') +
      (SITE !== 'th' ? '' : ':root.__fb-dark-mode,.__fb-dark-mode{' + ['--background-primary', '--background-secondary', '--barcelona-header-background', '--barcelona-side-navigation-background', '--barcelona-insights-background'].map(v => v + ':#000!important').join(';') + '}') +
      'html.__fb-dark-mode,html.__fb-dark-mode body{background:#000!important}' + (SITE === 'fb' ? 'html,body,[data-jj-blk~="b"],[data-jj-blk~="p"]::before,[data-jj-blk~="q"]::after{background-color:#000!important}[data-jj-blk~="s"]{box-shadow:none!important;background-color:#000!important}[data-jj-blk~="r"]{border-color:#000!important}[data-jj-blk~="g"]{background-image:none!important;background-color:#000!important}' : ''));
    // 捷徑開的視窗，上下邊條顏色來自網站的 manifest（Threads 寫死白色）。換成改黑的同一份；
    // Firefox 在網頁剛載完就讀，來不及現抓，所以用上次存的，再順手更新存檔（第一次開只存、之後才生效）
    const KEY = SITE === 'th' ? 'jjThManifest' : 'jjIgManifest';
    let saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
    // 1.18.10（使用者要上下全黑，12-26 Threads 捷徑最上面變白）：Firefox 每次開頁只在 DOMContentLoaded 讀一次設定檔，存起來給「下次」開捷徑用。
    // 剛啟動 Firefox 時腳本可能比那一刻晚，存進去的就是網站原本的白色；所以晚到就馬上重新載入一次（只限捷徑視窗、一分鐘內最多一次）
    try {
      const nv = performance.getEntriesByType('navigation')[0], last = +sessionStorage.getItem('jjLateReload') || 0;
      if (window.top === window && SITE !== 'fb' && saved && nv && nv.domContentLoadedEventStart > 0 && performance.now() < 15000 && scrollY < 5 &&
        !matchMedia('(display-mode: browser)').matches && Date.now() - last > 60000) {
        sessionStorage.setItem('jjLateReload', String(Date.now()));
        location.reload();
      }
    } catch (e) {}
    let done = false;
    const swap = () => {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta && meta.content !== '#000000') meta.content = '#000000';
      const link = document.querySelector('link[rel="manifest"]');
      // 1.18.7：登入後的 FB 用 CSP 擋掉 data: 和 blob: 設定檔；換了 Firefox 會當成沒有，捷徑加不成 App。所以 FB 不換
      if (!link || done || SITE === 'fb') return;
      done = true;
      const src = link.href;
      if (saved) link.href = 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(saved);
      if (src.startsWith('data:')) return;
      fetch(src, { credentials: 'include' }).then(r => r.json()).then(m => {
        if (!m.start_url) return;
        m.start_url = new URL(m.start_url, src).href;
        m.scope = new URL(m.scope || '/', src).href;
        for (const i of m.icons || []) i.src = new URL(i.src, src).href;
        m.theme_color = m.background_color = '#000000';
        localStorage.setItem(KEY, JSON.stringify(m));
      }).catch(() => {});
    };
    const mo = new MutationObserver(swap);
    mo.observe(document, { childList: true, subtree: true });
    swap();
    addEventListener('load', () => setTimeout(() => { swap(); mo.disconnect(); }, 3000));
  }
  // 1.16.0：Threads 貼文是「48px 頭像欄＋內文欄」的格子；標出 ID 列和內文，CSS 讓內文移到頭像下面、佔滿整行
  function widenPosts(list = posts()) {
    if (!L || !L.wide) return;
    for (const post of list) for (const g of post.querySelectorAll('[data-pressable-container]>div:not([data-jj-gn])')) {
      const cs = getComputedStyle(g);
      if (cs.display !== 'grid' || !/^48px \S+$/.test(cs.gridTemplateColumns)) continue;
      const kids = [...g.children].map(k => { const c = getComputedStyle(k); return [k, c.gridColumnStart, c.gridRowStart]; });
      // 內文還沒長出來就先不標，下次再看
      if (!kids.some(([, c, w]) => c === '2' && +w >= 2)) continue;
      g.setAttribute('data-jj-gn', '');
      for (const [k, c, w] of kids) {
        if (c === '2') k.setAttribute('data-jj-g', w === '1' ? 'head' : 'body');
        else if (c === '1' && +w >= 2) k.setAttribute('data-jj-g', 'line'); // 頭像下的串連直線，會壓到內文
      }
    }
  }
  // 1.17.0（使用者 12-23）：IG 限時動態那一列縮小 50%。整列一起縮（zoom），左右滑的位置才不會亂；名字再放大回來才看得到
  const TRAY_IMG = 'img[alt*="大頭貼照"],img[alt*="profile picture" i]';
  let trayEl = null;
  function shrinkTray() {
    if (!L || SITE !== 'ig' || FB_DESKTOP || location.pathname !== '/') return;
    if (trayEl && trayEl.isConnected) return;
    trayEl = document.querySelector('[data-pagelet="story_tray"]');
    if (!trayEl) {
      // 沒有標記就用找的：貼文以外、橫排、跟畫面差不多寬、裡面有三個以上頭像的最小那層
      for (const im of document.querySelectorAll(TRAY_IMG)) {
        if (im.closest('article,nav')) continue;
        let e = im.parentElement;
        while (e && e !== document.body) {
          const r = e.getBoundingClientRect();
          if (r.height > 220 || e.querySelector('article')) break;
          if (r.width >= innerWidth * 0.85 && r.height >= 60 && e.querySelectorAll(TRAY_IMG).length >= 3) { trayEl = e; break; }
          e = e.parentElement;
        }
        if (trayEl) break;
      }
    }
    if (trayEl) trayEl.setAttribute('data-jj-tray', '');
  }
  // 1.17.0（使用者 12-23）：IG 動態裡「為你推薦」那排追蹤卡片整塊拿掉（標題列有「查看全部」才算）
  function hideSuggest() {
    if (SITE !== 'ig' || location.pathname !== '/') return;
    for (const a of document.querySelectorAll('main a, main [role="link"], main [role="button"], main button')) {
      if (a._jjSg || !/^(查看全部|顯示全部|See all)$/i.test(a.textContent.trim())) continue;
      let e = a, best = null;
      while ((e = e.parentElement) && e.tagName !== 'MAIN' && e !== document.body) {
        const h = e.getBoundingClientRect().height;
        if (h > 520 || (e.tagName !== 'ARTICLE' && e.querySelector('article')) || e.querySelector('[data-jj-tray]')) break;
        if (/^(為你推薦|Suggested for you)/i.test(e.textContent.trim())) best = e;
      }
      // 只圈到標題列、卡片還沒長出來就先不動，下次再看
      if (best && best.getBoundingClientRect().height > 120) { a._jjSg = 1; best.setAttribute('data-jj-suggest', ''); }
    }
  }
  if (SITE === 'ig') addStyle('[data-jj-suggest]{display:none!important}');
  // 1.18.9（使用者 12-26：訊息聊天室右邊的字被切掉）：訊息區比螢幕寬。哪條樣式造成的還沒在真的頁面查到，
  // 所以用量的：只在 /messages，從外往內找「右邊超出螢幕」的那層，收到剛好；沒超出就完全不動
  if (SITE === 'th') {
    const chat = () => /^\/messages(\/|$)/.test(location.pathname);
    addStyle('[data-jj-fit]{min-width:0!important;box-sizing:border-box!important;flex-shrink:1!important;overflow-wrap:anywhere!important}[data-jj-fit] *{overflow-wrap:anywhere}');
    let fitW = 0, fitT = 0;
    const fit = (el, lim, deep) => {
      for (const k of el.children) {
        if (!(k instanceof HTMLElement) || deep > 60) continue;
        let r = k.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        // 整塊在畫面外的是滑動切頁，不是超寬；圖片影片不改
        if (r.left >= innerWidth - 1 && !el.closest('[data-jj-fit]')) continue;
        if (/^(IMG|VIDEO|CANVAS|BUTTON|INPUT|TEXTAREA|SCRIPT|STYLE)$/.test(k.tagName)) continue;
        if (r.right > document.documentElement.clientWidth + 1 && r.left > -1 && lim - r.left > 40) {
          k.style.setProperty('max-width', Math.floor(lim - r.left) + 'px', 'important');
          k.setAttribute('data-jj-fit', '');
          r = k.getBoundingClientRect();
        }
        // 本來就可以左右滑的（一排照片）裡面不動
        const c = getComputedStyle(k);
        if (/(auto|scroll)/.test(c.overflowX) && k.scrollWidth > k.clientWidth + 1 && r.height < innerHeight * 0.45) continue;
        fit(k, Math.min(lim, r.right - parseFloat(c.paddingRight) - parseFloat(c.borderRightWidth)), deep + 1);
      }
    };
    const run = () => {
      fitT = 0;
      if (!chat() || !document.body) return;
      if (fitW !== innerWidth) { // 轉方向、分割畫面：重新量
        fitW = innerWidth;
        for (const e of document.querySelectorAll('[data-jj-fit]')) { e.style.removeProperty('max-width'); e.removeAttribute('data-jj-fit'); }
      }
      cost(() => fit(document.body, document.documentElement.clientWidth, 0));
    };
    const soon = () => { if (!fitT && chat()) fitT = setTimeout(run, 120); };
    new MutationObserver(soon).observe(document, { childList: true, subtree: true });
    addEventListener('resize', soon);
  }
  if (L && SITE === 'ig') addStyle('[data-jj-tray]{zoom:.5}[data-jj-tray] span,[data-jj-tray] div{font-size:20px!important;line-height:1.2!important}');
  // 每篇貼文裡「自己有字」的元素，照目前字級放大 L.scale 倍（只調一次，記 data-jj-fs）
  // 子元素若只是繼承已放大過的父元素字級，就不再放大，避免越放越大
  function scaleText(list = posts()) {
    if (!L || FB_DESKTOP || L.scale === 1) return;
    const todo = []; // 1.18.11：全部量完再一起改；一篇一篇量完就改，每篇都要重算樣式
    for (const post of list) {
      const len = post.textContent.length;
      if (post._jjFsLen === len) continue;
      post._jjFsLen = len;
      for (const el of post.querySelectorAll('span,div,a,time,abbr,h1,h2,h3,h4,strong,b,p')) {
        if (el.hasAttribute('data-jj-fs')) continue;
        let own = false;
        for (const c of el.childNodes) if (c.nodeType === 3 && c.nodeValue.trim()) { own = true; break; }
        if (!own) continue;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        const up = el.parentElement && el.parentElement.closest('[data-jj-fs]');
        if (up && post.contains(up) && Math.abs(parseFloat(getComputedStyle(up).fontSize) - fs) < 0.5) { el.setAttribute('data-jj-fs', ''); continue; }
        // 行內元素的行高受外層區塊限制，連外層一起改才會真的變小
        let box = null;
        if (L.wide) { box = el; while (box && box !== post && getComputedStyle(box).display === 'inline') box = box.parentElement; if (box === el || box === post) box = null; }
        todo.push([el, fs, box]);
      }
    }
    for (const [el, fs, box] of todo) {
      if (box) box.style.setProperty('line-height', (fs * L.scale * L.lh).toFixed(1) + 'px', 'important');
      el.style.setProperty('font-size', (fs * L.scale).toFixed(1) + 'px', 'important');
      el.style.setProperty('line-height', String(L.lh), 'important');
      el.setAttribute('data-jj-fs', '');
      // 1.17.0：「1.2萬」這種數字放大後會被擠成兩行
      if (/^[\d.,]+\s*[萬千億KMB]?$/.test(el.textContent.trim())) el.setAttribute('data-jj-num', '');
    }
  }
  // 1.13.1：網址加 #jjDebug，6 秒後在畫面上方顯示診斷（找到幾篇、內文元素與字級），方便在手機上查
  if (/jjDebug/.test(location.hash)) {
    setTimeout(() => {
      const ps = posts();
      const p0 = ps.find(x => x.textContent.length > 40);
      let info = 'v1.18.12 layout=' + (layout || '原本') + ' posts=' + ps.length;
      if (p0) {
        const w = document.createTreeWalker(p0, NodeFilter.SHOW_TEXT); let best = null;
        for (let t = w.nextNode(); t; t = w.nextNode()) if (!best || t.nodeValue.length > best.nodeValue.length) best = t;
        const ch = [];
        for (let n = best && best.parentElement; n && n !== p0 && ch.length < 4; n = n.parentElement)
          ch.push(n.tagName + (n.getAttribute('dir') ? '[dir]' : '') + ':' + getComputedStyle(n).fontSize);
        info += ' | ' + ch.join('<');
        const av = p0.querySelector('img[alt*="大頭貼照"],img[alt*="profile picture" i]');
        if (av) { const r = av.getBoundingClientRect(); info += ' | 頭像 ' + av.offsetWidth + 'px→' + r.width.toFixed(1) + 'px'; }
      }
      const nv = performance.getEntriesByType('navigation')[0];
      if (nv) info += ' | 秒 伺服器' + (nv.responseStart / 1000).toFixed(1) + ' 網頁' + (nv.domContentLoadedEventEnd / 1000).toFixed(1) + ' 有貼文' + (tFirst / 1000).toFixed(1) + ' 看得到' + (tShow / 1000).toFixed(1) + ' 藏' + document.querySelectorAll('[data-jj-seen-hidden]').length;
      if (SITE === 'ig') {
        info += ' | 限動列 ' + (trayEl ? 'OK' : '沒找到');
        let e = trayEl || document.querySelector(TRAY_IMG);
        const im = trayEl && trayEl.querySelector(TRAY_IMG);
        if (im) info += ' 頭像' + im.getBoundingClientRect().width.toFixed(0);
        for (let i = 0; e && i < 7; i++, e = e.parentElement) { const q = e.getBoundingClientRect(); info += '<' + e.tagName + (e.getAttribute('role') || '') + Math.round(q.width) + 'x' + Math.round(q.height); }
      }
      if (SITE === 'fb') {
        info += ' | 深色' + matchMedia('(prefers-color-scheme:dark)').matches + ' 首頁' + isFeed() + ' 改黑' + document.querySelectorAll('[data-jj-blk]').length;
        const mf = document.querySelector('link[rel="manifest"]'), th = document.querySelector('meta[name="theme-color"]');
        info += ' 設定檔' + (mf ? mf.getAttribute('href').slice(0, 40) : '無') + ' 主題色' + (th ? th.content : '無');
        info += ' 捲' + Math.round(scrollY) + '/' + document.documentElement.scrollHeight + ' 高' + innerHeight + ' 篇' + posts().map(x => (x.hasAttribute('data-jj-ad') ? '廣' : x.hasAttribute('data-jj-seen-hidden') ? '看' : '') + Math.round(x.getBoundingClientRect().top) + ':' + x.offsetHeight).join(',');
        for (const [x, y] of [[8, 30], [innerWidth / 2, innerHeight * .5]]) {
          info += ' | ';
          for (let e = document.elementFromPoint(x, y), i = 0; e && i < 9; i++, e = e.parentElement) { const c = getComputedStyle(e); info += '<' + e.tagName + (e.hasAttribute('data-jj-blk') ? '*' : '') + c.backgroundColor.replace(/rgba?|[() ]/g, '') + (c.backgroundImage !== 'none' ? '圖' + c.backgroundImage.slice(0, 40) : ''); }
        }
        const cnt = {};
        for (const e of document.querySelectorAll('[data-jj-blk]')) { const k = '改' + e.getAttribute('data-jj-blk'); cnt[k] = (cnt[k] || 0) + 1000; }
        for (const e of document.querySelectorAll('[data-tracking-duration-id] div')) { // 整篇寬的元素，用了什麼特別的畫法
          const q = e.getBoundingClientRect(); if (q.width < innerWidth * .95 || q.height < 40) continue;
          const c = getComputedStyle(e), x = getComputedStyle(e, '::before'), y = getComputedStyle(e, '::after');
          for (const k of [c.boxShadow !== 'none' && '影' + c.boxShadow.slice(0, 34), c.backgroundImage !== 'none' && '圖' + c.backgroundImage.slice(0, 50), x.content !== 'none' && '前' + x.backgroundColor + x.borderTopColor + x.boxShadow.slice(0, 20), y.content !== 'none' && '後' + y.backgroundColor + y.borderTopColor, parseFloat(c.borderTopWidth) > 0 && '框' + c.borderTopWidth + c.borderTopColor, c.filter !== 'none' && '濾' + c.filter, c.backdropFilter && c.backdropFilter !== 'none' && '背' + c.backdropFilter]) if (k) cnt[k] = (cnt[k] || 0) + 100;
        }
        for (const e of document.querySelectorAll('body, body *')) { const c = getComputedStyle(e).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') { const k = e.tagName + c.replace(/rgba?|[() ]/g, ''); cnt[k] = (cnt[k] || 0) + 1; } }
        info += ' | ' + Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 16).map(x => x.join('x')).join(' ');
      }
      const d = document.createElement('div');
      d.textContent = info;
      d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483647;background:#ff0;color:#000;font:14px/1.3 monospace;padding:6px;word-break:break-all';
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 15000);
    }, 9000);
  }
  // 1.18.8：網址加 #jjPlain，拿掉 FB 的捷徑設定檔，Firefox 選單就能加「書籤式」捷徑（上下欄跟 Firefox 深色走，不會是藍的）
  if (SITE === 'fb' && !FB_DESKTOP && /jjPlain/.test(location.hash)) {
    const cut = () => document.querySelectorAll('link[rel="manifest"]').forEach(x => x.remove());
    cut(); new MutationObserver(cut).observe(document, { childList: true, subtree: true });
  }
  // 1.18.4：網址加 #jjGap，每 2 秒列出畫面中間那一塊是什麼（查整片黑用）
  if (/jjGap/.test(location.hash)) {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483647;background:#ff0;color:#000;font:12px/1.3 monospace;padding:4px;word-break:break-all;pointer-events:none';
    setInterval(() => {
      if (!document.body) return;
      if (!d.isConnected) document.body.appendChild(d);
      let holes = 0;
      const what = e => { const q = e.getBoundingClientRect(); return Math.round(q.top) + ':' + Math.round(q.height) + (e.matches(POST) ? '篇' : '') + (e.hasAttribute('data-jj-ad') ? '廣' : '') + (e.hasAttribute('data-jj-seen-hidden') ? '看' : '') + '字' + (e.innerText || '').trim().length + '/' + e.textContent.trim().length + '圖' + e.querySelectorAll('img,video').length + '藏' + e.querySelectorAll('[data-jj-ad],[data-jj-seen-hidden]').length; };
      for (const e of document.querySelectorAll('body div')) if (e.offsetHeight > 150 && !(e.innerText || '').trim() && e.querySelector('[data-jj-ad],[data-jj-seen-hidden]')) holes++;
      const out = [];
      for (let e = document.elementFromPoint(innerWidth / 2, innerHeight * .55), i = 0; e && e !== document.body && i < 14; i++, e = e.parentElement) if (e.offsetHeight > 60) out.push(what(e));
      d.textContent = '洞' + holes + ' | ' + out.slice(0, 5).join(' < ') + ' | 篇 ' + posts().map(what).filter(x => { const t = parseInt(x); return t > -900 && t < 1500; }).join(' , ');
    }, 2000);
  }
  let showBtn = true;
  try { showBtn = localStorage.getItem('jjRefreshBtn') !== '0'; } catch (e) {}

  if (typeof GM_registerMenuCommand === 'function') {
    const nextLayout = { '': 'A', A: 'B', B: '' }[layout] || '';
    GM_registerMenuCommand('版面：' + ({ '': '原本', A: 'A 緊湊', B: 'B 寬鬆' }[layout] || '原本') + ' → 換成 ' + ({ '': '原本', A: 'A 緊湊', B: 'B 寬鬆' }[nextLayout]), () => {
      try { localStorage.setItem('jjLayout', nextLayout || '0'); } catch (e) {}
      location.reload();
    });
    GM_registerMenuCommand(showBtn ? '隱藏更新鈕' : '顯示更新鈕', () => {
      try { localStorage.setItem('jjRefreshBtn', showBtn ? '0' : '1'); } catch (e) {}
      location.reload();
    });
    GM_registerMenuCommand('清除看過的記錄', () => {
      seen.clear(); seenList = []; hideSet.clear();
      try { localStorage.removeItem(KEY); } catch (e) {}
      document.querySelectorAll('[data-jj-seen-hidden]').forEach(el => { el.style.display = ''; el.removeAttribute('data-jj-seen-hidden'); });
      work(posts());
      toast('已清除看過的記錄');
    });
    GM_registerMenuCommand(paused ? '恢復跳過看過的' : '暫停跳過看過的', () => {
      try { localStorage.setItem('jjSeenPaused', paused ? '0' : '1'); } catch (e) {}
      location.reload();
    });
    GM_registerMenuCommand(showAds ? '隱藏廣告' : '顯示廣告', () => {
      try { localStorage.setItem('jjShowAds', showAds ? '0' : '1'); } catch (e) {}
      location.reload();
    });
  }

  // ---------- 各站：找貼文、取識別 ----------
  function isFeed() {
    const p = location.pathname;
    if (SITE === 'fb') return p === '/' || p === '/home.php';
    return p === '/';
  }
  const POST = SITE === 'th' ? '[data-pagelet^="threads_feed_"]' : SITE === 'ig' ? 'article' : FB_DESKTOP ? '[aria-posinset]' : '[data-tracking-duration-id]';
  // 1.18.4：FB 分享文是「一篇包一篇」，外框高度寫死；只藏裡面那篇會留下一塊黑洞，所以一律只看最外層
  const NEST = SITE === 'fb' && !FB_DESKTOP;
  const outer = el => { if (NEST) for (let q; (q = el.parentElement && el.parentElement.closest(POST)); ) el = q; return el; };
  function posts() { const a = [...document.querySelectorAll(POST)]; return NEST ? a.filter(el => outer(el) === el) : a; }
  const TIME_RE = /^(\d+\s*(秒|分鐘|分钟|小時|小时|天|週|周|個月|个月|年)|昨天|剛剛|刚刚|\d+月\d+日|\d{4}年)/;
  function postId(el) {
    if (SITE === 'th') {
      const a = el.querySelector('a[href*="/post/"]');
      const m = a && a.getAttribute('href').match(/\/post\/([^/?#]+)/);
      return m ? 'th:' + m[1] : null;
    }
    if (SITE === 'ig') {
      for (const a of el.querySelectorAll('a[href]')) {
        const m = a.getAttribute('href').match(/\/(?:p|reel)\/([^/?#]+)/);
        if (m) return 'ig:' + m[1];
      }
      return null;
    }
    // FB 沒有固定的貼文代碼：用作者＋內文開頭（去掉時間、按讚數這類會變的字）
    if (FB_DESKTOP) {
      const au = el.querySelector('h2 a, h3 a, h4 a, strong a, h2 span, h3 span');
      const msg = el.querySelector('[data-ad-preview="message"],[data-ad-comet-preview="message"],[data-ad-rendering-role="story_message"]');
      const a = au ? au.textContent.trim() : '', m = msg ? msg.textContent.trim().slice(0, 80) : '';
      if (a && m) return 'fb:' + a + '|' + m;
    }
    if (el.offsetHeight < 60) return null;
    const lines = (el.innerText || '').split('\n').map(s => s.trim())
      .filter(s => s.length > 1 && !TIME_RE.test(s) && !/^[\d,.\s萬千]+$/.test(s) && !/[-]|[\uDB80-\uDBFF]/.test(s));
    if (lines.length < 2) return null;
    return 'fb:' + lines.slice(0, 3).join('|').slice(0, 120);
  }

  // ---------- 廣告（贊助貼文）----------
  const AD_RE = /^(贊助|赞助|Sponsored|廣告)$/;
  const FB_TIME_RE = /(秒|分鐘|小時|天|週|周|個月|月|年|昨天|剛剛)|^\d+\s*[smhdwy]$/;
  function isAd(el) {
    if (SITE === 'fb' && FB_DESKTOP) {
      // 電腦版 FB 把「贊助」拆散成圖形；一般貼文作者下面有時間（aria-labelledby 指向「3小時」這類字），廣告沒有
      // 作者和作者下面那行（含圖形）都出來了才判斷，避免時間還沒載入就誤判
      if (!el.querySelector('h2 a, h3 a, h4 a, strong a, h2 span, h3 span') || !el.querySelector('use')) return false;
      for (const x of el.querySelectorAll('[aria-labelledby]')) {
        const t = document.getElementById((x.getAttribute('aria-labelledby') || '').split(' ')[0]);
        if (t && FB_TIME_RE.test(t.textContent)) return false;
      }
      return true;
    }
    if (SITE === 'fb' && !/贊助|赞助|Sponsored/.test(el.textContent)) return false; // 1.18.8：innerText 會逼重排版，先用便宜的看
    if (SITE === 'fb') return [el, ...el.querySelectorAll(POST)].some(x => /贊助|赞助|Sponsored/.test((x.innerText || '').slice(0, 150)));
    // IG、Threads：貼文開頭幾行有一行就是「贊助」
    // 1.17.3：標「為你推薦」的貼文不藏（1.17.0～1.17.2 藏過）。追蹤的人看完後 IG 給的幾乎全是推薦，全藏會整頁黑、一直載；只拿掉追蹤卡片（hideSuggest）
    // 1.17.1：innerText 會逼重排版；先用便宜的 textContent 看有沒有這些字，沒有就不用往下查
    if (!/贊助|赞助|Sponsored|廣告/i.test(el.textContent)) return false;
    return (el.innerText || '').split('\n').slice(0, 8).some(l => AD_RE.test(l.trim()));
  }
  // 加速：innerText 會逼瀏覽器重排版，很慢。每篇記住上次檢查時的字數（textContent 不用排版），字數沒變就不再檢查
  const adLen = new WeakMap(), seenLen = new WeakMap();
  let adCount = 0;
  function hideAds(list = posts()) {
    if (showAds || !isFeed()) return 0;
    let n = 0;
    for (const el of list) {
      if (el.style.display === 'none' || el.hasAttribute('data-jj-ad')) continue;
      const L = el.textContent.length;
      if (L < 2 || adLen.get(el) === L) continue; // 還沒載入內容，或上次檢查後沒變
      adLen.set(el, L);
      if (isAd(el)) { hideEl(el); el.setAttribute('data-jj-ad', '1'); n++; }
    }
    adCount += n;
    return n;
  }

  // ---------- 一出現就藏掉看過的（只在首頁動態）----------
  function hideSeen(force, list = posts()) {
    if (paused || !isFeed()) return 0;
    let n = 0;
    for (const el of list) {
      if (el.hasAttribute('data-jj-seen-hidden') || el.hasAttribute('data-jj-ad')) continue;
      const L = el.textContent.length;
      if (!force && seenLen.get(el) === L) continue;
      const id = postId(el);
      if (id) seenLen.set(el, L); // 算不出識別（還沒載完）就下次再算
      if (id && hideSet.has(id)) {
        hideEl(el); el.setAttribute('data-jj-seen-hidden', '1'); n++;
      }
    }
    return n;
  }

  // ---------- 記錄看過的：一半以上在畫面上超過 1 秒 ----------
  const timers = new WeakMap();
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      const el = e.target;
      if (e.isIntersecting && e.intersectionRatio >= 0.5) {
        if (!timers.has(el)) timers.set(el, setTimeout(() => { if (!isHid(el)) markSeen(postId(el)); timers.delete(el); }, SITE === 'ig' ? 2000 : SEEN_MS)); // 1.17.0：IG 滑過去就算看過太鬆，改停 2 秒
      } else if (timers.has(el)) { clearTimeout(timers.get(el)); timers.delete(el); }
    }
  }, { threshold: [0, 0.5] });
  const watched = new WeakSet();
  function watch(list = posts()) {
    for (const el of list) {
      if (watched.has(el)) continue;
      watched.add(el); io.observe(el);
    }
  }

  let appCheck = true; // IG 橫幅檢查：網頁有變才查
  // 打開頁面時藏掉的篇數，累計後提示一次
  let loadHidden = 0, loadAds = 0, loadToastTimer = 0;
  let btn;
  function refreshBtn() {
    const want = showBtn && !FB_DESKTOP && isFeed() && document.body;
    if (!want) { if (btn) btn.style.display = 'none'; return; }
    if (!btn) {
      btn = document.createElement('div');
      btn.textContent = '↻'; btn.setAttribute('role', 'button'); btn.setAttribute('aria-label', '更新動態');
      // 1.14.2：top 12→76px，不再蓋住 Threads 標題列 logo（使用者 12-22 回報重疊）
      // 1.12.0：縮小、不蓋字——平常藏起來，往上捲（想回頂端）時才浮出來，停 2.5 秒自己淡出；在最上面時下拉就能更新，不顯示
      btn.style.cssText = 'position:fixed;left:50%;top:76px;margin-left:-18px;width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.6);color:#fff;font:20px/36px system-ui,sans-serif;text-align:center;z-index:2147483646;touch-action:manipulation;user-select:none;-webkit-user-select:none;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.4);transition:opacity .2s,transform .2s;opacity:0;transform:translateY(-48px);pointer-events:none';
      let lastY = 0, hideT = 0, shown = false;
      const vis = v => {
        if (v === shown) return;
        shown = v; btn.style.opacity = v ? '1' : '0'; btn.style.transform = v ? 'none' : 'translateY(-48px)'; btn.style.pointerEvents = v ? 'auto' : 'none';
      };
      addEventListener('scroll', () => {
        const y = (document.scrollingElement || document.documentElement).scrollTop;
        const show = y > 300 && y < lastY - 2;
        if (show) { vis(true); clearTimeout(hideT); hideT = setTimeout(() => vis(false), 2500); }
        else if (shown && (y > lastY + 2 || y <= 300)) { clearTimeout(hideT); vis(false); }
        lastY = y;
      }, { passive: true });
      btn.addEventListener('click', e => {
        e.preventDefault(); e.stopPropagation();
        (document.scrollingElement || document.documentElement).scrollTop = 0;
        refresh();
      });
    }
    if (!btn.isConnected) document.body.appendChild(btn);
    btn.style.display = '';
  }
  let lastScroll = 0;
  addEventListener('scroll', e => { if (e.isTrusted) lastScroll = performance.now(); }, { passive: true, capture: true });
  const scrolling = () => performance.now() - lastScroll < 300;
  function work(list) {
    const a = hideAds(list);
    watch(list);
    const n = hideSeen(false, list);
    const show = list.filter(el => !isHid(el)); // 1.18.11：藏起來的不用排版面，省下來給滑動
    widenPosts(show); scaleText(show); blackFb(show);
    if (n || a) {
      loadHidden += n; loadAds += a; clearTimeout(loadToastTimer);
      loadToastTimer = setTimeout(() => {
        const msg = [loadHidden ? '跳過 ' + loadHidden + ' 篇看過的' : '', loadAds ? '藏 ' + loadAds + ' 則廣告' : ''].filter(Boolean).join('、');
        toast(msg); loadHidden = 0; loadAds = 0;
      }, 800);
    }
  }
  // 全部掃一遍：開頁一次，之後網頁有變而且手沒在滑時，最多每 1.5 秒一次（補漏）
  let needSweep = false;
  // 1.18.0：手機版 FB 的深灰底改純黑；沒有顏色變數可改，只好看實際畫出來的顏色，每個元素只看一次。
  // 灰色不一定畫在底色上，所以偽元素（p、q）、陰影（s）、粗邊框（r）、漸層（g）也看
  const FB_BLACK = SITE === 'fb' && !FB_DESKTOP && L && matchMedia('(prefers-color-scheme:dark)').matches;
  const grey = c => { // 不透明、很暗、幾乎沒有色彩
    const m = c && c.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/);
    if (!m || (m[4] !== undefined && +m[4] < 0.95)) return false;
    const v = [+m[1], +m[2], +m[3]], hi = Math.max(...v);
    return hi > 0 && hi <= 53 && hi - Math.min(...v) <= 6;
  };
  // 1.18.8（使用者 12-23「有點不太順」）：同一種 class＋同樣的顏色設定，算過一次就記住；算顏色（含偽元素）很貴
  // FB 會後來才補樣式、換 class（影片、剛載入的貼文），所以每個元素記的是「上次看的是哪種」，變了就重看
  const blkKind = new Map(), blkLast = new WeakMap();
  let blkVer = -1;
  function blkCheckVer() {
    let v = document.styleSheets.length;
    for (const x of document.styleSheets) try { v += x.cssRules.length; } catch (e) {}
    if (v !== blkVer) { blkVer = v; blkKind.clear(); }
  }
  function blkOf(el) {
    const st = el.getAttribute('style');
    const key = el.tagName + '|' + el.className + '|' + (st ? st.split(';').filter(x => /color|background|border|shadow|--/.test(x)).join(';') : '');
    let v = blkKind.get(key);
    if (v !== undefined) return v;
    if (el.hasAttribute('data-jj-blk')) el.removeAttribute('data-jj-blk'); // 量原本的顏色，不要量到自己改過的
    const c = getComputedStyle(el), k = [];
    if (grey(c.backgroundColor)) k.push('b');
    if (c.boxShadow !== 'none' && grey(c.boxShadow)) k.push('s');
    if (parseFloat(c.borderTopWidth) + parseFloat(c.borderLeftWidth) + parseFloat(c.borderBottomWidth) > 0 && (grey(c.borderTopColor) || grey(c.borderBottomColor) || grey(c.borderLeftColor))) k.push('r');
    if (/gradient/.test(c.backgroundImage) && (c.backgroundImage.match(/rgba?\([^)]*\)/g) || []).every(grey)) k.push('g');
    const x = getComputedStyle(el, '::before'), y = getComputedStyle(el, '::after');
    if (x.content !== 'none' && grey(x.backgroundColor)) k.push('p');
    if (y.content !== 'none' && grey(y.backgroundColor)) k.push('q');
    v = k.join(' ');
    if (blkKind.size > 5000) blkKind.clear();
    blkKind.set(key, v);
    return v;
  }
  function blackFb(roots) {
    if (!FB_BLACK || !isFeed()) return;
    blkCheckVer();
    const hit = [];
    for (const root of roots) for (const el of [root, ...root.querySelectorAll('div,section,header,nav,main,span')]) {
      const cn = el.className, st = el.getAttribute('style'); // 沒變的直接跳過
      if (el._jjV === blkVer && el._jjC === cn && el._jjS === st) continue;
      el._jjV = blkVer; el._jjC = cn; el._jjS = st;
      const k = blkOf(el);
      if (blkLast.get(el) === k && (!k || el.hasAttribute('data-jj-blk'))) continue;
      blkLast.set(el, k); hit.push([el, k]);
    }
    for (const [el, k] of hit) if (k) el.setAttribute('data-jj-blk', k); else el.removeAttribute('data-jj-blk');
  }
  function tick() { needSweep = false; if (document.body) blackFb([document.body]); refreshBtn(); work(posts()); shrinkTray(); hideSuggest(); }
  setInterval(() => { if (needSweep && !scrolling() && !document.hidden) cost(tick); }, 1500);
  // 網頁一直在變（載入、捲動），最多每 200ms 檢查一次，不要每一格畫面都檢查
  // 1.15.0：拖動不順——原本網頁每變一次就把全部貼文掃三遍；改成一個畫面最多一次、且至少隔 100ms（仍在畫面畫出來前做，不會閃）
  let fastQueued = false, fastLast = 0;
  // 1.17.0（使用者 12-23「loading 很慢」）：整批都看過、全藏掉時，網站的「快到底了」偵測不會再觸發，會一直轉圈。
  // 不夠一頁就把藏起來的先佔位（看不見）一下再收起來，讓網站以為捲動過、去載下一批；空的時候每 0.2 秒試一次，1.8 秒還是空的就先顯示看過的
  addStyle('[data-jj-peek][data-jj-seen-hidden],[data-jj-peek][data-jj-ad]{display:block!important;height:auto!important;max-height:none!important;visibility:hidden!important}');
  // 1.18.11（使用者 01-02「一閃一閃，就覺得很卡」）：撐開再收回時，貼文下面的轉圈會被推走又彈回來，頁面高度忽大忽小。
  // Threads 是看「最後一篇下面那個轉圈」離畫面 2000px 內就載下一批，所以只要把轉圈移開一下再放回，貼文和頁高都不動；
  // 轉圈本身藏起來，用一個固定不動的「載入中」代替（裡面有按鈕或貼文的不藏，例如「重試」）
  addStyle('[data-jj-tail]:not(:has(button,[role="button"],a,' + POST + ')){visibility:hidden!important}[data-jj-tail][data-jj-away]{transform:translateY(-99999px)!important;pointer-events:none!important}[data-jj-tail][data-jj-away="near"]{transform:translateY(var(--jj-up))!important;visibility:hidden!important}');
  // 1.18.12（手機錄影量到的真因）：快滑一下就超過 2000px，每 2～3 秒滑到底一次，下半黑 0.2～1.9 秒，下一批才一次冒出來。
  // 所以離底還有 AHEAD 就先催：轉圈先移走（網站以為離開了），再移到畫面邊上（網站以為快到底了），最後放回原位
  const AHEAD = 6000;
  let away = false;
  function nudge(last, end) {
    const t = [];
    for (let n = last && last.nextElementSibling; n; n = n.nextElementSibling) if (!n.matches(POST) && !n.querySelector(POST)) t.push(n);
    if (!t.length || away) return away;
    away = true;
    t.forEach(n => { n.setAttribute('data-jj-tail', ''); n.setAttribute('data-jj-away', ''); });
    setTimeout(() => {
      const near = end > innerHeight + 1000;
      t.forEach(n => { if (near) n.style.setProperty('--jj-up', Math.round(innerHeight - end) + 'px'); n.setAttribute('data-jj-away', near ? 'near' : ''); if (!near) n.removeAttribute('data-jj-away'); });
      setTimeout(() => { away = false; t.forEach(n => { n.removeAttribute('data-jj-away'); n.style.removeProperty('--jj-up'); }); }, near ? 80 : 0);
    }, 50);
    return true;
  }
  let waitEl = null, waitOn = false;
  function waiting(on) {
    if (SITE !== 'th' || on === waitOn || !document.body) return;
    waitOn = on;
    if (!waitEl) {
      waitEl = document.createElement('div'); waitEl.textContent = '載入中…';
      waitEl.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:2147483645;color:#999;font:14px/1.4 system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .25s';
    }
    if (!waitEl.isConnected) { document.body.appendChild(waitEl); waitEl.offsetWidth; }
    waitEl.style.transitionDelay = on ? '.3s' : '0s'; // 很快就載到的不顯示，免得又閃一下
    waitEl.style.opacity = on ? '1' : '0';
  }
  // 手指碰著時不撐開；撐開到一半碰到就馬上收回，不然會滑進空白再被彈回來
  let touching = false, peeked = null;
  const unpeek = () => { if (!peeked) return; const a = peeked; peeked = null; a.forEach(el => el.removeAttribute('data-jj-peek')); dispatchEvent(new Event('scroll')); };
  addEventListener('touchstart', () => { touching = true; unpeek(); }, { passive: true, capture: true });
  for (const t of ['touchend', 'touchcancel']) addEventListener(t, e => { touching = e.touches.length > 0; }, { passive: true, capture: true });
  let kickNow = false, kicks = 0, kickPosts = -1, emptyAt = 0, kickAt = 0, tFirst = 0, tShow = 0, kickLook = 0;
  function kickLoad() {
    if (paused || !isFeed() || document.hidden || FB_DESKTOP) return;
    if (peeked || (SITE !== 'th' && (touching || scrolling())) || (tShow && !emptyAt && !kickNow && performance.now() - kickLook < 600)) return;
    kickLook = performance.now(); kickNow = false;
    const all = posts(), hid = all.filter(el => el.hasAttribute('data-jj-seen-hidden')), ads = all.filter(el => el.hasAttribute('data-jj-ad'));
    if (all.length && !tFirst) tFirst = performance.now();
    if (!hid.length && !ads.length) { waiting(false); kicks = 0; emptyAt = 0; if (all.length && !tShow) tShow = performance.now(); return; }
    const vis = all.filter(el => !el.hasAttribute('data-jj-seen-hidden') && !el.hasAttribute('data-jj-ad') && el.offsetHeight > 0);
    if (vis.length) { emptyAt = 0; if (!tShow) tShow = performance.now(); } else if (!emptyAt) emptyAt = performance.now();
    const last = vis[vis.length - 1];
    const end = last ? last.getBoundingClientRect().bottom : 0;
    waiting(end < innerHeight - 60 && !(vis.length && kicks >= 10));
    if (SITE === 'th') {
      if (end > innerHeight + AHEAD) { kicks = 0; return; }
      if (all.length !== kickPosts) { kickPosts = all.length; kicks = 0; kickAt = Math.min(kickAt, performance.now() - 300); }
      if (kicks < 6 && performance.now() - kickAt < 600) return;
      if (kicks < 6 && (vis.length || performance.now() - emptyAt < 1800) && nudge(all[all.length - 1], end)) { kicks++; kickAt = performance.now(); return; }
      if (touching || scrolling()) return; // 移開轉圈沒用才走舊辦法，而且手停著才做
    }
    if (last && end > innerHeight * 1.2) { kicks = 0; return; }
    // 1.17.1：只撐開最後一篇看得到的「下面」那些；上面的一撐開，畫面會整個跳掉
    const peek = [...hid, ...ads].filter(el => !last || (last.compareDocumentPosition(el) & 4));
    if (!peek.length || (SITE === 'ig' && vis.length)) return; // IG 藏的還在原位，有貼文看得到就不用撐開
    if (all.length !== kickPosts) { kickPosts = all.length; if (vis.length) kicks = 0; }
    if (vis.length ? kicks >= (SITE === 'th' ? 10 : 6) : hid.length && performance.now() - emptyAt > 1800) {
      if (vis.length) return;
      for (const el of hid) { hideSet.delete(postId(el)); el.style.display = ''; el.removeAttribute('data-jj-seen-hidden'); }
      work(hid); waiting(false);
      kicks = 0; emptyAt = 0; toast('目前沒有新貼文，先顯示看過的');
      return;
    }
    if (performance.now() - kickAt < (vis.length ? 600 : performance.now() - emptyAt > 4000 ? 1500 : 0)) return;
    kicks++; kickAt = performance.now();
    peeked = peek; peek.forEach(el => el.setAttribute('data-jj-peek', ''));
    setTimeout(unpeek, 70);
  }
  if (SITE === 'th') addEventListener('scroll', e => { if (e.isTrusted) unpeek(); }, { passive: true, capture: true });
  setInterval(() => cost(kickLoad), SITE === 'th' ? 100 : 200);
  // 1.17.2（使用者 12-23「滑一滑全黑」）：IG 在還沒畫的貼文處墊一大塊 padding，快滑會衝過最後一篇、掉進空白，
  // 那裡沒有貼文「出現」，IG 就永遠不補。下面的墊高拿掉，滑再快也停在最後一篇；真的跑到沒貼文的地方就拉回最近一篇
  if (SITE === 'ig') {
    addStyle('[data-jj-list]{padding-bottom:80px!important}');
    let listEl = null, timer = 0;
    const guard = () => {
      if (!isFeed()) return;
      const all = document.querySelectorAll('article');
      if (!all.length) return;
      if (!listEl || !listEl.isConnected || !listEl.contains(all[0])) {
        listEl = null;
        for (let e = all[0].parentElement; e && e !== document.body && e.tagName !== 'MAIN'; e = e.parentElement)
          if (parseFloat(getComputedStyle(e).paddingBottom) > 300) { listEl = e; e.setAttribute('data-jj-list', ''); break; }
      }
      const h = innerHeight, bottom = all[all.length - 1].getBoundingClientRect().bottom, top = all[0].getBoundingClientRect().top;
      if (bottom < h * 0.15) scrollBy(0, bottom - h * 0.7);
      else if (top > h * 0.85 && scrollY > h * 2) scrollBy(0, top - h * 0.3);
    };
    addEventListener('scroll', e => {
      if (!e.isTrusted) return;
      clearTimeout(timer); timer = setTimeout(() => cost(guard), 120); // 1.17.4：捲動中不量位置（會逼重排版），停下來才看
    }, { passive: true });
    setInterval(() => { if (!document.hidden && !scrolling()) cost(guard); }, 1000);
  }
  // 1.17.1：只處理有變動的那幾篇。原本網頁每動一下（影片播放也算）就把全部貼文掃好幾遍，滑動會卡
  const dirty = new Set();
  let outside = false, lastOutside = 0;
  function fastPass() {
    fastQueued = false; fastLast = performance.now();
    const list = [...dirty].filter(el => el.isConnected); dirty.clear();
    if (list.length) work(list);
    if (outside && fastLast - lastOutside > 400) { outside = false; lastOutside = fastLast; refreshBtn(); shrinkTray(); hideSuggest(); }
  }
  function queueFast() {
    if (fastQueued) return;
    fastQueued = true;
    const wait = 100 - (performance.now() - fastLast);
    if (wait > 0) setTimeout(() => requestAnimationFrame(() => cost(fastPass)), wait);
    else requestAnimationFrame(() => cost(fastPass));
  }
  const mo = new MutationObserver(recs => cost(() => {
    for (const m of recs) {
      const t = m.target, p0 = t.closest && t.closest(POST), p = p0 && outer(p0);
      if (p) { dirty.add(p); continue; }
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        outside = true;
        if (n.matches(POST)) dirty.add(outer(n)); else if (n.firstElementChild) n.querySelectorAll(POST).forEach(x => dirty.add(outer(x)));
      }
    }
    needSweep = appCheck = true;
    // 1.18.11：新長出來、或字數變了的貼文，在畫到螢幕上之前就藏好、排好。1.15.0 起最慢要等 100ms，
    // 所以看過的會先冒出來再消失、沒看過的會先用原本的版面畫一次再跳。IG、FB 照舊（FB 認貼文要量高度，很貴）
    if (SITE === 'th') {
      const now = [...dirty].filter(el => { const n = el.textContent.length; if (n < 2 || el._jjNow === n) return false; el._jjNow = n; return true; });
      if (now.length) { work(now); if (now.some(isHid)) kickNow = true; }
    }
    if (dirty.size || outside) queueFast();
  }));
  function start() { mo.observe(document.documentElement, { childList: true, subtree: true }); tick(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // ---------- 提示（放在下方，不擋上面的發文框和頁籤）----------
  let toastEl;
  function toast(msg) {
    if (!document.body) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);white-space:nowrap;z-index:2147483647;background:rgba(0,0,0,.8);color:#fff;font:14px/1.4 sans-serif;padding:6px 14px;border-radius:16px;pointer-events:none;transition:opacity .3s';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg; toastEl.style.opacity = '1';
    clearTimeout(toastEl._t); toastEl._t = setTimeout(() => { toastEl.style.opacity = '0'; }, 1500);
  }

  // ---------- FB 手機版：藏掉「開啟應用程式」橫幅 ----------
  // 動態底下 FB 硬塞的大藍色按鈕。找文字剛好是這幾個字的文字節點，往上找到固定在畫面上的那層整塊藏掉。
  if (host === 'm.facebook.com') {
    const XP = ['開啟應用程式', '打开应用', '開啟 App', 'Open app', 'Open App'].map(t => `normalize-space(.)="${t}"`).join(' or ');
    setInterval(() => cost(() => {
      if (!document.body || !appCheck || scrolling()) return; // 1.18.8：網頁有變、沒在滑才找
      appCheck = false;
      const r = document.evaluate(`//body//text()[${XP}]`, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
      for (let i = 0; i < r.snapshotLength; i++) {
        const el = r.snapshotItem(i).parentElement;
        let n = el;
        while (n && n !== document.body && !/fixed|sticky/.test(getComputedStyle(n).position)) n = n.parentElement;
        const box = n && n !== document.body ? n : el.closest('[role="button"],a,button') || el;
        if (box.style.display !== 'none') box.style.setProperty('display', 'none', 'important');
      }
      // 1.7.2：FB 跳「開啟應用程式」時，底下有一層全螢幕半透明暗幕（div.dialog-screen，role=dialog）。
      // 腳本藏掉「開啟應用程式」那塊之後，這層暗幕還在：整頁變暗（2026-12-01 在 X200 Pro 的 Firefox 網頁 App 用遠端除錯確認）。
      // 判斷：role=dialog、固定在畫面上、背景半透明、裡面沒有任何字 → 是空的暗幕，藏掉。真正的對話框（發文框等）一定有字，不會被藏。
      document.querySelectorAll('[role="dialog"]').forEach(n => {
        if (n.dataset.jjBackdrop || n.style.display === 'none') return;
        const cs = getComputedStyle(n);
        if (cs.position !== 'fixed' || (n.innerText || '').trim()) return;
        const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/), a = m ? +(m[1].split(',')[3] ?? 1) : 0;
        if (a > 0.05 && a < 0.95) {
          n.dataset.jjBackdrop = '1'; n.style.setProperty('display', 'none', 'important');
          [document.documentElement, document.body].forEach(x => {
            if (getComputedStyle(x).overflow === 'hidden' || getComputedStyle(x).overflowY === 'hidden') x.style.setProperty('overflow', 'auto', 'important');
          });
        }
      });
    }), 1000);
  }

  // ---------- IG：藏「使用應用程式」底部橫幅、自動按掉「開啟通知」（1.8.0）----------
  // 以前靠 JJ Sans 字型腳本藏橫幅，但 Firefox Beta 沒裝那支，橫幅一直擋在動態底下；這裡也做一份，哪個瀏覽器都有效。
  if (SITE === 'ig') {
    const APP = new Set(['使用應用程式', '開啟應用程式', '在應用程式中開啟', '使用应用', '打开应用', 'Open app', 'Use the app', 'Open in app', 'Use app']);
    const NOTIF = /^(開啟通知|打开通知|Turn on Notifications)$/;
    const LATER = /^(稍後再說|稍后再说|Not Now|以後再說)$/;
    setInterval(() => cost(() => {
      if (!document.body || !appCheck || scrolling()) return;
      appCheck = false;
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let t = w.nextNode(); t; t = w.nextNode()) {
        const s = t.nodeValue.trim();
        if (!APP.has(s)) continue;
        const el = t.parentElement;
        if (!el || el.closest('[data-jj-app-hidden]')) continue;
        // 往上找固定在畫面上、而且矮（只有橫幅那一條）的那層；找不到就只藏按鈕
        let n = el, bar = null;
        for (; n && n !== document.body; n = n.parentElement) {
          if (/fixed|sticky/.test(getComputedStyle(n).position)) { bar = n; break; }
        }
        const box = bar && bar.getBoundingClientRect().height < 120 ? bar : (el.closest('button,[role="button"],a') || el);
        box.style.setProperty('display', 'none', 'important'); box.dataset.jjAppHidden = '1';
      }
      // 「開啟通知」對話框：按「稍後再說」
      document.querySelectorAll('[role="dialog"]').forEach(d => {
        if (d.dataset.jjNotif) return;
        const txt = [...d.querySelectorAll('h1,h2,h3,span,div')].some(x => x.children.length === 0 && NOTIF.test(x.textContent.trim()));
        if (!txt) return;
        const later = [...d.querySelectorAll('button,[role="button"]')].find(b => LATER.test(b.textContent.trim()));
        if (later) { d.dataset.jjNotif = '1'; later.click(); }
      });
    }), 1000);
  }

  // ---------- 返回防誤觸（手機） ----------
  // 使用者要：動態首頁往下滑過時，往內滑第一下先回到最上面；在最上面再滑一下就離開。
  // 做法：在首頁往下捲（且碰過畫面）時，在這一筆（墊底）上面多墊一筆空白狀態的上一頁；捲回最上面時用腳本退回墊底那筆，
  // 讓 Firefox 自己處理下一次返回（離開）。回到墊底那筆時：
  //   本來停在首頁、還沒在最上面 → 不讓網站知道，再墊一筆並捲回最上面
  //   從發文框、單篇貼文等回來 → 讓網站自己處理（FB 關發文框要靠它）
  // 不改網站自己的 state（FB 靠它還原畫面，動了會整片變灰），用 Navigation API 的 key 認墊底那筆。
  // Firefox 使用者按返回會跳過沒碰過的那幾筆，所以要等碰過畫面才墊；腳本自己的 history.back() 不受影響。
  if (matchMedia('(pointer: coarse)').matches && window.navigation) {
    let baseKey = null, lastFeed = false, touched = false, selfBack = false;
    const cur = () => navigation.currentEntry && navigation.currentEntry.key;
    const atTop = () => scrollY <= 50 && (document.scrollingElement || document.documentElement).scrollTop <= 50;
    const sync = () => {
      lastFeed = isFeed();
      if (!touched || selfBack || !lastFeed || document.readyState !== 'complete' || !navigation.currentEntry) return;
      if (!baseKey) baseKey = cur();
      const onBase = cur() === baseKey;
      const guard = !onBase && navigation.currentEntry.index > 0 &&
        navigation.entries()[navigation.currentEntry.index - 1].key === baseKey;
      if (onBase && !atTop()) history.pushState(null, '', location.href);
      else if (guard && atTop()) { selfBack = true; history.back(); setTimeout(() => { selfBack = false; }, 1500); }
    };
    setInterval(sync, 300);
    addEventListener('popstate', e => {
      if (!baseKey || cur() !== baseKey) return;
      if (selfBack) { selfBack = false; e.stopImmediatePropagation(); return; }
      if (!lastFeed) return; // 從發文框、單篇貼文等回到首頁：讓網站處理
      // 本來停在首頁、還沒在最上面又滑返回：不讓網站知道（FB 收到會整片變灰），捲回最上面
      e.stopImmediatePropagation();
      history.pushState(null, '', location.href);
      // Firefox 返回時會自己還原捲動位置，晚一點再捲、多捲幾次才蓋得過
      for (const t of [0, 150, 400]) setTimeout(() => scrollTo(0, 0), t);
      toast('已回到最上面，再滑一下就離開');
    }, true);
    addEventListener('touchend', () => { touched = true; }, { capture: true, passive: true });
  }

  // ---------- 影片快轉（1.7.0，FB／IG）----------
  // 影片左／右三分之一點兩下 ±10 秒（中間不動：IG 點兩下是按讚）；電腦 ← → ±10 秒、[ ] 減速／加速 0.25（0.5～3 倍）
  if (SITE === 'fb' || SITE === 'ig') {
    let vh = null, vhT = 0;
    const vHint = (text, x, y) => {
      if (!vh) { vh = document.createElement('div'); vh.style.cssText = 'position:fixed;z-index:2147483647;transform:translate(-50%,-50%);padding:12px 20px;border-radius:24px;background:rgba(0,0,0,.6);color:#fff;font:600 20px/1 system-ui,sans-serif;pointer-events:none;transition:opacity .2s ease;opacity:0'; }
      const host = document.fullscreenElement || document.body; if (vh.parentNode !== host) host.appendChild(vh);
      vh.textContent = text; vh.style.left = x + 'px'; vh.style.top = y + 'px'; vh.style.opacity = '1';
      clearTimeout(vhT); vhT = setTimeout(() => { vh.style.opacity = '0'; }, 700);
    };
    const inR = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    const videoAt = (x, y) => [...document.querySelectorAll('video')].find(v => { const r = v.getBoundingClientRect(); return r.width > 80 && r.height > 80 && inR(r, x, y); });
    const mainVideo = () => {   // 按鍵控制的對象：正在播的、畫面上露最多的那支
      let best = null, bestA = 0;
      document.querySelectorAll('video').forEach(v => {
        const r = v.getBoundingClientRect();
        const a = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
        const score = a * (v.paused ? 1 : 4);
        if (score > bestA) { bestA = score; best = v; }
      });
      return best;
    };
    const seekBy = (v, d) => { v.currentTime = Math.max(0, Math.min(isFinite(v.duration) ? v.duration : 1e9, v.currentTime + d)); };
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const t = e.target; if (t && t.closest && t.closest('input,textarea,[contenteditable=""],[contenteditable="true"]')) return;
      if (!['ArrowLeft', 'ArrowRight', '[', ']'].includes(e.key)) return;
      const v = mainVideo(); if (!v) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const r = v.getBoundingClientRect(), cy = r.top + r.height / 2;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const left = e.key === 'ArrowLeft'; seekBy(v, left ? -10 : 10);
        vHint(left ? '−10 秒' : '+10 秒', left ? r.left + r.width / 4 : r.left + r.width * 3 / 4, cy);
      } else {
        const r2 = Math.round(Math.max(0.5, Math.min(3, v.playbackRate + (e.key === ']' ? 0.25 : -0.25))) * 100) / 100;
        v.playbackRate = r2; v.defaultPlaybackRate = r2;
        vHint(r2 + ' 倍速', r.left + r.width / 2, cy);
      }
    }, true);
    let last = { t: 0, x: 0, y: 0 };
    addEventListener('click', e => {
      const v = videoAt(e.clientX, e.clientY); if (!v) return;
      const r = v.getBoundingClientRect(), third = (e.clientX - r.left) / r.width;
      const now = Date.now(), near = Math.abs(e.clientX - last.x) < 60 && Math.abs(e.clientY - last.y) < 60;
      if (now - last.t < 350 && near && (third < 1 / 3 || third > 2 / 3)) {
        e.preventDefault(); e.stopImmediatePropagation();
        const left = third < 1 / 3; seekBy(v, left ? -10 : 10);
        const was = last.wasPaused;   // 第一下網站可能切了播放／暫停，切回來
        [0, 300, 600].forEach(ms => setTimeout(() => { if (v.paused !== was) (was ? v.pause() : v.play().catch(() => {})); }, ms));
        vHint(left ? '−10 秒' : '+10 秒', left ? r.left + r.width / 4 : r.left + r.width * 3 / 4, r.top + r.height / 2);
        last = { t: 0, x: 0, y: 0 };
        return;
      }
      last = { t: now, x: e.clientX, y: e.clientY, wasPaused: v.paused };
    }, true);
    addEventListener('dblclick', e => {   // 電腦點兩下：左右三分之一是快轉，不要再觸發網站自己的（全螢幕／按讚）
      const v = videoAt(e.clientX, e.clientY); if (!v) return;
      const r = v.getBoundingClientRect(), third = (e.clientX - r.left) / r.width;
      if (third < 1 / 3 || third > 2 / 3) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
  }

  // ---------- 下拉：不重新載入，藏掉看過的 ----------
  const PULL = 70;
  let y0 = null, dy = 0, ind;
  function indicator() {
    if (!ind) {
      ind = document.createElement('div');
      ind.style.cssText = 'position:fixed;left:50%;top:0;width:40px;height:40px;margin-left:-20px;border-radius:50%;background:#fff;color:#333;box-shadow:0 2px 6px rgba(0,0,0,.35);z-index:2147483647;display:flex;align-items:center;justify-content:center;font:22px/1 sans-serif;pointer-events:none;opacity:0';
      document.body.appendChild(ind);
    }
    return ind;
  }
  function atTop() { return (document.scrollingElement || document.documentElement).scrollTop <= 0; }
  function blocked(t) {
    // 打字、看大圖／限時動態、在有自己捲軸的面板裡，都不接手
    if (!t || !t.closest) return false;
    if (t.closest('input,textarea,[contenteditable=""],[contenteditable="true"],[role=dialog],video')) return true;
    for (let el = t; el && el !== document.body; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 4 && el.scrollTop > 0 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) return true;
    }
    return false;
  }
  addEventListener('touchstart', e => {
    y0 = (e.touches.length === 1 && isFeed() && atTop() && !blocked(e.target)) ? e.touches[0].clientY : null; dy = 0;
  }, { passive: true, capture: true });
  addEventListener('touchmove', e => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0 || !atTop()) { if (dy < 0) y0 = null; if (ind) ind.style.opacity = '0'; return; }
    e.preventDefault(); // 擋掉 Firefox 自己的整頁重新載入
    const d = Math.min(dy, PULL * 1.6);
    const i = indicator();
    i.style.opacity = String(Math.min(1, d / PULL));
    i.style.transform = 'translateY(' + (d * 0.8) + 'px)';
    i.textContent = dy >= PULL ? '↻' : '↓';
  }, { passive: false, capture: true });
  addEventListener('touchend', () => {
    if (y0 === null) return;
    const go = dy >= PULL; y0 = null;
    if (ind) { ind.style.opacity = '0'; ind.style.transform = ''; }
    if (go) refresh();
  }, { passive: true, capture: true });

  function visiblePosts() {
    const h = innerHeight;
    return posts().filter(el => { if (el.style.display === 'none' || isHid(el)) return false; const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < h && r.height > 0; });
  }
  // Threads 首頁鈕：已在首頁時點它，Threads 會向伺服器抓一批新的動態（不用整頁重新載入）
  function thHomeLink() {
    const links = [...document.querySelectorAll('a[href="/"]')];
    return links.find(a => /首頁|首页|Home/i.test((a.getAttribute('aria-label') || '') + ' ' + [...a.querySelectorAll('[aria-label]')].map(x => x.getAttribute('aria-label')).join(' '))) || links[0];
  }
  function igHomeLink() {
    const links = [...document.querySelectorAll('a[href="/"]')];
    return links.find(a => /首頁|首页|Home/i.test((a.getAttribute('aria-label') || '') + ' ' + [...a.querySelectorAll('[aria-label]')].map(x => x.getAttribute('aria-label')).join(' '))) || links[0] || null;
  }
  function fbHomeLink() {
    if (FB_DESKTOP) return null;
    return document.querySelector('a[href="/"], a[href^="/home.php"], [aria-label*="首頁"]');
  }
  function refresh() {
    // 畫面上這幾篇算看過
    visiblePosts().forEach(el => markSeen(postId(el)));
    seen.forEach(id => hideSet.add(id));
    let wait = 1500;
    if (SITE !== 'th') {
      // 1.9.0：FB、IG 也點站內首頁鈕，讓網站自己抓新貼文，不整頁重新載入
      const home = SITE === 'ig' ? igHomeLink() : fbHomeLink();
      if (home) {
        const before = new Set(posts().map(postId).filter(Boolean));
        home.click();
        hideSeen(true);
        (document.scrollingElement || document.documentElement).scrollTop = 0;
        toast('抓新貼文中…');
        waitFresh(8000, before);
        return;
      }
    }
    if (SITE === 'th') {
      // 1.8.0：以前只藏看過的、露出頁面裡早就載好的舊串文（常是十幾小時前的），抓不到新的。
      // 改成：有「查看另外 N 則串文」就點它；沒有就點首頁鈕，讓 Threads 抓新動態；看過的照樣藏掉。
      const s = [...document.querySelectorAll('span')].find(x => /^查看(另外)?.{0,12}(串文|貼文)/.test(x.textContent.trim()));
      const b = s && s.closest('[role=button],a,button');
      const home = !b && thHomeLink();
      if (b || home) {
        const before = new Set(posts().map(postId).filter(Boolean));
        (b || home).click(); wait = 8000;
        hideSeen(true);
        (document.scrollingElement || document.documentElement).scrollTop = 0;
        toast('抓新串文中…');
        waitFresh(wait, before);
        return;
      }
    }
    const n = hideSeen(true);
    (document.scrollingElement || document.documentElement).scrollTop = 0;
    toast(n ? '跳過 ' + n + ' 篇看過的' : '更新中…');
    waitFresh(wait);
  }
  // 限時內沒有還沒看過的貼文出現，才整頁重新載入
  // before：點首頁鈕前就在頁面上的串文，不算新的
  function waitFresh(limit, before) {
    const t0 = Date.now();
    (function check() {
      hideSeen(true);
      const fresh = visiblePosts().some(el => { const id = postId(el); return id && !seen.has(id) && !(before && before.has(id)); });
      if (fresh) { if (limit > 1500) toast('已更新'); return; }
      if (Date.now() - t0 > limit) { toast('目前沒有新貼文'); return; }
      setTimeout(check, 200);
    })();
  }
})();

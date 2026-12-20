/* Declutter - common/tagrules.js: one list of tags and users for Lofter,
 * Tumblr and AO3, each line set to censor, blur or always show; tag display
 * names; the "N hidden · Show" pill and the count on the toolbar icon.
 *
 * chrome.storage.local:
 *   sdxHide       lines to censor (the post is hidden completely)
 *   sdxBlur       lines to blur (the post stays, blurred, until you click it)
 *   sdxShow       lines to always show: exceptions that win over everything
 *                 else, including the presets and each site's own lists
 *   sdxMediaOnly  true: blur only a post's pictures and videos, not its text
 *   sdTagAliases  lines "Original tag => Shown as" (all three sites)
 * A line is a tag, or a user when it starts with @. Tags: case-insensitive,
 * a line matches every tag containing it, "=tag" only that exact tag.
 *
 *   sdRules.judge({ tags, users, hideTags, hideUsers, presetTags, siteMode })
 *     -> 'hide' | 'blur' | ''          (sdRules.why() says why: 'list' | 'preset')
 *   sdRules.mark(el, verdict, lang)   puts or takes away the blur
 *   sdRules.report(hidden, lang)      the pill and the toolbar count
 *   sdRules.alias(tag)                its display name, or ''
 *   sdRules.rename(link, tag[, shown]) shows a tag link by its display name
 */
(() => {
  'use strict';
  if (self.sdRules) return;
  const root = document.documentElement;
  const squash = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const norm = (s) => squash(s).toLowerCase().replace(/^[#●·•\s]+/, '');
  const normUser = (s) => norm(s).replace(/^@/, '').replace(/^https?:\/\//, '').replace(/\.(lofter|tumblr)\.com.*$/, '').replace(/^www\.tumblr\.com\//, '').replace(/\/.*$/, '');

  const empty = () => ({ tags: [], users: [] });
  let rules = { hide: empty(), blur: empty(), show: empty() };
  let aliases = new Map();
  const listeners = [];
  let lastWhy = '';

  function parse(lines) {
    const out = empty();
    for (const raw of Array.isArray(lines) ? lines : []) {
      const line = squash(raw);
      if (!line) continue;
      if (line.startsWith('@')) { const u = normUser(line); if (u) out.users.push(u); }
      else { const t = norm(line); if (t && t !== '=' && t !== '~') out.tags.push(t); }
    }
    return out;
  }

  // Does tag t (lowercased) match entry e?
  const hits = (t, e) => (e.startsWith('=') ? t === e.slice(1) : t.includes(e.startsWith('~') ? e.slice(1) : e));

  function judge({ tags = [], users = [], hideTags = [], hideUsers = [], presetTags = [], siteMode = 'hide' }) {
    lastWhy = '';
    const us = users.map(normUser).filter(Boolean);
    if (us.some((u) => rules.show.users.includes(u))) return '';
    // Tags matching an "always show" line don't count against the post.
    const ts = tags.map(norm).filter((t) => t && !rules.show.tags.some((e) => hits(t, e)));
    const any = (tagList, userList) => ts.some((t) => tagList.some((e) => hits(t, e))) || us.some((u) => userList.includes(u));
    if (any(rules.hide.tags, rules.hide.users)) { lastWhy = 'list'; return 'hide'; }
    let site = '';
    if ((hideTags.length || hideUsers.length) && any(hideTags, hideUsers.map(normUser))) { site = siteMode === 'blur' ? 'blur' : 'hide'; lastWhy = 'list'; }
    else if (presetTags.length && any(presetTags, [])) { site = siteMode === 'blur' ? 'blur' : 'hide'; lastWhy = 'preset'; }
    if (site === 'hide') return 'hide';
    if (site === 'blur') return 'blur';
    if (any(rules.blur.tags, rules.blur.users)) { lastWhy = 'list'; return 'blur'; }
    return '';
  }

  const LABELS = {
    en: { list: 'Blurred · your list · click to show', preset: 'Blurred · preset · click to show' },
    zh: { list: '已模糊 · 你的列表 · 点击显示', preset: '已模糊 · 预设 · 点击显示' }
  };
  // Blur: the element keeps its place; clicking it once shows it.
  function mark(el, verdict, lang, why) {
    if (!el) return;
    if (verdict === 'blur') {
      const label = (LABELS[lang] || LABELS.en)[why || lastWhy || 'list'] || LABELS.en.list;
      if (el.getAttribute('data-sdx') !== 'blur') el.setAttribute('data-sdx', 'blur');
      if (el.getAttribute('data-sdx-label') !== label) el.setAttribute('data-sdx-label', label);
    } else if (el.getAttribute('data-sdx') === 'blur') {
      el.removeAttribute('data-sdx');
      el.removeAttribute('data-sdx-open');
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target && e.target.closest && e.target.closest('[data-sdx="blur"]:not([data-sdx-open])');
    if (!el) return;
    // pictures-only: text and links stay usable, a click on a picture shows the post
    if (root.hasAttribute('data-sdx-media') && !e.target.closest('img, video, canvas, picture, figure, [style*="background-image"]')) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    el.setAttribute('data-sdx-open', '');
  }, true);

  // "N hidden · Show" in the corner, and the count on the toolbar icon.
  let pill = null;
  let lastCount = -1;
  let pillLang = 'en';
  function drawPill() {
    const open = root.hasAttribute('data-sdx-reveal');
    const n = lastCount;
    pill.textContent = pillLang === 'zh'
      ? (open ? '正在显示 ' + n + ' 篇隐藏的文章 · 重新隐藏' : '已隐藏 ' + n + ' 篇 · 显示')
      : (open ? 'Showing ' + n + ' hidden · hide again' : n + ' hidden · show');
  }
  function report(hidden, lang, opts) {
    pillLang = lang || 'en';
    if (hidden !== lastCount) {
      lastCount = hidden;
      try { chrome.runtime.sendMessage({ type: 'sdx-count', n: hidden }, () => void chrome.runtime.lastError); } catch (e) { /* reloaded */ }
    }
    if (opts && opts.noPill) return;
    if (!hidden) {
      if (pill) pill.hidden = true;
      root.removeAttribute('data-sdx-reveal');
      return;
    }
    if (!pill) {
      pill = document.createElement('button');
      pill.type = 'button';
      pill.id = 'sdx-pill';
      pill.addEventListener('click', () => { root.toggleAttribute('data-sdx-reveal'); drawPill(); });
      (document.body || root).appendChild(pill);
    }
    pill.hidden = false;
    drawPill();
  }

  const alias = (tag) => aliases.get(norm(tag)) || '';

  // Show a tag link by its display name (or put its own text back). `tag` is
  // the tag's real name; a leading # or • in the link stays.
  function textNodeOf(a) {
    const walk = document.createTreeWalker(a, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
    return walk.nextNode();
  }
  function rename(a, tag, shown) {
    const want = shown || alias(tag);
    const node = textNodeOf(a);
    if (!node) return;
    if (!want) {
      if (a.hasAttribute('data-sd-text')) {
        node.nodeValue = a.getAttribute('data-sd-text');
        a.removeAttribute('data-sd-text');
        if (a.getAttribute('data-sd-title') === '1') { a.removeAttribute('title'); a.removeAttribute('data-sd-title'); }
      }
      return;
    }
    const orig = a.hasAttribute('data-sd-text') ? a.getAttribute('data-sd-text') : node.nodeValue;
    const prefix = (/^\s*[#＃●·•]*\s*/.exec(orig) || [''])[0];
    const next = prefix + want;
    if (node.nodeValue === next) return;
    if (!a.hasAttribute('data-sd-text')) {
      a.setAttribute('data-sd-text', orig);
      if (!a.hasAttribute('title')) { a.title = squash(tag); a.setAttribute('data-sd-title', '1'); }
    }
    node.nodeValue = next;
  }

  function load() {
    try {
      chrome.storage.local.get({ sdxHide: [], sdxBlur: [], sdxShow: [], sdxMediaOnly: false, sdTagAliases: [] }, (v) => {
        rules = { hide: parse(v.sdxHide), blur: parse(v.sdxBlur), show: parse(v.sdxShow) };
        root.toggleAttribute('data-sdx-media', !!v.sdxMediaOnly);
        aliases = new Map();
        for (const line of v.sdTagAliases || []) {
          const m = /^(.+?)\s*(?:=>|→|->)\s*(.*)$/.exec(String(line));
          if (m && squash(m[1]) && squash(m[2])) aliases.set(norm(m[1]), squash(m[2]));
        }
        listeners.forEach((f) => f());
      });
    } catch (e) { /* extension reloaded */ }
  }
  load();
  try {
    chrome.storage.onChanged.addListener((c, area) => {
      if (area === 'local' && (c.sdxHide || c.sdxBlur || c.sdxShow || c.sdxMediaOnly || c.sdTagAliases)) load();
    });
  } catch (e) { /* extension reloaded */ }

  self.sdRules = {
    judge,
    why: () => lastWhy,
    mark,
    report,
    alias,
    rename,
    onChange: (f) => listeners.push(f),
    hasTagRules: () => !!(rules.hide.tags.length || rules.blur.tags.length),
    hasRules: () => !!(rules.hide.tags.length || rules.blur.tags.length || rules.hide.users.length || rules.blur.users.length)
  };
})();

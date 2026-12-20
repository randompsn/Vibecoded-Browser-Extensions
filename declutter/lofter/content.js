/* Declutter - lofter/content.js
 *
 * Page work that needs a look at the content:
 *  - marks pictures drawn as CSS backgrounds (data-ld-media) so dark mode and
 *    grayscale treat them like <img>
 *  - dark mode on blogs whose theme is light
 *  - right sidebar: only the dashboard links you keep
 *  - search suggestions: only the 标签 column
 *  - tag pages: only the 参与 count in the header
 *  - remembers your blog name for the home-page redirect (early.js)
 * It only sets data-* attributes and edits one text node, so it can't break
 * Lofter's own scripts.
 */
self.SD_READY.then(() => {
  'use strict';

  const www = location.hostname === 'www.lofter.com';
  const html = document.documentElement;

  /* ---------------- pictures drawn as backgrounds ---------------- */

  const CONTENT_IMAGE = /imglf|lf127\.net\/img|nosdn|nos\.netease\.com/i;
  function markBackgroundPictures() {
    for (const el of document.querySelectorAll('[style*="url("]:not([data-ld-media])')) {
      const bg = el.style.backgroundImage || '';
      if (!bg.includes('url(')) continue;
      const r = el.getBoundingClientRect();
      if (CONTENT_IMAGE.test(bg) || (r.width >= 120 && r.height >= 120)) el.setAttribute('data-ld-media', '');
    }
  }

  /* ---------------- dark mode on light blog themes ---------------- */

  function parseRgba(s) {
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(s || '');
    return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] } : null;
  }

  // The colour behind the middle of the page.
  function pageBackground() {
    let el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
    for (; el; el = el.parentElement) {
      const c = parseRgba(getComputedStyle(el).backgroundColor);
      if (c && c.a > 0.5) return c;
    }
    for (const e of [document.body, html]) {
      const c = e && parseRgba(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0.5) return c;
    }
    return { r: 255, g: 255, b: 255 };
  }

  let darkDecided = false;
  function decideDark() {
    if (www || darkDecided || !document.body || !sdOn('lofterDark')) return;
    darkDecided = true;
    const c = pageBackground();
    const light = (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255 > 0.5;
    html.toggleAttribute('data-ld-dark', light);
  }

  /* ---------------- right sidebar: keep only these links ---------------- */

  const KEEP = [
    /\/blog\/[^/?#]+\/?$/,            // 文章
    /\/front\/homesite\/collect/,     // 合集
    /^\/like\/?$/,                    // 喜欢
    /^\/time\//,                      // 自动发布
    /^\/draft\//,                     // 草稿
    /^\/theme\//,                     // 个人主页设置
    /^\/postmanage\//                 // 批量管理文章
  ];

  function trimSidebar() {
    const side = document.getElementById('rside');
    if (!side) return;
    const keep = new Set();
    for (const a of side.querySelectorAll('a[href]')) {
      if (!KEEP.some((re) => re.test(a.pathname))) continue;
      keep.add(a.closest('[class*="listItem"], li') || a);
    }
    const keepList = [...keep];
    const holdsKept = (el) => keepList.some((k) => el === k || el.contains(k));
    const visit = (parent) => {
      for (const child of parent.children) {
        if (keep.has(child)) {
          child.removeAttribute('data-ld-hide');
        } else if (holdsKept(child)) {
          child.removeAttribute('data-ld-hide');
          visit(child);
        } else if (!child.hasAttribute('data-ld-hide')) {
          child.setAttribute('data-ld-hide', '');
        }
      }
    };
    visit(side);
  }

  /* ---------------- top bar: nothing left of the search box ---------------- */

  function trimTopBar() {
    const input = document.querySelector('#lofter-top-bar input');
    if (!input) return;
    let box = input;
    while (box.parentElement && !box.parentElement.querySelector(':scope > h1')) box = box.parentElement;
    if (!box.parentElement) return;
    for (let prev = box.previousElementSibling; prev; prev = prev.previousElementSibling) {
      if (!prev.hasAttribute('data-ld-hide')) prev.setAttribute('data-ld-hide', '');
    }
  }

  /* ---------------- search suggestions: 标签 only ---------------- */

  const OTHER_COLUMNS = /^\s*相关的(?:人|文章)\s*$/;
  function searchTagsOnly() {
    const bar = document.getElementById('lofter-top-bar');
    if (!bar) return;
    const walker = document.createTreeWalker(bar, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!OTHER_COLUMNS.test(n.data)) continue;
      // Climb to the column: stop below the block that also holds another
      // column's "相关的…" heading.
      let col = n.parentElement;
      while (col.parentElement && col.parentElement !== bar && (col.parentElement.textContent.match(/相关的/g) || []).length < 2) col = col.parentElement;
      if (!col.parentElement || col.parentElement === bar) continue;
      col.setAttribute('data-ld-hide', '');
      const prev = col.previousElementSibling;
      if (prev && !prev.textContent.trim()) prev.setAttribute('data-ld-hide', ''); // the divider before it
      for (let up = col.parentElement, i = 0; up && i < 2; up = up.parentElement, i++) up.setAttribute('data-ld-tags-only', '');
    }
  }

  /* ---------------- small things in the top bar and posts ---------------- */

  function trimBits() {
    // The "NEW" tag inside the search box
    for (const s of document.querySelectorAll('#lofter-top-bar span:not([data-ld-hide])')) {
      if (!s.childElementCount && s.textContent.trim() === 'NEW') s.setAttribute('data-ld-hide', '');
    }
    // 热度(…) under each post
    for (const s of document.querySelectorAll('.w-opt span.opti:not([data-ld-hide])')) {
      if (/^热度/.test(s.textContent.trim())) s.setAttribute('data-ld-hide', '');
    }
  }

  /* ---------------- hidden tags and users ---------------- */

  // Lists live in chrome.storage.local (edit them from the toolbar popup):
  //   ldBlockTags   your tags, case-insensitive: an entry hides every tag containing it; "=word" only that exact tag
  //   ldBlockUsers  blog addresses (name.lofter.com or just "name") or nicknames
  //   ldPresets     ids of ready-made lists from presets.js that are switched on
  //   ldPresetTags  { id: [...] } your edited copy of a preset's tags (replaces presets.js's list)
  let blockTags = [];
  let blockUsers = [];
  let ownTags = []; // your own list (without the presets)
  let presetTags = [];
  let blockMode = 'hide'; // what this site's lists and presets do: 'hide' or 'blur'
  const rules = self.sdRules || null; // common/tagrules.js: the list shared with Tumblr and AO3
  const storage = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) || null;
  const PRESETS = (typeof self !== 'undefined' && self.LD_PRESETS) || {};
  const DEFAULTS = { ldBlockTags: [], ldBlockUsers: [], ldPresets: Object.keys(PRESETS), ldPresetTags: {}, ldMode: 'hide' };

  const norm = (s) => String(s || '').trim().replace(/^[#●·•\s]+/, '').toLowerCase();
  const tagOfLink = (a) => {
    try { return decodeURIComponent(a.pathname.replace(/^\/tag\//, '').split('/')[0]); } catch (e) { return norm(a.textContent); }
  };

  function setLists(v) {
    const edited = v.ldPresetTags || {};
    const preset = (v.ldPresets || []).flatMap((id) => (PRESETS[id] && (Array.isArray(edited[id]) ? edited[id] : PRESETS[id].tags)) || []);
    const clean = (list) => [...new Set(list.map(norm).filter((t) => t && t !== '=' && t !== '~'))];
    ownTags = clean(v.ldBlockTags || []);
    presetTags = clean(preset);
    blockTags = clean([...(v.ldBlockTags || []), ...preset]);
    blockMode = v.ldMode === 'blur' ? 'blur' : 'hide';
    blockUsers = (v.ldBlockUsers || []).map((u) => norm(u).replace(/^https?:\/\//, '').replace(/\.lofter\.com.*$/, '').replace(/\/.*$/, '')).filter(Boolean);
    // scroll.js (in the page's own world) reads the lists from here to clean
    // the search box's suggestions before they are shown
    document.documentElement.setAttribute('data-ld-block', JSON.stringify({ tags: blockTags, users: blockUsers }));
  }

  // The first blocked tag among `tags`, or ''. A list entry hides every tag
  // that contains it ("杰佣" also hides "杰佣同人文"); an entry starting with
  // "=" hides only that exact tag. ("~" from older versions means the same as
  // no prefix.)
  function blockedTag(tags) {
    for (const raw of tags) {
      const t = norm(raw);
      if (!t) continue;
      for (const b of blockTags) {
        if (b.startsWith('=') ? t === b.slice(1) : t.includes(b.startsWith('~') ? b.slice(1) : b)) return raw;
      }
    }
    return '';
  }
  const tagBlocked = (tags) => !!blockedTag(tags);

  const blogOf = (a) => {
    const m = a && /^([a-z0-9-]+)\.lofter\.com$/i.exec(a.hostname);
    return m && m[1] !== 'www' ? m[1].toLowerCase() : '';
  };
  const userBlocked = (blog, nick) => blockUsers.some((u) => u === blog || (nick && u === norm(nick)));

  function addToList(key, value, done) {
    storage.get({ [key]: [] }, (v) => {
      const list = v[key] || [];
      if (!list.map(norm).includes(norm(value))) list.push(value);
      storage.set({ [key]: list }, done);
    });
  }
  function removeFromList(key, value) {
    storage.get({ [key]: [] }, (v) => storage.set({ [key]: (v[key] || []).filter((x) => norm(x) !== norm(value)) }));
  }

  // A short note at the bottom of the window with an undo link.
  let toastTimer = 0;
  function toast(text, undo) {
    let box = document.getElementById('ld-toast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'ld-toast';
      document.body.appendChild(box);
    }
    box.textContent = text + ' ';
    if (undo) {
      const a = document.createElement('a');
      a.href = 'javascript:void 0';
      a.textContent = '撤销';
      a.addEventListener('click', (e) => { e.preventDefault(); undo(); box.hidden = true; });
      box.appendChild(a);
    }
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, 6000);
  }

  // Tags of grid tiles aren't on the page; background.js reads them from the
  // post's own page. Cached here for this page view.
  const tileTags = new Map(); // post url -> array | 'pending'

  function postsOnPage() {
    const out = [];
    for (const post of document.querySelectorAll('#main > .m-mlist:not(#tagpageheader), .m-postlst > .m-mlist')) {
      const author = post.querySelector('a.publishernick');
      if (!author) continue;
      const tags = [...post.querySelectorAll('a[href*="/tag/"]')].map(tagOfLink);
      out.push({ el: post, author, blog: blogOf(author), nick: author.textContent, tags, slot: post.querySelector('.w-opt .optb') || post.querySelector('.w-who') });
    }
    for (const tile of document.querySelectorAll('.archiveitm')) {
      const author = tile.querySelector('.info a.name') || tile.querySelector('.info a[href*=".lofter.com"]');
      if (!author) continue;
      const blog = blogOf(author);
      const m = /showPostLayer\(this,\s*'([^']+)'/.exec((tile.querySelector('a.fullnk') || {}).getAttribute?.('onclick') || '');
      const url = m && blog ? 'https://' + blog + '.lofter.com/post/' + m[1] : '';
      out.push({ el: tile, author, blog, nick: author.textContent, tags: null, url, slot: tile.querySelector('.info') });
    }
    return out;
  }

  function requestTags(url) {
    if (!url || tileTags.has(url) || !chrome.runtime || !chrome.runtime.sendMessage) return;
    tileTags.set(url, 'pending');
    chrome.runtime.sendMessage({ type: 'ld-tags', url }, (tags) => {
      if (chrome.runtime.lastError) { tileTags.delete(url); return; }
      tileTags.set(url, Array.isArray(tags) ? tags : []);
      queue();
    });
  }

  function blockAuthorButton(slot, blog, nick, className) {
    if (!slot || !blog || slot.querySelector(':scope > .ld-block-btn')) return;
    const b = document.createElement('a');
    b.className = 'ld-block-btn' + (className ? ' ' + className : '');
    b.href = 'javascript:void 0';
    b.textContent = '屏蔽作者';
    const who = (nick || '').trim() || blog;
    b.title = '屏蔽 ' + who + '（' + blog + '.lofter.com）的所有文章';
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!confirm('屏蔽「' + who + '」(' + blog + '.lofter.com) 的所有文章？\n可以在扩展的弹出窗口里撤销。')) return;
      addToList('ldBlockUsers', blog, () => toast('已屏蔽作者 ' + who, () => removeFromList('ldBlockUsers', blog)));
    });
    slot.appendChild(b);
  }

  // A small × after every tag link in a post: one click adds the tag to the list.
  function tagButtons(links) {
    for (const a of links) {
      if (a.hasAttribute('data-ld-tagbtn') || a.closest('#lofter-top-bar, .ld-block-btn, #ld-toast')) continue;
      const tag = tagOfLink(a);
      if (!tag) continue;
      a.setAttribute('data-ld-tagbtn', '');
      const x = document.createElement('a');
      x.className = 'ld-tag-x';
      x.href = 'javascript:void 0';
      x.textContent = '×';
      x.title = '屏蔽标签「' + tag + '」';
      x.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        addToList('ldBlockTags', tag, () => toast('已屏蔽标签 #' + tag, () => removeFromList('ldBlockTags', tag)));
      });
      a.insertAdjacentElement('afterend', x);
    }
  }

  // 'hide', 'blur' or '' for a post: the shared list (censor / blur / always
  // show) together with this site's lists and presets (blockMode).
  function judgePost(tags, blog, nick) {
    if (rules) return rules.judge({ tags, users: [blog, nick].filter(Boolean), hideTags: ownTags, hideUsers: blockUsers, presetTags, siteMode: blockMode });
    return userBlocked(blog, nick) || (tags.length > 0 && tagBlocked(tags)) ? 'hide' : '';
  }

  // 折叠长文: a post taller than 900px is cut to 600px with a 展开全文 button
  const repostOf = new WeakMap();
  const foldChecks = new WeakMap(); // post -> times its height was measured
  function foldLong(post) {
    if (!sdOn('lofterFoldLong') && !post.hasAttribute('data-ld-long')) return;
    const body = post.querySelector('.mlistcnt');
    if (!body || post.hasAttribute('data-ld-open')) return;
    // Measuring forces a layout: a post is measured at most 3 times (its
    // pictures may still be loading the first time), then left alone.
    const n = foldChecks.get(post) || 0;
    if (n >= 3 && sdOn('lofterFoldLong')) return;
    foldChecks.set(post, n + 1);
    const want = sdOn('lofterFoldLong') && !post.closest('.archiveitm') && body.scrollHeight > 900;
    if (want === post.hasAttribute('data-ld-long')) return;
    post.toggleAttribute('data-ld-long', want);
    let btn = post.querySelector(':scope .ld-long-btn');
    if (want && !btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ld-long-btn';
      btn.textContent = '展开全文';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        post.setAttribute('data-ld-open', '');
        post.removeAttribute('data-ld-long');
        btn.remove();
      });
      body.insertAdjacentElement('afterend', btn);
    } else if (!want && btn) btn.remove();
  }

  function filterPosts() {
    if (!storage) return;
    let hiddenCount = 0;
    for (const p of postsOnPage()) {
      blockAuthorButton(p.slot, p.blog, p.nick);
      let tags = p.tags;
      if (!tags && p.url && (blockTags.length || (rules && rules.hasTagRules())) && !userBlocked(p.blog, p.nick)) {
        const known = tileTags.get(p.url);
        if (known === undefined) requestTags(p.url);
        tags = Array.isArray(known) ? known : [];
      }
      const verdict = judgePost(tags || [], p.blog, p.nick);
      // 只看原创: a repost shows "转载自" in its author line
      // (worked out once per post: reading styles on every change slowed pages down)
      let repost = repostOf.get(p.el);
      if (repost === undefined) {
        repost = !!p.el.querySelector('.w-who') && [...p.el.querySelectorAll('.w-who .whosep')].some((e) => /转载自/.test(e.textContent) && (e.style.display ? e.style.display !== 'none' : getComputedStyle(e).display !== 'none'));
        repostOf.set(p.el, repost);
      }
      const hideRepost = repost && sdOn('lofterOriginals');
      if (hideRepost !== p.el.hasAttribute('data-ld-repost')) p.el.toggleAttribute('data-ld-repost', hideRepost);
      foldLong(p.el);
      const hide = verdict === 'hide';
      if (hide !== p.el.hasAttribute('data-ld-blocked')) p.el.toggleAttribute('data-ld-blocked', hide);
      if (rules) rules.mark(p.el, hide ? '' : verdict, 'zh');
      if (hide) hiddenCount++;
    }
    // Tag suggestions under the search box: hidden tags don't show up
    for (const link of document.querySelectorAll('#lofter-top-bar a[href*="/tag/"]')) {
      let item = link;
      while (item.parentElement && item.parentElement.childElementCount === 1 && item.parentElement.id !== 'lofter-top-bar') item = item.parentElement;
      const hide = tagBlocked([tagOfLink(link)]);
      if (hide !== item.hasAttribute('data-ld-blocked')) item.toggleAttribute('data-ld-blocked', hide);
    }
    if (rules) rules.report(hiddenCount, 'zh');
    // Display names for tags (the list shared with Tumblr and AO3)
    if (rules) for (const a of document.querySelectorAll('.w-opt a[href*="/tag/"], .m-popcont a[href*="/tag/"]')) rules.rename(a, tagOfLink(a));
    // Tag buttons in feed posts and in the post window that opens from a grid tile
    tagButtons(document.querySelectorAll('.w-opt a[href*="/tag/"]'));
    // Author button in the post window
    for (const pop of document.querySelectorAll('.m-popcont')) {
      const author = [...pop.querySelectorAll('a[href]')].find((a) => blogOf(a) && a.textContent.trim());
      if (author) blockAuthorButton(author.parentElement, blogOf(author), author.textContent, 'ld-block-inline');
    }
  }

  /* ---------------- a single post on a blog (name.lofter.com/post/...) ---------------- */

  const onPostPage = !www && /^\/post\//.test(location.pathname);
  const pageBlog = !www ? location.hostname.split('.')[0].toLowerCase() : '';
  let myBlog = '';
  let shownAnyway = false;

  function postPageTags() {
    const linked = [...document.querySelectorAll('a[href*="/tag/"]')].filter((a) => !a.closest('#ld-toast, #ld-post-cover')).map(tagOfLink);
    const meta = document.querySelector('meta[name="keywords" i], meta[name="Keywords"]');
    const words = meta ? meta.content.split(/[,，]/).map((s) => s.trim()).filter(Boolean) : [];
    const both = words.filter((w) => linked.includes(w));
    return both.length ? both : linked;
  }

  // Who liked / recommended / reblogged the post: Lofter's notes list (ol.notes,
  // li.note) and the block around it with its "热度(N)" heading, plus the
  // 热度 link that opens it. Comments are left alone.
  function hideNotes() {
    for (const list of document.querySelectorAll('ol.notes, ul.notes, .notes:has(> li.note)')) {
      let box = list;
      while (box.parentElement && box.parentElement !== document.body &&
             !box.parentElement.querySelector('textarea, input[type="text"]') &&
             box.parentElement.textContent.trim().length - box.textContent.trim().length < 40) {
        box = box.parentElement;
      }
      if (!box.hasAttribute('data-ld-hide')) box.setAttribute('data-ld-hide', '');
      // The block's "热度(N)" heading and "只展示最近三个月数据" line, when the
      // block also holds other things
      for (const sib of box.parentElement ? box.parentElement.children : []) {
        if (sib !== box && !sib.hasAttribute('data-ld-hide') && /^(热度\s*[（(]\s*\d+\s*[)）]|只展示最近.*数据)$/.test(sib.textContent.trim())) sib.setAttribute('data-ld-hide', '');
      }
    }
    for (const a of document.querySelectorAll('a:not([data-ld-hide])')) {
      if (!a.childElementCount && /^热度\s*[（(]\s*\d+\s*[)）]$/.test(a.textContent.trim())) a.setAttribute('data-ld-hide', '');
    }
  }

  function checkPostPage() {
    if (!onPostPage || !document.body) return;
    if (sdOn('lofterTrim')) hideNotes();
    if (!storage || !sdOn('lofterBlock')) return;
    tagButtons(document.querySelectorAll('a[href*="/tag/"]'));
    if (rules) for (const a of document.querySelectorAll('a[href*="/tag/"]')) if (!a.closest('#ld-toast, #ld-post-cover')) rules.rename(a, tagOfLink(a));
    if (pageBlog && pageBlog !== myBlog && !document.getElementById('ld-post-bar')) {
      const bar = document.createElement('div');
      bar.id = 'ld-post-bar';
      document.body.appendChild(bar);
      blockAuthorButton(bar, pageBlog, document.title.split(/[-–—]/).pop());
    }
    const reason = judgePost(postPageTags(), pageBlog, '') ? (userBlocked(pageBlog, '') ? '作者 ' + pageBlog : '标签或作者') : '';
    let cover = document.getElementById('ld-post-cover');
    if (!reason || shownAnyway) {
      if (cover) cover.remove();
      return;
    }
    if (!cover) {
      cover = document.createElement('div');
      cover.id = 'ld-post-cover';
      const box = document.createElement('div');
      const p = document.createElement('p');
      const show = document.createElement('button');
      show.type = 'button';
      show.textContent = '仍然显示';
      show.addEventListener('click', () => { shownAnyway = true; cover.remove(); });
      const back = document.createElement('button');
      back.type = 'button';
      back.textContent = '返回';
      back.addEventListener('click', () => (history.length > 1 ? history.back() : location.assign('https://www.lofter.com/dashboard')));
      box.append(p, show, back);
      cover.appendChild(box);
      document.body.appendChild(cover);
    }
    cover.querySelector('p').textContent = '这篇文章含有屏蔽的' + reason;
  }

  if (storage && (www || onPostPage)) {
    const load = () => storage.get(DEFAULTS, (v) => {
      setLists(sdOn('lofterBlock') ? v : {});
      myBlog = (v.ldMyBlog || '').toLowerCase();
      queue();
    });
    DEFAULTS.ldMyBlog = '';
    load();
    if (rules) rules.onChange(() => queue()); // queue is defined further down
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && (changes.ldBlockTags || changes.ldBlockUsers || changes.ldPresets || changes.ldPresetTags || changes.ldMode)) load();
    });
  }

  /* ---------------- tag pages: only the 参与 count ---------------- */

  function tagCount() {
    const box = document.querySelector('#tagpageheader .tag-count');
    if (!box) return;
    for (const node of box.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const m = /([\d.,]+\s*[万亿]?\s*参与)/.exec(node.data);
      if (m && node.data.trim() !== m[1]) node.data = m[1];
    }
  }

  /* ---------------- remember the blog name ---------------- */

  function rememberBlog() {
    const a = document.querySelector('#publishPostBar li.user a[href]');
    const m = a && /^([a-z0-9-]+)\.lofter\.com$/i.exec(a.hostname);
    if (!m) return;
    try {
      if (localStorage.getItem('ld-blog') !== m[1]) localStorage.setItem('ld-blog', m[1]);
    } catch (e) { /* storage blocked */ }
    if (storage && rememberBlog.saved !== m[1]) {
      rememberBlog.saved = m[1];
      storage.set({ ldMyBlog: m[1] });
    }
  }

  /* ---------------- driver ---------------- */

  function sweep() {
    markBackgroundPictures();
    if (www) {
      if (sdOn('lofterTrim')) {
        trimTopBar();
        trimBits();
        trimSidebar();
        searchTagsOnly();
      }
      if (sdOn('lofterBlock')) filterPosts();
      if (sdOn('lofterTagPages')) tagCount();
      rememberBlog();
    }
    checkPostPage();
  }

  let timer = 0;
  const queue = () => {
    if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 120);
  };

  sweep();
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true });
  // Blog themes finish styling a moment after load; look at the colours then.
  if (document.readyState === 'complete') setTimeout(decideDark, 300);
  else window.addEventListener('load', () => setTimeout(decideDark, 300), { once: true });
});

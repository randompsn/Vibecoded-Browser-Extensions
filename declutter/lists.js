/* Declutter - lists.js: export and import Lofter's hidden tags and users.
 *
 * The file is JSON: { app, version, exported, tags: [...], users: [...],
 * presets: [...], presetTags: { id: [...] } }. Import also takes a plain text file with one tag per line.
 */
'use strict';

const $ = (id) => document.getElementById(id);
const clean = (list) => [...new Set((Array.isArray(list) ? list : []).map((s) => String(s).trim()).filter(Boolean))];
const say = (text) => { $('status').textContent = text; };

function showNow() {
  chrome.storage.local.get({ ldBlockTags: [], ldBlockUsers: [] }, (v) => {
    $('now').textContent = '现在：' + v.ldBlockTags.length + ' 个标签，' + v.ldBlockUsers.length + ' 个用户。';
  });
}
showNow();
chrome.storage.onChanged.addListener(showNow);

$('export').addEventListener('click', () => {
  chrome.storage.local.get({ ldBlockTags: [], ldBlockUsers: [], ldPresets: null, ldPresetTags: {} }, (v) => {
    const data = {
      app: 'social-declutter-lofter',
      version: 1,
      exported: new Date().toISOString(),
      tags: v.ldBlockTags,
      users: v.ldBlockUsers
    };
    if (v.ldPresets) data.presets = v.ldPresets;
    if (Object.keys(v.ldPresetTags || {}).length) data.presetTags = v.ldPresetTags;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lofter-block-lists-' + data.exported.slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    say('已导出 ' + data.tags.length + ' 个标签，' + data.users.length + ' 个用户。');
  });
});

$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  let text = '';
  try {
    text = await file.text();
  } catch (e) {
    return say('读不了这个文件。');
  }
  let tags = [];
  let users = [];
  let presets = null;
  let presetTags = null;
  try {
    const d = JSON.parse(text);
    if (Array.isArray(d)) tags = d;
    else {
      tags = d.tags || d.ldBlockTags || [];
      users = d.users || d.ldBlockUsers || [];
      presets = Array.isArray(d.presets || d.ldPresets) ? (d.presets || d.ldPresets) : null;
      const pt = d.presetTags || d.ldPresetTags;
      if (pt && typeof pt === 'object' && !Array.isArray(pt)) {
        presetTags = {};
        for (const [id, list] of Object.entries(pt)) if (Array.isArray(list)) presetTags[id] = clean(list);
      }
    }
  } catch (e) {
    tags = text.split(/\r?\n/); // plain text: one tag per line
  }
  tags = clean(tags);
  users = clean(users);
  if (!tags.length && !users.length && !presetTags) return say('文件里没有找到标签或用户。');
  const replace = document.querySelector('input[name="mode"]:checked').value === 'replace';
  chrome.storage.local.get({ ldBlockTags: [], ldBlockUsers: [] }, (v) => {
    const next = {
      // Replacing only touches a list the file actually has.
      ldBlockTags: replace ? (tags.length ? tags : v.ldBlockTags) : clean([...v.ldBlockTags, ...tags]),
      ldBlockUsers: replace ? (users.length ? users : v.ldBlockUsers) : clean([...v.ldBlockUsers, ...users])
    };
    if (presets && replace) next.ldPresets = presets;
    if (presetTags && replace) next.ldPresetTags = presetTags;
    chrome.storage.local.set(next, () => {
      say((replace ? '已替换' : '已合并') + '：现在有 ' + next.ldBlockTags.length + ' 个标签，' +
        next.ldBlockUsers.length + ' 个用户。打开的 Lofter 页面会立即更新。');
    });
  });
});

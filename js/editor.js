/**
 * Markdown Studio - 编辑器主逻辑
 * 功能：多标签文档、实时预览、格式工具栏、快捷键、自动补全、撤销/重做、
 *       滚动同步、目录大纲、查找替换、文件打开/保存、导出 HTML/PDF、
 *       拖放图片、自动保存草稿、明暗主题。
 */
'use strict';
(function () {
  const $ = function (sel) { return document.querySelector(sel); };
  const $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  // ---------------- 元素引用 ----------------
  const el = {
    tabs: $('#tabs'),
    editor: $('#editor'),
    preview: $('#preview'),
    previewScroll: $('#preview-scroll'),
    workspace: $('#workspace'),
    editorPane: $('#editor-pane'),
    previewPane: $('#preview-pane'),
    divider: $('#divider'),
    sidebar: $('#sidebar'),
    outlineList: $('#outline-list'),
    outlineEmpty: document.querySelector('.outline-empty'),
    recentList: $('#recent-list'),
    cursorPos: $('#cursor-pos'),
    statChars: $('#stat-chars'),
    statWords: $('#stat-words'),
    statLines: $('#stat-lines'),
    statRead: $('#stat-read'),
    saveStatus: $('#save-status'),
    searchPanel: $('#search-panel'),
    searchInput: $('#search-input'),
    replaceInput: $('#replace-input'),
    searchInfo: $('#search-info'),
    helpModal: $('#help-modal'),
    fileInput: $('#file-input'),
    downloadLink: $('#download-link'),
    btnOutline: $('#btn-outline'),
    btnTheme: $('#btn-theme')
  };

  // ---------------- 状态 ----------------
  const LS_KEY = 'mdstudio:session';
  const state = {
    docs: [],
    activeId: null,
    mode: 'split',
    theme: localStorage.getItem('mdstudio:theme') || 'system',
    sidebar: true,
    currentToc: [],
    search: { caseSensitive: false, matches: 0, index: -1 }
  };

  const history = { undo: [], redo: [], lastPush: 0 };
  let syncLock = false;
  let renderTimer = 0;
  let autosaveTimer = 0;

  // ---------------- 工具函数 ----------------
  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function fileNameFromPath(path) {
    const parts = String(path).split(/[\\/]/);
    return parts[parts.length - 1] || '未命名.md';
  }

  function activeDoc() {
    return state.docs.find(function (d) { return d.id === state.activeId; }) || null;
  }

  function setSaveStatus(kind, text) {
    el.saveStatus.className = 'status-item ' + kind;
    el.saveStatus.textContent = text;
  }

  // ---------------- 历史（撤销/重做） ----------------
  function snapshot() {
    return {
      text: el.editor.value,
      start: el.editor.selectionStart,
      end: el.editor.selectionEnd
    };
  }

  function pushHistory(force) {
    const now = Date.now();
    const s = snapshot();
    if (!force && history.undo.length && now - history.lastPush < 1200) {
      history.undo[history.undo.length - 1] = s;
    } else {
      history.undo.push(s);
      if (history.undo.length > 300) history.undo.shift();
    }
    history.redo = [];
    history.lastPush = now;
  }

  function applySnapshot(s) {
    el.editor.value = s.text;
    el.editor.setSelectionRange(s.start, s.end);
    syncEditor();
  }

  function undo() {
    if (!history.undo.length) return;
    history.redo.push(snapshot());
    applySnapshot(history.undo.pop());
    syncEditor();
  }

  function redo() {
    if (!history.redo.length) return;
    history.undo.push(snapshot());
    applySnapshot(history.redo.pop());
    syncEditor();
  }

  // ---------------- 编辑器同步 ----------------
  function syncEditor() {
    const doc = activeDoc();
    if (doc) {
      doc.content = el.editor.value;
      doc.unsaved = true;
    }
    scheduleRender();
    scheduleAutosave();
    updateStats();
    updateTabs();
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderPreview, 90);
  }

  function scheduleAutosave() {
    setSaveStatus('unsaved', '未保存');
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(saveSession, 1000);
  }

  // ---------------- 预览渲染 ----------------
  function renderPreview() {
    const doc = activeDoc();
    if (!doc) {
      el.preview.innerHTML = '';
      state.currentToc = [];
      renderOutline();
      return;
    }
    const result = Markdown.parse(doc.content, { allowHtml: false });
    el.preview.innerHTML = result.html;
    state.currentToc = result.toc;
    renderOutline();
    if (!el.searchPanel.hidden) reapplySearchHighlight();
    // 滚动位置尽量保持
    if (!syncLock && el.previewScroll.scrollTop > 0) {
      syncEditorScrollToPreview();
    }
  }

  // ---------------- 文档管理 ----------------
  function addDoc(name, content, fileHandle) {
    const doc = {
      id: uid(),
      name: name,
      content: content === undefined ? '' : content,
      fileHandle: fileHandle || null,
      unsaved: false
    };
    state.docs.push(doc);
    return doc;
  }

  function switchDoc(id) {
    if (!state.docs.some(function (d) { return d.id === id; })) return;
    state.activeId = id;
    const doc = activeDoc();
    el.editor.value = doc.content;
    el.editor.scrollTop = 0;
    el.previewScroll.scrollTop = 0;
    el.editor.focus();
    history.undo = [snapshot()];
    history.redo = [];
    history.lastPush = 0;
    renderPreview();
    updateTabs();
    updateStats();
    setSaveStatus(doc.unsaved ? 'unsaved' : 'saved', doc.unsaved ? '未保存' : '已保存');
    saveSession();
  }

  function closeDoc(id) {
    const idx = state.docs.findIndex(function (d) { return d.id === id; });
    if (idx === -1) return;
    const doc = state.docs[idx];
    if (doc.unsaved) {
      if (!confirm('「' + doc.name + '」有未保存的修改，确定关闭吗？')) return;
    }
    state.docs.splice(idx, 1);
    if (state.activeId === id) {
      const next = state.docs[Math.min(idx, state.docs.length - 1)];
      if (next) switchDoc(next.id);
      else {
        state.activeId = null;
        el.editor.value = '';
        el.preview.innerHTML = '';
        state.currentToc = [];
        renderOutline();
        updateTabs();
        updateStats();
      }
    } else {
      updateTabs();
    }
    saveSession();
  }

  function newDoc() {
    const doc = addDoc('未命名.md', '');
    switchDoc(doc.id);
    el.editor.focus();
  }

  function updateTabs() {
    el.tabs.innerHTML = '';
    state.docs.forEach(function (doc) {
      const tab = document.createElement('button');
      tab.className = 'tab' + (doc.id === state.activeId ? ' active' : '');
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.title = doc.name;

      const name = document.createElement('span');
      name.className = 'tab-name';
      name.textContent = doc.name;
      tab.appendChild(name);

      if (doc.unsaved) {
        const dot = document.createElement('span');
        dot.className = 'tab-dot';
        dot.title = '有未保存的修改';
        tab.appendChild(dot);
      }

      const close = document.createElement('span');
      close.className = 'tab-close';
      close.textContent = '×';
      close.title = '关闭';
      close.addEventListener('click', function (e) {
        e.stopPropagation();
        closeDoc(doc.id);
      });
      tab.appendChild(close);

      tab.addEventListener('click', function () { switchDoc(doc.id); });
      el.tabs.appendChild(tab);
    });
  }

  function renderOutline() {
    el.outlineList.innerHTML = '';
    el.outlineEmpty.style.display = state.currentToc.length ? 'none' : 'block';
    state.currentToc.forEach(function (h) {
      const li = document.createElement('li');
      li.className = 'lv' + h.level;
      li.textContent = h.text;
      li.title = h.text;
      li.addEventListener('click', function () { scrollEditorToLine(h.line); });
      el.outlineList.appendChild(li);
    });
  }

  function renderRecent() {
    el.recentList.innerHTML = '';
    state.docs.forEach(function (doc) {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.className = 'recent-name';
      name.textContent = doc.name;
      const time = document.createElement('span');
      time.className = 'recent-time';
      time.textContent = '打开中';
      li.appendChild(name);
      li.appendChild(time);
      li.addEventListener('click', function () { switchDoc(doc.id); });
      el.recentList.appendChild(li);
    });
    if (!state.docs.length) {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.className = 'recent-name';
      name.textContent = '暂无文档';
      li.appendChild(name);
      el.recentList.appendChild(li);
    }
  }

  // ---------------- 编辑操作 ----------------
  function wrapSelection(before, after, placeholder) {
    const ta = el.editor;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = ta.value.slice(start, end);
    const insert = before + (selected || placeholder) + after;
    ta.setRangeText(insert, start, end, 'end');
    syncEditor();
    if (!selected) {
      const pStart = start + before.length;
      ta.setSelectionRange(pStart, pStart + placeholder.length);
    }
    ta.focus();
  }

  function linePrefix(prefix, toggle) {
    const ta = el.editor;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const value = ta.value;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = value.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = value.length;
    const block = value.slice(lineStart, lineEnd);
    const lines = block.split('\n');

    const isOrdered = /^\d{1,9}[.)]\s/.test(prefix);
    const hasPrefix = function (l) {
      const t = l.trimStart();
      if (!t) return true;
      if (isOrdered) return /^\d{1,9}[.)]\s/.test(t);
      return t.startsWith(prefix.trim());
    };
    if (toggle !== false && lines.every(hasPrefix)) {
      const stripped = lines.map(function (l) {
        if (!l.trim()) return l;
        if (isOrdered) return l.replace(/^\s*\d{1,9}[.)]\s/, '');
        return l.replace(new RegExp('^\\s*' + escapeRegExp(prefix.trim())), '');
      });
      ta.setRangeText(stripped.join('\n'), lineStart, lineEnd, 'preserve');
    } else {
      const added = lines.map(function (l) { return (l.trim() ? prefix + l : l); });
      ta.setRangeText(added.join('\n'), lineStart, lineEnd, 'preserve');
    }
    syncEditor();
    ta.focus();
  }

  function setHeading(level) {
    const ta = el.editor;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const value = ta.value;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = value.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = value.length;
    const block = value.slice(lineStart, lineEnd);
    const lines = block.split('\n').map(function (l) {
      const replaced = l.replace(/^\s*#{1,6}\s+/, '');
      return replaced.trim() ? '#'.repeat(level) + ' ' + replaced : l;
    });
    ta.setRangeText(lines.join('\n'), lineStart, lineEnd, 'preserve');
    syncEditor();
    ta.focus();
  }

  function insertBlock(before, after) {
    const ta = el.editor;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const value = ta.value;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    let insert;
    if (start === end) {
      const indent = value.slice(lineStart, start).match(/^\s*/)[0];
      insert = '\n' + indent + before + after;
      ta.setRangeText(insert, start, end, 'end');
      ta.setSelectionRange(start + 1 + indent.length + before.length, start + 1 + indent.length + before.length);
    } else {
      const selected = value.slice(start, end);
      insert = before + selected + after;
      ta.setRangeText(insert, start, end, 'end');
    }
    syncEditor();
    ta.focus();
  }

  function insertTable() {
    const template = [
      '| 列一 | 列二 | 列三 |',
      '| ---- | ---- | ---- |',
      '| 内容 | 内容 | 内容 |',
      '| 内容 | 内容 | 内容 |',
      ''
    ].join('\n');
    const ta = el.editor;
    const start = ta.selectionStart;
    const value = ta.value;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const indent = value.slice(lineStart, start).match(/^\s*/)[0];
    const insert = (start > 0 && value[start - 1] !== '\n' ? '\n' : '') + indent + template;
    ta.setRangeText(insert, start, start, 'end');
    syncEditor();
    ta.focus();
  }

  function execCommand(cmd) {
    const ta = el.editor;
    if (cmd !== 'undo' && cmd !== 'redo') pushHistory(true);
    switch (cmd) {
      case 'h1': setHeading(1); break;
      case 'h2': setHeading(2); break;
      case 'h3': setHeading(3); break;
      case 'bold': wrapSelection('**', '**', '加粗文本'); break;
      case 'italic': wrapSelection('*', '*', '斜体文本'); break;
      case 'strike': wrapSelection('~~', '~~', '删除线文本'); break;
      case 'inline-code': wrapSelection('`', '`', 'code'); break;
      case 'quote': linePrefix('> ', true); break;
      case 'ul': linePrefix('- ', true); break;
      case 'ol': linePrefix('1. ', true); break;
      case 'task': linePrefix('- [ ] ', true); break;
      case 'code-block': {
        const lang = prompt('代码语言（可选，如 js/python/html）：', '');
        if (lang === null) return;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const selected = ta.value.slice(start, end);
        if (selected) {
          ta.setRangeText('```' + lang + '\n' + selected + '\n```', start, end, 'end');
          syncEditor();
          ta.focus();
        } else {
          insertBlock('```' + lang + '\n', '\n```');
        }
        break;
      }
      case 'link': {
        const url = prompt('链接地址：', 'https://');
        if (url === null) return;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const selected = ta.value.slice(start, end);
        if (selected) {
          ta.setRangeText('[' + selected + '](' + url + ')', start, end, 'end');
          syncEditor();
          ta.focus();
        } else {
          wrapSelection('[', '](' + url + ')', '链接文字');
        }
        break;
      }
      case 'image': {
        const url = prompt('图片地址：', 'https://');
        if (url === null) return;
        const alt = prompt('图片描述：', '图片');
        if (alt === null) return;
        const start = ta.selectionStart;
        ta.setRangeText('![' + alt + '](' + url + ')', start, start, 'end');
        syncEditor();
        ta.focus();
        break;
      }
      case 'table': insertTable(); break;
      case 'hr': {
        const start = ta.selectionStart;
        const value = ta.value;
        const insert = (start > 0 && value[start - 1] !== '\n' ? '\n\n' : '') + '---\n\n';
        ta.setRangeText(insert, start, start, 'end');
        syncEditor();
        ta.focus();
        break;
      }
      case 'undo': undo(); break;
      case 'redo': redo(); break;
      case 'search': openSearch(); break;
    }
  }

  // ---------------- 光标与统计 ----------------
  function updateCursorPos() {
    const ta = el.editor;
    const pos = ta.selectionStart;
    const upto = ta.value.slice(0, pos);
    const lines = upto.split('\n');
    el.cursorPos.textContent = 'Ln ' + lines.length + ', Col ' + (lines[lines.length - 1].length + 1);
  }

  function updateStats() {
    const text = el.editor.value;
    const chars = text.replace(/\s/g, '').length;
    const words = text.split(/\s+/).filter(Boolean).length;
    const lines = text ? text.split('\n').length : 0;
    const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
    const readMin = Math.max(1, Math.ceil(Math.max(words / 200, cjk / 400) * 10) / 10);
    el.statChars.textContent = chars.toLocaleString() + ' 字符';
    el.statWords.textContent = words.toLocaleString() + ' 词';
    el.statLines.textContent = lines.toLocaleString() + ' 行';
    el.statRead.textContent = '约 ' + readMin + ' 分钟';
    updateCursorPos();
  }

  // ---------------- 滚动同步 ----------------
  function syncEditorScrollToPreview() {
    const e = el.editor;
    const p = el.previewScroll;
    const maxE = e.scrollHeight - e.clientHeight;
    const maxP = p.scrollHeight - p.clientHeight;
    if (maxE <= 0 || maxP <= 0) return;
    syncLock = true;
    p.scrollTop = (e.scrollTop / maxE) * maxP;
    requestAnimationFrame(function () { syncLock = false; });
  }

  function syncPreviewScrollToEditor() {
    const e = el.editor;
    const p = el.previewScroll;
    const maxE = e.scrollHeight - e.clientHeight;
    const maxP = p.scrollHeight - p.clientHeight;
    if (maxE <= 0 || maxP <= 0) return;
    syncLock = true;
    e.scrollTop = (p.scrollTop / maxP) * maxE;
    requestAnimationFrame(function () { syncLock = false; });
  }

  function scrollEditorToLine(line) {
    const ta = el.editor;
    const lines = ta.value.split('\n');
    let pos = 0;
    for (let k = 0; k < line; k++) pos += (lines[k] ? lines[k].length : 0) + 1;
    const len = lines[line] ? lines[line].length : 0;
    ta.focus();
    ta.setSelectionRange(pos, pos + len);
    const ratio = pos / Math.max(1, ta.value.length);
    ta.scrollTop = ratio * (ta.scrollHeight - ta.clientHeight);
    syncEditorScrollToPreview();
  }

  // ---------------- 查找替换 ----------------
  function getSearchQuery() {
    return el.searchInput.value;
  }

  function clearSearchHighlight() {
    $$('#preview .search-hl').forEach(function (s) {
      const parent = s.parentNode;
      parent.replaceChild(document.createTextNode(s.textContent), s);
      parent.normalize();
    });
  }

  function reapplySearchHighlight() {
    clearSearchHighlight();
    const q = getSearchQuery();
    if (!q) {
      state.search.matches = 0;
      updateSearchInfo();
      return;
    }
    const haystack = function (text) {
      return state.search.caseSensitive ? text : text.toLowerCase();
    };
    const needle = haystack(q);
    const walker = document.createTreeWalker(el.preview, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        const p = node.parentElement;
        if (p && p.closest('pre, code, script, style, textarea')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let count = 0;
    nodes.forEach(function (node) {
      const text = node.nodeValue;
      if (!text) return;
      const lower = haystack(text);
      let idx = 0;
      let start = 0;
      let hit = false;
      const frag = document.createDocumentFragment();
      while ((idx = lower.indexOf(needle, start)) !== -1) {
        if (idx > start) frag.appendChild(document.createTextNode(text.slice(start, idx)));
        const span = document.createElement('span');
        span.className = 'search-hl';
        span.textContent = text.slice(idx, idx + q.length);
        frag.appendChild(span);
        count++;
        hit = true;
        start = idx + q.length;
      }
      if (hit) {
        if (start < text.length) frag.appendChild(document.createTextNode(text.slice(start)));
        node.parentNode.replaceChild(frag, node);
      }
    });
    state.search.matches = count;
    state.search.index = -1;
    updateSearchInfo();
  }

  function findInEditor(dir) {
    const q = getSearchQuery();
    if (!q) return;
    const ta = el.editor;
    const text = ta.value;
    const haystack = function (s) { return state.search.caseSensitive ? s : s.toLowerCase(); };
    const needle = haystack(q);
    const len = text.length;
    let from;
    if (dir > 0) {
      from = ta.selectionEnd === ta.selectionStart ? ta.selectionEnd : ta.selectionEnd;
      if (from >= len) from = 0;
    } else {
      from = ta.selectionStart - 1;
      if (from < 0) from = len - 1;
    }
    const head = haystack(text.slice(0, from));
    const tail = haystack(text.slice(from));
    let idx;
    if (dir > 0) {
      idx = tail.indexOf(needle);
      if (idx === -1) idx = head.indexOf(needle);
      if (idx === -1) {
        el.searchInfo.textContent = '未找到匹配项';
        return;
      }
      if (idx >= tail.length) idx = head.indexOf(needle);
      else idx += from;
    } else {
      idx = head.lastIndexOf(needle);
      if (idx === -1) idx = tail.lastIndexOf(needle) + from;
      if (idx === -1) {
        el.searchInfo.textContent = '未找到匹配项';
        return;
      }
    }
    ta.focus();
    ta.setSelectionRange(idx, idx + q.length);
    state.search.index = state.search.matches ? (idx + 1) : -1;
    updateSearchInfo();
    // 让选中区域可见
    const ratio = idx / Math.max(1, text.length);
    ta.scrollTop = ratio * (ta.scrollHeight - ta.clientHeight);
    syncEditorScrollToPreview();
  }

  function updateSearchInfo() {
    if (!getSearchQuery()) {
      el.searchInfo.textContent = '';
    } else if (state.search.matches) {
      el.searchInfo.textContent = '预览中 ' + state.search.matches + ' 处匹配';
    } else {
      el.searchInfo.textContent = '预览中无匹配';
    }
  }

  function replaceCurrent() {
    const q = getSearchQuery();
    const r = el.replaceInput.value;
    if (!q) return;
    const ta = el.editor;
    const selected = ta.value.slice(ta.selectionStart, ta.selectionEnd);
    const match = state.search.caseSensitive ? selected === q : selected.toLowerCase() === q.toLowerCase();
    if (!match) {
      findInEditor(1);
      return;
    }
    pushHistory(true);
    ta.setRangeText(r, ta.selectionStart, ta.selectionEnd, 'select');
    syncEditor();
    findInEditor(1);
  }

  function replaceAll() {
    const q = getSearchQuery();
    const r = el.replaceInput.value;
    if (!q) return;
    pushHistory(true);
    const re = new RegExp(escapeRegExp(q), state.search.caseSensitive ? 'g' : 'gi');
    el.editor.value = el.editor.value.replace(re, r);
    syncEditor();
    el.searchInfo.textContent = '已全部替换';
  }

  function openSearch() {
    el.searchPanel.hidden = false;
    el.searchInput.focus();
    el.searchInput.select();
  }

  function closeSearch() {
    el.searchPanel.hidden = true;
    clearSearchHighlight();
    el.editor.focus();
  }

  // ---------------- 自动补全与输入辅助 ----------------
  const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };

  function isWordChar(c) {
    return !!c && /[\w\u4e00-\u9fff]/.test(c);
  }

  function handleCharInput(ch, e) {
    const ta = el.editor;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const value = ta.value;
    const selected = value.slice(start, end);

    // 选中文本时包裹
    if (selected && ch === '`') {
      e.preventDefault();
      pushHistory();
      wrapSelection('`', '`', 'code');
      return;
    }
    if (selected && ch === '*') {
      e.preventDefault();
      pushHistory();
      wrapSelection('*', '*', '斜体文本');
      return;
    }

    // 闭合符自动跳过
    if (ch === ')' || ch === ']' || ch === '}' || ch === '"' || ch === "'" || ch === '`') {
      if (start === end && value[start] === ch && (ch === '`' || !value[start - 1] || value[start - 1] !== '\\')) {
        e.preventDefault();
        ta.setSelectionRange(start + 1, start + 1);
        ta.focus();
        return;
      }
    }

    // 成对符号
    if (PAIRS[ch]) {
      e.preventDefault();
      pushHistory();
      if (selected) {
        ta.setRangeText(ch + selected + PAIRS[ch], start, end, 'end');
        ta.setSelectionRange(start + 1, start + 1 + selected.length);
      } else {
        ta.setRangeText(ch + PAIRS[ch], start, end, 'end');
        ta.setSelectionRange(start + 1, start + 1);
      }
      syncEditor();
      ta.focus();
      return;
    }

    // 连续两个 * 时插入成对 **
    if (ch === '*' && start === end && value[start] === '*') {
      e.preventDefault();
      pushHistory();
      ta.setRangeText('****', start, start, 'end');
      ta.setSelectionRange(start + 2, start + 2);
      syncEditor();
      ta.focus();
    }
  }

  function handleEnter(e) {
    const ta = el.editor;
    const start = ta.selectionStart;
    const value = ta.value;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const line = value.slice(lineStart, start);
    const m = line.match(/^(\s*)([-*+]\s+|>\s*|\d{1,9}[.)]\s+)(.*)$/);
    if (!m) return;
    e.preventDefault();
    pushHistory(true);
    const indent = m[1];
    const marker = m[2];
    const rest = m[3];
    let next;
    const taskRest = rest.match(/^\[[ xX]\]\s+(.*)$/);
    if (taskRest && !taskRest[1]) {
      next = '';
    } else if (taskRest) {
      next = indent + marker + '[ ] ';
    } else if (!rest) {
      if (/^>\s*$/.test(marker)) {
        next = indent + '> ';
      } else {
        next = '';
      }
    } else if (/^[-*+]\s+/.test(marker)) {
      next = indent + marker;
    } else if (/^\d+[.)]\s+/.test(marker)) {
      next = indent + marker;
    } else {
      next = indent + '> ';
    }
    ta.setRangeText('\n' + next, start, start, 'end');
    ta.setSelectionRange(start + 1 + next.length, start + 1 + next.length);
    syncEditor();
    ta.focus();
  }

  function handleTab(e, shift) {
    const ta = el.editor;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const value = ta.value;
    const multiLine = value.slice(start, end).indexOf('\n') !== -1;
    e.preventDefault();
    pushHistory(true);
    if (!multiLine) {
      if (shift) {
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        const before = value.slice(lineStart, start);
        const removed = before.replace(/^( {1,2}|\t)/, '');
        ta.setRangeText(removed, lineStart, start, 'end');
        ta.setSelectionRange(lineStart + removed.length, lineStart + removed.length);
      } else {
        ta.setRangeText('  ', start, end, 'end');
      }
    } else {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      let lineEnd = value.indexOf('\n', end);
      if (lineEnd === -1) lineEnd = value.length;
      const block = value.slice(lineStart, lineEnd);
      const lines = block.split('\n');
      const next = shift
        ? lines.map(function (l) { return l.replace(/^( {1,2}|\t)/, ''); })
        : lines.map(function (l) { return (l.trim() ? '  ' + l : l); });
      ta.setRangeText(next.join('\n'), lineStart, lineEnd, 'preserve');
    }
    syncEditor();
    ta.focus();
  }

  function handleBackspace(e) {
    const ta = el.editor;
    if (ta.selectionStart !== ta.selectionEnd) return;
    const pos = ta.selectionStart;
    if (pos === 0) return;
    const value = ta.value;
    const before = value[pos - 1];
    const after = value[pos];
    if (before && after && PAIRS[before] === after) {
      e.preventDefault();
      pushHistory(true);
      ta.setRangeText('', pos - 1, pos + 1, 'end');
      syncEditor();
      ta.focus();
    }
  }

  // ---------------- 文件读写 ----------------
  async function openWithPicker() {
    if (!window.showOpenFilePicker) {
      el.fileInput.click();
      return;
    }
    try {
      const handles = await window.showOpenFilePicker({
        multiple: true,
        types: [{ description: 'Markdown 文档', accept: { 'text/markdown': ['.md', '.markdown', '.mdown', '.mkd', '.txt'] } }]
      });
      for (const h of handles) {
        const file = await h.getFile();
        const text = await file.text();
        const doc = addDoc(file.name, text, h);
        switchDoc(doc.id);
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      console.error(err);
    }
  }

  function openFromInput(files) {
    Array.prototype.forEach.call(files, function (file) {
      const reader = new FileReader();
      reader.onload = function () {
        const doc = addDoc(file.name, String(reader.result), null);
        switchDoc(doc.id);
      };
      reader.readAsText(file);
    });
  }

  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    el.downloadLink.href = url;
    el.downloadLink.download = name;
    el.downloadLink.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  async function saveDoc() {
    const doc = activeDoc();
    if (!doc) return;
    try {
      let handle = doc.fileHandle;
      if (!handle && window.showSaveFilePicker) {
        handle = await window.showSaveFilePicker({
          suggestedName: doc.name,
          types: [{ description: 'Markdown 文档', accept: { 'text/markdown': ['.md', '.markdown', '.txt'] } }]
        });
        doc.fileHandle = handle;
      }
      if (handle && handle.createWritable) {
        const w = await handle.createWritable();
        await w.write(doc.content);
        await w.close();
      } else {
        downloadBlob(new Blob([doc.content], { type: 'text/markdown;charset=utf-8' }), doc.name);
      }
      doc.unsaved = false;
      setSaveStatus('saved', '已保存');
      updateTabs();
      saveSession();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      console.error(err);
      setSaveStatus('unsaved', '保存失败');
    }
  }

  // ---------------- 导出与打印 ----------------
  function collectPreviewStyles() {
    let css = '';
    try {
      Array.prototype.forEach.call(document.styleSheets, function (sheet) {
        let rules;
        try { rules = sheet.cssRules; } catch (e) { return; }
        Array.prototype.forEach.call(rules, function (rule) {
          if (!rule.selectorText) return;
          const sel = rule.selectorText;
          if (sel.indexOf('.md-body') !== -1 || sel.indexOf('.tok-') !== -1 ||
              sel.indexOf(':root') !== -1 || sel.indexOf('[data-theme') !== -1) {
            css += rule.cssText + '\n';
          }
        });
      });
    } catch (e) { /* 忽略 */ }
    return css;
  }

  function exportHtml() {
    const doc = activeDoc();
    if (!doc) return;
    const clone = el.preview.cloneNode(true);
    clone.querySelectorAll('.search-hl').forEach(function (s) {
      const t = document.createTextNode(s.textContent);
      s.parentNode.replaceChild(t, s);
    });
    const css = collectPreviewStyles();
    const html =
      '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
      '<title>' + escapeHtml(doc.name) + '</title>\n' +
      '<style>\n' +
      'body { margin: 0; padding: 32px 16px; background: #fff; color: #1f2328; font-family: "Segoe UI", "Microsoft YaHei", system-ui, sans-serif; }\n' +
      'article { max-width: 820px; margin: 0 auto; }\n' +
      css +
      '</style>\n</head>\n<body>\n<article class="md-body">\n' +
      clone.innerHTML +
      '\n</article>\n</body>\n</html>';
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), doc.name.replace(/\.(md|markdown|mdown|mkd|txt)$/i, '') + '.html');
  }

  function printDoc() {
    const doc = activeDoc();
    if (!doc) return;
    window.print();
  }

  // ---------------- 主题 ----------------
  function applyTheme() {
    const root = document.documentElement;
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (state.theme === 'dark' || (state.theme === 'system' && dark)) root.dataset.theme = 'dark';
    else root.dataset.theme = 'light';
    localStorage.setItem('mdstudio:theme', state.theme);
    el.btnTheme.title = '切换主题（当前：' + state.theme + '）';
  }

  function cycleTheme() {
    const order = ['light', 'dark', 'system'];
    state.theme = order[(order.indexOf(state.theme) + 1) % order.length];
    applyTheme();
  }

  // ---------------- 视图模式与布局 ----------------
  function setMode(mode) {
    state.mode = mode;
    document.body.classList.remove('editor-only', 'preview-only');
    if (mode === 'editor') document.body.classList.add('editor-only');
    if (mode === 'preview') document.body.classList.add('preview-only');
    $$('.mode-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
  }

  function toggleSidebar() {
    state.sidebar = !state.sidebar;
    el.sidebar.classList.toggle('collapsed', !state.sidebar);
    el.btnOutline.classList.toggle('active', state.sidebar);
  }

  function setupDivider() {
    el.divider.addEventListener('mousedown', function (e) {
      e.preventDefault();
      el.divider.classList.add('dragging');
      const startX = e.clientX;
      const startW = el.editorPane.getBoundingClientRect().width;
      const total = el.workspace.clientWidth;
      const move = function (ev) {
        const w = Math.min(Math.max(startW + ev.clientX - startX, 140), total - 180);
        const pct = (w / total) * 100;
        el.editorPane.style.flex = '0 0 ' + pct + '%';
        el.previewPane.style.flex = '1 1 auto';
      };
      const up = function () {
        el.divider.classList.remove('dragging');
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseup', up);
        saveSession();
      };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
    });
  }

  // ---------------- 拖放与粘贴图片 ----------------
  function insertBase64Image(name, dataUrl) {
    const ta = el.editor;
    const start = ta.selectionStart;
    const insert = '![' + (name || '图片') + '](' + dataUrl + ')';
    ta.setRangeText(insert, start, start, 'end');
    syncEditor();
    ta.focus();
  }

  function handleFileDrop(e) {
    e.preventDefault();
    const files = Array.prototype.slice.call(e.dataTransfer.files);
    const images = files.filter(function (f) { return f.type && f.type.indexOf('image/') === 0; });
    const mdFiles = files.filter(function (f) {
      return /\.(md|markdown|mdown|mkd|txt)$/i.test(f.name);
    });
    if (mdFiles.length) openFromInput(mdFiles);
    images.forEach(function (file) {
      const reader = new FileReader();
      reader.onload = function () { insertBase64Image(file.name, String(reader.result)); };
      reader.readAsDataURL(file);
    });
  }

  function handlePaste(e) {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.type && item.type.indexOf('image/') === 0) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () { insertBase64Image('粘贴的图片', String(reader.result)); };
        reader.readAsDataURL(file);
        return;
      }
    }
  }

  // ---------------- 自动保存 ----------------
  function saveSession() {
    const data = {
      docs: state.docs.map(function (d) {
        return { id: d.id, name: d.name, content: d.content, unsaved: d.unsaved };
      }),
      activeId: state.activeId,
      mode: state.mode,
      sidebar: state.sidebar,
      split: el.editorPane.style.flex || ''
    };
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(data));
    } catch (e) { /* 存储已满时静默 */ }
  }

  function restoreSession() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.docs) || !data.docs.length) return false;
      data.docs.forEach(function (d) {
        addDoc(d.name, d.content || '', null);
        const doc = state.docs[state.docs.length - 1];
        doc.unsaved = !!d.unsaved;
      });
      if (data.mode) setMode(data.mode);
      if (data.sidebar === false) toggleSidebar();
      if (data.split) el.editorPane.style.flex = data.split;
      const target = state.docs.find(function (d) { return d.id === data.activeId; }) || state.docs[0];
      switchDoc(target.id);
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------------- 示例文档 ----------------
  function sampleDoc() {
    return [
      '# Markdown Studio 使用指南',
      '',
      '欢迎使用 **Markdown Studio** —— 一个零依赖、开箱即用的 Markdown 编辑器。',
      '左边编辑、右边实时预览，支持 *斜体*、~~删除线~~、==高亮==、[链接](https://example.com) 等常用语法。',
      '',
      '## 基础语法',
      '',
      '### 列表与任务',
      '',
      '- 无序列表项',
      '- 支持嵌套：',
      '  - 子列表一',
      '  - 子列表二',
      '',
      '1. 有序列表一',
      '2. 有序列表二',
      '',
      '- [x] 已完成的任务',
      '- [ ] 待办事项',
      '',
      '### 引用',
      '',
      '> 引用块：好的文档是给未来的自己写的情书。',
      '>',
      '> > 引用还可以嵌套。',
      '',
      '### 表格',
      '',
      '| 功能 | 快捷键 | 说明 |',
      '| :--- | :---: | ---: |',
      '| 加粗 | Ctrl+B | 强调文本 |',
      '| 链接 | Ctrl+K | 插入链接 |',
      '| 查找 | Ctrl+F | 查找替换 |',
      '',
      '### 代码',
      '',
      '行内代码 `const x = 1;` 可以直接写，代码块支持语法高亮：',
      '',
      '```js',
      'function greet(name) {',
      '  // 问候',
      '  return `你好，${name}！`;',
      '}',
      '```',
      '',
      '```python',
      'def fib(n):',
      '    if n < 2:',
      '        return n',
      '    return fib(n - 1) + fib(n - 2)',
      '```',
      '',
      '### 图片',
      '',
      '![示例图片](https://via.placeholder.com/480x180?text=Markdown+Studio)',
      '',
      '### 脚注',
      '',
      '这里是脚注示例[^1]，支持引用式链接[Markdown][md]。',
      '',
      '[^1]: 这是脚注内容，点击 ↩ 可以返回正文。',
      '[md]: https://daringfireball.net/projects/markdown/ "Daring Fireball"',
      '',
      '---',
      '',
      '## 小贴士',
      '',
      '1. 拖拽 `.md` 文件到窗口即可打开；拖入图片会自动插入。',
      '2. 使用 **Ctrl+S** 保存（支持系统文件选择器），**Ctrl+Shift+P** 导出 PDF。',
      '3. 自动保存草稿：刷新或关闭后再次打开，内容依然在。',
      '4. 按 **F1** 查看全部快捷键，按 **Ctrl+\\** 切换大纲。',
      ''
    ].join('\n');
  }

  // ---------------- 事件绑定 ----------------
  function bindEvents() {
    // 格式工具栏
    $$('#formatbar [data-cmd]').forEach(function (btn) {
      btn.addEventListener('click', function () { execCommand(btn.dataset.cmd); });
    });

    // 顶部操作
    $('#btn-new').addEventListener('click', newDoc);
    $('#btn-open').addEventListener('click', openWithPicker);
    $('#btn-save').addEventListener('click', saveDoc);
    $('#btn-export').addEventListener('click', exportHtml);
    $('#btn-print').addEventListener('click', printDoc);
    el.btnOutline.addEventListener('click', toggleSidebar);
    el.btnTheme.addEventListener('click', cycleTheme);
    $('#btn-help').addEventListener('click', function () { el.helpModal.hidden = false; });
    $('#help-close').addEventListener('click', function () { el.helpModal.hidden = true; });
    el.helpModal.addEventListener('click', function (e) { if (e.target === el.helpModal) el.helpModal.hidden = true; });

    // 视图模式
    $$('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.dataset.mode); saveSession(); });
    });

    // 侧边栏标签
    $$('.side-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.side-tab').forEach(function (x) { x.classList.toggle('active', x === b); });
        $('#side-outline').classList.toggle('active', b.dataset.side === 'outline');
        $('#side-files').classList.toggle('active', b.dataset.side === 'files');
        if (b.dataset.side === 'files') renderRecent();
      });
    });

    // 编辑器输入
    el.editor.addEventListener('input', function () {
      syncEditor();
      pushHistory();
    });

    el.editor.addEventListener('keydown', function (e) {
      const k = e.key;
      const mod = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;
      const alt = e.altKey;

      if (mod && !alt && shift) {
        switch (k.toLowerCase()) {
          case 'u': e.preventDefault(); linePrefix('- ', true); return;
          case 'o': e.preventDefault(); linePrefix('1. ', true); return;
          case 'p': e.preventDefault(); printDoc(); return;
          case 'i': e.preventDefault(); execCommand('image'); return;
          case 'k': e.preventDefault(); execCommand('code-block'); return;
          case 'z': e.preventDefault(); redo(); return;
          default: break;
        }
      }

      if (mod && !alt) {
        switch (k.toLowerCase()) {
          case 'b': e.preventDefault(); pushHistory(true); wrapSelection('**', '**', '加粗文本'); return;
          case 'i': e.preventDefault(); pushHistory(true); wrapSelection('*', '*', '斜体文本'); return;
          case 'u': e.preventDefault(); pushHistory(true); wrapSelection('~~', '~~', '删除线文本'); return;
          case 'k': e.preventDefault(); execCommand('link'); return;
          case '`': e.preventDefault(); pushHistory(true); wrapSelection('`', '`', 'code'); return;
          case 'f': e.preventDefault(); openSearch(); return;
          case 'n': e.preventDefault(); newDoc(); return;
          case 'o': e.preventDefault(); openWithPicker(); return;
          case 's': e.preventDefault(); saveDoc(); return;
          case 'z': e.preventDefault(); undo(); return;
          case 'y': e.preventDefault(); redo(); return;
          case 'enter': e.preventDefault(); setMode(state.mode === 'split' ? 'editor' : state.mode === 'editor' ? 'preview' : 'split'); saveSession(); return;
          case '\\': e.preventDefault(); toggleSidebar(); return;
          default: break;
        }
        if (k === '.') { e.preventDefault(); linePrefix('> ', true); return; }
      }

      if (k === 'Tab') { handleTab(e, shift); return; }
      if (k === 'Enter' && !mod) { handleEnter(e); return; }
      if (k === 'Backspace') { handleBackspace(e); return; }

      if (k.length === 1 && !mod && !alt) {
        handleCharInput(k, e);
      }
    });

    // 编辑器光标
    el.editor.addEventListener('select', updateCursorPos);
    el.editor.addEventListener('click', updateCursorPos);
    el.editor.addEventListener('keyup', updateCursorPos);

    // 滚动同步
    el.editor.addEventListener('scroll', function () {
      if (syncLock) return;
      syncEditorScrollToPreview();
    });
    el.previewScroll.addEventListener('scroll', function () {
      if (syncLock) return;
      syncPreviewScrollToEditor();
    });

    // 搜索
    el.searchInput.addEventListener('input', reapplySearchHighlight);
    el.searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); findInEditor(e.shiftKey ? -1 : 1); }
      if (e.key === 'Escape') closeSearch();
    });
    el.replaceInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); replaceCurrent(); }
      if (e.key === 'Escape') closeSearch();
    });
    $('#search-next').addEventListener('click', function () { findInEditor(1); });
    $('#search-prev').addEventListener('click', function () { findInEditor(-1); });
    $('#search-close').addEventListener('click', closeSearch);
    $('#replace-one').addEventListener('click', replaceCurrent);
    $('#replace-all').addEventListener('click', replaceAll);

    // 文件输入
    el.fileInput.addEventListener('change', function () {
      openFromInput(el.fileInput.files);
      el.fileInput.value = '';
    });

    // 拖放
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', handleFileDrop);

    // 粘贴图片
    el.editor.addEventListener('paste', handlePaste);

    // 帮助快捷键 F1 / Esc
    window.addEventListener('keydown', function (e) {
      if (e.key === 'F1') {
        e.preventDefault();
        el.helpModal.hidden = !el.helpModal.hidden;
      }
      if (e.key === 'Escape') {
        if (!el.helpModal.hidden) el.helpModal.hidden = true;
        else if (!el.searchPanel.hidden && document.activeElement !== el.editor) closeSearch();
      }
    });

    // 未保存离开提示
    window.addEventListener('beforeunload', function (e) {
      const unsaved = state.docs.some(function (d) { return d.unsaved; });
      if (unsaved) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    // 系统主题变化
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  }

  // ---------------- 初始化 ----------------
  function init() {
    applyTheme();
    bindEvents();
    setupDivider();
    setMode('split');
    const restored = restoreSession();
    if (!restored) {
      const doc = addDoc('欢迎使用.md', sampleDoc(), null);
      switchDoc(doc.id);
    }
    renderRecent();
    updateStats();
    saveSession();
  }

  document.addEventListener('DOMContentLoaded', init);
})();

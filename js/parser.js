/**
 * 零依赖 Markdown 解析器（GFM 风格）
 * 支持：ATX/Setext 标题、段落、引用（可嵌套）、嵌套有序/无序/任务列表、
 *       围栏代码块、缩进代码块、表格、水平线、脚注、链接（行内/引用式）、
 *       图片、行内代码、粗体、斜体、删除线、高亮、自动链接、转义。
 * 默认对 HTML 进行转义（安全优先），可通过 options.allowHtml 放行。
 */
'use strict';
(function (global) {
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }
  function escapeAttr(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }

  function slugify(text) {
    let s = String(text).toLowerCase().replace(/<[^>]*>/g, '');
    s = s.replace(/[^\w\u4e00-\u9fff\-\u3000-\u303f\uff00-\uffef ]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    return s || 'section';
  }

  function stripMarkdown(text) {
    return String(text)
      .replace(/`([^`]*)`/g, '$1')
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/!?\[([^\]]*)\]\[[^\]]*\]/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/(^|[^*])\*([^*]+)\*/g, '$1$2')
      .replace(/(^|[^_])_([^_]+)_/g, '$1$2')
      .replace(/~~([^~]+)~~/g, '$1')
      .replace(/==([^=]+)==/g, '$1')
      .replace(/<([a-z][a-z0-9+.-]*:[^>\s]+)>/gi, '$1')
      .replace(/\[\^([^\]]+)\]/g, '');
  }

  function indentOf(line) {
    let n = 0;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === ' ') n++;
      else if (line[i] === '\t') n += 4;
      else break;
    }
    return n;
  }

  function isListMarkerLine(line) {
    return /^\s*(?:[-*+]|\d{1,9}[.)])(?:\s|$)/.test(line);
  }

  function isTableSeparator(line) {
    if (!line || line.indexOf('-') === -1 || line.indexOf('|') === -1) return false;
    return /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line);
  }

  function splitTableRow(line) {
    let s = line.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
    const parts = [];
    let cur = '';
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\\' && s[i + 1] === '|') { cur += '|'; i++; }
      else if (s[i] === '|') { parts.push(cur); cur = ''; }
      else cur += s[i];
    }
    parts.push(cur);
    return parts.map(function (p) { return p.trim(); });
  }

  function parseTableAligns(sep) {
    return splitTableRow(sep).map(function (cell) {
      const c = cell.replace(/\s+/g, '');
      if (c.startsWith(':') && c.endsWith(':')) return 'center';
      if (c.endsWith(':')) return 'right';
      if (c.startsWith(':')) return 'left';
      return '';
    });
  }

  // ---------------- 行内解析 ----------------
  function createInlineRules(ctx) {
    const refs = ctx.refs;
    return [
      // 转义
      { re: /\\([\\`*_{}\[\]()#+\-.!|>~^=])/y, render: function (m) { return escapeHtml(m[1]); } },

      // 行内代码（可多反引号）
      {
        re: /(`+)([\s\S]*?)\1(?!`)/y,
        render: function (m) {
          const code = m[2].replace(/^\n|\n$/g, '');
          return '<code>' + escapeHtml(code) + '</code>';
        }
      },

      // 图片 ![alt](url "title")
      {
        re: /!\[([^\]]*)\]\(([^)\s]+)(?:\s+["']([^"']*)["'])?\)/y,
        render: function (m) {
          const alt = escapeAttr(m[1]);
          const src = escapeAttr(m[2]);
          const title = m[3] ? ' title="' + escapeAttr(m[3]) + '"' : '';
          return '<img src="' + src + '" alt="' + alt + '"' + title + '>';
        }
      },

      // 脚注引用 [^id]
      {
        re: /\[\^([^\]]+)\]/y,
        render: function (m) {
          const id = slugify(m[1]);
          if (!ctx.fnDefs || !ctx.fnDefs.has(id)) return escapeHtml(m[0]);
          if (!ctx.fnOrder.includes(id)) ctx.fnOrder.push(id);
          const n = ctx.fnOrder.indexOf(id) + 1;
          return '<sup class="footnote-ref" id="fnref-' + id + '"><a href="#fn-' + id + '">' + n + '</a></sup>';
        }
      },

      // 链接 [text](url "title")
      {
        re: /\[([^\]]+)\]\(([^)\s]+)(?:\s+["']([^"']*)["'])?\)/y,
        render: function (m) {
          const href = escapeAttr(m[2]);
          const title = m[3] ? ' title="' + escapeAttr(m[3]) + '"' : '';
          return '<a href="' + href + '"' + title + '>' + inline(m[1], ctx) + '</a>';
        }
      },

      // 引用式链接 [text][ref]
      {
        re: /\[([^\]]+)\]\[([^\]]*)\]/y,
        render: function (m) {
          const id = (m[2] || m[1]).trim().toLowerCase();
          const def = refs.get(id);
          if (!def) return escapeHtml(m[0]);
          return '<a href="' + escapeAttr(def.url) + '"' + (def.title ? ' title="' + escapeAttr(def.title) + '"' : '') + '>' + inline(m[1], ctx) + '</a>';
        }
      },

      // 自动链接 <https://...>、<mailto:...>、<foo@bar.com>
      {
        re: /<([a-z][a-z0-9+.-]*:[^>\s]+)>/iy,
        render: function (m) {
          return '<a href="' + escapeAttr(m[1]) + '">' + escapeHtml(m[1]) + '</a>';
        }
      },
      {
        re: /<([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})>/y,
        render: function (m) {
          return '<a href="mailto:' + escapeAttr(m[1]) + '">' + escapeHtml(m[1]) + '</a>';
        }
      },

      // 裸链接
      {
        re: /(?:https?:\/\/|ftp:\/\/)[^\s<]+/y,
        render: function (m) {
          return '<a href="' + escapeAttr(m[0]) + '">' + escapeHtml(m[0]) + '</a>';
        }
      },

      // 粗体
      { re: /\*\*([\s\S]+?)\*\*/y, render: function (m) { return '<strong>' + inline(m[1], ctx) + '</strong>'; } },
      { re: /__([\s\S]+?)__/y, render: function (m) { return '<strong>' + inline(m[1], ctx) + '</strong>'; } },

      // 斜体
      {
        re: /\*(?=[^\s*])([\s\S]*?[^\s*])\*/y,
        render: function (m) { return '<em>' + inline(m[1], ctx) + '</em>'; }
      },
      {
        re: /_(?=[^\s_])([\s\S]*?[^\s_])_(?=$|\s|[^\w\u4e00-\u9fff])/y,
        render: function (m) { return '<em>' + inline(m[1], ctx) + '</em>'; }
      },

      // 删除线
      { re: /~~([^~\n]+)~~/y, render: function (m) { return '<del>' + inline(m[1], ctx) + '</del>'; } },

      // 高亮
      { re: /==([^=\n]+)==/y, render: function (m) { return '<mark>' + inline(m[1], ctx) + '</mark>'; } }
    ];
  }

  function inline(src, ctx) {
    if (!src) return '';
    const rules = createInlineRules(ctx);
    let out = '';
    let buf = '';
    let i = 0;
    const n = src.length;
    const flush = function () {
      if (buf) { out += escapeHtml(buf); buf = ''; }
    };
    while (i < n) {
      let hit = false;
      for (let r = 0; r < rules.length; r++) {
        const rule = rules[r];
        rule.re.lastIndex = i;
        const m = rule.re.exec(src);
        if (m && m.index === i && m[0].length > 0) {
          flush();
          out += rule.render(m);
          i += m[0].length;
          hit = true;
          break;
        }
      }
      if (!hit) {
        buf += src[i];
        i++;
      }
    }
    flush();
    return out;
  }

  // ---------------- 块级解析 ----------------
  function collectListBlock(lines, i) {
    const firstIndent = indentOf(lines[i]);
    const start = i;
    let end = i;
    while (end < lines.length) {
      const l = lines[end];
      if (!l.trim()) { end++; continue; }
      const ind = indentOf(l);
      const marker = isListMarkerLine(l);
      if ((marker && ind >= firstIndent) || (!marker && ind > firstIndent)) {
        end++;
        continue;
      }
      break;
    }
    let realEnd = end;
    while (realEnd > start && !lines[realEnd - 1].trim()) realEnd--;
    return { lines: lines.slice(start, realEnd), end: realEnd };
  }

  function parseListItems(rawLines) {
    const parsed = rawLines.map(function (l) {
      const ind = indentOf(l);
      const t = l.trim();
      const m = t.match(/^([-*+]|\d{1,9}[.)])(\s*)(.*)$/);
      if (m) {
        let content = m[3];
        let checked = null;
        const task = content.match(/^\[([ xX])\]\s+(.*)$/);
        if (task) {
          checked = task[1].toLowerCase() === 'x';
          content = task[2];
        }
        return { ind: ind, isMarker: true, ordered: /\d/.test(m[1]), content: content, checked: checked };
      }
      return { ind: ind, isMarker: false, content: t };
    });

    function parseLevel(items, levelIndent) {
      const list = { ordered: false, items: [] };
      let i = 0;
      while (i < items.length) {
        const it = items[i];
        if (!it.isMarker || it.ind !== levelIndent) {
          if (list.items.length && !it.isMarker) {
            const last = list.items[list.items.length - 1];
            last.continuation = last.continuation || [];
            last.continuation.push(it.content);
          }
          i++;
          continue;
        }
        if (it.ordered) list.ordered = true;
        const item = { content: it.content, checked: it.checked, continuation: null, sub: null };
        list.items.push(item);
        i++;
        if (i < items.length && items[i].isMarker && items[i].ind > levelIndent) {
          const subIndent = items[i].ind;
          const subItems = [];
          while (i < items.length && items[i].ind > levelIndent) {
            subItems.push(items[i]);
            i++;
          }
          item.sub = parseLevel(subItems, subIndent);
        } else if (i < items.length && !items[i].isMarker && items[i].ind > levelIndent) {
          while (i < items.length && !items[i].isMarker && items[i].ind > levelIndent) {
            item.continuation = item.continuation || [];
            item.continuation.push(items[i].content);
            i++;
          }
        }
      }
      return list;
    }

    const first = parsed.find(function (p) { return p.isMarker; });
    return parseLevel(parsed, first ? first.ind : 0);
  }

  function renderList(list, ctx) {
    const tag = list.ordered ? 'ol' : 'ul';
    let html = '<' + tag + '>\n';
    for (const item of list.items) {
      const cls = item.checked !== null ? ' class="task-item' + (item.checked ? ' checked' : '') + '"' : '';
      html += '<li' + cls + '>';
      if (item.checked !== null) {
        html += '<input type="checkbox" disabled' + (item.checked ? ' checked' : '') + '>';
      }
      html += inline(item.content, ctx);
      if (item.continuation && item.continuation.length) {
        html += '<p>' + inline(item.continuation.join(' '), ctx) + '</p>';
      }
      if (item.sub) html += renderList(item.sub, ctx);
      html += '</li>\n';
    }
    return html + '</' + tag + '>\n';
  }

  function extractRefsAndFootnotes(lines) {
    const refs = new Map();
    const fnDefs = new Map();
    const kept = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const fn = line.match(/^ {0,3}\[\^([^\]]+)\]:\s*(.*)$/);
      if (fn) {
        const parts = [fn[2]];
        let j = i + 1;
        while (j < lines.length && lines[j].trim() && indentOf(lines[j]) > 0) {
          parts.push(lines[j].trim());
          j++;
        }
        fnDefs.set(slugify(fn[1]), parts.join(' '));
        i = j;
        continue;
      }
      const ref = line.match(/^ {0,3}\[(?!\^)([^\]]+)\]:\s*(\S+)(?:\s+["'(]([^"')]+)["')])?\s*$/);
      if (ref) {
        refs.set(ref[1].trim().toLowerCase(), { url: ref[2], title: ref[3] || '' });
        i++;
        continue;
      }
      kept.push(line);
      i++;
    }
    return { refs: refs, fnDefs: fnDefs, lines: kept };
  }

  function parseMarkdown(src, options) {
    options = options || {};
    const ctx = { refs: new Map(), fnDefs: new Map(), fnOrder: [] };
    const toc = [];
    const usedIds = new Map();

    const norm = String(src).replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
    const extracted = extractRefsAndFootnotes(norm.split('\n'));
    ctx.refs = extracted.refs;
    ctx.fnDefs = extracted.fnDefs;
    const lines = extracted.lines;
    const n = lines.length;
    let out = [];
    let i = 0;

    function headingId(text) {
      let id = slugify(stripMarkdown(text));
      const count = usedIds.get(id) || 0;
      usedIds.set(id, count + 1);
      return count === 0 ? id : id + '-' + count;
    }

    while (i < n) {
      const raw = lines[i];
      const text = raw.trim();

      if (!text) { i++; continue; }

      // 围栏代码块
      let m = text.match(/^(`{3,}|~{3,})\s*(.*)$/);
      if (m) {
        const fenceChar = m[1][0];
        const lang = m[2].trim().replace(/[{}]/g, '').split(/\s+/)[0];
        const codeLines = [];
        i++;
        while (i < n) {
          const l = lines[i];
          if (new RegExp('^\\s*' + fenceChar + '{3,}\\s*$').test(l)) { i++; break; }
          codeLines.push(l);
          i++;
        }
        const codeHtml = global.Highlight.highlight(codeLines.join('\n'), lang);
        const langAttr = lang ? ' class="code-with-lang" data-lang="' + escapeAttr(lang) + '"' : '';
        out.push('<pre' + langAttr + '><code>' + codeHtml + '</code></pre>');
        continue;
      }

      // 缩进代码块（4 空格）
      if (indentOf(raw) >= 4 && !isListMarkerLine(raw)) {
        const codeLines = [];
        while (i < n) {
          const l = lines[i];
          if (!l.trim()) { codeLines.push(''); i++; continue; }
          if (indentOf(l) >= 4) { codeLines.push(l.slice(indentOf(l) >= 8 ? 8 : 4)); i++; continue; }
          break;
        }
        while (codeLines.length && !codeLines[codeLines.length - 1].trim()) codeLines.pop();
        out.push('<pre><code>' + global.Highlight.highlight(codeLines.join('\n'), 'text') + '</code></pre>');
        continue;
      }

      // ATX 标题
      m = text.match(/^(#{1,6})\s+(.*)$/);
      if (m) {
        const level = m[1].length;
        const id = headingId(m[2]);
        toc.push({ level: level, text: stripMarkdown(m[2]), line: i, id: id });
        out.push('<h' + level + ' id="' + escapeAttr(id) + '" data-line="' + i + '">' + inline(m[2], ctx) + '</h' + level + '>');
        i++;
        continue;
      }

      // Setext 标题
      if (i + 1 < n) {
        const next = lines[i + 1].trim();
        if (text && /^=+\s*$/.test(next)) {
          const id = headingId(text);
          toc.push({ level: 1, text: stripMarkdown(text), line: i, id: id });
          out.push('<h1 id="' + escapeAttr(id) + '" data-line="' + i + '">' + inline(text, ctx) + '</h1>');
          i += 2;
          continue;
        }
        if (text && /^-+\s*$/.test(next) && !isListMarkerLine(text)) {
          const id = headingId(text);
          toc.push({ level: 2, text: stripMarkdown(text), line: i, id: id });
          out.push('<h2 id="' + escapeAttr(id) + '" data-line="' + i + '">' + inline(text, ctx) + '</h2>');
          i += 2;
          continue;
        }
      }

      // 水平线
      if (/^ {0,3}([-*_])(?:\s*\1){2,}\s*$/.test(text)) {
        out.push('<hr>');
        i++;
        continue;
      }

      // 引用块
      if (text.charAt(0) === '>') {
        const qLines = [];
        while (i < n) {
          const t = lines[i];
          if (t.trim().charAt(0) === '>') {
            qLines.push(t.replace(/^\s*>\s?/, ''));
            i++;
          } else if (!t.trim() && i + 1 < n && lines[i + 1].trim().charAt(0) === '>') {
            qLines.push('');
            i++;
          } else {
            break;
          }
        }
        while (qLines.length && !qLines[qLines.length - 1].trim()) qLines.pop();
        out.push('<blockquote>' + parseMarkdown(qLines.join('\n'), options).html + '</blockquote>');
        continue;
      }

      // 列表
      if (isListMarkerLine(raw)) {
        const block = collectListBlock(lines, i);
        const tree = parseListItems(block.lines);
        out.push(renderList(tree, ctx));
        i = block.end;
        continue;
      }

      // 表格
      if (text.indexOf('|') !== -1 && i + 1 < n && isTableSeparator(lines[i + 1].trim())) {
        const headers = splitTableRow(raw);
        const aligns = parseTableAligns(lines[i + 1].trim());
        const rows = [];
        let j = i + 2;
        while (j < n && lines[j].trim() && lines[j].trim().indexOf('|') !== -1) {
          rows.push(splitTableRow(lines[j]));
          j++;
        }
        let html = '<table>\n<thead>\n<tr>';
        headers.forEach(function (h, idx) {
          const a = aligns[idx] ? ' class="align-' + aligns[idx] + '"' : '';
          html += '<th' + a + '>' + inline(h, ctx) + '</th>';
        });
        html += '</tr>\n</thead>\n<tbody>\n';
        rows.forEach(function (row) {
          html += '<tr>';
          headers.forEach(function (h, idx) {
            const a = aligns[idx] ? ' class="align-' + aligns[idx] + '"' : '';
            html += '<td' + a + '>' + inline(row[idx] !== undefined ? row[idx] : '', ctx) + '</td>';
          });
          html += '</tr>\n';
        });
        html += '</tbody>\n</table>';
        out.push(html);
        i = j;
        continue;
      }

      // 原始 HTML 块（仅当显式允许）
      if (options.allowHtml && /^<\/?[a-zA-Z][^>]*>$/.test(text)) {
        const rawLines = [];
        while (i < n && lines[i].trim()) {
          rawLines.push(lines[i]);
          i++;
        }
        out.push(rawLines.join('\n'));
        continue;
      }

      // 普通段落（合并连续行）
      const para = [];
      while (i < n && lines[i].trim()) {
        if (isTableSeparator(lines[i].trim()) && para.length) break;
        para.push(lines[i].trim());
        i++;
      }
      out.push('<p>' + inline(para.join(' '), ctx) + '</p>');
    }

    // 脚注区
    if (ctx.fnOrder.length) {
      let fnHtml = '<div class="footnotes">\n<ol>\n';
      ctx.fnOrder.forEach(function (id) {
        const def = ctx.fnDefs.get(id) || '';
        fnHtml += '<li id="fn-' + id + '">' + inline(def, ctx) +
          ' <a class="footnote-backref" href="#fnref-' + id + '" aria-label="返回">↩</a></li>\n';
      });
      fnHtml += '</ol>\n</div>';
      out.push(fnHtml);
    }

    return { html: out.join('\n'), toc: toc };
  }

  global.Markdown = {
    parse: parseMarkdown,
    escapeHtml: escapeHtml,
    slugify: slugify
  };
})(typeof window !== 'undefined' ? window : globalThis);

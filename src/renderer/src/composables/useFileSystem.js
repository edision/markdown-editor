import { store, dom } from '../store'
import { addDoc, switchDoc, saveSession, syncUnsaved } from './useDocuments'
import { insertBase64Image } from './useEditor'
import { escapeHtml, fileNameFromPath, setSaveStatus } from '../utils'
import { renderPreview } from './usePreview'

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(function () { URL.revokeObjectURL(url) }, 2000)
}

async function openWithPicker() {
  // Electron：系统文件对话框
  if (window.api && window.api.openMarkdown) {
    const files = await window.api.openMarkdown()
    if (!files || !files.length) return
    for (const f of files) {
      const doc = addDoc(f.name, f.content, f.path)
      switchDoc(doc.id)
    }
    return
  }
  // 浏览器回退：File System Access API
  if (window.showOpenFilePicker) {
    try {
      const handles = await window.showOpenFilePicker({
        multiple: true,
        types: [{ description: 'Markdown 文档', accept: { 'text/markdown': ['.md', '.markdown', '.mdown', '.mkd', '.txt'] } }]
      })
      for (const h of handles) {
        const file = await h.getFile()
        const text = await file.text()
        const doc = addDoc(file.name, text, null, h)
        switchDoc(doc.id)
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return
      console.error(err)
    }
    return
  }
  // 浏览器回退：隐藏 file input
  if (dom.fileInput) dom.fileInput.click()
}

function openFromInput(files) {
  Array.prototype.forEach.call(files, function (file) {
    const reader = new FileReader()
    reader.onload = function () {
      const doc = addDoc(file.name, String(reader.result), null)
      switchDoc(doc.id)
    }
    reader.readAsText(file)
  })
}

async function handleFileDrop(e) {
  e.preventDefault()
  const files = Array.prototype.slice.call(e.dataTransfer.files)
  const images = files.filter(function (f) {
    return f.type && f.type.indexOf('image/') === 0
  })
  const mdFiles = files.filter(function (f) {
    return /\.(md|markdown|mdown|mkd|txt)$/i.test(f.name)
  })

  // Electron：通过磁盘路径读取 Markdown 文件
  if (mdFiles.length && window.api && window.api.getPathForFile) {
    for (const f of mdFiles) {
      const p = window.api.getPathForFile(f)
      if (p) {
        try {
          const content = await window.api.readFile(p)
          const doc = addDoc(fileNameFromPath(p), content, p)
          switchDoc(doc.id)
        } catch (err) {
          console.error('读取拖入文件失败:', err)
        }
      } else {
        openFromInput([f])
      }
    }
  } else if (mdFiles.length) {
    openFromInput(mdFiles)
  }

  images.forEach(function (file) {
    const reader = new FileReader()
    reader.onload = function () { insertBase64Image(file.name, String(reader.result)) }
    reader.readAsDataURL(file)
  })
}

async function saveDoc() {
  const doc = store.docs.find((d) => d.id === store.activeId)
  if (!doc) return
  try {
    if (window.api && window.api.saveMarkdown) {
      const target = await window.api.saveMarkdown({
        defaultName: doc.name,
        content: doc.content,
        filePath: doc.filePath || null
      })
      if (!target) return
      doc.filePath = target
      doc.name = fileNameFromPath(target)
    } else if (window.showSaveFilePicker) {
      let handle = doc.fileHandle
      if (!handle) {
        handle = await window.showSaveFilePicker({
          suggestedName: doc.name,
          types: [{ description: 'Markdown 文档', accept: { 'text/markdown': ['.md', '.markdown', '.txt'] } }]
        })
        doc.fileHandle = handle
      }
      const w = await handle.createWritable()
      await w.write(doc.content)
      await w.close()
    } else {
      downloadBlob(new Blob([doc.content], { type: 'text/markdown;charset=utf-8' }), doc.name)
    }
    doc.unsaved = false
    setSaveStatus('saved', '已保存')
    saveSession()
    syncUnsaved()
  } catch (err) {
    if (err && err.name === 'AbortError') return
    console.error(err)
    setSaveStatus('unsaved', '保存失败')
  }
}

function collectPreviewStyles() {
  let css = ''
  try {
    Array.prototype.forEach.call(document.styleSheets, function (sheet) {
      let rules
      try { rules = sheet.cssRules } catch (e) { return }
      Array.prototype.forEach.call(rules, function (rule) {
        if (!rule.selectorText) return
        const sel = rule.selectorText
        if (sel.indexOf('.md-body') !== -1 || sel.indexOf('.tok-') !== -1 ||
            sel.indexOf(':root') !== -1 || sel.indexOf('[data-theme') !== -1) {
          css += rule.cssText + '\n'
        }
      })
    })
  } catch (e) { /* 忽略 */ }
  return css
}

async function exportHtml() {
  const doc = store.docs.find((d) => d.id === store.activeId)
  if (!doc) return
  renderPreview()
  const clone = dom.preview.cloneNode(true)
  clone.querySelectorAll('.search-hl').forEach(function (s) {
    const t = document.createTextNode(s.textContent)
    s.parentNode.replaceChild(t, s)
  })
  const css = collectPreviewStyles()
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
    '\n</article>\n</body>\n</html>'
  const defaultName = doc.name.replace(/\.(md|markdown|mdown|mkd|txt)$/i, '') + '.html'
  if (window.api && window.api.exportHtml) {
    await window.api.exportHtml({ defaultName, content: html })
  } else {
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), defaultName)
  }
}

function printDoc() {
  const doc = store.docs.find((d) => d.id === store.activeId)
  if (!doc) return
  window.print()
}

export {
  openWithPicker,
  openFromInput,
  handleFileDrop,
  saveDoc,
  exportHtml,
  printDoc
}

import { store, dom, editorState } from '../store'
import { renderPreview } from './usePreview'
import { snapshot, setSaveStatus, uid, updateStats } from '../utils'
import { hasUnsaved, removeDocument } from '../modules/documentModel'

const LS_KEY = 'mdstudio:session'

function syncUnsaved() {
  if (window.api && window.api.setUnsaved) window.api.setUnsaved(hasUnsaved(store.docs))
}

function scheduleAutosave() {
  setSaveStatus('unsaved', '未保存')
  clearTimeout(editorState.autosaveTimer)
  editorState.autosaveTimer = setTimeout(saveSession, 1000)
}

function addDoc(name, content, filePath, fileHandle) {
  const doc = {
    id: uid(),
    name: name,
    content: content === undefined ? '' : content,
    filePath: filePath || null,
    fileHandle: fileHandle || null,
    unsaved: false
  }
  store.docs.push(doc)
  return doc
}

function switchDoc(id) {
  if (!store.docs.some((d) => d.id === id)) return
  store.activeId = id
  const doc = store.docs.find((d) => d.id === id)
  if (dom.editor) {
    dom.editor.value = doc.content
    dom.editor.scrollTop = 0
    dom.editor.focus()
  }
  if (dom.previewScroll) dom.previewScroll.scrollTop = 0
  editorState.history.undo = [snapshot()]
  editorState.history.redo = []
  editorState.history.lastPush = 0
  renderPreview()
  updateStats()
  setSaveStatus(doc.unsaved ? 'unsaved' : 'saved', doc.unsaved ? '未保存' : '已保存')
  saveSession()
}

function closeDoc(id) {
  const idx = store.docs.findIndex((d) => d.id === id)
  if (idx === -1) return
  const doc = store.docs[idx]
  if (doc.unsaved) {
    if (!window.confirm('「' + doc.name + '」有未保存的修改，确定关闭吗？')) return
  }
  const wasActive = store.activeId === id
  const result = removeDocument(store.docs, store.activeId, id)
  store.docs = result.docs
  store.activeId = result.activeId
  if (wasActive) {
    const next = store.docs.find((d) => d.id === result.activeId) || null
    if (next) {
      switchDoc(next.id)
    } else {
      if (dom.editor) dom.editor.value = ''
      store.previewHtml = ''
      store.toc = []
      updateStats()
    }
  }
  saveSession()
  syncUnsaved()
}

function newDoc() {
  const doc = addDoc('未命名.md', '')
  switchDoc(doc.id)
  if (dom.editor) dom.editor.focus()
}

function saveSession() {
  const data = {
    docs: store.docs.map((d) => ({ id: d.id, name: d.name, content: d.content, unsaved: d.unsaved })),
    activeId: store.activeId,
    mode: store.mode,
    sidebar: store.sidebar,
    split: store.splitPct
  }
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(data))
  } catch (e) {
    /* 存储已满时静默 */
  }
}

function restoreSession() {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return false
    const data = JSON.parse(raw)
    if (!data || !Array.isArray(data.docs) || !data.docs.length) return false
    data.docs.forEach(function (d) {
      addDoc(d.name, d.content || '', null)
      const doc = store.docs[store.docs.length - 1]
      doc.unsaved = !!d.unsaved
    })
    if (data.mode) store.mode = data.mode
    if (data.sidebar === false) store.sidebar = false
    if (typeof data.split === 'number') store.splitPct = data.split
    const target = store.docs.find((d) => d.id === data.activeId) || store.docs[0]
    switchDoc(target.id)
    return true
  } catch (e) {
    return false
  }
}

function sampleDoc() {
  return [
    '# Markdown Studio 使用指南',
    '',
    '欢迎使用 **Markdown Studio** —— 一个基于 Electron + Vue 3 的桌面 Markdown 编辑器。',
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
    '2. 使用 **Ctrl+S** 保存（系统文件对话框），**Ctrl+Shift+P** 导出 PDF。',
    '3. 自动保存草稿：关闭后再次打开，内容依然在。',
    '4. 按 **F1** 查看全部快捷键，按 **Ctrl+\\** 切换大纲。',
    ''
  ].join('\n')
}

export {
  addDoc,
  switchDoc,
  closeDoc,
  newDoc,
  saveSession,
  restoreSession,
  syncUnsaved,
  scheduleAutosave,
  sampleDoc
}

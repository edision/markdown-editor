import { store, dom, editorState } from '../store'
import { Markdown } from '../modules/markdown'
import { reapplySearchHighlight } from './useSearch'
import { syncEditorScrollToPreview } from '../utils'

function scheduleRender() {
  clearTimeout(editorState.renderTimer)
  editorState.renderTimer = setTimeout(renderPreview, 90)
}

function renderPreview() {
  const doc = store.docs.find((d) => d.id === store.activeId) || null
  if (!doc) {
    store.previewHtml = ''
    store.toc = []
    return
  }
  const result = Markdown.parse(doc.content, { allowHtml: false })
  store.previewHtml = result.html
  store.toc = result.toc
  if (store.searchOpen) reapplySearchHighlight()
  // 尽量保持预览区滚动位置
  if (!editorState.syncLock && dom.previewScroll && dom.previewScroll.scrollTop > 0) {
    syncEditorScrollToPreview()
  }
}

export { scheduleRender, renderPreview }

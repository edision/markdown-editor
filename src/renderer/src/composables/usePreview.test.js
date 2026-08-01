import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dom, editorState, store } from '../store.js'
import { renderPreview, scheduleRender } from './usePreview.js'

describe('usePreview', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    store.docs = []
    store.activeId = null
    store.previewHtml = ''
    store.toc = []
    editorState.renderTimer = 0
    editorState.syncLock = false
    dom.previewScroll = null
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    editorState.renderTimer = 0
  })

  it('无文档时清空预览与大纲', () => {
    renderPreview()
    expect(store.previewHtml).toBe('')
    expect(store.toc).toEqual([])
  })

  it('有文档时解析 Markdown 并写入 store', () => {
    store.docs = [{ id: 'a', content: '# 标题\n正文' }]
    store.activeId = 'a'
    renderPreview()
    expect(store.previewHtml).toContain('<h1')
    expect(store.toc).toHaveLength(1)
  })

  it('预览区有滚动时同步编辑区滚动', async () => {
    const sync = vi.fn()
    vi.spyOn(await import('../utils.js'), 'syncEditorScrollToPreview').mockImplementation(sync)
    store.docs = [{ id: 'a', content: '# x' }]
    store.activeId = 'a'
    dom.previewScroll = { scrollTop: 10 }
    renderPreview()
    expect(sync).toHaveBeenCalled()
  })

  it('syncLock 时不调整滚动位置', async () => {
    const sync = vi.fn()
    vi.spyOn(await import('../utils.js'), 'syncEditorScrollToPreview').mockImplementation(sync)
    store.docs = [{ id: 'a', content: '# x' }]
    store.activeId = 'a'
    editorState.syncLock = true
    dom.previewScroll = { scrollTop: 10 }
    renderPreview()
    expect(sync).not.toHaveBeenCalled()
  })

  it('scheduleRender 防抖 90ms 后渲染，重复调用重置定时器', () => {
    store.docs = [{ id: 'a', content: 'text' }]
    store.activeId = 'a'
    scheduleRender()
    scheduleRender()
    expect(editorState.renderTimer).not.toBe(0)
    vi.advanceTimersByTime(90)
    expect(store.previewHtml).toContain('<p>')
  })
})

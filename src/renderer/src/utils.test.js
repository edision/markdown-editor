import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dom, editorState, store } from './store.js'
import {
  escapeHtml,
  fileNameFromPath,
  pushHistory,
  scrollEditorToLine,
  setSaveStatus,
  snapshot,
  syncEditorScrollToPreview,
  syncPreviewScrollToEditor,
  uid,
  updateCursorPos,
  updateStats
} from './utils.js'

function textareaMock(props) {
  return Object.assign(
    {
      value: '',
      selectionStart: 0,
      selectionEnd: 0,
      scrollTop: 0,
      scrollHeight: 200,
      clientHeight: 100,
      focus: vi.fn(),
      setSelectionRange: vi.fn()
    },
    props
  )
}

const originalDom = { ...dom }

afterEach(() => {
  Object.assign(dom, originalDom)
  dom.editor = null
  dom.previewScroll = null
  editorState.syncLock = false
  editorState.history = { undo: [], redo: [], lastPush: 0 }
  vi.restoreAllMocks()
})

describe('utils 基础工具', () => {
  it('escapeHtml 转义五种 HTML 元字符', () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;')
    expect(escapeHtml("'")).toBe('&#39;')
    expect(escapeHtml(1)).toBe('1')
  })

  it('uid 返回时间戳与随机串拼接的唯一标识', () => {
    const a = uid()
    const b = uid()
    expect(a).not.toBe(b)
    expect(a).toMatch(/^[0-9a-z]+$/)
  })

  it('fileNameFromPath 兼容正反斜杠并处理空路径', () => {
    expect(fileNameFromPath('C:\\a\\b.md')).toBe('b.md')
    expect(fileNameFromPath('/a/b/c.md')).toBe('c.md')
    expect(fileNameFromPath('')).toBe('未命名.md')
  })

  it('setSaveStatus 写入 store.saveStatus', () => {
    setSaveStatus('unsaved', '未保存')
    expect(store.saveStatus).toEqual({ kind: 'unsaved', text: '未保存' })
  })
})

describe('utils 光标与统计', () => {
  beforeEach(() => {
    store.cursor = { line: 1, col: 1 }
    store.stats = { chars: 0, words: 0, lines: 0, read: 0 }
  })

  it('updateCursorPos 无编辑器时直接返回', () => {
    dom.editor = null
    expect(() => updateCursorPos()).not.toThrow()
  })

  it('updateCursorPos 按光标位置计算行列', () => {
    dom.editor = textareaMock({ value: '第一行\n第二行', selectionStart: 5 })
    updateCursorPos()
    expect(store.cursor).toEqual({ line: 2, col: 2 })
  })

  it('updateStats 统计字符、词、行与阅读分钟并联动光标', () => {
    dom.editor = textareaMock({ value: 'hello world\n中文内容', selectionStart: 0 })
    updateStats()
    expect(store.stats.chars).toBe(14)
    expect(store.stats.words).toBe(3)
    expect(store.stats.lines).toBe(2)
    expect(store.stats.read).toBeGreaterThan(0)
    expect(store.cursor.line).toBe(1)
  })

  it('updateStats 无编辑器时直接返回', () => {
    dom.editor = null
    expect(() => updateStats()).not.toThrow()
  })

  it('updateStats 空文本统计归零', () => {
    dom.editor = textareaMock({ value: '' })
    updateStats()
    expect(store.stats).toEqual({ chars: 0, words: 0, lines: 0, read: 1 })
  })
})

describe('utils 快照与历史', () => {
  beforeEach(() => {
    editorState.history = { undo: [], redo: [], lastPush: 0 }
  })

  it('snapshot 读取编辑器选区状态', () => {
    dom.editor = textareaMock({ value: 'abc', selectionStart: 1, selectionEnd: 2 })
    expect(snapshot()).toEqual({ text: 'abc', start: 1, end: 2 })
  })

  it('pushHistory 在合并窗口内覆盖最近一条并清空重做栈', () => {
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now)
    dom.editor = textareaMock({ value: 'a', selectionStart: 1, selectionEnd: 1 })
    pushHistory(true)
    expect(editorState.history.undo).toEqual([{ text: 'a', start: 1, end: 1 }])

    dom.editor.value = 'ab'
    pushHistory()
    expect(editorState.history.undo).toEqual([{ text: 'ab', start: 1, end: 1 }])
    expect(editorState.history.undo).toHaveLength(1)
  })

  it('pushHistory 超过合并窗口时新增记录', () => {
    const now = Date.now()
    const clock = vi.spyOn(Date, 'now')
    clock.mockReturnValue(now)
    dom.editor = textareaMock({ value: 'a' })
    pushHistory(true)
    dom.editor.value = 'b'
    clock.mockReturnValue(now + 2000)
    pushHistory()
    expect(editorState.history.undo).toHaveLength(2)
  })

  it('pushHistory 超过 300 条时移除最旧记录', () => {
    const clock = vi.spyOn(Date, 'now')
    dom.editor = textareaMock({})
    for (let i = 0; i < 305; i++) {
      dom.editor.value = String(i)
      clock.mockReturnValue(1000 * i)
      pushHistory(true)
    }
    expect(editorState.history.undo).toHaveLength(300)
    expect(editorState.history.undo[0].text).toBe('5')
  })

  it('pushHistory 清空重做栈', () => {
    editorState.history.redo = [{ text: 'x', start: 0, end: 0 }]
    dom.editor = textareaMock({ value: 'y' })
    pushHistory(true)
    expect(editorState.history.redo).toEqual([])
  })
})

describe('utils 滚动同步', () => {
  beforeEach(() => {
    editorState.syncLock = false
  })

  it('缺任一元素时直接返回', () => {
    dom.editor = null
    expect(() => syncEditorScrollToPreview()).not.toThrow()
    dom.editor = textareaMock({})
    dom.previewScroll = null
    expect(() => syncEditorScrollToPreview()).not.toThrow()
  })

  it('无可滚动空间时直接返回', () => {
    dom.editor = textareaMock({ scrollHeight: 100, clientHeight: 100 })
    dom.previewScroll = textareaMock({ scrollHeight: 100, clientHeight: 100 })
    syncEditorScrollToPreview()
    expect(editorState.syncLock).toBe(false)
  })

  it('按滚动比例同步预览并在下一帧解锁', () => {
    dom.editor = textareaMock({ scrollTop: 50, scrollHeight: 200, clientHeight: 100 })
    dom.previewScroll = textareaMock({ scrollHeight: 300, clientHeight: 100 })
    syncEditorScrollToPreview()
    expect(dom.previewScroll.scrollTop).toBe(100)
    expect(editorState.syncLock).toBe(true)
    // requestAnimationFrame 回调后解锁
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        expect(editorState.syncLock).toBe(false)
        resolve()
      })
    })
  })

  it('反向同步：预览滚动驱动编辑器', () => {
    dom.editor = textareaMock({ scrollHeight: 200, clientHeight: 100 })
    dom.previewScroll = textareaMock({ scrollTop: 50, scrollHeight: 300, clientHeight: 100 })
    syncPreviewScrollToEditor()
    expect(dom.editor.scrollTop).toBe(25)
  })

  it('反向同步缺元素或无可滚动空间时直接返回', () => {
    dom.editor = null
    expect(() => syncPreviewScrollToEditor()).not.toThrow()
    dom.editor = textareaMock({ scrollHeight: 100, clientHeight: 100 })
    dom.previewScroll = textareaMock({ scrollHeight: 100, clientHeight: 100 })
    syncPreviewScrollToEditor()
    expect(editorState.syncLock).toBe(false)
  })
})

describe('utils scrollEditorToLine', () => {
  beforeEach(() => {
    dom.previewScroll = null
  })

  it('无编辑器时直接返回', () => {
    dom.editor = null
    expect(() => scrollEditorToLine(0)).not.toThrow()
  })

  it('跳转到指定行：定位选区、聚焦并同步预览', () => {
    dom.editor = textareaMock({ value: 'aaa\nbbb\nccc', scrollHeight: 300, clientHeight: 100 })
    scrollEditorToLine(1)
    expect(dom.editor.focus).toHaveBeenCalled()
    expect(dom.editor.setSelectionRange).toHaveBeenCalledWith(4, 7)
    expect(dom.editor.scrollTop).toBeGreaterThan(0)
  })

  it('越界行号不抛错并正常结束', () => {
    dom.editor = textareaMock({ value: 'aaa' })
    expect(() => scrollEditorToLine(99)).not.toThrow()
  })
})

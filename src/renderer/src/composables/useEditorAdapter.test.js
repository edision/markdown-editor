import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dom, store } from '../store.js'
import { edit } from '../modules/editorTransform.js'

vi.mock('./usePrompt.js', () => ({
  showPrompt: vi.fn()
}))

vi.mock('./usePreview.js', () => ({
  scheduleRender: vi.fn()
}))

vi.mock('./useDocuments.js', () => ({
  scheduleAutosave: vi.fn(),
  syncUnsaved: vi.fn()
}))

vi.mock('../utils.js', () => ({
  pushHistory: vi.fn(),
  updateStats: vi.fn()
}))

import { showPrompt } from './usePrompt.js'
import { scheduleRender } from './usePreview.js'
import { scheduleAutosave, syncUnsaved } from './useDocuments.js'
import { pushHistory, updateStats } from '../utils.js'
import { handleKeydown, insertBase64Image, readState, runCommand, syncEditor, writeState } from './useEditorAdapter.js'

function textareaMock(props) {
  return Object.assign(
    {
      value: 'abc',
      selectionStart: 1,
      selectionEnd: 2,
      setSelectionRange: vi.fn()
    },
    props
  )
}

describe('useEditorAdapter 读写', () => {
  afterEach(() => {
    dom.editor = null
    vi.clearAllMocks()
  })

  it('readState 无编辑器时返回 null', () => {
    dom.editor = null
    expect(readState()).toBe(null)
  })

  it('readState 读取 textarea 状态', () => {
    dom.editor = textareaMock()
    expect(readState()).toEqual({ text: 'abc', start: 1, end: 2 })
  })

  it('writeState 写回文本与选区', () => {
    dom.editor = textareaMock()
    writeState({ text: 'xyz', start: 1, end: 3 })
    expect(dom.editor.value).toBe('xyz')
    expect(dom.editor.setSelectionRange).toHaveBeenCalledWith(1, 3)
  })
})

describe('useEditorAdapter syncEditor', () => {
  beforeEach(() => {
    store.docs = []
    store.activeId = null
    dom.editor = textareaMock()
    window.api = { setUnsaved: vi.fn() }
  })

  afterEach(() => {
    dom.editor = null
    delete window.api
    vi.clearAllMocks()
  })

  it('有文档时更新内容与未保存标记并调度副作用', () => {
    store.docs = [{ id: 'a', content: 'old', unsaved: false }]
    store.activeId = 'a'
    syncEditor()
    expect(store.docs[0].content).toBe('abc')
    expect(store.docs[0].unsaved).toBe(true)
    expect(scheduleRender).toHaveBeenCalled()
    expect(scheduleAutosave).toHaveBeenCalled()
    expect(updateStats).toHaveBeenCalled()
    expect(syncUnsaved).toHaveBeenCalled()
  })

  it('无文档时仍调度副作用', () => {
    syncEditor()
    expect(scheduleRender).toHaveBeenCalled()
    expect(scheduleAutosave).toHaveBeenCalled()
  })
})

describe('useEditorAdapter runCommand', () => {
  beforeEach(() => {
    store.docs = []
    store.activeId = null
    dom.editor = textareaMock()
  })

  afterEach(() => {
    dom.editor = null
    vi.clearAllMocks()
  })

  it('无编辑器状态时直接返回', async () => {
    dom.editor = null
    await runCommand('bold')
    expect(pushHistory).not.toHaveBeenCalled()
  })

  it('命令需要输入时先弹窗，取消则零副作用', async () => {
    showPrompt.mockResolvedValueOnce(null)
    await runCommand('link')
    expect(showPrompt).toHaveBeenCalledWith(expect.objectContaining({ key: 'url' }))
    expect(pushHistory).not.toHaveBeenCalled()
    expect(dom.editor.value).toBe('abc')
  })

  it('弹窗返回值完成后应用命令', async () => {
    showPrompt.mockResolvedValueOnce('https://x.com')
    await runCommand('link')
    expect(pushHistory).toHaveBeenCalledWith(true)
    expect(dom.editor.value).toContain('[b](https://x.com)')
    expect(scheduleRender).toHaveBeenCalled()
  })

  it('需要多个输入时依次弹窗', async () => {
    showPrompt.mockResolvedValueOnce('https://x.com').mockResolvedValueOnce('图')
    await runCommand('image')
    expect(showPrompt).toHaveBeenCalledTimes(2)
    expect(dom.editor.value).toContain('![图](https://x.com)')
  })

  it('命令未改变文本时不写回', async () => {
    dom.editor = textareaMock({ value: 'x', selectionStart: 0, selectionEnd: 0 })
    await runCommand('replace-next')
    expect(pushHistory).not.toHaveBeenCalled()
    expect(dom.editor.value).toBe('x')
  })
})

describe('useEditorAdapter 键盘通道', () => {
  beforeEach(() => {
    store.docs = []
    store.activeId = null
    dom.editor = textareaMock()
  })

  afterEach(() => {
    dom.editor = null
    vi.clearAllMocks()
  })

  it('无编辑器状态时直接返回', () => {
    dom.editor = null
    const e = { preventDefault: vi.fn() }
    handleKeydown(e)
    expect(e.preventDefault).not.toHaveBeenCalled()
  })

  it('普通字符变换拦截默认行为并同步', () => {
    dom.editor = textareaMock({ value: 'ab', selectionStart: 1, selectionEnd: 1 })
    const e = { key: '(', preventDefault: vi.fn() }
    handleKeydown(e)
    expect(e.preventDefault).toHaveBeenCalled()
    expect(dom.editor.value).toBe('a()b')
    expect(pushHistory).toHaveBeenCalled()
    expect(scheduleRender).toHaveBeenCalled()
  })

  it('Enter 与 Tab 强制推历史', () => {
    dom.editor = textareaMock({ value: '- 项', selectionStart: 3, selectionEnd: 3 })
    const e = { key: 'Enter', preventDefault: vi.fn() }
    handleKeydown(e)
    expect(pushHistory).toHaveBeenCalledWith(true)
  })

  it('未处理的按键放行浏览器默认行为', () => {
    dom.editor = textareaMock({ value: 'ab', selectionStart: 1, selectionEnd: 1 })
    const e = { key: 'F1', preventDefault: vi.fn() }
    handleKeydown(e)
    expect(e.preventDefault).not.toHaveBeenCalled()
    expect(pushHistory).not.toHaveBeenCalled()
  })
})

describe('useEditorAdapter insertBase64Image', () => {
  afterEach(() => {
    dom.editor = null
    vi.clearAllMocks()
  })

  it('无编辑器状态时直接返回', () => {
    dom.editor = null
    insertBase64Image('图', 'data:image/png;base64,AAA')
    expect(scheduleRender).not.toHaveBeenCalled()
  })

  it('插入图片语法并同步', () => {
    dom.editor = textareaMock({ value: 'x', selectionStart: 1, selectionEnd: 1 })
    insertBase64Image('图', 'data:image/png;base64,AAA')
    expect(dom.editor.value).toBe('x![图](data:image/png;base64,AAA)')
    expect(scheduleRender).toHaveBeenCalled()
  })
})

// 引用真实 edit 以保持命令契约测试有效
void edit

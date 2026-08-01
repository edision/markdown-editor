import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { dom, editorState, store } from '../store.js'
import EditorPane from './EditorPane.vue'

vi.mock('../composables/useEditor.js', () => ({
  syncEditor: vi.fn(),
  handleKeydown: vi.fn(),
  insertBase64Image: vi.fn()
}))

import { handleKeydown, insertBase64Image, syncEditor } from '../composables/useEditor.js'

describe('EditorPane', () => {
  beforeEach(() => {
    store.docs = []
    store.activeId = null
    editorState.syncLock = false
  })

  afterEach(() => {
    dom.editor = null
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('挂载时注册编辑器 DOM 引用', () => {
    const wrapper = mount(EditorPane)
    expect(dom.editor).toBe(wrapper.find('#editor').element)
  })

  it('input 事件同步编辑器并推历史', async () => {
    const utils = await import('../utils.js')
    const push = vi.spyOn(utils, 'pushHistory').mockImplementation(() => {})
    const wrapper = mount(EditorPane)
    await wrapper.find('#editor').trigger('input')
    expect(syncEditor).toHaveBeenCalled()
    expect(push).toHaveBeenCalled()
  })

  it('keydown 事件委托给编辑器键盘处理', async () => {
    const wrapper = mount(EditorPane)
    const event = { key: 'b', ctrlKey: true }
    await wrapper.find('#editor').trigger('keydown', event)
    expect(handleKeydown).toHaveBeenCalledWith(expect.objectContaining({ key: 'b', ctrlKey: true }))
  })

  it('scroll 事件同步预览滚动', async () => {
    const utils = await import('../utils.js')
    const sync = vi.spyOn(utils, 'syncEditorScrollToPreview').mockImplementation(() => {})
    const wrapper = mount(EditorPane)
    await wrapper.find('#editor').trigger('scroll')
    expect(sync).toHaveBeenCalled()
  })

  it('syncLock 时 scroll 不触发同步', async () => {
    const utils = await import('../utils.js')
    const sync = vi.spyOn(utils, 'syncEditorScrollToPreview').mockImplementation(() => {})
    editorState.syncLock = true
    const wrapper = mount(EditorPane)
    await wrapper.find('#editor').trigger('scroll')
    expect(sync).not.toHaveBeenCalled()
  })

  it('select/click/keyup 更新光标位置', async () => {
    const utils = await import('../utils.js')
    const update = vi.spyOn(utils, 'updateCursorPos').mockImplementation(() => {})
    const wrapper = mount(EditorPane)
    await wrapper.find('#editor').trigger('select')
    await wrapper.find('#editor').trigger('click')
    await wrapper.find('#editor').trigger('keyup')
    expect(update).toHaveBeenCalledTimes(3)
  })

  it('粘贴图片时插入 base64 并阻止默认行为', async () => {
    const file = new File(['x'], 'p.png', { type: 'image/png' })
    const wrapper = mount(EditorPane)
    const el = wrapper.find('#editor').element
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: { items: [{ type: 'image/png', getAsFile: () => file }] }
    })
    const prevent = vi.spyOn(event, 'preventDefault')
    el.dispatchEvent(event)
    expect(prevent).toHaveBeenCalled()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(insertBase64Image).toHaveBeenCalledWith('粘贴的图片', expect.stringMatching(/^data:image\/png/))
  })

  it('粘贴非图片内容放行默认行为', async () => {
    const wrapper = mount(EditorPane)
    const el = wrapper.find('#editor').element
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: { items: [{ type: 'text/plain', getAsFile: () => null }] }
    })
    const prevent = vi.spyOn(event, 'preventDefault')
    el.dispatchEvent(event)
    expect(prevent).not.toHaveBeenCalled()
  })

  it('无剪贴板数据时安全返回', async () => {
    const wrapper = mount(EditorPane)
    const el = wrapper.find('#editor').element
    const event = new Event('paste', { bubbles: true, cancelable: true })
    el.dispatchEvent(event)
  })
})

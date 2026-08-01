import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { dom, editorState, store } from '../store.js'
import PreviewPane from './PreviewPane.vue'

describe('PreviewPane', () => {
  beforeEach(() => {
    editorState.syncLock = false
    store.previewHtml = '<h1>标题</h1>'
  })

  afterEach(() => {
    dom.preview = null
    dom.previewScroll = null
    vi.restoreAllMocks()
  })

  it('挂载时注册预览 DOM 引用', () => {
    const wrapper = mount(PreviewPane)
    expect(dom.preview).toBe(wrapper.find('#preview').element)
    expect(dom.previewScroll).toBe(wrapper.find('#preview-scroll').element)
  })

  it('渲染预览 HTML', () => {
    const wrapper = mount(PreviewPane)
    expect(wrapper.find('#preview').html()).toContain('<h1>标题</h1>')
  })

  it('滚动时同步编辑区滚动', async () => {
    const utils = await import('../utils.js')
    const sync = vi.spyOn(utils, 'syncPreviewScrollToEditor').mockImplementation(() => {})
    const wrapper = mount(PreviewPane)
    await wrapper.find('#preview-scroll').trigger('scroll')
    expect(sync).toHaveBeenCalled()
  })

  it('syncLock 时滚动不触发同步', async () => {
    const utils = await import('../utils.js')
    const sync = vi.spyOn(utils, 'syncPreviewScrollToEditor').mockImplementation(() => {})
    editorState.syncLock = true
    const wrapper = mount(PreviewPane)
    await wrapper.find('#preview-scroll').trigger('scroll')
    expect(sync).not.toHaveBeenCalled()
  })
})

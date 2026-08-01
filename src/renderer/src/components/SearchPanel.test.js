import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { dom, store } from '../store.js'
import SearchPanel from './SearchPanel.vue'

describe('SearchPanel', () => {
  beforeEach(() => {
    store.searchOpen = true
    store.previewHtml = '<p>aaa</p>'
    store.search = { query: 'aaa', replaceText: 'X', caseSensitive: false, matches: 0, index: -1, info: '' }
    dom.editor = {
      value: 'aaa bbb',
      selectionStart: 0,
      selectionEnd: 0,
      scrollTop: 0,
      scrollHeight: 100,
      clientHeight: 50,
      focus: vi.fn(),
      setSelectionRange: vi.fn()
    }
    dom.preview = document.createElement('div')
    dom.preview.innerHTML = '<p>aaa</p>'
    document.body.appendChild(dom.preview)
  })

  afterEach(() => {
    dom.editor = null
    dom.preview = null
    dom.searchInput = null
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('挂载时注册搜索输入框引用', () => {
    const wrapper = mount(SearchPanel)
    expect(dom.searchInput).toBe(wrapper.find('#search-input').element)
  })

  it('hidden 跟随 searchOpen', async () => {
    const wrapper = mount(SearchPanel)
    expect(wrapper.find('#search-panel').attributes('hidden')).toBeUndefined()
    store.searchOpen = false
    await wrapper.vm.$nextTick()
    expect(wrapper.find('#search-panel').attributes('hidden')).toBeDefined()
  })

  it('输入查询触发重新高亮', async () => {
    const useSearch = await import('../composables/useSearch.js')
    const reapply = vi.spyOn(useSearch, 'reapplySearchHighlight').mockImplementation(() => {})
    const wrapper = mount(SearchPanel)
    await wrapper.find('#search-input').setValue('bbb')
    expect(reapply).toHaveBeenCalled()
  })

  it('Enter 正向查找、Shift+Enter 反向查找、Escape 关闭', async () => {
    const useSearch = await import('../composables/useSearch.js')
    const find = vi.spyOn(useSearch, 'findInEditor').mockImplementation(() => {})
    const close = vi.spyOn(useSearch, 'closeSearch').mockImplementation(() => {})
    const wrapper = mount(SearchPanel)
    const input = wrapper.find('#search-input')
    await input.trigger('keydown', { key: 'Enter' })
    expect(find).toHaveBeenCalledWith(1)
    await input.trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(find).toHaveBeenCalledWith(-1)
    await input.trigger('keydown', { key: 'Escape' })
    expect(close).toHaveBeenCalled()
  })

  it('替换输入框 Enter 替换、Escape 关闭', async () => {
    const useSearch = await import('../composables/useSearch.js')
    const replace = vi.spyOn(useSearch, 'replaceCurrent').mockImplementation(() => {})
    const close = vi.spyOn(useSearch, 'closeSearch').mockImplementation(() => {})
    const wrapper = mount(SearchPanel)
    const input = wrapper.find('#replace-input')
    await input.trigger('keydown', { key: 'Enter' })
    expect(replace).toHaveBeenCalled()
    await input.trigger('keydown', { key: 'Escape' })
    expect(close).toHaveBeenCalled()
  })

  it('按钮触发查找、替换与关闭', async () => {
    const useSearch = await import('../composables/useSearch.js')
    const find = vi.spyOn(useSearch, 'findInEditor').mockImplementation(() => {})
    const replaceOne = vi.spyOn(useSearch, 'replaceCurrent').mockImplementation(() => {})
    const replaceAllFn = vi.spyOn(useSearch, 'replaceAll').mockImplementation(() => {})
    const close = vi.spyOn(useSearch, 'closeSearch').mockImplementation(() => {})
    const wrapper = mount(SearchPanel)
    await wrapper.find('#search-prev').trigger('click')
    await wrapper.find('#search-next').trigger('click')
    await wrapper.find('#replace-one').trigger('click')
    await wrapper.find('#replace-all').trigger('click')
    await wrapper.find('#search-close').trigger('click')
    expect(find).toHaveBeenCalledWith(-1)
    expect(find).toHaveBeenCalledWith(1)
    expect(replaceOne).toHaveBeenCalled()
    expect(replaceAllFn).toHaveBeenCalled()
    expect(close).toHaveBeenCalled()
  })

  it('预览 HTML 变化且面板打开时重新高亮', async () => {
    const useSearch = await import('../composables/useSearch.js')
    const reapply = vi.spyOn(useSearch, 'reapplySearchHighlight').mockImplementation(() => {})
    const wrapper = mount(SearchPanel)
    store.previewHtml = '<p>bbb</p>'
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()
    expect(reapply).toHaveBeenCalled()
  })

  it('预览 HTML 变化但面板关闭时不重新高亮', async () => {
    const useSearch = await import('../composables/useSearch.js')
    const reapply = vi.spyOn(useSearch, 'reapplySearchHighlight').mockImplementation(() => {})
    store.searchOpen = false
    const wrapper = mount(SearchPanel)
    store.previewHtml = '<p>bbb</p>'
    await wrapper.vm.$nextTick()
    expect(reapply).not.toHaveBeenCalled()
  })
})

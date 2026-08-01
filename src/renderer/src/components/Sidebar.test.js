import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { store } from '../store.js'
import Sidebar from './Sidebar.vue'

describe('Sidebar', () => {
  beforeEach(() => {
    store.sidebar = true
    store.sideTab = 'outline'
    store.toc = [
      { level: 1, text: '一级', line: 0, id: 'a' },
      { level: 2, text: '二级', line: 3, id: 'b' }
    ]
    store.docs = []
    store.activeId = null
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('大纲面板渲染 toc 条目', () => {
    const wrapper = mount(Sidebar)
    expect(wrapper.findAll('#outline-list li')).toHaveLength(2)
    expect(wrapper.find('#outline-list li').text()).toBe('一级')
  })

  it('无 toc 时显示空态', () => {
    store.toc = []
    const wrapper = mount(Sidebar)
    expect(wrapper.find('.outline-empty').text()).toBe('暂无标题')
  })

  it('点击大纲条目跳转编辑区行', async () => {
    const utils = await import('../utils.js')
    const scroll = vi.spyOn(utils, 'scrollEditorToLine').mockImplementation(() => {})
    const wrapper = mount(Sidebar)
    await wrapper.findAll('#outline-list li')[1].trigger('click')
    expect(scroll).toHaveBeenCalledWith(3)
  })

  it('切换到文档面板并列出文档', async () => {
    store.docs = [{ id: 'd1', name: 'a.md' }, { id: 'd2', name: 'b.md' }]
    const wrapper = mount(Sidebar)
    await wrapper.findAll('.side-tab')[1].trigger('click')
    expect(store.sideTab).toBe('files')
    expect(wrapper.findAll('#recent-list li')).toHaveLength(2)
  })

  it('文档面板空态', async () => {
    const wrapper = mount(Sidebar)
    await wrapper.findAll('.side-tab')[1].trigger('click')
    expect(wrapper.find('#recent-list').text()).toContain('暂无文档')
  })

  it('点击文档条目切换激活文档', async () => {
    store.docs = [{ id: 'd1', name: 'a.md' }, { id: 'd2', name: 'b.md' }]
    const useDocuments = await import('../composables/useDocuments.js')
    const switchSpy = vi.spyOn(useDocuments, 'switchDoc').mockImplementation(() => {})
    const wrapper = mount(Sidebar)
    await wrapper.findAll('.side-tab')[1].trigger('click')
    await wrapper.findAll('#recent-list li')[1].trigger('click')
    expect(switchSpy).toHaveBeenCalledWith('d2')
  })
})

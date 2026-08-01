import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { store } from '../store.js'
import TopBar from './TopBar.vue'

vi.mock('../composables/useDocuments.js', () => ({
  newDoc: vi.fn(),
  closeDoc: vi.fn(),
  switchDoc: vi.fn()
}))

vi.mock('../composables/useFileSystem.js', () => ({
  openWithPicker: vi.fn(),
  saveDoc: vi.fn(),
  exportHtml: vi.fn(),
  printDoc: vi.fn()
}))

vi.mock('../composables/useTheme.js', () => ({
  cycleTheme: vi.fn()
}))

vi.mock('../composables/useEditor.js', () => ({
  toggleSidebar: vi.fn()
}))

import { closeDoc, newDoc, switchDoc } from '../composables/useDocuments.js'
import { exportHtml, openWithPicker, printDoc, saveDoc } from '../composables/useFileSystem.js'
import { toggleSidebar } from '../composables/useEditor.js'
import { cycleTheme } from '../composables/useTheme.js'

describe('TopBar', () => {
  beforeEach(() => {
    store.docs = []
    store.activeId = null
    store.sidebar = true
    store.theme = 'system'
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('渲染品牌与文档标签', () => {
    store.docs = [
      { id: 'a', name: 'a.md', unsaved: false },
      { id: 'b', name: 'b.md', unsaved: true }
    ]
    store.activeId = 'a'
    const wrapper = mount(TopBar)
    expect(wrapper.find('.brand-name').text()).toBe('Markdown Studio')
    expect(wrapper.findAll('.tab')).toHaveLength(2)
    expect(wrapper.findAll('.tab-dot')).toHaveLength(1)
    expect(wrapper.findAll('.tab')[0].classes()).toContain('active')
  })

  it('点击标签切换文档', async () => {
    store.docs = [{ id: 'a', name: 'a.md' }, { id: 'b', name: 'b.md' }]
    const wrapper = mount(TopBar)
    await wrapper.findAll('.tab')[1].trigger('click')
    expect(switchDoc).toHaveBeenCalledWith('b')
  })

  it('点击关闭标签调用 closeDoc 且不切换', async () => {
    store.docs = [{ id: 'a', name: 'a.md' }]
    const wrapper = mount(TopBar)
    await wrapper.find('.tab-close').trigger('click')
    expect(closeDoc).toHaveBeenCalledWith('a')
    expect(switchDoc).not.toHaveBeenCalled()
  })

  it('动作按钮分发对应行为', async () => {
    const wrapper = mount(TopBar)
    await wrapper.find('#btn-new').trigger('click')
    await wrapper.find('#btn-open').trigger('click')
    await wrapper.find('#btn-save').trigger('click')
    await wrapper.find('#btn-export').trigger('click')
    await wrapper.find('#btn-print').trigger('click')
    expect(newDoc).toHaveBeenCalled()
    expect(openWithPicker).toHaveBeenCalled()
    expect(saveDoc).toHaveBeenCalled()
    expect(exportHtml).toHaveBeenCalled()
    expect(printDoc).toHaveBeenCalled()
  })

  it('大纲按钮切换侧栏，主题按钮循环主题', async () => {
    const wrapper = mount(TopBar)
    await wrapper.find('#btn-outline').trigger('click')
    expect(toggleSidebar).toHaveBeenCalled()
    await wrapper.find('#btn-theme').trigger('click')
    expect(cycleTheme).toHaveBeenCalled()
  })

  it('帮助按钮打开帮助弹窗', async () => {
    const wrapper = mount(TopBar)
    await wrapper.find('#btn-help').trigger('click')
    expect(store.helpOpen).toBe(true)
  })

  it('大纲按钮 active 类跟随侧栏状态', () => {
    store.sidebar = false
    const wrapper = mount(TopBar)
    expect(wrapper.find('#btn-outline').classes()).not.toContain('active')
  })
})

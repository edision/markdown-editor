import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { store } from '../store.js'
import FormatBar from './FormatBar.vue'

vi.mock('../composables/useEditor.js', () => ({
  execCommand: vi.fn()
}))

import { execCommand } from '../composables/useEditor.js'

describe('FormatBar', () => {
  beforeEach(() => {
    store.mode = 'split'
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('命令按钮调用 execCommand', async () => {
    const wrapper = mount(FormatBar)
    const buttons = wrapper.findAll('button')
    const titles = [
      '一级标题', '二级标题', '三级标题', '加粗 (Ctrl+B)', '斜体 (Ctrl+I)', '删除线 (Ctrl+U)',
      '行内代码 (Ctrl+`)', '引用 (Ctrl+.)', '无序列表 (Ctrl+Shift+U)', '有序列表 (Ctrl+Shift+O)',
      '任务列表', '代码块 (Ctrl+Shift+K)', '链接 (Ctrl+K)', '图片 (Ctrl+Shift+I)',
      '插入表格', '分割线', '撤销 (Ctrl+Z)', '重做 (Ctrl+Y)', '查找替换 (Ctrl+F)'
    ]
    for (const btn of buttons) {
      const title = btn.attributes('title')
      if (title && titles.includes(title)) {
        await btn.trigger('click')
      }
    }
    expect(execCommand.mock.calls.map((c) => c[0])).toEqual([
      'h1', 'h2', 'h3', 'bold', 'italic', 'strike', 'inline-code', 'quote',
      'ul', 'ol', 'task', 'code-block', 'link', 'image', 'table', 'hr', 'undo', 'redo', 'search'
    ])
  })

  it('视图模式按钮切换模式并保存会话', async () => {
    const useDocuments = await import('../composables/useDocuments.js')
    const save = vi.spyOn(useDocuments, 'saveSession').mockImplementation(() => {})
    const wrapper = mount(FormatBar)
    const modeBtns = wrapper.findAll('.mode-btn')
    await modeBtns[0].trigger('click')
    expect(store.mode).toBe('editor')
    await modeBtns[2].trigger('click')
    expect(store.mode).toBe('preview')
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('active 类跟随当前模式', async () => {
    store.mode = 'editor'
    const wrapper = mount(FormatBar)
    expect(wrapper.findAll('.mode-btn')[0].classes()).toContain('active')
  })
})

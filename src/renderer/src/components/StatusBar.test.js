import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { store } from '../store.js'
import StatusBar from './StatusBar.vue'

describe('StatusBar', () => {
  beforeEach(() => {
    store.saveStatus = { kind: 'saved', text: '已保存' }
    store.cursor = { line: 2, col: 5 }
    store.stats = { chars: 100, words: 20, lines: 3, read: 1 }
  })

  it('渲染保存状态、光标与统计信息', () => {
    const wrapper = mount(StatusBar)
    expect(wrapper.find('#save-status').text()).toBe('已保存')
    expect(wrapper.find('#save-status').classes()).toContain('saved')
    expect(wrapper.text()).toContain('Ln 2, Col 5')
    expect(wrapper.text()).toContain('100 字符')
    expect(wrapper.text()).toContain('20 词')
    expect(wrapper.text()).toContain('3 行')
    expect(wrapper.text()).toContain('约 1 分钟')
  })

  it('响应式更新保存状态', async () => {
    const wrapper = mount(StatusBar)
    store.saveStatus = { kind: 'unsaved', text: '未保存' }
    await wrapper.vm.$nextTick()
    expect(wrapper.find('#save-status').text()).toBe('未保存')
    expect(wrapper.find('#save-status').classes()).toContain('unsaved')
  })
})

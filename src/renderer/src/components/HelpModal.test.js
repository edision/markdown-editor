import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { store } from '../store.js'
import HelpModal from './HelpModal.vue'

describe('HelpModal', () => {
  beforeEach(() => {
    store.helpOpen = false
  })

  it('未打开时隐藏', () => {
    const wrapper = mount(HelpModal)
    expect(wrapper.find('#help-modal').attributes('hidden')).toBeDefined()
  })

  it('打开时展示快捷键表格', async () => {
    const wrapper = mount(HelpModal)
    store.helpOpen = true
    await wrapper.vm.$nextTick()
    expect(wrapper.find('#help-modal').attributes('hidden')).toBeUndefined()
    expect(wrapper.findAll('kbd').length).toBeGreaterThan(5)
  })

  it('点击关闭按钮与遮罩关闭弹窗', async () => {
    const wrapper = mount(HelpModal)
    store.helpOpen = true
    await wrapper.vm.$nextTick()
    await wrapper.find('#help-close').trigger('click')
    expect(store.helpOpen).toBe(false)

    store.helpOpen = true
    await wrapper.vm.$nextTick()
    await wrapper.find('.modal-mask').trigger('click')
    expect(store.helpOpen).toBe(false)
  })
})

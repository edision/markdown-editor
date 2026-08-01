import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { cancelPrompt, confirmPrompt, promptState, showPrompt } from '../composables/usePrompt.js'
import PromptModal from './PromptModal.vue'

describe('PromptModal', () => {
  beforeEach(() => {
    promptState.open = false
    promptState.title = ''
    promptState.message = ''
    promptState.defaultValue = ''
    promptState.placeholder = ''
    promptState.resolve = null
  })

  it('未打开时隐藏', () => {
    const wrapper = mount(PromptModal)
    expect(wrapper.find('.modal-mask').isVisible()).toBe(false)
  })

  it('打开时展示标题消息并填充默认值', async () => {
    const wrapper = mount(PromptModal)
    showPrompt({ title: '标题', message: '消息', defaultValue: '默认', placeholder: '占位' })
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.modal-mask').isVisible()).toBe(true)
    expect(wrapper.text()).toContain('标题')
    expect(wrapper.text()).toContain('消息')
    expect(wrapper.find('.prompt-input').element.value).toBe('默认')
  })

  it('点击确定以输入值确认', async () => {
    const wrapper = mount(PromptModal)
    const p = showPrompt({ title: 't', message: 'm' })
    await wrapper.vm.$nextTick()
    await wrapper.find('.prompt-input').setValue('输入值')
    await wrapper.findAll('.modal-foot button')[1].trigger('click')
    await expect(p).resolves.toBe('输入值')
  })

  it('回车确认、Esc 取消', async () => {
    const wrapper = mount(PromptModal)
    const p = showPrompt({ title: 't', message: 'm' })
    await wrapper.vm.$nextTick()
    await wrapper.find('.prompt-input').setValue('回车值')
    await wrapper.find('.prompt-input').trigger('keydown', { key: 'Enter' })
    await expect(p).resolves.toBe('回车值')

    const p2 = showPrompt({ title: 't', message: 'm' })
    await wrapper.vm.$nextTick()
    await wrapper.find('.prompt-input').trigger('keydown', { key: 'Escape' })
    await expect(p2).resolves.toBe(null)
  })

  it('点击取消按钮与遮罩取消', async () => {
    const wrapper = mount(PromptModal)
    const p = showPrompt({ title: 't', message: 'm' })
    await wrapper.vm.$nextTick()
    await wrapper.findAll('.modal-foot button')[0].trigger('click')
    await expect(p).resolves.toBe(null)

    const p2 = showPrompt({ title: 't', message: 'm' })
    await wrapper.vm.$nextTick()
    await wrapper.find('.modal-mask').trigger('click')
    await expect(p2).resolves.toBe(null)
  })

  it('取消按钮与关闭按钮行为一致', async () => {
    const wrapper = mount(PromptModal)
    const p = showPrompt({ title: 't', message: 'm' })
    await wrapper.vm.$nextTick()
    await wrapper.find('.icon-btn').trigger('click')
    await expect(p).resolves.toBe(null)
    expect(promptState.open).toBe(false)
  })
})

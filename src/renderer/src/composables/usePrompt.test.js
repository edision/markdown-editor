import { beforeEach, describe, expect, it } from 'vitest'
import { cancelPrompt, confirmPrompt, promptState, showPrompt } from './usePrompt.js'

describe('usePrompt', () => {
  beforeEach(() => {
    promptState.open = false
    promptState.title = ''
    promptState.message = ''
    promptState.defaultValue = ''
    promptState.placeholder = ''
    promptState.resolve = null
  })

  it('showPrompt 填充弹窗状态并返回挂起的 Promise', async () => {
    const p = showPrompt({ title: '插入链接', message: '地址：', defaultValue: 'https://', placeholder: 'url' })
    expect(promptState.open).toBe(true)
    expect(promptState.title).toBe('插入链接')
    expect(promptState.message).toBe('地址：')
    expect(promptState.defaultValue).toBe('https://')
    expect(promptState.placeholder).toBe('url')
    expect(typeof promptState.resolve).toBe('function')
    confirmPrompt('https://x.com')
    await expect(p).resolves.toBe('https://x.com')
  })

  it('showPrompt 缺省字段使用默认值', () => {
    showPrompt({ title: 't', message: 'm' })
    expect(promptState.defaultValue).toBe('')
    expect(promptState.placeholder).toBe('')
  })

  it('confirmPrompt 关闭弹窗并清空 resolve', async () => {
    const p = showPrompt({ title: 't', message: 'm' })
    confirmPrompt('值')
    expect(promptState.open).toBe(false)
    expect(promptState.resolve).toBe(null)
    await expect(p).resolves.toBe('值')
  })

  it('cancelPrompt 以 null 结束', async () => {
    const p = showPrompt({ title: 't', message: 'm' })
    cancelPrompt()
    expect(promptState.open).toBe(false)
    await expect(p).resolves.toBe(null)
  })

  it('无挂起弹窗时确认/取消安全无副作用', () => {
    expect(() => confirmPrompt('x')).not.toThrow()
    expect(() => cancelPrompt()).not.toThrow()
  })
})

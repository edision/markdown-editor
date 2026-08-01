import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { store } from '../store.js'
import { applyTheme, cycleTheme } from './useTheme.js'

describe('useTheme', () => {
  beforeEach(() => {
    localStorage.clear()
    store.theme = 'system'
    document.documentElement.dataset.theme = ''
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    })
  })

  afterEach(() => {
    delete document.documentElement.dataset.theme
    vi.restoreAllMocks()
  })

  it('dark 主题写入 dataset 并持久化', () => {
    store.theme = 'dark'
    applyTheme()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('mdstudio:theme')).toBe('dark')
  })

  it('system 主题跟随 matchMedia 结果', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true })
    store.theme = 'system'
    applyTheme()
    expect(document.documentElement.dataset.theme).toBe('dark')

    window.matchMedia = vi.fn().mockReturnValue({ matches: false })
    applyTheme()
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('light 主题强制亮色', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true })
    store.theme = 'light'
    applyTheme()
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('cycleTheme 按 light → dark → system 循环', () => {
    store.theme = 'light'
    cycleTheme()
    expect(store.theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')

    cycleTheme()
    expect(store.theme).toBe('system')

    cycleTheme()
    expect(store.theme).toBe('light')
  })
})

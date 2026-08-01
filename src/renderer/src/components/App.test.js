import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { dom, store } from '../store.js'
import App from '../App.vue'

let menuActionCb = null
const offMenu = vi.fn()

function installApi(overrides = {}) {
  menuActionCb = null
  window.api = {
    isElectron: true,
    setMode: vi.fn(),
    setUnsaved: vi.fn(),
    saveMarkdown: vi.fn().mockResolvedValue('/disk/a.md'),
    onMenuAction: vi.fn((cb) => {
      menuActionCb = cb
      return offMenu
    }),
    ...overrides
  }
}

describe('App', () => {
  beforeEach(() => {
    localStorage.clear()
    store.docs = []
    store.activeId = null
    store.mode = 'split'
    store.theme = 'system'
    store.sidebar = true
    store.splitPct = null
    store.helpOpen = false
    store.searchOpen = false
    store.previewHtml = ''
    store.toc = []
    installApi()
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    })
    document.body.className = ''
    document.documentElement.dataset.theme = ''
  })

  afterEach(() => {
    delete window.api
    document.body.innerHTML = ''
    document.body.className = ''
    delete document.documentElement.dataset.theme
    dom.editorPane = null
    dom.previewPane = null
    dom.sidebar = null
    dom.fileInput = null
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('挂载后组装完整 UI 并初始化欢迎文档', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('#topbar').exists()).toBe(true)
    expect(wrapper.find('#editor').exists()).toBe(true)
    expect(wrapper.find('#preview').exists()).toBe(true)
    expect(wrapper.find('#statusbar').exists()).toBe(true)
    expect(store.docs.length).toBeGreaterThanOrEqual(1)
    expect(store.activeId).toBeTruthy()
    expect(dom.editorPane).toBeTruthy()
    expect(dom.previewPane).toBeTruthy()
    expect(dom.sidebar).toBeTruthy()
    expect(window.api.onMenuAction).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('恢复已保存会话而不是创建欢迎文档', async () => {
    const data = {
      docs: [{ id: 'old', name: 'old.md', content: '旧内容', unsaved: false }],
      activeId: 'old',
      mode: 'split',
      sidebar: true,
      split: null
    }
    localStorage.setItem('mdstudio:session', JSON.stringify(data))
    const wrapper = mount(App, { attachTo: document.body })
    await wrapper.vm.$nextTick()
    expect(store.docs).toHaveLength(1)
    expect(store.docs[0].name).toBe('old.md')
    expect(store.docs[0].content).toBe('旧内容')
    expect(wrapper.find('#editor').element.value).toBe('旧内容')
    wrapper.unmount()
  })

  it('菜单动作分发到对应功能', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    await wrapper.vm.$nextTick()
    expect(menuActionCb).toBeTruthy()

    menuActionCb('new')
    expect(store.docs.length).toBe(2)

    menuActionCb('close-tab')
    expect(store.docs.length).toBe(1)

    menuActionCb('search')
    expect(store.searchOpen).toBe(true)

    menuActionCb('mode-preview')
    expect(store.mode).toBe('preview')
    menuActionCb('mode-editor')
    expect(store.mode).toBe('editor')
    menuActionCb('mode-split')
    expect(store.mode).toBe('split')

    menuActionCb('toggle-sidebar')
    expect(store.sidebar).toBe(false)

    menuActionCb('theme')
    expect(['light', 'dark', 'system']).toContain(store.theme)

    menuActionCb('help')
    expect(store.helpOpen).toBe(true)

    menuActionCb('save')
    expect(window.api.saveMarkdown).toHaveBeenCalled()

    expect(() => menuActionCb('unknown-action')).not.toThrow()
    wrapper.unmount()
  })

  it('菜单插入类动作进入两段式输入流程', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    await wrapper.vm.$nextTick()
    menuActionCb('link')
    const prompt = await import('../composables/usePrompt.js')
    expect(prompt.promptState.open).toBe(true)
    prompt.cancelPrompt()
    wrapper.unmount()
  })

  it('视图模式变化同步 body 类与主进程', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    store.mode = 'editor'
    await wrapper.vm.$nextTick()
    expect(document.body.classList.contains('editor-only')).toBe(true)
    expect(window.api.setMode).toHaveBeenCalledWith('editor')

    store.mode = 'preview'
    await wrapper.vm.$nextTick()
    expect(document.body.classList.contains('preview-only')).toBe(true)
    expect(document.body.classList.contains('editor-only')).toBe(false)
    wrapper.unmount()
  })

  it('主题变化应用主题', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    store.theme = 'dark'
    await wrapper.vm.$nextTick()
    expect(document.documentElement.dataset.theme).toBe('dark')
    wrapper.unmount()
  })

  it('分栏比例变化应用到面板样式', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    store.splitPct = 40
    await wrapper.vm.$nextTick()
    expect(dom.editorPane.style.flex).toBe('0 0 40%')
    wrapper.unmount()
  })

  it('分栏拖拽更新比例并保存', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    vi.spyOn(dom.editorPane, 'getBoundingClientRect').mockReturnValue({ width: 400 })
    Object.defineProperty(dom.editorPane.parentElement, 'clientWidth', {
      value: 1000,
      configurable: true
    })
    const divider = wrapper.find('#divider')
    await divider.trigger('mousedown', { clientX: 100 })
    expect(divider.classes()).toContain('dragging')

    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 200 }))
    expect(dom.editorPane.style.flex).toBe('0 0 50%')
    expect(store.splitPct).toBe(50)

    window.dispatchEvent(new MouseEvent('mouseup'))
    expect(divider.classes()).not.toContain('dragging')
    expect(JSON.parse(localStorage.getItem('mdstudio:session')).split).toBe(50)
    wrapper.unmount()
  })

  it('全局 F1 切换帮助，Escape 优先关闭帮助', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    store.helpOpen = false
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F1', bubbles: true }))
    expect(store.helpOpen).toBe(true)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(store.helpOpen).toBe(false)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F1', bubbles: true }))
    expect(store.helpOpen).toBe(true)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(store.helpOpen).toBe(false)
    wrapper.unmount()
  })

  it('文件输入选择文件后读取并打开文档', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    const before = store.docs.length
    const file = new File(['文件内容'], 'new.md', { type: 'text/markdown' })
    const input = wrapper.find('input[type=file]').element
    Object.defineProperty(input, 'files', { value: [file] })
    await wrapper.find('input[type=file]').trigger('change')
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(store.docs.length).toBe(before + 1)
    const doc = store.docs[store.docs.length - 1]
    expect(doc.name).toBe('new.md')
    expect(doc.content).toBe('文件内容')
    wrapper.unmount()
  })

  it('Escape 关闭搜索（焦点不在编辑器时）', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    store.searchOpen = true
    store.helpOpen = false
    dom.editor.focus = vi.fn()
    dom.editor.blur()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(store.searchOpen).toBe(false)
    wrapper.unmount()
  })

  it('Electron 环境 beforeunload 不拦截', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    store.docs = [{ id: 'a', name: 'a', content: '', unsaved: true }]
    const e = new Event('beforeunload')
    const prevent = vi.spyOn(e, 'preventDefault')
    window.dispatchEvent(e)
    expect(prevent).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('非 Electron 且有未保存修改时 beforeunload 拦截', async () => {
    delete window.api
    const wrapper = mount(App, { attachTo: document.body })
    store.docs = [{ id: 'a', name: 'a', content: '', unsaved: true }]
    const e = new Event('beforeunload')
    const prevent = vi.spyOn(e, 'preventDefault')
    window.dispatchEvent(e)
    expect(prevent).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('非 Electron 无未保存修改时不拦截 beforeunload', async () => {
    delete window.api
    const wrapper = mount(App, { attachTo: document.body })
    store.docs = [{ id: 'a', name: 'a', content: '', unsaved: false }]
    const e = new Event('beforeunload')
    const prevent = vi.spyOn(e, 'preventDefault')
    window.dispatchEvent(e)
    expect(prevent).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('全局 dragover/drop 阻止默认行为', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    const over = new Event('dragover', { cancelable: true })
    const overPrevent = vi.spyOn(over, 'preventDefault')
    window.dispatchEvent(over)
    expect(overPrevent).toHaveBeenCalled()

    const drop = new Event('drop', { cancelable: true })
    Object.defineProperty(drop, 'dataTransfer', { value: { files: [] } })
    const dropPrevent = vi.spyOn(drop, 'preventDefault')
    window.dispatchEvent(drop)
    expect(dropPrevent).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('卸载时移除全局监听并注销菜单回调', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    const removeSpy = vi.spyOn(window, 'removeEventListener')
    wrapper.unmount()
    expect(offMenu).toHaveBeenCalled()
    expect(removeSpy).toHaveBeenCalled()
  })
})

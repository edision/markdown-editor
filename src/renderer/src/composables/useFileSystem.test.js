import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dom, store } from '../store.js'

vi.mock('../utils.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    setSaveStatus: vi.fn()
  }
})

import { setSaveStatus } from '../utils.js'
import {
  exportHtml,
  handleFileDrop,
  openFromInput,
  openWithPicker,
  printDoc,
  saveDoc
} from './useFileSystem.js'

function textareaMock(props) {
  return Object.assign(
    {
      value: '',
      selectionStart: 0,
      selectionEnd: 0,
      focus: vi.fn(),
      setSelectionRange: vi.fn()
    },
    props
  )
}

class FakeFileReader {
  onload = null
  onerror = null
  result = null

  readAsText() {
    this.result = '文本内容'
    if (this.onload) this.onload()
  }

  readAsDataURL() {
    this.result = 'data:image/png;base64,AAA'
    if (this.onload) this.onload()
  }
}

const originalDom = { ...dom }
const originalStyleSheets = Object.getOwnPropertyDescriptor(document, 'styleSheets')

beforeEach(() => {
  store.docs = []
  store.activeId = null
  store.previewHtml = '<p>预览</p>'
  dom.editor = textareaMock({ value: 'abc', selectionStart: 0, selectionEnd: 0 })
  dom.preview = document.createElement('div')
  dom.preview.innerHTML = '<p class="md-body">正文<span class="search-hl">命中</span></p>'
  dom.fileInput = { click: vi.fn() }
  document.body.innerHTML = ''
  vi.stubGlobal('FileReader', FakeFileReader)
  vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:mock'), revokeObjectURL: vi.fn() })
  window.api = {}
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  delete window.api
  if (originalStyleSheets) {
    Object.defineProperty(document, 'styleSheets', originalStyleSheets)
  }
  Object.assign(dom, originalDom)
  dom.editor = null
  dom.preview = null
  dom.fileInput = null
})

describe('useFileSystem openWithPicker', () => {
  it('Electron API 打开多个文件并逐个激活', async () => {
    window.api.openMarkdown = vi.fn().mockResolvedValue([
      { name: 'a.md', content: 'A', path: '/a.md' },
      { name: 'b.md', content: 'B', path: '/b.md' }
    ])
    await openWithPicker()
    expect(store.docs).toHaveLength(2)
    expect(store.activeId).toBe(store.docs[1].id)
    expect(dom.editor.value).toBe('B')
  })

  it('Electron API 无文件时直接返回', async () => {
    window.api.openMarkdown = vi.fn().mockResolvedValue([])
    await openWithPicker()
    expect(store.docs).toHaveLength(0)
  })

  it('浏览器 File System Access API 回退', async () => {
    const handle = {
      getFile: vi.fn().mockResolvedValue({ name: 'c.md', text: vi.fn().mockResolvedValue('C') })
    }
    window.showOpenFilePicker = vi.fn().mockResolvedValue([handle])
    await openWithPicker()
    expect(store.docs).toHaveLength(1)
    expect(store.docs[0].content).toBe('C')
    expect(store.docs[0].fileHandle.getFile).toBe(handle.getFile)
  })

  it('File System Access 取消（AbortError）静默返回', async () => {
    window.showOpenFilePicker = vi.fn().mockRejectedValue({ name: 'AbortError' })
    await openWithPicker()
    expect(store.docs).toHaveLength(0)
  })

  it('File System Access 其他错误打印但不中断', async () => {
    const err = new Error('denied')
    window.showOpenFilePicker = vi.fn().mockRejectedValue(err)
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await openWithPicker()
    expect(spy).toHaveBeenCalledWith(err)
  })

  it('无可用 API 时回退到隐藏文件输入框', async () => {
    delete window.showOpenFilePicker
    await openWithPicker()
    expect(dom.fileInput.click).toHaveBeenCalled()
  })
})

describe('useFileSystem openFromInput', () => {
  it('逐文件读取并加入文档集合', () => {
    const file = { name: 'd.md', type: 'text/markdown' }
    openFromInput([file])
    expect(store.docs).toHaveLength(1)
    expect(store.docs[0].name).toBe('d.md')
    expect(store.docs[0].content).toBe('文本内容')
  })
})

describe('useFileSystem handleFileDrop', () => {
  function dropEvent(files) {
    return {
      preventDefault: vi.fn(),
      dataTransfer: { files: files }
    }
  }

  it('Electron 路径读取 Markdown 文件', async () => {
    const f = { name: 'e.md', type: 'text/markdown' }
    window.api.getPathForFile = vi.fn(() => '/disk/e.md')
    window.api.readFile = vi.fn().mockResolvedValue('磁盘内容')
    const e = dropEvent([f])
    await handleFileDrop(e)
    expect(e.preventDefault).toHaveBeenCalled()
    expect(store.docs[0]).toMatchObject({ name: 'e.md', content: '磁盘内容', filePath: '/disk/e.md' })
  })

  it('读取失败时打印错误', async () => {
    const f = { name: 'e.md', type: 'text/markdown' }
    window.api.getPathForFile = vi.fn(() => '/disk/e.md')
    window.api.readFile = vi.fn().mockRejectedValue(new Error('no file'))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await handleFileDrop(dropEvent([f]))
    expect(spy).toHaveBeenCalled()
  })

  it('无磁盘路径时降级 FileReader', async () => {
    const f = { name: 'f.md', type: 'text/markdown' }
    window.api.getPathForFile = vi.fn(() => null)
    await handleFileDrop(dropEvent([f]))
    expect(store.docs).toHaveLength(1)
    expect(store.docs[0].content).toBe('文本内容')
  })

  it('无 Electron API 时走 FileReader', async () => {
    const f = { name: 'g.md', type: 'text/markdown' }
    await handleFileDrop(dropEvent([f]))
    expect(store.docs).toHaveLength(1)
  })

  it('拖入图片时以 base64 插入编辑区', async () => {
    const img = { name: 'p.png', type: 'image/png' }
    await handleFileDrop(dropEvent([img]))
    expect(dom.editor.value).toContain('![p.png](data:image/png;base64,AAA)')
  })

  it('混合拖入 md 与图片分别处理', async () => {
    const md = { name: 'h.md', type: 'text/markdown' }
    const img = { name: 'q.png', type: 'image/png' }
    await handleFileDrop(dropEvent([md, img]))
    expect(store.docs).toHaveLength(1)
    expect(dom.editor.value).toContain('![q.png]')
  })
})

describe('useFileSystem saveDoc', () => {
  beforeEach(() => {
    store.docs = [{ id: 'd1', name: 'x.md', content: '内容', filePath: null, fileHandle: null, unsaved: true }]
    store.activeId = 'd1'
  })

  it('无文档时直接返回', async () => {
    store.docs = []
    store.activeId = null
    await saveDoc()
    expect(setSaveStatus).not.toHaveBeenCalled()
  })

  it('Electron 保存：更新路径与文件名并标记已保存', async () => {
    window.api.saveMarkdown = vi.fn().mockResolvedValue('/disk/new.md')
    await saveDoc()
    expect(store.docs[0].filePath).toBe('/disk/new.md')
    expect(store.docs[0].name).toBe('new.md')
    expect(store.docs[0].unsaved).toBe(false)
    expect(setSaveStatus).toHaveBeenCalledWith('saved', '已保存')
  })

  it('Electron 保存取消时保持未保存状态', async () => {
    window.api.saveMarkdown = vi.fn().mockResolvedValue(null)
    await saveDoc()
    expect(store.docs[0].unsaved).toBe(true)
    expect(setSaveStatus).not.toHaveBeenCalledWith('saved', '已保存')
  })

  it('浏览器保存：无句柄时创建并写入', async () => {
    const handle = { createWritable: vi.fn().mockResolvedValue({ write: vi.fn().mockResolvedValue(), close: vi.fn().mockResolvedValue() }) }
    window.showSaveFilePicker = vi.fn().mockResolvedValue(handle)
    await saveDoc()
    expect(store.docs[0].fileHandle.createWritable).toBe(handle.createWritable)
    expect(store.docs[0].unsaved).toBe(false)
  })

  it('浏览器保存：已有句柄直接写入', async () => {
    const writable = { write: vi.fn().mockResolvedValue(), close: vi.fn().mockResolvedValue() }
    const handle = { createWritable: vi.fn().mockResolvedValue(writable) }
    store.docs[0].fileHandle = handle
    await saveDoc()
    expect(handle.createWritable).toHaveBeenCalled()
    expect(writable.write).toHaveBeenCalledWith('内容')
    expect(writable.close).toHaveBeenCalled()
  })

  it('浏览器保存取消（AbortError）保持原状', async () => {
    window.showSaveFilePicker = vi.fn().mockRejectedValue({ name: 'AbortError' })
    await saveDoc()
    expect(store.docs[0].unsaved).toBe(true)
  })

  it('保存失败时设置失败状态', async () => {
    window.api.saveMarkdown = vi.fn().mockRejectedValue(new Error('disk full'))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await saveDoc()
    expect(setSaveStatus).toHaveBeenCalledWith('unsaved', '保存失败')
    expect(spy).toHaveBeenCalled()
  })

  it('无任何 API 时降级为下载文件', async () => {
    delete window.showSaveFilePicker
    const link = document.createElement('a')
    vi.spyOn(link, 'click').mockImplementation(() => {})
    vi.spyOn(link, 'remove').mockImplementation(() => {})
    vi.spyOn(document, 'createElement').mockImplementation(() => link)
    await saveDoc()
    expect(URL.createObjectURL).toHaveBeenCalled()
    expect(link.download).toBe('x.md')
    expect(link.click).toHaveBeenCalled()
    expect(store.docs[0].unsaved).toBe(false)
  })
})

describe('useFileSystem exportHtml', () => {
  beforeEach(() => {
    store.docs = [{ id: 'd1', name: 'x.md', content: '# 标题', filePath: null, fileHandle: null, unsaved: false }]
    store.activeId = 'd1'
  })

  it('无文档时直接返回', async () => {
    store.docs = []
    await exportHtml()
    expect(window.api.exportHtml).toBeUndefined()
  })

  it('Electron API 导出独立 HTML', async () => {
    window.api.exportHtml = vi.fn().mockResolvedValue('/disk/x.html')
    await exportHtml()
    expect(window.api.exportHtml).toHaveBeenCalledWith(
      expect.objectContaining({
        defaultName: 'x.html',
        content: expect.stringContaining('<!DOCTYPE html>')
      })
    )
  })

  it('导出内容替换搜索高亮并包含样式', async () => {
    Object.defineProperty(document, 'styleSheets', {
      value: [{ cssRules: [{ selectorText: '.md-body p', cssText: '.md-body p { color: red }' }] }],
      configurable: true
    })
    window.api.exportHtml = vi.fn().mockResolvedValue('/disk/x.html')
    await exportHtml()
    const html = window.api.exportHtml.mock.calls[0][0].content
    expect(html).toContain('.md-body p { color: red }')
    expect(html).toContain('正文')
    expect(html).not.toContain('search-hl')
  })

  it('样式表读取异常被忽略', async () => {
    Object.defineProperty(document, 'styleSheets', {
      value: [
        {
          get cssRules() {
            throw new Error('cross-origin')
          }
        }
      ],
      configurable: true
    })
    window.api.exportHtml = vi.fn().mockResolvedValue('/disk/x.html')
    await exportHtml()
    expect(window.api.exportHtml).toHaveBeenCalled()
  })

  it('无 API 时降级下载 HTML 文件', async () => {
    delete window.showSaveFilePicker
    const link = document.createElement('a')
    vi.spyOn(link, 'click').mockImplementation(() => {})
    vi.spyOn(link, 'remove').mockImplementation(() => {})
    vi.spyOn(document, 'createElement').mockImplementation(() => link)
    await exportHtml()
    expect(link.download).toBe('x.html')
    expect(link.click).toHaveBeenCalled()
  })
})

describe('useFileSystem printDoc', () => {
  it('无文档时直接返回', () => {
    store.docs = []
    const spy = vi.spyOn(window, 'print').mockImplementation(() => {})
    printDoc()
    expect(spy).not.toHaveBeenCalled()
  })

  it('有文档时调用 window.print', () => {
    store.docs = [{ id: 'd1', name: 'x.md', content: 'x' }]
    store.activeId = 'd1'
    const spy = vi.spyOn(window, 'print').mockImplementation(() => {})
    printDoc()
    expect(spy).toHaveBeenCalled()
  })
})

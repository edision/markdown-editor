import { describe, expect, it } from 'vitest'
import { edit } from './editorTransform.js'

const s = (text, start, end = start) => ({ text, start, end })

describe('edit 命令通道：包裹类', () => {
  it('对选中文本执行加粗包裹并把光标移到末尾', () => {
    expect(edit(s('ab', 0, 1), 'bold')).toEqual({
      text: '**a**b',
      start: 5,
      end: 5,
      changed: true
    })
  })

  it('空选区插入占位符并选中占位文本', () => {
    expect(edit(s('ab', 1), 'bold')).toEqual({
      text: 'a**加粗文本**b',
      start: 3,
      end: 7,
      changed: true
    })
  })

  it('斜体、删除线、行内代码与加粗同构', () => {
    expect(edit(s('ab', 0, 1), 'italic').text).toBe('*a*b')
    expect(edit(s('ab', 0, 1), 'strike').text).toBe('~~a~~b')
    expect(edit(s('ab', 0, 1), 'inline-code').text).toBe('`a`b')
    expect(edit(s('ab', 1), 'italic').start).toBe(2)
    expect(edit(s('ab', 1), 'strike').start).toBe(3)
    expect(edit(s('ab', 1), 'inline-code').start).toBe(2)
  })
})

describe('edit 命令通道：标题', () => {
  it('把整行标题重设为指定级别', () => {
    expect(edit(s('## 标题', 0), 'h1')).toEqual({
      text: '# 标题',
      start: 0,
      end: 0,
      changed: true
    })
    expect(edit(s('# 标题', 0), 'h2').text).toBe('## 标题')
  })

  it('选区跨多行时逐行重设标题', () => {
    const r = edit(s('# a\n# b', 0, 5), 'h3')
    expect(r.text).toBe('### a\n### b')
  })
})

describe('edit 命令通道：行前缀', () => {
  it('无前缀行添加前缀，光标保持在行尾', () => {
    expect(edit(s('文本', 2), 'ul')).toEqual({
      text: '- 文本',
      start: 4,
      end: 4,
      changed: true
    })
  })

  it('已有前缀时切换为移除', () => {
    // 原行为：非有序前缀按 trim 后的符号剥离，保留其后一个空格
    expect(edit(s('- 文本', 4), 'ul').text).toBe(' 文本')
    expect(edit(s('> 引用', 4), 'quote').text).toBe(' 引用')
    expect(edit(s('1. 条目', 5), 'ol').text).toBe('条目')
    expect(edit(s('- [ ] 任务', 8), 'task').text).toBe(' 任务')
  })

  it('空行视为已有前缀，保持原样（原行为）', () => {
    const r = edit(s('a\n\nb', 2), 'quote')
    expect(r.text).toBe('a\n\nb')
    expect(r.changed).toBe(true)
  })

  it('跨多行时给每行添加前缀', () => {
    expect(edit(s('a\nb', 0, 3), 'quote').text).toBe('> a\n> b')
  })
})

describe('edit 命令通道：块插入', () => {
  it('在行尾插入表格模板，光标落到模板末尾', () => {
    const r = edit(s('abc', 3), 'table')
    expect(r.text).toBe('abc\n| 列一 | 列二 | 列三 |\n| ---- | ---- | ---- |\n| 内容 | 内容 | 内容 |\n| 内容 | 内容 | 内容 |\n')
    expect(r.start).toBe(3 + '| 列一 | 列二 | 列三 |\n| ---- | ---- | ---- |\n| 内容 | 内容 | 内容 |\n| 内容 | 内容 | 内容 |\n'.length + 1)
  })

  it('行尾插入分割线，前置空行', () => {
    const r = edit(s('abc', 3), 'hr')
    expect(r.text).toBe('abc\n\n---\n\n')
    expect(r.start).toBe(r.text.length)
  })
})

describe('edit 命令通道：异步输入（needsInput）', () => {
  it('code-block 先声明语言输入，取消前零副作用', () => {
    const before = s('x', 1)
    const r = edit(before, 'code-block')
    expect(r.changed).toBe(false)
    expect(r.needsInput).toMatchObject({ key: 'lang' })
    expect(r.text).toBe('x')
    expect(before).toEqual(s('x', 1))
  })

  it('提供语言后空选区插入代码块并把光标放到内部空行', () => {
    const r = edit(s('x', 1), 'code-block', { lang: 'js' })
    expect(r.text).toBe('x\n```js\n\n```')
    expect(r.start).toBe(8)
    expect(r.end).toBe(8)
  })

  it('有选区时用围栏包裹选中代码', () => {
    const r = edit(s('ab', 0, 2), 'code-block', { lang: 'js' })
    expect(r.text).toBe('```js\nab\n```')
    expect(r.start).toBe(12)
  })

  it('link 声明 url 输入，空选区插入链接占位', () => {
    const first = edit(s('ab', 1), 'link')
    expect(first.needsInput).toMatchObject({ key: 'url' })
    const r = edit(s('ab', 1), 'link', { url: 'https://x' })
    expect(r.text).toBe('a[链接文字](https://x)b')
    expect(r.start).toBe(2)
    expect(r.end).toBe(6)
  })

  it('link 有选区时包裹选中文本', () => {
    const r = edit(s('ab', 0, 2), 'link', { url: 'https://x' })
    expect(r.text).toBe('[ab](https://x)')
    expect(r.start).toBe(15)
  })

  it('image 依次声明 url 与 alt 两个输入', () => {
    const first = edit(s('xy', 1), 'image')
    expect(first.needsInput).toMatchObject({ key: 'url' })
    const second = edit(s('xy', 1), 'image', { url: 'https://x' })
    expect(second.needsInput).toMatchObject({ key: 'alt' })
    const r = edit(s('xy', 1), 'image', { url: 'https://x', alt: '图' })
    expect(r.text).toBe('x![图](https://x)y')
  })

  it('insert-image 直接插入图片语法', () => {
    const r = edit(s('xy', 1), 'insert-image', { alt: '粘贴的图片', src: 'data:image/png;base64,AAA' })
    expect(r.text).toBe('x![粘贴的图片](data:image/png;base64,AAA)y')
    expect(r.start).toBe(r.text.length - 1)
  })
})

describe('edit 命令通道：契约与不变式', () => {
  it('未知命令抛错，不静默失效', () => {
    expect(() => edit(s('x', 0), '不存在的命令')).toThrow(/未知命令/)
  })

  it('非法状态快速失败', () => {
    expect(() => edit({ text: 'x', start: 1, end: 0 }, 'bold')).toThrow()
    expect(() => edit({ text: 'x', start: -1, end: 0 }, 'bold')).toThrow()
    expect(() => edit({ text: 'x', start: 0, end: 9 }, 'bold')).toThrow()
  })

  it('输入状态不被修改', () => {
    const input = s('ab', 0, 1)
    edit(input, 'bold')
    edit(input, 'h1')
    expect(input).toEqual(s('ab', 0, 1))
  })
})

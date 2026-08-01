import { describe, expect, it } from 'vitest'
import { edit, editKey } from './editorTransform.js'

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

describe('editKey 键盘通道：字符输入', () => {
  it('输入开括号自动配对，光标落在中间', () => {
    expect(editKey(s('ab', 1), { key: '(' })).toEqual({
      text: 'a()b',
      start: 2,
      end: 2,
      changed: true
    })
  })

  it('有选区时包裹并选中包裹内容', () => {
    const r = editKey(s('ab', 0, 1), { key: '(' })
    expect(r.text).toBe('(a)b')
    expect(r.start).toBe(1)
    expect(r.end).toBe(2)
  })

  it('跳过已配对的闭合符，仅移动光标', () => {
    expect(editKey(s('()', 1), { key: ')' }).start).toBe(2)
    expect(editKey(s('()', 1), { key: ')' }).text).toBe('()')
  })

  it('反斜杠转义后的闭合符不跳过，交由浏览器输入', () => {
    const r = editKey(s('\\)b', 1), { key: ')' })
    expect(r.changed).toBe(false)
    expect(r.text).toBe('\\)b')
  })

  it('选区时反引号与星号直接包裹', () => {
    expect(editKey(s('ab', 0, 1), { key: '`' }).text).toBe('`a`b')
    expect(editKey(s('ab', 0, 1), { key: '*' }).text).toBe('*a*b')
  })

  it('光标位于星号前时插入四个星号（加原有星号共五个）并停在中间', () => {
    const r = editKey(s('a*b', 1), { key: '*' })
    expect(r.text).toBe('a*****b')
    expect(r.start).toBe(3)
  })
})

describe('editKey 键盘通道：Enter 续行', () => {
  it('无序列表项延续', () => {
    const r = editKey(s('- 项', 3), { key: 'Enter' })
    expect(r.text).toBe('- 项\n- ')
    expect(r.start).toBe(6)
  })

  it('任务项延续并重置为未勾选', () => {
    const r = editKey(s('- [x] 任务', 8), { key: 'Enter' })
    expect(r.text).toBe('- [x] 任务\n- [ ] ')
    expect(r.start).toBe(15)
  })

  it('空列表项回车退出列表', () => {
    const r = editKey(s('- ', 2), { key: 'Enter' })
    expect(r.text).toBe('- \n')
    expect(r.start).toBe(3)
  })

  it('空任务项回车退出列表', () => {
    const r = editKey(s('- [ ] ', 6), { key: 'Enter' })
    expect(r.text).toBe('- [ ] \n')
    expect(r.start).toBe(7)
  })

  it('有序列表项回车延续编号', () => {
    const r = editKey(s('1. 项', 4), { key: 'Enter' })
    expect(r.text).toBe('1. 项\n1. ')
    expect(r.start).toBe(8)
  })

  it('引用行延续', () => {
    expect(editKey(s('> 引用', 4), { key: 'Enter' }).text).toBe('> 引用\n> ')
  })

  it('普通段落回车交给浏览器默认行为', () => {
    const r = editKey(s('abc', 3), { key: 'Enter' })
    expect(r.changed).toBe(false)
  })
})

describe('editKey 键盘通道：Tab 与 Backspace', () => {
  it('单行缩进插入两个空格', () => {
    expect(editKey(s('ab', 1), { key: 'Tab' })).toEqual({
      text: 'a  b',
      start: 3,
      end: 3,
      changed: true
    })
  })

  it('有选区时缩进替换选区', () => {
    expect(editKey(s('ab', 0, 1), { key: 'Tab' }).text).toBe('  b')
  })

  it('Shift+Tab 反缩进两个空格', () => {
    expect(editKey(s('  ab', 2), { key: 'Tab', shift: true })).toEqual({
      text: 'ab',
      start: 0,
      end: 0,
      changed: true
    })
  })

  it('多行缩进与反缩进', () => {
    expect(editKey(s('a\nb', 0, 3), { key: 'Tab' }).text).toBe('  a\n  b')
    expect(editKey(s('  a\n  b', 0, 7), { key: 'Tab', shift: true }).text).toBe('a\nb')
  })

  it('Backspace 删除配对符号', () => {
    expect(editKey(s('()', 1), { key: 'Backspace' })).toEqual({
      text: '',
      start: 0,
      end: 0,
      changed: true
    })
  })

  it('非配对场景的 Backspace 交给浏览器默认行为', () => {
    expect(editKey(s('ab', 1), { key: 'Backspace' }).changed).toBe(false)
    expect(editKey(s('ab', 0), { key: 'Backspace' }).changed).toBe(false)
    expect(editKey(s('ab', 0, 1), { key: 'Backspace' }).changed).toBe(false)
  })
})

describe('editKey 键盘通道：文本类快捷键与放行', () => {
  it('Ctrl/Cmd 加 B/I/U/反引号执行对应包裹', () => {
    expect(editKey(s('ab', 0, 1), { key: 'b', ctrl: true }).text).toBe('**a**b')
    expect(editKey(s('ab', 0, 1), { key: 'i', ctrl: true }).text).toBe('*a*b')
    expect(editKey(s('ab', 0, 1), { key: 'u', ctrl: true }).text).toBe('~~a~~b')
    expect(editKey(s('ab', 0, 1), { key: '`', ctrl: true }).text).toBe('`a`b')
    expect(editKey(s('ab', 0, 1), { key: 'b', meta: true }).text).toBe('**a**b')
  })

  it('Ctrl+点与 Ctrl+Shift+U/O 执行列表命令', () => {
    expect(editKey(s('a', 1), { key: '.', ctrl: true }).text).toBe('> a')
    expect(editKey(s('a', 1), { key: 'u', ctrl: true, shift: true }).text).toBe('- a')
    expect(editKey(s('a', 1), { key: 'o', ctrl: true, shift: true }).text).toBe('1. a')
  })

  it('UI 类按键一律放行（changed:false）', () => {
    expect(editKey(s('a', 1), { key: 'F1' }).changed).toBe(false)
    expect(editKey(s('a', 1), { key: 'Enter', ctrl: true }).changed).toBe(false)
    expect(editKey(s('a', 1), { key: '\\', ctrl: true }).changed).toBe(false)
    expect(editKey(s('a', 1), { key: 'z', ctrl: true }).changed).toBe(false)
    expect(editKey(s('a', 1), { key: 'x', ctrl: true, shift: true }).changed).toBe(false)
    expect(editKey(s('a', 1), { key: 'ArrowLeft' }).changed).toBe(false)
    expect(editKey(s('a', 1), { key: 'x', alt: true }).changed).toBe(false)
  })
})

describe('edit 命令通道：替换', () => {
  it('replace-next 命中选中文本时替换并选中替换结果', () => {
    expect(edit(s('aab', 1, 2), 'replace-next', { query: 'a', replaceText: 'X' })).toEqual({
      text: 'aXb',
      start: 1,
      end: 2,
      changed: true
    })
  })

  it('replace-next 按大小写旗标匹配', () => {
    expect(edit(s('aAb', 1, 2), 'replace-next', { query: 'a', replaceText: 'X', caseSensitive: false }).text).toBe('aXb')
    expect(edit(s('aAb', 1, 2), 'replace-next', { query: 'a', replaceText: 'X', caseSensitive: true }).changed).toBe(false)
  })

  it('replace-next 未命中时返回 reason 且不改文本', () => {
    const r = edit(s('ab', 0, 1), 'replace-next', { query: 'z', replaceText: 'X' })
    expect(r.changed).toBe(false)
    expect(r.reason).toBe('no-match')
    expect(r.text).toBe('ab')
  })

  it('replace-all 替换全部匹配并把光标移到末尾', () => {
    expect(edit(s('aaab', 0), 'replace-all', { query: 'a', replaceText: 'X' })).toEqual({
      text: 'XXXb',
      start: 4,
      end: 4,
      changed: true
    })
  })

  it('replace-all 忽略大小写并按旗标区分', () => {
    expect(edit(s('aAb', 0), 'replace-all', { query: 'a', replaceText: 'X', caseSensitive: false }).text).toBe('XXb')
    expect(edit(s('aAb', 0), 'replace-all', { query: 'a', replaceText: 'X', caseSensitive: true }).text).toBe('XAb')
  })

  it('replace-all 对正则元字符按字面处理', () => {
    expect(edit(s('a.b', 0), 'replace-all', { query: '.', replaceText: 'X' }).text).toBe('aXb')
  })

  it('replace-all 无匹配时保持原行为（仍标记已处理）', () => {
    const r = edit(s('ab', 0), 'replace-all', { query: 'z', replaceText: 'X' })
    expect(r.changed).toBe(true)
    expect(r.text).toBe('ab')
  })
})

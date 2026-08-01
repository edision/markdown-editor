import { describe, expect, it } from 'vitest'
import { Markdown } from './markdown.js'

describe('Markdown.escapeHtml', () => {
  it('转义全部 HTML 元字符', () => {
    expect(Markdown.escapeHtml('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;')
    expect(Markdown.escapeHtml("'")).toBe('&#39;')
  })

  it('非字符串输入转为字符串后处理', () => {
    expect(Markdown.escapeHtml(123)).toBe('123')
  })
})

describe('Markdown.slugify', () => {
  it('小写、去符号、空白转连字符', () => {
    expect(Markdown.slugify('Hello, World!')).toBe('hello-world')
  })

  it('保留中文与全角标点', () => {
    expect(Markdown.slugify('中文 标题　测试')).toContain('中文')
  })

  it('去除 HTML 标签与重复连字符', () => {
    expect(Markdown.slugify('<b>A  B</b>')).toBe('a-b')
  })

  it('空结果回退为 section', () => {
    expect(Markdown.slugify('!!!')).toBe('section')
  })
})

describe('Markdown.parse 标题', () => {
  it('ATX 标题输出级别、id 与 toc，重复标题追加序号', () => {
    const r = Markdown.parse('# 标题一\n\n## 标题二\n\n### 标题一')
    expect(r.html).toContain('<h1 id="标题一" data-line="0">标题一</h1>')
    expect(r.html).toContain('<h2 id="标题二" data-line="2">标题二</h2>')
    expect(r.html).toContain('<h3 id="标题一-1" data-line="4">标题一</h3>')
    expect(r.toc).toEqual([
      { level: 1, text: '标题一', line: 0, id: '标题一' },
      { level: 2, text: '标题二', line: 2, id: '标题二' },
      { level: 3, text: '标题一', line: 4, id: '标题一-1' }
    ])
  })

  it('h4 到 h6 均可解析', () => {
    const r = Markdown.parse('#### a\n##### b\n###### c')
    expect(r.html).toContain('<h4')
    expect(r.html).toContain('<h5')
    expect(r.html).toContain('<h6')
  })

  it('Setext 标题：= 为一级、- 为二级', () => {
    const r = Markdown.parse('大标题\n=======\n\n小标题\n-------')
    expect(r.html).toContain('<h1 id="大标题" data-line="0">大标题</h1>')
    expect(r.html).toContain('<h2 id="小标题" data-line="3">小标题</h2>')
  })

  it('标题行内语法参与 id 计算但输出保持原样', () => {
    const r = Markdown.parse('# **加粗** 标题')
    expect(r.html).toContain('<h1 id="加粗-标题"')
    expect(r.html).toContain('<strong>加粗</strong>')
  })
})

describe('Markdown.parse 段落与转义', () => {
  it('连续行合并为同一段落', () => {
    const r = Markdown.parse('第一行\n第二行')
    expect(r.html).toContain('<p>第一行 第二行</p>')
  })

  it('默认转义 HTML，allowHtml 放行原始 HTML 块', () => {
    const safe = Markdown.parse('<div class="x">hi</div>\n\n正文')
    expect(safe.html).toContain('&lt;div')
    const open = Markdown.parse('<div class="x">\nhi\n</div>\n\n正文', { allowHtml: true })
    expect(open.html).toContain('<div class="x">\nhi\n</div>')
  })

  it('段落内联转义反斜杠字符', () => {
    const r = Markdown.parse('\\*不斜体\\*')
    expect(r.html).toContain('*不斜体*')
  })
})

describe('Markdown.parse 行内语法', () => {
  it('行内代码支持多反引号并剥离首尾换行', () => {
    const r = Markdown.parse('`` `code` `` 与 `a\nb`')
    expect(r.html).toContain('<code> `code` </code>')
    expect(r.html).toContain('<code>a b</code>')
  })

  it('图片解析 alt、src 与 title', () => {
    const r = Markdown.parse('![猫 "cute"](https://x/a.png "标题")')
    expect(r.html).toContain('<img src="https://x/a.png" alt="猫 &quot;cute&quot;" title="标题">')
  })

  it('链接解析 href、title 与内部行内语法', () => {
    const r = Markdown.parse('[**链接**](https://x.com "说明")')
    expect(r.html).toContain('<a href="https://x.com" title="说明"><strong>链接</strong></a>')
  })

  it('引用式链接使用定义 URL，未定义时原样转义', () => {
    const md = '[文本][ref]\n\n[ref]: https://example.com "Ref Title"'
    const r = Markdown.parse(md)
    expect(r.html).toContain('<a href="https://example.com" title="Ref Title">文本</a>')
    expect(r.html).not.toContain('[ref]:')
    const missing = Markdown.parse('[x][nope]')
    expect(missing.html).toContain('[x][nope]')
  })

  it('引用式链接省略 ref 时复用文本', () => {
    const r = Markdown.parse('[word][]\n\n[word]: https://w.com')
    expect(r.html).toContain('<a href="https://w.com">word</a>')
  })

  it('协议自动链接、邮箱自动链接与裸链接', () => {
    const r = Markdown.parse('<https://auto.dev> 与 <a@b.com> 和 https://bare.dev/x?q=1')
    expect(r.html).toContain('<a href="https://auto.dev">https://auto.dev</a>')
    expect(r.html).toContain('<a href="mailto:a@b.com">a@b.com</a>')
    expect(r.html).toContain('<a href="https://bare.dev/x?q=1">https://bare.dev/x?q=1</a>')
  })

  it('粗体、斜体、删除线、高亮与嵌套组合', () => {
    const r = Markdown.parse('**粗** __粗2__ *斜* _斜2_ ~~删~~ ==高亮== **a *b* c**')
    expect(r.html).toContain('<strong>粗</strong>')
    expect(r.html).toContain('<strong>粗2</strong>')
    expect(r.html).toContain('<em>斜</em>')
    expect(r.html).toContain('<em>斜2</em>')
    expect(r.html).toContain('<del>删</del>')
    expect(r.html).toContain('<mark>高亮</mark>')
    expect(r.html).toContain('<strong>a <em>b</em> c</strong>')
  })
})

describe('Markdown.parse 列表', () => {
  it('无序列表与有序列表分别输出 ul/ol', () => {
    expect(Markdown.parse('- 甲\n- 乙').html).toContain('<ul>\n<li>甲</li>')
    expect(Markdown.parse('1. 一\n2. 二').html).toContain('<ol>\n<li>一</li>')
  })

  it('任务列表输出 checkbox，checked 状态正确', () => {
    const r = Markdown.parse('- [x] 完成\n- [ ] 待办')
    expect(r.html).toContain('<li class="task-item checked"><input type="checkbox" disabled checked>完成</li>')
    expect(r.html).toContain('<li class="task-item"><input type="checkbox" disabled>待办</li>')
  })

  it('嵌套列表递归渲染', () => {
    const r = Markdown.parse('- 父项\n  - 子项\n    - 孙项')
    expect(r.html).toContain('<li>父项<ul>')
    expect(r.html).toContain('<li>子项<ul>')
    expect(r.html).toContain('<li>孙项</li>')
  })

  it('列表项的续行内容作为段落追加', () => {
    const r = Markdown.parse('- 首行\n  续行内容')
    expect(r.html).toContain('<li>首行<p>续行内容</p></li>')
  })

  it('多级缩进混合有序/无序', () => {
    const r = Markdown.parse('1. a\n   - b\n     1. c')
    expect(r.html).toContain('<ol>\n<li>a<ul>')
    expect(r.html).toContain('<li>b<ol>')
  })
})

describe('Markdown.parse 代码块', () => {
  it('围栏代码块带语言与类名，内容被高亮', () => {
    const r = Markdown.parse('```js\nconst a = 1\n```')
    expect(r.html).toContain('<pre class="code-with-lang" data-lang="js"><code>')
    expect(r.html).toContain('tok-k')
  })

  it('波浪线围栏与无语言围栏', () => {
    const r = Markdown.parse('~~~\nplain text\n~~~')
    expect(r.html).toContain('<pre><code>')
    expect(r.html).toContain('plain')
  })

  it('语言名剥离 {} 与多余参数', () => {
    const r = Markdown.parse('```js{1} extra\nx\n```')
    expect(r.html).toContain('data-lang="js1"')
  })

  it('未闭合围栏吞掉剩余行', () => {
    const r = Markdown.parse('```js\na\nb')
    expect(r.html).toContain('<pre class="code-with-lang" data-lang="js"><code>')
    expect(r.html).toContain('a')
    expect(r.html).toContain('b')
  })

  it('四空格缩进代码块按文本高亮，空行保留', () => {
    const r = Markdown.parse('    line1\n\n    line2')
    expect(r.html).toContain('<pre><code>')
    expect(r.html).toContain('line1')
    expect(r.html).toContain('line2')
  })

  it('八空格缩进剥离更多缩进', () => {
    const r = Markdown.parse('        deep')
    expect(r.html).toContain('deep')
  })

  it('缩进代码块在缩进不足的行处结束', () => {
    const r = Markdown.parse('    code\nplain')
    expect(r.html).toContain('<pre><code>')
    expect(r.html).toContain('<p>plain</p>')
  })
})

describe('Markdown.parse 表格', () => {
  const TABLE = [
    '| 左 | 中 | 右 | 无 |',
    '| :--- | :---: | ---: | --- |',
    '| a | b | c | d |',
    '| e | f | g | h |'
  ].join('\n')

  it('解析表头、对齐类与数据行', () => {
    const r = Markdown.parse(TABLE)
    expect(r.html).toContain('<th class="align-left">左</th>')
    expect(r.html).toContain('<th class="align-center">中</th>')
    expect(r.html).toContain('<th class="align-right">右</th>')
    expect(r.html).toContain('<th>无</th>')
    expect(r.html).toContain('<td class="align-left">a</td>')
    expect(r.html).toContain('<tr><td class="align-left">e</td>')
  })

  it('行内语法进入单元格，转义竖线按字面处理', () => {
    const r = Markdown.parse('| 表头 | 表头2 |\n| --- | --- |\n| **粗** | a\\|b |')
    expect(r.html).toContain('<td><strong>粗</strong></td>')
    expect(r.html).toContain('<td>a|b</td>')
  })

  it('数据行缺单元格时补空', () => {
    const r = Markdown.parse('| a | b |\n| --- | --- |\n| only |')
    expect(r.html).toContain('<td>only</td><td></td>')
  })

  it('无表头分隔符时不误判为表格', () => {
    const r = Markdown.parse('普通文本 | 不是表格\n继续一行')
    expect(r.html).not.toContain('<table>')
  })
})

describe('Markdown.parse 引用', () => {
  it('引用块嵌套解析', () => {
    const r = Markdown.parse('> 一层\n>\n> > 二层')
    expect(r.html).toContain('<blockquote>')
    expect(r.html).toContain('> 二层'.replace('> ', ''))
  })

  it('引用块空行后继续引用', () => {
    const r = Markdown.parse('> 一段\n\n> 二段')
    expect(r.html).toContain('一段')
    expect(r.html).toContain('二段')
  })

  it('引用块内可包含列表与标题', () => {
    const r = Markdown.parse('> # 引内标题\n> - 项')
    expect(r.html).toContain('<h1')
    expect(r.html).toContain('<ul>')
  })
})

describe('Markdown.parse 水平线与空白', () => {
  it('支持 - * _ 三种水平线', () => {
    expect(Markdown.parse('---').html).toContain('<hr>')
    expect(Markdown.parse('***').html).toContain('<hr>')
    expect(Markdown.parse('___').html).toContain('<hr>')
  })

  it('空输入返回空结构，非字符串输入按字符串处理', () => {
    expect(Markdown.parse('')).toEqual({ html: '', toc: [] })
    expect(Markdown.parse(null).html).toContain('null')
  })

  it('CRLF 与制表符规范化', () => {
    const r = Markdown.parse('# 标题\r\n\r\n\t缩进内容')
    expect(r.html).toContain('<h1')
    expect(r.html).toContain('<pre><code>')
    expect(r.html).toContain('缩')
  })
})

describe('Markdown.parse 脚注', () => {
  it('引用脚注定义并生成引用区', () => {
    const r = Markdown.parse('正文有脚注[^1]。\n\n[^1]: 脚注内容')
    expect(r.html).toContain('<sup class="footnote-ref" id="fnref-1"><a href="#fn-1">1</a></sup>')
    expect(r.html).toContain('<div class="footnotes">')
    expect(r.html).toContain('<li id="fn-1">脚注内容')
    expect(r.html).toContain('class="footnote-backref" href="#fnref-1"')
  })

  it('多行缩进脚注定义合并内容', () => {
    const r = Markdown.parse('[^a]\n\n[^a]: 第一行\n    续行')
    expect(r.html).toContain('第一行 续行')
  })

  it('未定义脚注引用按原文转义', () => {
    const r = Markdown.parse('孤立引用[^missing]')
    expect(r.html).toContain('[^missing]')
    expect(r.html).not.toContain('footnotes')
  })

  it('定义但未引用的脚注不进入输出', () => {
    const r = Markdown.parse('[^unused]: 不展示')
    expect(r.html).toBe('')
  })
})

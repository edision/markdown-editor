import { describe, expect, it } from 'vitest'
import { Highlight } from './highlight.js'

describe('Highlight', () => {
  it('把常见语言别名归一为规范名', () => {
    expect(Highlight.normalizeLang('js')).toBe('javascript')
    expect(Highlight.normalizeLang('py')).toBe('python')
    expect(Highlight.normalizeLang('TS')).toBe('typescript')
    expect(Highlight.normalizeLang('未知语言')).toBe('text')
  })

  it('对未支持的语言仍保证原始 HTML 被转义', () => {
    const html = Highlight.highlight('<script>alert(1)</script>', 'unknown')
    expect(html).toContain('&lt;')
    expect(html).toContain('&gt;')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('</script>')
  })

  it('别名覆盖常见写法并剥离语言参数', () => {
    expect(Highlight.normalizeLang('JSX')).toBe('javascript')
    expect(Highlight.normalizeLang('mjs')).toBe('javascript')
    expect(Highlight.normalizeLang('cjs')).toBe('javascript')
    expect(Highlight.normalizeLang('tsx')).toBe('typescript')
    expect(Highlight.normalizeLang('python3')).toBe('python')
    expect(Highlight.normalizeLang('xml')).toBe('html')
    expect(Highlight.normalizeLang('sh')).toBe('bash')
    expect(Highlight.normalizeLang('zsh')).toBe('bash')
    expect(Highlight.normalizeLang('cxx')).toBe('cpp')
    expect(Highlight.normalizeLang('yml')).toBe('yaml')
    expect(Highlight.normalizeLang('markdown')).toBe('text')
    expect(Highlight.normalizeLang('diff')).toBe('text')
    expect(Highlight.normalizeLang('javascript{1}')).toBe('javascript')
  })

  it('空语言与空白语言回退到 text', () => {
    expect(Highlight.normalizeLang()).toBe('text')
    expect(Highlight.normalizeLang('  ')).toBe('text')
    expect(Highlight.normalizeLang(undefined)).toBe('text')
    expect(Highlight.highlight('a<b', '')).toContain('&lt;')
  })
})

describe('Highlight 各语言模式', () => {
  it('javascript 覆盖注释、字符串、数字与关键字', () => {
    const html = Highlight.highlight('const s = "x"; let n = 1.5e3; let big = 2n; let ok = true\n// c', 'js')
    expect(html).toContain('tok-c')
    expect(html).toContain('tok-s')
    expect(html).toContain('tok-n')
    expect(html).toContain('tok-k')
    expect(html).toContain('tok-o')
    expect(Highlight.highlight('/* 块注释 */', 'js')).toContain('tok-c')
    expect(Highlight.highlight("'single'", 'js')).toContain('tok-s')
    expect(Highlight.highlight('`template`', 'js')).toContain('tok-s')
    expect(Highlight.highlight('true', 'js')).toContain('tok-b')
    expect(Highlight.highlight('null', 'js')).toContain('tok-t')
  })

  it('typescript 继承 javascript 模式', () => {
    const html = Highlight.highlight('const x: number = 1', 'ts')
    expect(html).toContain('tok-k')
    expect(html).toContain('tok-t')
  })

  it('python 覆盖注释、三引号、装饰器与函数', () => {
    const html = Highlight.highlight('@deco\ndef f(a):\n    return len(a)\n# 注释', 'py')
    expect(html).toContain('tok-c')
    expect(html).toContain('tok-t')
    expect(html).toContain('tok-f')
    expect(Highlight.highlight('"""doc"""', 'python')).toContain('tok-s')
    expect(Highlight.highlight("'''doc'''", 'python')).toContain('tok-s')
    expect(Highlight.highlight('True and None', 'python')).toContain('tok-k')
    expect(Highlight.highlight('3.14j', 'python')).toContain('tok-n')
  })

  it('html 覆盖注释、DOCTYPE、标签、属性与值', () => {
    const html = Highlight.highlight('<!-- 注释 -->\n<!DOCTYPE html>\n<div id="app">x</div>', 'html')
    expect(html).toContain('tok-c')
    expect(html).toContain('tok-k')
    expect(html).toContain('tok-a')
    expect(html).toContain('tok-s')
    expect(html).toContain('tok-o')
  })

  it('css 覆盖注释、颜色、单位、选择器、属性、伪类与函数', () => {
    const html = Highlight.highlight(
      '/* c */\n.box:hover { color: #ff0000; width: calc(100% - 2rem); font-size: 14px; }',
      'css'
    )
    expect(html).toContain('tok-c')
    expect(html).toContain('tok-n')
    expect(html).toContain('tok-t')
    expect(html).toContain('tok-a')
    expect(html).toContain('tok-f')
    expect(html).toContain('tok-o')
    expect(Highlight.highlight('.a::before { content: "x" }', 'css')).toContain('tok-f')
    expect(Highlight.highlight('.b { margin: 1px !important }', 'css')).toContain('tok-k')
  })

  it('json 覆盖键、字符串、数字、布尔与符号', () => {
    const html = Highlight.highlight('{"key": "v", "n": -1.2e3, "ok": true, "no": null}', 'json')
    expect(html).toContain('tok-a')
    expect(html).toContain('tok-s')
    expect(html).toContain('tok-n')
    expect(html).toContain('tok-o')
  })

  it('bash 覆盖注释、字符串、变量、命令与布尔', () => {
    const html = Highlight.highlight('echo "$HOME"; if true; then ls -la 42; fi\n# 注释', 'bash')
    expect(html).toContain('tok-c')
    expect(html).toContain('tok-s')
    expect(html).toContain('tok-v')
    expect(html).toContain('tok-f')
    expect(html).toContain('tok-t')
    expect(html).toContain('tok-k')
    expect(html).toContain('tok-n')
  })

  it('sql 覆盖注释、字符串、数字与大小写不敏感关键字', () => {
    const html = Highlight.highlight('SELECT * FROM t WHERE id = 1; -- 注释', 'sql')
    expect(html).toContain('tok-k')
    expect(html).toContain('tok-n')
    expect(html).toContain('tok-c')
    expect(Highlight.highlight("INSERT INTO t VALUES ('a'); /* 块 */", 'sql')).toContain('tok-s')
  })

  it('java 覆盖注释、字符串、字符、数字与布尔', () => {
    const html = Highlight.highlight('public class A { int x = 1; String s = "a"; char c = \'b\'; boolean ok = true; }', 'java')
    expect(html).toContain('tok-k')
    expect(html).toContain('tok-n')
    expect(html).toContain('tok-s')
    expect(html).toContain('tok-b')
    expect(Highlight.highlight('// c\n/* d */', 'java')).toContain('tok-c')
  })

  it('c/cpp 覆盖预处理指令、注释、字符串与数字', () => {
    const html = Highlight.highlight('#include <stdio.h>\nint main() { return 0; }', 'c')
    expect(html).toContain('tok-k')
    expect(html).toContain('tok-n')
    expect(html).toContain('tok-f')
    const cpp = Highlight.highlight('std::vector<int> v{1,2}; auto p = nullptr;', 'cpp')
    expect(cpp).toContain('tok-t')
    expect(Highlight.highlight("'c'", 'c')).toContain('tok-s')
  })

  it('go 覆盖注释、字符串、原始字符串与数字', () => {
    const html = Highlight.highlight('package main\nfunc main() { s := `raw`; n := 1.5 }\n// c', 'go')
    expect(html).toContain('tok-k')
    expect(html).toContain('tok-c')
    expect(html).toContain('tok-s')
    expect(html).toContain('tok-n')
  })

  it('rust 覆盖注释、属性、字符串、字符与数字', () => {
    const html = Highlight.highlight('#[derive(Debug)]\nfn main() { let x = 1; // c }', 'rust')
    expect(html).toContain('tok-c')
    expect(html).toContain('tok-k')
    expect(html).toContain('tok-n')
    expect(Highlight.highlight("'a'", 'rust')).toContain('tok-s')
  })

  it('yaml 覆盖注释、锚点、布尔、键与块符号', () => {
    const html = Highlight.highlight('name: &anchor "value"\ncount: 3\nok: true\nlist:\n  - a\n# 注释', 'yaml')
    expect(html).toContain('tok-c')
    expect(html).toContain('tok-a')
    expect(html).toContain('tok-t')
    expect(html).toContain('tok-s')
    expect(html).toContain('tok-n')
    expect(html).toContain('tok-b')
    expect(html).toContain('tok-o')
    expect(Highlight.highlight('x: yes\ns: |\n  text', 'yaml')).toContain('tok-b')
  })

  it('text 语言转义输出且不丢失文本', () => {
    const html = Highlight.highlight('plain <text>', 'text')
    expect(html).toContain('&lt;')
    expect(html).toContain('plain')
    expect(Highlight.highlight('md', 'md')).toContain('md')
  })
})

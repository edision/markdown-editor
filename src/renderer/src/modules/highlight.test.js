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
})

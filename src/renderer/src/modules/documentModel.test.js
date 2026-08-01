import { describe, expect, it } from 'vitest'
import { hasUnsaved, removeDocument } from './documentModel.js'

const doc = (id, unsaved = false) => ({ id, name: id, content: '', filePath: null, unsaved })

describe('documentModel.hasUnsaved', () => {
  it('任一文档未保存即为 true', () => {
    expect(hasUnsaved([])).toBe(false)
    expect(hasUnsaved([doc('a'), doc('b', true)])).toBe(true)
    expect(hasUnsaved([doc('a', true)])).toBe(true)
  })

  it('全部已保存或集合为空时为 false', () => {
    expect(hasUnsaved([doc('a'), doc('b')])).toBe(false)
    expect(hasUnsaved([])).toBe(false)
  })
})

describe('documentModel.removeDocument', () => {
  it('按 id 删除并保持其余顺序', () => {
    const docs = [doc('a'), doc('b'), doc('c')]
    const r = removeDocument(docs, 'a', 'b')
    expect(r.docs.map((d) => d.id)).toEqual(['a', 'c'])
    expect(r.removed).toBe(true)
  })

  it('删除非激活文档时 activeId 不变', () => {
    const r = removeDocument([doc('a'), doc('b')], 'a', 'b')
    expect(r.activeId).toBe('a')
  })

  it('删除激活文档时激活同索引的后一个文档', () => {
    const r = removeDocument([doc('a'), doc('b'), doc('c')], 'b', 'b')
    expect(r.activeId).toBe('c')
  })

  it('删除末尾激活文档时激活剩余的最后一个', () => {
    const r = removeDocument([doc('a'), doc('b')], 'b', 'b')
    expect(r.activeId).toBe('a')
  })

  it('删除最后一个文档时 activeId 为 null', () => {
    const r = removeDocument([doc('a')], 'a', 'a')
    expect(r.activeId).toBe(null)
    expect(r.docs).toEqual([])
  })

  it('未知 id 不改变任何状态', () => {
    const docs = [doc('a')]
    const r = removeDocument(docs, 'a', 'nope')
    expect(r.removed).toBe(false)
    expect(r.docs).toBe(docs)
    expect(r.activeId).toBe('a')
  })

  it('不修改输入数组', () => {
    const docs = [doc('a'), doc('b')]
    removeDocument(docs, 'a', 'b')
    expect(docs.map((d) => d.id)).toEqual(['a', 'b'])
  })
})

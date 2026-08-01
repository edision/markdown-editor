// 文档集合的纯操作：不依赖 store / DOM / Electron，生命周期决策可整体测试。

export function hasUnsaved(docs) {
  return docs.some((d) => d.unsaved)
}

// 删除指定文档；若删除的是激活文档，则激活同索引的后一个，
// 没有后一个时激活剩余的最后一个，集合清空时 activeId 为 null。
export function removeDocument(docs, activeId, id) {
  const idx = docs.findIndex((d) => d.id === id)
  if (idx === -1) return { docs, activeId, removed: false }
  const next = docs.slice(0, idx).concat(docs.slice(idx + 1))
  let nextActive = activeId
  if (activeId === id) {
    nextActive = next.length ? next[Math.min(idx, next.length - 1)].id : null
  }
  return { docs: next, activeId: nextActive, removed: true }
}

<template>
  <div id="search-panel" :hidden="!store.searchOpen">
    <div class="search-row">
      <input
        ref="searchInputEl"
        id="search-input"
        v-model="store.search.query"
        type="text"
        placeholder="查找…"
        autocomplete="off"
        @input="reapplySearchHighlight"
        @keydown="onQueryKeydown"
      >
      <button id="search-prev" class="btn sm" title="上一个 (Shift+Enter)" @click="findInEditor(-1)">↑</button>
      <button id="search-next" class="btn sm" title="下一个 (Enter)" @click="findInEditor(1)">↓</button>
      <button id="search-close" class="btn sm icon-btn" title="关闭 (Esc)" aria-label="关闭" @click="closeSearch">×</button>
    </div>
    <div class="search-row">
      <input
        id="replace-input"
        v-model="store.search.replaceText"
        type="text"
        placeholder="替换为…"
        autocomplete="off"
        @keydown="onReplaceKeydown"
      >
      <button id="replace-one" class="btn sm" @click="replaceCurrent">替换</button>
      <button id="replace-all" class="btn sm" @click="replaceAll">全部</button>
    </div>
    <div id="search-info" class="search-info">{{ store.search.info }}</div>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { store, dom } from '../store'
import {
  findInEditor,
  replaceCurrent,
  replaceAll,
  closeSearch,
  reapplySearchHighlight
} from '../composables/useSearch'

const searchInputEl = ref(null)

onMounted(() => {
  dom.searchInput = searchInputEl.value
})

// 预览重渲染后重新应用搜索高亮（由预览输出驱动，而非渲染管线内部调用）
watch(
  () => store.previewHtml,
  () => {
    if (store.searchOpen) reapplySearchHighlight()
  }
)

function onQueryKeydown(e) {
  if (e.key === 'Enter') {
    e.preventDefault()
    findInEditor(e.shiftKey ? -1 : 1)
  }
  if (e.key === 'Escape') closeSearch()
}

function onReplaceKeydown(e) {
  if (e.key === 'Enter') {
    e.preventDefault()
    replaceCurrent()
  }
  if (e.key === 'Escape') closeSearch()
}
</script>

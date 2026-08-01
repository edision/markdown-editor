<template>
  <div id="app">
    <TopBar />
    <FormatBar />

    <div id="workspace">
      <Sidebar />
      <EditorPane />
      <div ref="dividerEl" id="divider" title="拖动调整分栏宽度" @mousedown="startDividerDrag"></div>
      <PreviewPane />
    </div>

    <StatusBar />
    <SearchPanel />
    <HelpModal />
    <PromptModal />

    <input
      ref="fileInputEl"
      type="file"
      accept=".md,.markdown,.mdown,.mkd,.txt,text/markdown"
      multiple
      hidden
      @change="onFileInputChange"
    >
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { store, dom } from './store'

import TopBar from './components/TopBar.vue'
import FormatBar from './components/FormatBar.vue'
import Sidebar from './components/Sidebar.vue'
import EditorPane from './components/EditorPane.vue'
import PreviewPane from './components/PreviewPane.vue'
import StatusBar from './components/StatusBar.vue'
import SearchPanel from './components/SearchPanel.vue'
import HelpModal from './components/HelpModal.vue'
import PromptModal from './components/PromptModal.vue'

import {
  addDoc,
  newDoc,
  closeDoc,
  switchDoc,
  restoreSession,
  saveSession,
  sampleDoc,
  syncUnsaved
} from './composables/useDocuments'
import { execCommand, initEditor, undo, redo, toggleSidebar } from './composables/useEditor'
import { applyTheme, cycleTheme } from './composables/useTheme'
import {
  openWithPicker,
  saveDoc,
  exportHtml,
  printDoc,
  handleFileDrop,
  openFromInput
} from './composables/useFileSystem'
import { openSearch, closeSearch } from './composables/useSearch'

const dividerEl = ref(null)
const fileInputEl = ref(null)
let offMenu = null

// ---------------- 视图模式 / 主题 / 分栏恢复 ----------------
watch(
  () => store.mode,
  (mode) => {
    document.body.classList.remove('editor-only', 'preview-only')
    if (mode === 'editor') document.body.classList.add('editor-only')
    if (mode === 'preview') document.body.classList.add('preview-only')
    if (window.api && window.api.setMode) window.api.setMode(mode)
  },
  { immediate: true }
)

watch(
  () => store.theme,
  () => applyTheme(),
  { immediate: true }
)

watch(
  () => store.splitPct,
  (pct) => {
    if (pct && dom.editorPane) {
      dom.editorPane.style.flex = '0 0 ' + pct + '%'
      dom.previewPane.style.flex = '1 1 auto'
    }
  },
  { immediate: true }
)

// ---------------- 分栏拖拽 ----------------
function startDividerDrag(e) {
  e.preventDefault()
  dividerEl.value.classList.add('dragging')
  const startX = e.clientX
  const startW = dom.editorPane.getBoundingClientRect().width
  const total = dom.editorPane.parentElement.clientWidth
  const move = function (ev) {
    const w = Math.min(Math.max(startW + ev.clientX - startX, 140), total - 180)
    const pct = (w / total) * 100
    dom.editorPane.style.flex = '0 0 ' + pct + '%'
    dom.previewPane.style.flex = '1 1 auto'
    store.splitPct = pct
  }
  const up = function () {
    dividerEl.value.classList.remove('dragging')
    window.removeEventListener('mousemove', move)
    window.removeEventListener('mouseup', up)
    saveSession()
  }
  window.addEventListener('mousemove', move)
  window.addEventListener('mouseup', up)
}

// ---------------- 菜单动作 ----------------
function onMenuAction(action) {
  switch (action) {
    case 'new': newDoc(); break
    case 'open': openWithPicker(); break
    case 'save': saveDoc(); break
    case 'export-html': exportHtml(); break
    case 'print': printDoc(); break
    case 'close-tab':
      if (store.activeId) closeDoc(store.activeId)
      break
    case 'undo': undo(); break
    case 'redo': redo(); break
    case 'search': openSearch(); break
    case 'link': execCommand('link'); break
    case 'image': execCommand('image'); break
    case 'code-block': execCommand('code-block'); break
    case 'mode-editor': store.mode = 'editor'; saveSession(); break
    case 'mode-split': store.mode = 'split'; saveSession(); break
    case 'mode-preview': store.mode = 'preview'; saveSession(); break
    case 'toggle-sidebar': toggleSidebar(); break
    case 'theme': cycleTheme(); break
    case 'help': store.helpOpen = true; break
    default: break
  }
}

// ---------------- 全局事件 ----------------
function onGlobalKeydown(e) {
  if (e.key === 'F1') {
    e.preventDefault()
    store.helpOpen = !store.helpOpen
  }
  if (e.key === 'Escape') {
    if (store.helpOpen) {
      store.helpOpen = false
    } else if (store.searchOpen && document.activeElement !== dom.editor) {
      closeSearch()
    }
  }
}

function onBeforeUnload(e) {
  // Electron 下由主进程统一弹确认框（beforeunload 会抢在 close 事件前取消关闭）
  if (window.api && window.api.isElectron) return
  const unsaved = store.docs.some((d) => d.unsaved)
  if (unsaved) {
    e.preventDefault()
    e.returnValue = ''
  }
}

function onFileInputChange(e) {
  openFromInput(e.target.files)
  e.target.value = ''
}

// ---------------- 初始化 ----------------
onMounted(() => {
  dom.editorPane = document.getElementById('editor-pane')
  dom.previewPane = document.getElementById('preview-pane')
  dom.sidebar = document.getElementById('sidebar')
  dom.fileInput = fileInputEl.value
  initEditor()

  const restored = restoreSession()
  if (!restored) {
    const doc = addDoc('欢迎使用.md', sampleDoc(), null)
    switchDoc(doc.id)
  }
  saveSession()
  syncUnsaved()

  window.addEventListener('dragover', preventDrop)
  window.addEventListener('drop', handleFileDrop)
  window.addEventListener('beforeunload', onBeforeUnload)
  window.addEventListener('keydown', onGlobalKeydown)
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', applyTheme)

  if (window.api && window.api.onMenuAction) {
    offMenu = window.api.onMenuAction(onMenuAction)
  }
})

onUnmounted(() => {
  window.removeEventListener('dragover', preventDrop)
  window.removeEventListener('drop', handleFileDrop)
  window.removeEventListener('beforeunload', onBeforeUnload)
  window.removeEventListener('keydown', onGlobalKeydown)
  if (offMenu) offMenu()
})

function preventDrop(e) {
  e.preventDefault()
}
</script>

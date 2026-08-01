import { reactive, computed } from 'vue'

// 全局响应式状态
export const store = reactive({
  docs: [],
  activeId: null,
  mode: 'split',
  theme: localStorage.getItem('mdstudio:theme') || 'system',
  sidebar: true,
  sideTab: 'outline',
  toc: [],
  previewHtml: '',
  saveStatus: { kind: 'saved', text: '已保存' },
  cursor: { line: 1, col: 1 },
  stats: { chars: 0, words: 0, lines: 0, read: 0 },
  searchOpen: false,
  search: { query: '', replaceText: '', caseSensitive: false, matches: 0, index: -1, info: '' },
  helpOpen: false,
  splitPct: null
})

export const activeDoc = computed(() => store.docs.find((d) => d.id === store.activeId) || null)

// 命令式 DOM 引用（组件挂载后注册；历史与滚动锁不参与响应式）
export const dom = {
  editor: null,
  preview: null,
  previewScroll: null,
  editorPane: null,
  previewPane: null,
  sidebar: null,
  fileInput: null
}

export const editorState = {
  history: { undo: [], redo: [], lastPush: 0 },
  syncLock: false,
  renderTimer: 0,
  autosaveTimer: 0
}

// 可注入的跨模块回调（由 useEditor 初始化时注册，避免循环依赖）
export const hooks = {
  onEditorChange: null
}

<template>
  <div id="formatbar" aria-label="格式工具栏">
    <div class="group">
      <button class="btn sm" title="一级标题" @click="execCommand('h1')">H1</button>
      <button class="btn sm" title="二级标题" @click="execCommand('h2')">H2</button>
      <button class="btn sm" title="三级标题" @click="execCommand('h3')">H3</button>
    </div>
    <div class="group">
      <button class="btn sm" title="加粗 (Ctrl+B)" @click="execCommand('bold')"><strong>B</strong></button>
      <button class="btn sm" title="斜体 (Ctrl+I)" @click="execCommand('italic')"><em>I</em></button>
      <button class="btn sm" title="删除线 (Ctrl+U)" @click="execCommand('strike')"><s>S</s></button>
      <button class="btn sm" title="行内代码 (Ctrl+`)" @click="execCommand('inline-code')">&lt;/&gt;</button>
    </div>
    <div class="group">
      <button class="btn sm" title="引用 (Ctrl+.)" @click="execCommand('quote')">引用</button>
      <button class="btn sm" title="无序列表 (Ctrl+Shift+U)" @click="execCommand('ul')">• 列表</button>
      <button class="btn sm" title="有序列表 (Ctrl+Shift+O)" @click="execCommand('ol')">1. 列表</button>
      <button class="btn sm" title="任务列表" @click="execCommand('task')">☑ 任务</button>
    </div>
    <div class="group">
      <button class="btn sm" title="代码块 (Ctrl+Shift+K)" @click="execCommand('code-block')">{ }</button>
      <button class="btn sm" title="链接 (Ctrl+K)" @click="execCommand('link')">链接</button>
      <button class="btn sm" title="图片 (Ctrl+Shift+I)" @click="execCommand('image')">图片</button>
      <button class="btn sm" title="插入表格" @click="execCommand('table')">表格</button>
      <button class="btn sm" title="分割线" @click="execCommand('hr')">— 线</button>
    </div>
    <div class="group grow"></div>
    <div class="group">
      <button class="btn sm icon-btn" title="撤销 (Ctrl+Z)" aria-label="撤销" @click="execCommand('undo')">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>
      </button>
      <button class="btn sm icon-btn" title="重做 (Ctrl+Y)" aria-label="重做" @click="execCommand('redo')">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>
      </button>
      <button id="btn-search" class="btn sm icon-btn" title="查找替换 (Ctrl+F)" aria-label="查找替换" @click="execCommand('search')">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
      </button>
    </div>

    <div class="view-switch" role="group" aria-label="视图模式">
      <button class="mode-btn" :class="{ active: store.mode === 'editor' }" title="仅编辑" @click="setMode('editor')">编辑</button>
      <button class="mode-btn" :class="{ active: store.mode === 'split' }" title="分屏" @click="setMode('split')">分屏</button>
      <button class="mode-btn" :class="{ active: store.mode === 'preview' }" title="仅预览" @click="setMode('preview')">预览</button>
    </div>
  </div>
</template>

<script setup>
import { store } from '../store'
import { execCommand } from '../composables/useEditor'
import { saveSession } from '../composables/useDocuments'

function setMode(mode) {
  store.mode = mode
  saveSession()
}
</script>

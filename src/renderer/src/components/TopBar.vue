<template>
  <header id="topbar">
    <div class="brand">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
      </svg>
      <span class="brand-name">Markdown Studio</span>
    </div>

    <nav id="tabs" role="tablist" aria-label="打开的文档">
      <button
        v-for="doc in store.docs"
        :key="doc.id"
        type="button"
        class="tab"
        :class="{ active: doc.id === store.activeId }"
        :title="doc.name"
        role="tab"
        @click="switchDoc(doc.id)"
      >
        <span class="tab-name">{{ doc.name }}</span>
        <span v-if="doc.unsaved" class="tab-dot" title="有未保存的修改"></span>
        <span class="tab-close" title="关闭" @click.stop="closeDoc(doc.id)">×</span>
      </button>
    </nav>

    <div class="top-actions">
      <button id="btn-new" class="btn" title="新建文档 (Ctrl+N)" @click="newDoc">新建</button>
      <button id="btn-open" class="btn" title="打开文件 (Ctrl+O)" @click="openWithPicker">打开</button>
      <button id="btn-save" class="btn btn-primary" title="保存 (Ctrl+S)" @click="saveDoc">保存</button>
      <span class="sep"></span>
      <button id="btn-export" class="btn" title="导出 HTML" @click="exportHtml">导出</button>
      <button id="btn-print" class="btn" title="打印 / 导出 PDF (Ctrl+Shift+P)" @click="printDoc">打印</button>
      <span class="sep"></span>
      <button
        id="btn-outline"
        class="btn icon-btn"
        :class="{ active: store.sidebar }"
        title="大纲面板"
        aria-label="大纲面板"
        @click="toggleSidebar"
      >
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>
      </button>
      <button id="btn-theme" class="btn icon-btn" :title="'切换主题（当前：' + store.theme + '）'" aria-label="切换主题" @click="cycleTheme">
        <svg id="icon-theme" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
      </button>
      <button id="btn-help" class="btn icon-btn" title="快捷键帮助 (F1)" aria-label="快捷键帮助" @click="store.helpOpen = true">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>
      </button>
    </div>
  </header>
</template>

<script setup>
import { store } from '../store'
import { newDoc, closeDoc, switchDoc } from '../composables/useDocuments'
import { openWithPicker, saveDoc, exportHtml, printDoc } from '../composables/useFileSystem'
import { cycleTheme } from '../composables/useTheme'
import { toggleSidebar } from '../composables/useEditor'
</script>

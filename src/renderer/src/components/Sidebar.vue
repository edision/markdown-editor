<template>
  <aside id="sidebar" :class="{ collapsed: !store.sidebar }">
    <div class="sidebar-tabs">
      <button class="side-tab" :class="{ active: store.sideTab === 'outline' }" @click="store.sideTab = 'outline'">大纲</button>
      <button class="side-tab" :class="{ active: store.sideTab === 'files' }" @click="store.sideTab = 'files'">文档</button>
    </div>
    <div id="side-outline" class="side-panel" :class="{ active: store.sideTab === 'outline' }">
      <div v-if="!store.toc.length" class="outline-empty">暂无标题</div>
      <nav id="outline-list">
        <li
          v-for="(h, i) in store.toc"
          :key="i"
          :class="'lv' + h.level"
          :title="h.text"
          @click="scrollEditorToLine(h.line)"
        >{{ h.text }}</li>
      </nav>
    </div>
    <div id="side-files" class="side-panel" :class="{ active: store.sideTab === 'files' }">
      <ul id="recent-list">
        <li v-for="doc in store.docs" :key="doc.id" @click="switchDoc(doc.id)">
          <span class="recent-name">{{ doc.name }}</span>
          <span class="recent-time">打开中</span>
        </li>
        <li v-if="!store.docs.length">
          <span class="recent-name">暂无文档</span>
        </li>
      </ul>
    </div>
  </aside>
</template>

<script setup>
import { store } from '../store'
import { switchDoc } from '../composables/useDocuments'
import { scrollEditorToLine } from '../utils'
</script>

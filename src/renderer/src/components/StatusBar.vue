<template>
  <footer id="statusbar">
    <span id="save-status" class="status-item" :class="store.saveStatus.kind">{{ store.saveStatus.text }}</span>
    <span class="status-item">Ln {{ store.cursor.line }}, Col {{ store.cursor.col }}</span>
    <span class="spacer"></span>
    <span class="status-item">{{ store.stats.chars.toLocaleString() }} 字符</span>
    <span class="status-item">{{ store.stats.words.toLocaleString() }} 词</span>
    <span class="status-item">{{ store.stats.lines.toLocaleString() }} 行</span>
    <span class="status-item">约 {{ store.stats.read }} 分钟</span>
  </footer>
</template>

<script setup>
import { store } from '../store'
</script>

<template>
  <div id="editor-pane">
    <textarea
      ref="editorEl"
      id="editor"
      spellcheck="false"
      autocomplete="off"
      autocapitalize="off"
      placeholder="开始输入 Markdown 内容…&#10;&#10;提示：Ctrl+B 加粗，Ctrl+K 插入链接，F1 查看全部快捷键"
      @input="onInput"
      @keydown="handleKeydown"
      @scroll="onScroll"
      @select="updateCursorPos"
      @click="updateCursorPos"
      @keyup="updateCursorPos"
      @paste="onPaste"
    ></textarea>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { dom, editorState } from '../store'
import { syncEditor, handleKeydown, insertBase64Image } from '../composables/useEditor'
import { updateCursorPos, syncEditorScrollToPreview, pushHistory } from '../utils'

const editorEl = ref(null)

onMounted(() => {
  dom.editor = editorEl.value
})

function onInput() {
  syncEditor()
  pushHistory()
}

function onScroll() {
  if (editorState.syncLock) return
  syncEditorScrollToPreview()
}

function onPaste(e) {
  const items = e.clipboardData && e.clipboardData.items
  if (!items) return
  for (const item of items) {
    if (item.type && item.type.indexOf('image/') === 0) {
      e.preventDefault()
      const file = item.getAsFile()
      if (!file) return
      const reader = new FileReader()
      reader.onload = function () {
        insertBase64Image('粘贴的图片', String(reader.result))
      }
      reader.readAsDataURL(file)
      return
    }
  }
}
</script>

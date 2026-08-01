<template>
  <div id="preview-pane">
    <div ref="previewScrollEl" id="preview-scroll" @scroll="onScroll">
      <article id="preview" ref="previewEl" class="md-body" v-html="store.previewHtml"></article>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { store, dom, editorState } from '../store'
import { syncPreviewScrollToEditor } from '../utils'

const previewEl = ref(null)
const previewScrollEl = ref(null)

onMounted(() => {
  dom.preview = previewEl.value
  dom.previewScroll = previewScrollEl.value
})

function onScroll() {
  if (editorState.syncLock) return
  syncPreviewScrollToEditor()
}
</script>

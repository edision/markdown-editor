<template>
  <div v-show="promptState.open" class="modal-mask" @click.self="cancelPrompt">
    <div class="modal modal-sm">
      <div class="modal-head">
        <h2>{{ promptState.title }}</h2>
        <button class="btn sm icon-btn" aria-label="关闭" @click="cancelPrompt">×</button>
      </div>
      <div class="modal-body">
        <p class="prompt-message">{{ promptState.message }}</p>
        <input
          ref="inputEl"
          v-model="value"
          class="prompt-input"
          type="text"
          :placeholder="promptState.placeholder"
          @keydown.enter="confirmPrompt(value)"
          @keydown.esc="cancelPrompt"
        >
      </div>
      <div class="modal-foot">
        <button class="btn" @click="cancelPrompt">取消</button>
        <button class="btn btn-primary" @click="confirmPrompt(value)">确定</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { nextTick, ref, watch } from 'vue'
import { promptState, confirmPrompt, cancelPrompt } from '../composables/usePrompt'

const inputEl = ref(null)
const value = ref('')

watch(
  () => promptState.open,
  async (open) => {
    if (open) {
      value.value = promptState.defaultValue
      await nextTick()
      inputEl.value.focus()
      inputEl.value.select()
    }
  }
)
</script>

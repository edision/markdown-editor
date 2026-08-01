import { reactive } from 'vue'

// Electron 渲染进程不支持 window.prompt，用自定义弹窗替代
export const promptState = reactive({
  open: false,
  title: '',
  message: '',
  defaultValue: '',
  placeholder: '',
  resolve: null
})

export function showPrompt({ title, message, defaultValue = '', placeholder = '' }) {
  return new Promise((resolve) => {
    promptState.title = title
    promptState.message = message
    promptState.defaultValue = defaultValue
    promptState.placeholder = placeholder
    promptState.resolve = resolve
    promptState.open = true
  })
}

export function confirmPrompt(value) {
  const resolve = promptState.resolve
  promptState.open = false
  promptState.resolve = null
  if (resolve) resolve(value)
}

export function cancelPrompt() {
  const resolve = promptState.resolve
  promptState.open = false
  promptState.resolve = null
  if (resolve) resolve(null)
}

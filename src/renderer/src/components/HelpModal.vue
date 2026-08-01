<template>
  <div id="help-modal" class="modal-mask" :hidden="!store.helpOpen" @click.self="store.helpOpen = false">
    <div class="modal">
      <div class="modal-head">
        <h2>快捷键</h2>
        <button id="help-close" class="btn sm icon-btn" aria-label="关闭" @click="store.helpOpen = false">×</button>
      </div>
      <div class="modal-body">
        <table class="help-table">
          <tbody>
            <tr><td><kbd>Ctrl</kbd> + <kbd>B</kbd></td><td>加粗</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>I</kbd></td><td>斜体</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>U</kbd></td><td>删除线</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>K</kbd></td><td>插入链接</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>I</kbd></td><td>插入图片</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>K</kbd></td><td>代码块</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>`</kbd></td><td>行内代码</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>U</kbd></td><td>无序列表</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd></td><td>有序列表</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>.</kbd></td><td>引用</td></tr>
            <tr><td><kbd>Tab</kbd> / <kbd>Shift</kbd> + <kbd>Tab</kbd></td><td>缩进 / 反缩进</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>N</kbd></td><td>新建文档</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>O</kbd></td><td>打开文件</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>S</kbd></td><td>保存</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd></td><td>打印 / 导出 PDF</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>F</kbd></td><td>查找替换</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>Enter</kbd></td><td>切换视图模式</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>\</kbd></td><td>切换大纲面板</td></tr>
            <tr><td><kbd>F1</kbd></td><td>此帮助</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { store } from '../store'
</script>

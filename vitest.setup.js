// 全局测试环境准备：jsdom 缺失的浏览器 API 在这里补齐。

if (!window.matchMedia) {
  window.matchMedia = function matchMedia() {
    return {
      matches: false,
      media: '',
      onchange: null,
      addListener: function () {},
      removeListener: function () {},
      addEventListener: function () {},
      removeEventListener: function () {},
      dispatchEvent: function () {
        return false
      }
    }
  }
}

if (!window.requestAnimationFrame) {
  window.requestAnimationFrame = function (cb) {
    return setTimeout(function () { cb(Date.now()) }, 0)
  }
}

if (!window.cancelAnimationFrame) {
  window.cancelAnimationFrame = function (id) {
    clearTimeout(id)
  }
}

if (!URL.createObjectURL) {
  URL.createObjectURL = function () {
    return 'blob:mock'
  }
}

if (!URL.revokeObjectURL) {
  URL.revokeObjectURL = function () {}
}

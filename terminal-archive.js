/* terminal-archive.js · 黑白终端档案系统运行时（P03）
 * 三件事：① 主题纯跟随系统（覆盖所有旧手动偏好）② 给封面打卷宗编号 ③ 兜底清理切换控件
 * 与 terminal-archive.css 配套。出问题删 ccowork.js 里对应注入两行即回滚。 */
(function () {
  'use strict'
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null
  function systemTheme() { return (mq && mq.matches) ? 'deep' : 'cloud' }

  /* ① 主题纯跟随系统：写 body[data-theme]（兼容读该属性的旧规则），
        并清掉所有手动偏好键，防止 module/site-nav/首页旧逻辑再把它改回去。 */
  function applySystemTheme() {
    var t = systemTheme()
    try {
      document.body.setAttribute('data-theme', t)
      document.documentElement.setAttribute('data-theme', t)
      var kill = ['ccowork.theme', 'ccowork.wall', 'ccowork.font']
      kill.forEach(function (k) { try { localStorage.removeItem(k) } catch (e) {} })
      /* 件随系统：meta theme-color 跟着走 */
      var m = document.querySelector('meta[name="theme-color"]')
      if (m) m.setAttribute('content', t === 'deep' ? '#0F1624' : '#F4F7FB')
    } catch (e) {}
  }

  /* body 在 head 阶段可能还没解析，等它出现立刻应用 */
  function whenBody(fn) {
    if (document.body) fn()
    else document.addEventListener('DOMContentLoaded', fn, { once: true })
  }
  whenBody(function () {
    applySystemTheme()
    /* 系统主题实时切换时跟随 */
    try {
      var onChange = function () { applySystemTheme() }
      if (mq.addEventListener) mq.addEventListener('change', onChange)
      else if (mq.addListener) mq.addListener(onChange)
    } catch (e) {}

    /* 兜底：覆盖旧逻辑在稍后（DOMContentLoaded / load）再次写偏好。
       用 capture 阶段拦截 localStorage.setItem 的这几个键。 */
    try {
      var orig = Storage.prototype.setItem
      Storage.prototype.setItem = function (k, v) {
        if (k === 'ccowork.theme' || k === 'ccowork.wall' || k === 'ccowork.font') return
        return orig.apply(this, arguments)
      }
    } catch (e) {}

    /* ③ 封面卷宗编号：给 .pg-cover 打 data-vol（大水印用）
       映射按栏目，纯装饰，不含功能。 */
    var VOL = { models: 'M01', toolbox: 'T01', works: 'O01', feed: 'D01', learn: 'L01', about: 'A01' }
    var body = document.body
    var cnav = body.getAttribute('data-ccnav') || ''
    var vol = VOL[cnav] || 'CC'
    var covers = document.querySelectorAll('.pg-cover')
    for (var i = 0; i < covers.length; i++) {
      if (!covers[i].hasAttribute('data-vol')) covers[i].setAttribute('data-vol', vol)
    }

    /* ④ 封面终端行（P04 板块性格）：封面原本只有一张照片、没有任何文字，
       注入一行"命令/提示"，前缀由 CSS 按板块给出（MK· / ▸ / $ git clone ·）。
       复用 .pc-in 类，直接吃到 cover.css + terminal-archive.css 的定位与排版。 */
    var LINE = {
      models: '只收能核验的型号', toolbox: '今天就能用上的东西', works: '~/works',
      learn: '一条能走完的路线', about: '白驹 ccowork', feed: '每日前沿'
    }
    var lineText = LINE[cnav] || '白驹档案'
    for (var k = 0; k < covers.length; k++) {
      var cv = covers[k]
      if (cv.querySelector('.pc-in')) continue
      var box = document.createElement('div')
      box.className = 'pc-in ta-line'
      var b = document.createElement('b'); b.textContent = lineText
      var sp = document.createElement('span'); sp.textContent = 'CCWOORK ARCHIVE'
      box.appendChild(b); box.appendChild(sp)
      cv.appendChild(box)
    }

    /* ② 二次清理切换控件：CSS 已 display:none，这里从 DOM 真正移除，
       防止残留事件监听或无障碍树里还挂着。 */
    var SELECTORS = [
      '.theme-btn', '#themeBtn', '[aria-label="切换主题"]', '#modGear',
      '.nav-gear', '#modNavGear', '#modSettings', '.theme-toggle', '[data-theme-toggle]',
      '.cc-theme-ics', '#setPanel', '#setBtn'
    ]
    SELECTORS.forEach(function (sel) {
      try {
        var els = document.querySelectorAll(sel)
        for (var j = 0; j < els.length; j++) {
          if (els[j].parentNode) els[j].parentNode.removeChild(els[j])
        }
      } catch (e) {}
    })
  })
})()

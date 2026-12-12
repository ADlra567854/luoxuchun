/* ============================================================
 * 白驹 · 英语学习站 · 行为层（零外部依赖）
 *
 * 1) 主题切换：与主站共用 localStorage 键 ccowork.theme，两站体验一致
 * 2) 入场动画：IntersectionObserver 必须 threshold:0 + rootMargin
 *    （v1 踩过：threshold 0.18 对超高容器在手机上永不触发 → 整块空白）
 * 3) 图表生长 / 数字滚动：HTML 里先写真实值，JS 就绪才归零再长，
 *    JS 挂掉时图表仍是完整正确的 —— 渐进增强，不许白屏也不许空图
 * 4) 资源库：真实数据来自 data/resources.json，条数全部动态算，
 *    页面声称多少就渲染多少；加载失败必须明说，绝不编数据兜底
 * ============================================================ */
(function () {
  'use strict'

  var THEME_KEY = 'ccowork.theme'
  var root = document.documentElement
  var body = document.body
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  /* ---------- 1. 主题 ---------- */
  function currentTheme () {
    return body.getAttribute('data-theme') === 'deep' ? 'deep' : 'cloud'
  }

  function applyTheme (t, persist) {
    body.setAttribute('data-theme', t)
    root.style.colorScheme = t === 'deep' ? 'dark' : 'light'
    /* iOS Safari 的工具栏/状态栏取这个色，必须跟着主题走 */
    var mt = document.querySelector('meta[name="theme-color"]')
    if (mt) mt.setAttribute('content', t === 'deep' ? '#030014' : '#F4F7FC')
    if (persist) {
      try { localStorage.setItem(THEME_KEY, t) } catch (e) {}
    }
    var btn = document.querySelector('.en-theme')
    if (btn) {
      var next = t === 'deep' ? 'cloud' : 'deep'
      btn.setAttribute('aria-label', next === 'deep' ? '切换到深色模式' : '切换到浅色模式')
      btn.setAttribute('title', next === 'deep' ? '深空纪元' : '云顶天空')
      var path = btn.querySelector('path')
      if (path) {
        /* 深色态显示太阳（暗示可回到亮色），浅色态显示月亮 */
        path.setAttribute('d', t === 'deep'
          ? 'M12 4v1.6M12 18.4V20M4 12h1.6M18.4 12H20M6.3 6.3l1.1 1.1M16.6 16.6l1.1 1.1M17.7 6.3l-1.1 1.1M7.4 16.6l-1.1 1.1M15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 0 1 7.2 0z'
          : 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z')
      }
    }
  }

  function initTheme () {
    var t
    try { t = localStorage.getItem(THEME_KEY) } catch (e) {}
    if (t !== 'deep' && t !== 'cloud') {
      t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'deep' : 'cloud'
    }
    applyTheme(t, false)

    var btn = document.querySelector('.en-theme')
    if (!btn) return
    btn.addEventListener('click', function () {
      var next = currentTheme() === 'deep' ? 'cloud' : 'deep'
      body.classList.add('theme-fading')
      applyTheme(next, true)
      window.setTimeout(function () { body.classList.remove('theme-fading') }, 520)
    })
  }

  /* ---------- 2. 统一观察器 ---------- */
  var io = null

  function onEnter (el, fn) {
    if (!io) {
      if (!('IntersectionObserver' in window)) { fn(el); return }
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return
          var target = en.target
          io.unobserve(target)
          if (target.__onEnter) target.__onEnter(target)
        })
      }, {
        threshold: 0,                                  /* 进 1px 就算，超高容器也不会永不触发 */
        rootMargin: '0px 0px -8% 0px'
      })
    }
    el.__onEnter = fn
    io.observe(el)
  }

  /* ---------- 3. 入场 ---------- */
  function initRise (scope) {
    var items = [].slice.call((scope || document).querySelectorAll('.en-rise:not(.is-in)'))
    items.forEach(function (el, i) {
      el.style.transitionDelay = (Math.min(i % 6, 5) * 45) + 'ms'
      onEnter(el, function (t) { t.classList.add('is-in') })
    })
    /* 兜底：1.6s 后仍未进场的（极端布局/被遮挡/IO 异常）直接放出来，绝不留白 */
    window.setTimeout(function () {
      items.forEach(function (el) { el.classList.add('is-in') })
    }, 1600)
  }

  /* ---------- 4. 数字滚动 ---------- */
  function initCounters (scope) {
    var nodes = [].slice.call((scope || document).querySelectorAll('[data-count]'))
    nodes.forEach(function (el) {
      var to = parseInt(el.getAttribute('data-count'), 10)
      if (isNaN(to)) return
      if (reduceMotion) { el.textContent = String(to); return }
      el.textContent = '0'
      onEnter(el, function (t) { countUp(t, to) })
    })
  }

  function countUp (el, to) {
    var dur = 1100
    var t0 = 0
    function step (now) {
      if (!t0) t0 = now
      var p = Math.min((now - t0) / dur, 1)
      var e = 1 - Math.pow(1 - p, 3)
      el.textContent = String(Math.round(to * e))
      if (p < 1) window.requestAnimationFrame(step)
    }
    window.requestAnimationFrame(step)
  }

  /* ---------- 5. 环形图 / 条形图生长 ---------- */
  var RING = 477.5   /* 2πr，r=76 */

  function initCharts () {
    var segs = [].slice.call(document.querySelectorAll('.en-donut .seg'))
    var bars = [].slice.call(document.querySelectorAll('.en-bar-fill'))

    if (reduceMotion) return

    segs.forEach(function (s) {
      var full = s.getAttribute('stroke-dasharray')
      s.setAttribute('data-full', full)
      s.style.strokeDasharray = '0 ' + RING
      onEnter(s, function (t) { t.style.strokeDasharray = t.getAttribute('data-full') })
    })
    bars.forEach(function (b) {
      var w = b.style.width || '0%'
      b.setAttribute('data-w', w)
      b.style.width = '0'
      onEnter(b, function (t) { t.style.width = t.getAttribute('data-w') })
    })
  }

  /* ---------- 6. 路线连线生长 ---------- */
  function initPathLine () {
    var line = document.getElementById('enPathLine')
    var row = document.getElementById('enPath')
    if (!line || !row) return
    if (reduceMotion) { line.style.width = '78%'; return }
    onEnter(row, function () { line.style.width = '78%' })
  }

  /* ---------- 7. 滚动进度 + 光斑视差 ---------- */
  function initScrollFx () {
    var bar = document.getElementById('enProgress')
    var blobs = [].slice.call(document.querySelectorAll('.en-blob'))
    var ticking = false

    function sync () {
      var h = document.documentElement
      if (bar) {
        var p = h.scrollTop / ((h.scrollHeight - h.clientHeight) || 1) * 100
        bar.style.width = Math.max(0, Math.min(100, p)) + '%'
      }
      if (!reduceMotion && blobs.length) {
        var y = window.scrollY * 0.05
        if (blobs[0]) blobs[0].style.translate = '0 ' + y + 'px'
        if (blobs[1]) blobs[1].style.translate = '0 ' + (y * 0.6) + 'px'
      }
      ticking = false
    }

    window.addEventListener('scroll', function () {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(sync)
    }, { passive: true })
    sync()
  }

  /* ---------- 8. Hero 卡片 3D 倾斜 ---------- */
  function initTilt () {
    var host = document.getElementById('enHeroArt')
    var card = document.getElementById('enArtCard')
    if (!host || !card) return
    if (reduceMotion || !window.matchMedia('(hover: hover)').matches) return
    host.addEventListener('mousemove', function (e) {
      var r = host.getBoundingClientRect()
      var rx = ((e.clientY - r.top) / r.height - 0.5) * -8
      var ry = ((e.clientX - r.left) / r.width - 0.5) * 10
      card.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)'
    })
    host.addEventListener('mouseleave', function () { card.style.transform = '' })
  }

  /* ---------- 9. 打字机 ---------- */
  function initType () {
    var el = document.getElementById('enType')
    if (!el) return
    var words = [
      '词汇 · 听力 · 阅读 · 综合工具',
      '官方来源 · 每条带出处',
      '全矢量呈现 · 零外部依赖',
      '从入门到进阶，一条路线'
    ]
    if (reduceMotion) { el.textContent = words[0]; return }
    var wi = 0, ci = 0, del = false
    function tick () {
      var w = words[wi]
      el.textContent = del ? w.slice(0, ci--) : w.slice(0, ++ci)
      if (!del && ci >= w.length) { del = true; window.setTimeout(tick, 1800); return }
      if (del && ci < 0) { del = false; wi = (wi + 1) % words.length; ci = 0; window.setTimeout(tick, 350); return }
      window.setTimeout(tick, del ? 45 : 80)
    }
    tick()
  }

  /* ---------- 10. 导航锚点高亮 ---------- */
  function initNav () {
    var links = [].slice.call(document.querySelectorAll('.en-nav-links a[href^="#"]'))
    if (!links.length) return
    var map = {}
    links.forEach(function (a) {
      var id = a.getAttribute('href').slice(1)
      var sec = id && document.getElementById(id)
      if (sec) map[id] = { link: a, sec: sec }
    })
    var keys = Object.keys(map)
    if (!keys.length) return

    function sync () {
      var y = window.scrollY + 100
      var active = null
      keys.forEach(function (k) { if (map[k].sec.offsetTop <= y) active = k })
      links.forEach(function (a) { a.classList.remove('is-active') })
      if (active) map[active].link.classList.add('is-active')
    }

    var ticking = false
    window.addEventListener('scroll', function () {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(function () { sync(); ticking = false })
    }, { passive: true })
    sync()

    links.forEach(function (a) {
      a.addEventListener('click', function (ev) {
        var id = a.getAttribute('href').slice(1)
        var sec = document.getElementById(id)
        if (!sec) return
        ev.preventDefault()
        var top = sec.getBoundingClientRect().top + window.scrollY - 74
        try { window.scrollTo({ top: top, behavior: 'smooth' }) } catch (e) { window.scrollTo(0, top) }
        if (history.replaceState) history.replaceState(null, '', '#' + id)
      })
    })
  }

  /* ---------- 11. 资源库 ---------- */
  var CAT_COLOR = {
    '词汇': ['#4F8CFF', '#38B6FF'],
    '听力': ['#8B5CF6', '#EC4899'],
    '阅读': ['#10B981', '#0EA5E9'],
    '综合工具': ['#FF7A59', '#F59E0B']
  }
  var IC = {
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    chart: '<path d="M3 3v18h18M7 16l4-5 3 3 5-7"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    tree: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 7v4M12 11 5 17M12 11l7 6"/>',
    net: '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="M7.5 7.5 11 16M16.5 7.5 13 16M8 6h8"/>',
    head: '<path d="M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    cap: '<path d="M22 10 12 5 2 10l10 5 10-5zM6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>',
    api: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 4l-4 16"/>',
    tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3-3a6 6 0 0 1-7.6 7.6l-6.3 6.3a2 2 0 0 1-2.8-2.8l6.3-6.3A6 6 0 0 1 16.1 3z"/>'
  }
  var LIC_LABEL = { ok: '可自由使用', limit: '使用有限制', warn: '待核验' }

  /* 完整许可原文太长了（「仓库未明确声明；数据源自 Google 万亿词语料（待核验）」这种），
     直接塞进底部徽章会把卡片撑成两行、整排高度全乱。
     规则：剥掉开头的修饰词 → 取到第一个括号/分号为止 → 还太长就用等级标签；
     完整原文始终留在 title 里，不丢事实。 */
  function shortLic (r) {
    var raw = String(r.license || '')
    var head = raw
      .replace(/^(文本|代码|词表数据|词表|数据)\s*/g, '')
      .split(/[（(；;、]/)[0]
      .trim()
    if (head && head.length <= 20) return head
    return LIC_LABEL[r.licClass] || '待核验'
  }

  var DATA = null
  /* 主线板块页（vocab / listening / reading）在 body 上写 data-track-page="词汇"，
     首页没有这个属性 → 走原来的「分类 tab + 全量图表」分支。
     卡片渲染只写这一份，两个入口共用，避免两套卡片样式慢慢走偏。 */
  var TRACK = body.getAttribute('data-track-page') || ''

  function esc (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }

  function grab (obj, key, dflt) {
    return (obj && obj[key] !== undefined && obj[key] !== null) ? obj[key] : dflt
  }

  /* 链接状态点：live 绿 / unknown 灰 / dead 红。
     必须在卡片上看得见 —— 「链接状态」如果只写在数据文件里没人能看见，
     等于没标。未验上的写清楚原因，不冒充「正常」。 */
  var LNK_TIP = {
    live: function (r) { return '链接实测可打开' + (r.linkHttp ? '（HTTP ' + r.linkHttp + '）' : '') + '｜核验 ' + (r.linkCheckedAt || '') },
    unknown: function (r) { return '未验上：' + (r.linkCheckedVia || '本机链路受限') + '｜不代表失效' },
    dead: function (r) { return '确定失效：' + (r.linkCheckedVia || 'HTTP 4xx') + '｜回原站或换源' }
  }

  function resourceCard (r) {
    var c = CAT_COLOR[r.category] || ['#4F8CFF', '#8B5CF6']
    var licCls = r.licClass || 'ok'
    var ico = IC[r.icon] || IC.tool
    var vdate = String(r.verifiedAt || '').slice(5)      /* 2026-12-12 → 12-12 */
    var st = r.linkStatus === 'dead' || r.linkStatus === 'unknown' ? r.linkStatus : 'live'
    var stTip = (LNK_TIP[st] || LNK_TIP.live)(r)
    return '<article class="en-res" title="采集与核验：' + esc(r.verifiedAt) + '｜' + esc(LIC_LABEL[licCls] || '') + '｜' + esc(r.usage || '仅元数据 + 官方外链') + '">' +
      '<span class="en-res-cat" style="background:linear-gradient(135deg,' + c[0] + ',' + c[1] + ')">' + esc(r.category) + '</span>' +
      '<div class="en-res-ic" style="background:linear-gradient(135deg,' + c[0] + ',' + c[1] + ')">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true">' + ico + '</svg></div>' +
      '<h3>' + esc(r.name) + '</h3>' +
      '<div class="en-pub">' + esc(r.publisher) + ' · 核验 ' + esc(vdate) + '</div>' +
      '<div class="en-desc">' + esc(r.conclusion) + '</div>' +
      '<div class="en-res-foot">' +
        '<span class="en-lic ' + licCls + '" title="' + esc(LIC_LABEL[licCls] || '') + '｜完整许可：' + esc(r.license) + '">' +
          esc(shortLic(r)) + '</span>' +
        '<span class="en-scale" title="' + esc(r.scale) + '">' + esc(r.scale) + '</span>' +
        '<span class="en-lnk ' + st + '" data-lnk="' + st + '" title="' + esc(stTip) + '"></span>' +
        (r.canonical
          ? '<a class="en-res-link" href="' + esc(r.canonical) + '" target="_blank" rel="noopener noreferrer">官方页 ↗</a>'
          : '<span class="en-res-link">无 canonical</span>') +
      '</div>' +
    '</article>'
  }

  function renderResources (cat) {
    var grid = document.getElementById('enResGrid')
    if (!grid || !DATA) return
    var list = DATA.resources.filter(function (r) { return cat === 'all' || r.category === cat })
    grid.innerHTML = list.map(resourceCard).join('')

    var cards = [].slice.call(grid.querySelectorAll('.en-res'))
    var hoverable = window.matchMedia && window.matchMedia('(hover: hover)').matches
    cards.forEach(function (el, i) {
      if (reduceMotion) return
      el.style.opacity = '0'
      el.style.transform = 'translateY(14px)'
      window.setTimeout(function () {
        el.style.transition = 'opacity .45s cubic-bezier(.22,1,.36,1),transform .45s cubic-bezier(.22,1,.36,1)'
        el.style.opacity = '1'
        el.style.transform = 'none'
      }, Math.min(i, 11) * 35)
      if (!hoverable) return
      el.addEventListener('mousemove', function (e) {
        var b = el.getBoundingClientRect()
        var rx = ((e.clientY - b.top) / b.height - 0.5) * -6
        var ry = ((e.clientX - b.left) / b.width - 0.5) * 8
        el.style.transform = 'perspective(600px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-5px)'
      })
      el.addEventListener('mouseleave', function () { el.style.transform = '' })
    })
  }

  function buildTabs (counts, order) {
    var tabs = document.getElementById('enTabs')
    if (!tabs) return
    var html = '<button class="en-tab is-on" type="button" role="tab" aria-selected="true" data-cat="all">全部 · ' + counts.total + '</button>'
    order.forEach(function (cat) {
      var n = counts.byCategory[cat] || 0
      if (!n) return
      html += '<button class="en-tab" type="button" role="tab" aria-selected="false" data-cat="' + esc(cat) + '">' +
        esc(cat) + ' · ' + n + '</button>'
    })
    tabs.innerHTML = html
    tabs.addEventListener('click', function (e) {
      /* 不用 e.target.closest：老浏览器没有 closest，这里手动向上找 */
      var btn = e.target
      while (btn && btn !== tabs && !(btn.classList && btn.classList.contains('en-tab'))) btn = btn.parentNode
      if (!btn || btn === tabs) return
      [].forEach.call(tabs.querySelectorAll('.en-tab'), function (x) {
        x.classList.remove('is-on')
        x.setAttribute('aria-selected', 'false')
      })
      btn.classList.add('is-on')
      btn.setAttribute('aria-selected', 'true')
      renderResources(btn.getAttribute('data-cat'))
    })
  }

  /* 让图表/数字/主线卡的数量与真实数据严格一致：页面声称多少就渲染多少 */
  function syncNumbers (counts) {
    var total = counts.total

    /* 统计条 + 环图中心 */
    ;[].forEach.call(document.querySelectorAll('[data-count]'), function (el) {
      el.setAttribute('data-count', String(total))
      /* 已经在 .en-rise / .en-dist 里的交给数字滚动处理，这里只改静态文本（老浏览器无 closest 就按静态处理） */
      var shown = el.closest ? (el.closest('.en-rise') || el.closest('.en-dist')) : null
      if (!shown) el.textContent = String(total)
    })

    /* 主线卡条目数 */
    ;[].forEach.call(document.querySelectorAll('.en-track'), function (card) {
      var cat = card.getAttribute('data-track')
      var n = counts.byCategory[cat] || 0
      var b = card.querySelector('[data-track-count]')
      if (b) b.textContent = n + ' 条'
    })

    /* 环形图与条形图 */
    var segs = [].slice.call(document.querySelectorAll('.en-donut .seg'))
    var offset = 0
    segs.forEach(function (s) {
      var n = counts.byCategory[s.getAttribute('data-cat')] || 0
      var len = total ? (n / total) * RING : 0
      var dash = len.toFixed(1) + ' ' + RING
      s.setAttribute('stroke-dasharray', dash)
      s.setAttribute('data-full', dash)
      if (offset) s.setAttribute('stroke-dashoffset', (-offset).toFixed(1))
      offset += len
    })

    var bars = [].slice.call(document.querySelectorAll('.en-bars .en-bar-row'))
    var max = 0
    Object.keys(counts.byCategory).forEach(function (k) {
      if (counts.byCategory[k] > max) max = counts.byCategory[k]
    })
    bars.forEach(function (row) {
      var cat = row.getAttribute('data-cat')
      var n = counts.byCategory[cat] || 0
      var pct = max ? Math.round(n / max * 100) : 0
      var vals = row.querySelectorAll('.lbl span')
      if (vals.length > 1) vals[1].textContent = String(n)
      var fill = row.querySelector('.en-bar-fill')
      if (fill) {
        fill.style.width = pct + '%'
        fill.setAttribute('data-w', pct + '%')
      }
    })

    /* 图例 */
    var legend = document.getElementById('enLegend')
    if (legend) {
      var order = ['词汇', '听力', '阅读', '综合工具']
      legend.innerHTML = order.map(function (cat) {
        var c = CAT_COLOR[cat] || ['#4F8CFF', '#8B5CF6']
        return '<div class="en-legend"><i style="background:' + c[0] + '"></i>' + esc(cat) +
          '<b>' + (counts.byCategory[cat] || 0) + '</b></div>'
      }).join('')
    }

    /* 资源库脚注：带上真实条数与核验日 */
    var note = document.getElementById('enLibNote')
    if (note && DATA.meta) {
      note.innerHTML = '<b>共 ' + total + ' 条 · 核验时间 ' + esc(DATA.meta.verifiedAt) +
        '</b> · 许可不明者已标注「待核验」且只做外链 · 点击卡片右下角前往官方页'
    }
  }

  /* ---------- 主线板块页数字同步（610） ----------
   * 规矩同首页：页面声称多少就渲染多少。HTML 里写的是当天真实值，
   * JS 拿到台账后再校一次 —— 不一致时以台账为准，并在控制台留一句，
   * 这样「页面写 10 条、实际只有 8 条」这种漂移会当场暴露，而不是被肉眼放过。 */
  function syncTrackPage (json, counts) {
    var list = json.resources.filter(function (r) { return r.category === TRACK })
    var real = list.length

    var meta = document.querySelector('meta[name="en-track-count"]')
    var claimed = meta ? parseInt(meta.getAttribute('content'), 10) : NaN
    if (!isNaN(claimed) && claimed !== real) {
      try { console.warn('[en] 页面声称 ' + claimed + ' 条，台账实际 ' + real + ' 条，已按台账渲染') } catch (e) {}
      if (meta) meta.setAttribute('content', String(real))
    }

    var put = function (sel, v) {
      ;[].forEach.call(document.querySelectorAll(sel), function (el) { el.textContent = String(v) })
    }
    put('[data-track-total]', real)

    var lic = { ok: 0, limit: 0, warn: 0 }
    var lnk = { live: 0, unknown: 0, dead: 0 }
    list.forEach(function (r) {
      var k = lic[r.licClass] === undefined ? 'ok' : r.licClass
      lic[k]++
      var s = lnk[r.linkStatus] === undefined ? 'live' : r.linkStatus
      lnk[s]++
    })
    put('[data-lic-ok]', lic.ok)
    put('[data-lic-limit]', lic.limit)
    put('[data-lic-warn]', lic.warn)

    renderResources(TRACK)

    var note = document.getElementById('enLibNote')
    if (note && DATA.meta) {
      var tail = '链接实测：可打开 ' + lnk.live + ' · 未验上 ' + lnk.unknown + ' · 失效 ' + lnk.dead
      note.innerHTML = '<b>共 ' + real + ' 条 · 核验时间 ' + esc(DATA.meta.verifiedAt) + '</b> · ' + esc(tail) +
        ' · 许可不明者只做外链 · 点击卡片右下角前往官方页'
    }
  }

  function initLibrary () {
    var grid = document.getElementById('enResGrid')
    var state = document.getElementById('enResState')
    if (!grid) return

    if (!window.fetch) {
      if (state) state.textContent = '当前浏览器不支持读取本地数据，无法展示资源卡片。'
      return
    }

    /* 8s 没有响应就判失败：不能让「正在读取…」永远挂着 */
    var guard = new window.Promise(function (_, reject) {
      window.setTimeout(function () { reject(new Error('读取超时 8s')) }, 8000)
    })

    var task = window.fetch('data/resources.json', { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.json()
      })

    window.Promise.race([task, guard])
      .then(function (json) {
        if (!json || !json.resources || !json.resources.length) throw new Error('数据为空')
        DATA = json
        var counts = {
          total: json.counts.total || json.resources.length,
          byCategory: json.counts.byCategory || {}
        }

        /* 主线板块页：只渲染本分类，不做分类 tab，不画环形图/条形图 */
        if (TRACK) {
          syncTrackPage(json, counts)
          return
        }

        var order = ['词汇', '听力', '阅读', '综合工具']

        buildTabs(counts, order)
        renderResources('all')
        syncNumbers(counts)

        /* 先把真实值写进 DOM，再归零挂观察器开始生长 —— 顺序反了会先显示错的数 */
        initCounters()
        initCharts()
      })
      .catch(function (err) {
        /* 不许编数据兜底：说清楚发生了什么，并指出数据文件在哪 */
        var msg = '资源台账读取失败（' + (err && err.message ? err.message : '未知错误') +
          '）。数据文件：english/data/resources.json。刷新可重试；若持续失败，说明该文件未随页面部署。'
        grid.innerHTML = '<div class="en-lib-state">' + esc(msg) + '</div>'
      })
  }

  /* ---------- 启动 ---------- */
  function boot () {
    /* 就绪信号：告诉首帧脚本里的看门狗别再摘 .js（否则入场动画会被强行关掉） */
    window.__enJsOk = true
    initTheme()
    initType()
    initRise()
    initPathLine()
    initScrollFx()
    initTilt()
    initNav()
    /* 数字滚动与图表生长交给 initLibrary：数据到位后才知道真实条数。
       fetch 失败时 HTML 里本来就是正确的静态值/完整图形，不归零就一直是好的。 */
    initLibrary()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot)
  } else {
    boot()
  }
})()

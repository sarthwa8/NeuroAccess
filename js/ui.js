// ══════════════════════════════════════════════
// ui.js — NeuroAccess UI Controller
// Panel updates, step animations, result rendering
// ══════════════════════════════════════════════

window.NeuroAccess = window.NeuroAccess || {}

// ──────────────────────────────────────────────
// Splash screen
// ──────────────────────────────────────────────
const UI = {

  splash: {
    fill: document.getElementById('splashFill'),
    step: document.getElementById('splashStep'),

    setProgress(pct, msg) {
      this.fill.style.width = pct + '%'
      if (msg) this.step.textContent = msg
    },

    hide() {
      const el = document.getElementById('splash')
      el.classList.add('fade-out')
      setTimeout(() => {
        el.classList.add('hidden')
        document.getElementById('app').classList.remove('hidden')
      }, 500)
    }
  },

  // ──────────────────────────────────────────
  // Pipeline steps
  // ──────────────────────────────────────────
  pipeline: {
    reset() {
      for (let i = 0; i < 5; i++) {
        const el = document.getElementById(`ps-${i}`)
        el.classList.remove('active', 'done')
        const icon = el.querySelector('.ps-icon')
        icon.innerHTML = `<span class="ps-num">${i + 1}</span>`
        document.getElementById(`pt-${i}`).textContent = '—'
      }
    },

    setActive(i) {
      const el = document.getElementById(`ps-${i}`)
      el.classList.add('active')
      el.classList.remove('done')
      const icon = el.querySelector('.ps-icon')
      icon.innerHTML = `<svg class="spin" width="12" height="12" viewBox="0 0 12 12" fill="none">
        <circle cx="6" cy="6" r="4.5" stroke="rgba(37,232,232,0.2)" stroke-width="1.5"/>
        <path d="M6 1.5 A4.5 4.5 0 0 1 10.5 6" stroke="#25e8e8" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`
    },

    setDone(i, timeStr) {
      const el = document.getElementById(`ps-${i}`)
      el.classList.remove('active')
      el.classList.add('done')
      const icon = el.querySelector('.ps-icon')
      icon.innerHTML = `<svg width="10" height="10" viewBox="0 0 10 10" fill="none">
        <path d="M2 5 L4.5 7.5 L8.5 3" stroke="#3ddc6e" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`
      document.getElementById(`pt-${i}`).textContent = timeStr
    }
  },

  // ──────────────────────────────────────────
  // Run button state
  // ──────────────────────────────────────────
  runBtn: {
    setRunning() {
      const btn = document.getElementById('runBtn')
      btn.disabled = true
      btn.innerHTML = `<svg class="spin" width="14" height="14" viewBox="0 0 14 14" fill="none">
        <circle cx="7" cy="7" r="5.5" stroke="rgba(255,255,255,0.15)" stroke-width="1.5"/>
        <path d="M7 1.5 A5.5 5.5 0 0 1 12.5 7" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
      </svg> Analyzing...`
    },

    setReady() {
      const btn = document.getElementById('runBtn')
      btn.disabled = false
      btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 14 14"><polygon points="3,1 13,7 3,13" fill="white"/></svg> Run NeuroAccess Analysis`
    }
  },

  // ──────────────────────────────────────────
  // Triage card
  // ──────────────────────────────────────────
  triage: {
    render(result) {
      const card = document.getElementById('triageCard')
      const loading = document.getElementById('tc-loading')
      const res = document.getElementById('tc-result')

      // Remove old level classes
      card.classList.remove('urgent', 'routine', 'monitor')
      card.classList.add(result.level)

      // Show result, hide loading
      loading.classList.add('hidden')
      res.classList.remove('hidden')

      // Add top bar if not present
      if (!card.querySelector('.tc-top-bar')) {
        const bar = document.createElement('div')
        bar.className = 'tc-top-bar'
        card.insertBefore(bar, card.firstChild)
      }

      document.getElementById('tc-eyebrow').textContent = `TRIAGE OUTPUT · ${result.level.toUpperCase()}`
      document.getElementById('tc-verdict').textContent  = result.verdict
      document.getElementById('tc-message').textContent  = result.message

      const confPct = Math.round(result.confidence * 100)
      document.getElementById('tc-conf-val').textContent = confPct + '%'

      // Animate confidence bar
      setTimeout(() => {
        document.getElementById('tc-conf-fill').style.width = confPct + '%'
      }, 100)

      card.classList.add('fade-in-up')
    }
  },

  // ──────────────────────────────────────────
  // Survival bars
  // ──────────────────────────────────────────
  survival: {
    render(sv) {
      const sp = Math.round(sv.short * 100)
      const mp = Math.round(sv.mid   * 100)
      const lp = Math.round(sv.long  * 100)

      setTimeout(() => {
        document.getElementById('svf-short').style.width = sp + '%'
        document.getElementById('svf-mid').style.width   = mp + '%'
        document.getElementById('svf-long').style.width  = lp + '%'
      }, 200)

      document.getElementById('svp-short').textContent = sp + '%'
      document.getElementById('svp-mid').textContent   = mp + '%'
      document.getElementById('svp-long').textContent  = lp + '%'

      // Mark predicted class
      const tagIds = ['svt-short', 'svt-mid', 'svt-long']
      tagIds.forEach(id => document.getElementById(id).textContent = '')
      document.getElementById(tagIds[sv.predicted]).textContent = 'PREDICTED'
    }
  },

  // ──────────────────────────────────────────
  // Dice metrics
  // ──────────────────────────────────────────
  dice: {
    render(dice) {
      const vals = { wt: dice.wt, tc: dice.tc, et: dice.et }
      for (const [region, val] of Object.entries(vals)) {
        const formatted = val.toFixed(3)
        document.getElementById(`dv-${region}`).textContent = formatted
        setTimeout(() => {
          document.getElementById(`df-${region}`).style.width = (val * 100) + '%'
        }, 300)
      }

      // HD95 from paper (validated results)
      document.getElementById('hd-wt').textContent = '5.70 mm'
      document.getElementById('hd-tc').textContent = '4.99 mm'
      document.getElementById('hd-et').textContent = '4.81 mm'
    }
  },

  // ──────────────────────────────────────────
  // Radiomics feature list
  // ──────────────────────────────────────────
  features: {
    render(topFeatures) {
      const container = document.getElementById('featureList')
      container.innerHTML = ''

      topFeatures.forEach(({ name, correlation }, idx) => {
        const importance = Math.abs(correlation)
        const isPos = correlation > 0
        const row = document.createElement('div')
        row.className = 'feat-row fade-in-up'
        row.style.animationDelay = (idx * 60) + 'ms'
        row.innerHTML = `
          <div class="feat-name" title="${name}">${name.replace(/_/g, ' ')}</div>
          <div class="feat-bar">
            <div class="feat-fill" style="width:0%" data-width="${Math.round(importance * 100)}%"></div>
          </div>
          <div class="feat-corr ${isPos ? 'pos' : 'neg'}">${isPos ? '+' : ''}${correlation.toFixed(2)}</div>
        `
        container.appendChild(row)
      })

      // Animate bars after render
      setTimeout(() => {
        container.querySelectorAll('.feat-fill').forEach(bar => {
          bar.style.width = bar.dataset.width
        })
      }, 150)
    }
  },

  // ──────────────────────────────────────────
  // AMD pipeline timings
  // ──────────────────────────────────────────
  amd: {
    render(timings) {
      document.getElementById('amt-0').textContent = timings.preprocess.toFixed(2) + 's'
      document.getElementById('amt-1').textContent = timings.segmentation.toFixed(2) + 's'
      document.getElementById('amt-2').textContent = timings.radiomics.toFixed(2) + 's'
      document.getElementById('amt-3').textContent = timings.survival.toFixed(2) + 's'
    }
  },

  // ──────────────────────────────────────────
  // Info bar (bottom of viewer)
  // ──────────────────────────────────────────
  infoBar: {
    setVoxel(val)  { document.getElementById('ib-voxel').textContent = val !== undefined ? val.toFixed(0) : '—' },
    setPos(x, y, z){ document.getElementById('ib-pos').textContent = x !== undefined ? `${Math.round(x)}, ${Math.round(y)}, ${Math.round(z)}` : '—' },
    setSlice(s)    { document.getElementById('ib-slice').textContent = s !== undefined ? String(s) : '—' }
  },

  // ──────────────────────────────────────────
  // Modality selector highlight
  // ──────────────────────────────────────────
  modalities: {
    setActive(name) {
      document.querySelectorAll('.mod').forEach(m => m.classList.remove('active'))
      const el = document.getElementById(`mod-${name}`)
      if (el) el.classList.add('active')
    }
  },

  // ──────────────────────────────────────────
  // Full results render
  // ──────────────────────────────────────────
  renderResults(result) {
    this.triage.render(result.triage)
    this.survival.render(result.survival)
    this.dice.render(result.dice)
    this.features.render(result.topFeatures)
    this.amd.render(result.timings)
  }
}

window.NeuroAccess.UI = UI

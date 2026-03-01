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

      // Scroll right panel to top so triage is always the first thing visible
      const panel = document.getElementById('panelRight')
      if (panel) panel.scrollTop = 0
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
  // Info bar (bottom of viewer)
  // ──────────────────────────────────────────
  infoBar: {
    setVoxel(val)  { document.getElementById('ib-voxel').textContent = (typeof val === 'number' && isFinite(val)) ? val.toFixed(0) : '—' },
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
  // Patient record — actual survival outcome
  // Shown when patient ID matches BraTS database
  // ──────────────────────────────────────────
  groundTruth: {
    render(patientData, predictedIdx) {
      const row     = document.getElementById('svActual')
      const content = document.getElementById('svActualContent')
      if (!row || !content) return

      if (!patientData) {
        row.classList.add('hidden')
        return
      }

      const days = patientData.days
      const cls  = days <= 300 ? { idx: 0, label: 'SHORT', color: 'var(--red)' }
                 : days <= 450 ? { idx: 1, label: 'MID',   color: 'var(--yel)' }
                 :               { idx: 2, label: 'LONG',  color: 'var(--grn)' }

      const match = cls.idx === predictedIdx

      content.innerHTML =
        `<span class="sv-gt-class" style="color:${cls.color}">${cls.label}</span>` +
        `<span class="sv-gt-days">${days} days</span>` +
        `<span class="sv-gt-match ${match ? 'sv-gt-match--ok' : 'sv-gt-match--no'}">` +
          (match ? 'Consistent with prediction' : 'Differs from prediction') +
        `</span>`

      row.classList.remove('hidden')
    }
  },

  // ──────────────────────────────────────────
  // Full results render
  // ──────────────────────────────────────────
  renderResults(result) {
    this.triage.render(result.triage)
    this.survival.render(result.survival)
    this.dice.render(result.dice)
  }
}

window.NeuroAccess.UI = UI

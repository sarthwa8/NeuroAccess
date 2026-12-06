// ══════════════════════════════════════════════
// ui.js — NeuroAccess presentation layer
// Pure DOM rendering helpers. No app state lives here.
// ══════════════════════════════════════════════

window.NeuroAccess = window.NeuroAccess || {}

const $ = (id) => document.getElementById(id)

const UI = {

  // ── Splash ───────────────────────────────────
  splash: {
    setProgress(pct, msg) {
      $('splashFill').style.width = pct + '%'
      if (msg) $('splashStep').textContent = msg
    },
    hide() {
      const el = $('splash')
      $('app').classList.remove('hidden')
      el.classList.add('fade-out')
      setTimeout(() => el.classList.add('hidden'), 400)
    },
  },

  // ── Toasts (replace blocking alert()) ────────
  toast(msg, kind = 'info', ms = 4200) {
    const el = document.createElement('div')
    el.className = `toast ${kind}`
    el.setAttribute('role', kind === 'error' ? 'alert' : 'status')
    el.innerHTML = '<i></i><span></span>'
    el.lastChild.textContent = msg
    $('toasts').appendChild(el)
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s' }, ms)
    setTimeout(() => el.remove(), ms + 300)
  },

  // ── Workflow stepper ─────────────────────────
  // stage: 'load' | 'review' | 'analyze' | 'triage' | 'complete'
  stepper: {
    order: ['load', 'review', 'analyze', 'triage'],
    set(stage) {
      const idx = stage === 'complete' ? this.order.length : this.order.indexOf(stage)
      document.querySelectorAll('#stepper .step').forEach((el, i) => {
        el.classList.toggle('is-done', i < idx)
        el.classList.toggle('is-current', i === idx)
        if (i === idx) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current')
      })
    },
  },

  // ── Viewer overlays ──────────────────────────
  busy: {
    show(msg = 'Loading…', pct = 0) {
      $('busy').classList.remove('hidden')
      this.update(msg, pct)
    },
    update(msg, pct) {
      $('busyMsg').textContent = msg
      $('busyFill').style.width = pct + '%'
    },
    hide() { $('busy').classList.add('hidden') },
  },

  // ── Pipeline ─────────────────────────────────
  pipeline: {
    _t: 0,
    reset() {
      for (let i = 0; i < 5; i++) {
        const el = $(`ps-${i}`)
        el.classList.remove('is-active', 'is-done')
        el.querySelector('.ic').textContent = String(i + 1)
        $(`pt-${i}`).textContent = ''
      }
      $('pipeTotal').textContent = ''
    },
    open(on) { $('pipeline').open = on },
    setActive(i) {
      const el = $(`ps-${i}`)
      el.classList.add('is-active')
      el.querySelector('.ic').innerHTML =
        '<svg class="spin" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9"/></svg>'
      this._t = performance.now()
    },
    setDone(i) {
      const el = $(`ps-${i}`)
      el.classList.remove('is-active')
      el.classList.add('is-done')
      el.querySelector('.ic').innerHTML =
        '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
      $(`pt-${i}`).textContent = ((performance.now() - this._t) / 1000).toFixed(2) + 's'
    },
    setTotal(sec) { $('pipeTotal').textContent = `Done in ${sec.toFixed(1)}s` },
  },

  // ── Run button ───────────────────────────────
  run: {
    set(state, hint) {
      const btn = $('runBtn'), lab = $('runLabel')
      const icon = btn.querySelector('svg')
      btn.disabled = state === 'disabled' || state === 'running'
      icon.outerHTML = state === 'running'
        ? '<svg class="spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9"/></svg>'
        : '<svg width="14" height="14"><use href="#i-play"/></svg>'
      lab.textContent = state === 'running' ? 'Analyzing…' : state === 'rerun' ? 'Re-run analysis' : 'Run analysis'
      btn.classList.toggle('btn-primary', state !== 'rerun')
      const h = $('runHint')
      h.textContent = hint || ''
      h.classList.toggle('is-warn', state === 'blocked')
    },
  },

  // ── Results ──────────────────────────────────
  results: {
    hide() {
      $('results').classList.add('hidden')
      $('resultsEmpty').classList.remove('hidden')
      $('confFill').style.width = '0'
      for (let i = 0; i < 3; i++) $(`svf-${i}`).style.width = '0'
    },

    show(result, patient) {
      $('resultsEmpty').classList.add('hidden')
      const root = $('results')
      root.classList.remove('hidden')
      root.querySelectorAll('.section').forEach((s, i) => {
        s.classList.remove('reveal'); void s.offsetWidth
        s.style.animationDelay = (i * 70) + 'ms'; s.classList.add('reveal')
      })

      this.triage(result.triage)
      this.survival(result.survival)
      this.record(patient, result)
      this.metrics(result.dice)
      document.querySelector('.panel-right').scrollTop = 0
    },

    triage(t) {
      const card = $('triageCard')
      card.className = `triage ${t.level}`
      card.querySelector('use').setAttribute('href', `#i-${t.level}`)
      $('triageLevel').textContent = { urgent: 'Urgent', routine: 'Routine', monitor: 'Monitor' }[t.level]
      $('triageVerdict').textContent = t.verdict
      $('triageMsg').textContent = t.message
      const pct = Math.round(t.confidence * 100)
      $('confVal').textContent = pct + '%'
      requestAnimationFrame(() => setTimeout(() => { $('confFill').style.width = pct + '%' }, 80))
    },

    survival(sv) {
      const vals = [sv.short, sv.mid, sv.long]
      vals.forEach((p, i) => {
        const pct = Math.round(p * 100)
        $(`svp-${i}`).textContent = pct + '%'
        const row = document.querySelector(`.sv-row[data-i="${i}"]`)
        row.classList.toggle('is-pred', i === sv.predicted)
        row.querySelector('.sv-tag').textContent = i === sv.predicted ? 'PREDICTED' : ''
        requestAnimationFrame(() => setTimeout(() => { $(`svf-${i}`).style.width = Math.max(pct, 2) + '%' }, 120))
      })
    },

    // Dataset ground truth (when the case is a known BraTS training ID)
    record(patient, result) {
      const box = $('record'), body = $('recordBody')
      box.classList.remove('hidden')
      if (!patient) {
        body.innerHTML = '<span style="color:var(--text-3)">No dataset record for this ID. Age assumed to be 62 (cohort median).</span>'
        return
      }
      const cls = getSurvivalClass(patient.days)
      const match = cls.idx === result.survival.predicted
      body.innerHTML =
        `<span>Age <b class="num">${Math.round(patient.age)}</b></span>` +
        `<span>Recorded survival <b class="num">${patient.days} d</b> (${cls.label.toLowerCase()})</span>` +
        `<span class="match ${match ? 'ok' : 'no'}">${match ? 'Consistent with prediction' : 'Differs from prediction'}</span>`
    },

    metrics(d) {
      $('dv-wt').textContent = d.wt.toFixed(3)
      $('dv-tc').textContent = d.tc.toFixed(3)
      $('dv-et').textContent = d.et.toFixed(3)
    },
  },

  // ── Viewer readouts ──────────────────────────
  readout: {
    cursor(mm, value) {
      $('ib-pos').textContent = mm ? mm.slice(0, 3).map(n => Math.round(n)).join(', ') : '—'
      $('ib-voxel').textContent = (typeof value === 'number' && isFinite(value)) ? value.toFixed(0) : '—'
    },
  },

  fmtMl: (mm3) => (mm3 / 1000).toFixed(1) + ' mL',
}

window.NeuroAccess.UI = UI
window.$ = $

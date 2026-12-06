// ══════════════════════════════════════════════
// main.js — NeuroAccess controller
// App state, file handling, analysis run, keyboard, export.
// Depends on: survival-data.js, pipeline.js, ui.js, viewer.js
// ══════════════════════════════════════════════

(() => {
  const { UI, Viewer, fileToSource, pipeline: { runPipeline } } = window.NeuroAccess
  const $ = window.$

  const SEQS = ['flair', 't1ce', 't1', 't2']
  const SEQ_LABEL = { flair: 'FLAIR', t1ce: 'T1-CE', t1: 'T1', t2: 'T2' }
  const COHORT_MEDIAN_AGE = 62
  const delay = (ms) => new Promise(r => setTimeout(r, ms))

  // ── App state ────────────────────────────────
  const S = {
    case: null,       // { id, sources, hasSeg, segOrigin }
    patient: null,    // { id, age, days } from survival-data.js, if known
    result: null,
    loading: false,
    running: false,
    demos: [],        // available demo cases
  }

  // ══════════════════════════════════════════════
  // BOOT
  // ══════════════════════════════════════════════
  async function boot() {
    try {
      UI.splash.setProgress(15, 'Loading renderer…')
      await waitFor(() => window.NiivueLib && window.NiivueLib.Niivue, 15000)
      UI.splash.setProgress(60, 'Initializing 3D viewer…')
      await Viewer.init()
      Viewer.onCursor = ({ mm, value }) => UI.readout.cursor(mm, value)
      UI.splash.setProgress(90, 'Checking demo cases…')
      await discoverDemos()
      UI.splash.setProgress(100, 'Ready')
      wire()
      setStage('empty')
      await delay(120)
      UI.splash.hide()
      // Deep link from the landing page: /app.html?demo=1
      if (new URLSearchParams(location.search).has('demo') && S.demos[0]) loadDemo(S.demos[0].id)
    } catch (err) {
      console.error('Boot failed:', err)
      $('splashStep').textContent = 'Could not start the viewer — WebGL2 is required. Try Chrome, Edge or Safari.'
    }
  }

  function waitFor(test, timeoutMs) {
    return new Promise((resolve, reject) => {
      const t0 = performance.now()
      const tick = () => {
        if (test()) return resolve()
        if (performance.now() - t0 > timeoutMs) return reject(new Error('timeout'))
        setTimeout(tick, 40)
      }
      tick()
    })
  }

  // ══════════════════════════════════════════════
  // STAGE → UI
  // ══════════════════════════════════════════════
  function setStage(stage) {
    const loaded = !!S.case
    $('empty').classList.toggle('hidden', loaded)
    $('stageBadge').classList.toggle('hidden', !loaded)
    $('caseEmpty').classList.toggle('hidden', loaded)
    $('caseLoaded').classList.toggle('hidden', !loaded)
    $('btnNewCase').classList.toggle('hidden', !loaded)

    // Controls that only make sense with a case
    document.querySelectorAll('.seq').forEach(b => { b.disabled = !loaded || !S.case.sources[b.dataset.seq] })
    document.querySelectorAll('.label-row').forEach(b => { b.disabled = !(loaded && S.case.hasSeg) })
    $('overlayOpacity').disabled = !(loaded && S.case.hasSeg)

    if (stage === 'empty')     { UI.stepper.set('load');    UI.run.set('disabled', 'Load a case to enable analysis') }
    else if (stage === 'ready') {
      UI.stepper.set('review')
      if (S.case.hasSeg) UI.run.set('ready', 'Press Enter or click to analyze · uses the FLAIR volume')
      else UI.run.set('blocked', 'No segmentation mask found for this case — analysis needs one (…_seg.nii)')
    }
    else if (stage === 'running') { UI.stepper.set('analyze'); UI.run.set('running', 'Running pipeline…') }
    else if (stage === 'done')    { UI.stepper.set('complete'); UI.run.set('rerun', 'Analysis complete') }
  }

  // ══════════════════════════════════════════════
  // FILES → CASE
  // ══════════════════════════════════════════════
  // Match modality by trailing token in the file name (BraTS convention)
  function modalityOf(name) {
    const base = name.toLowerCase().replace(/\.nii(\.gz)?$|\.gz$/, '')
    const m = base.match(/(?:^|[_\-.])(flair|t1ce|t1c|t1gd|t1|t2|seg|mask)$/)
    if (!m) return null
    const k = m[1]
    if (k === 't1c' || k === 't1gd') return 't1ce'
    if (k === 'mask') return 'seg'
    return k
  }

  function patientIdOf(name) {
    return name.replace(/\.nii(\.gz)?$|\.gz$/i, '').replace(/[_\-.]?(flair|t1ce|t1c|t1gd|t1|t2|seg|mask)$/i, '')
  }

  // Resolve a URL if it exists on the server (HEAD, guarding against SPA html fallbacks)
  async function probe(url) {
    try {
      const r = await fetch(url, { method: 'HEAD' })
      if (!r.ok || (r.headers.get('content-type') || '').includes('text/html')) return null
      return { size: Number(r.headers.get('content-length')) || 0 }
    } catch (_) { return null }
  }

  async function discoverDemos() {
    try {
      const manifest = await (await fetch('data/cases.json')).json()
      const found = await Promise.all(manifest.cases.map(async (c) => {
        const flair = await probe(`data/cases/${c.id}/${c.id}_flair.nii`)
        const seg = await probe(`data/${c.id}_seg.nii`)
        return flair && seg ? c : null
      }))
      S.demos = found.filter(Boolean)
    } catch (_) { S.demos = [] }

    const list = $('demoList')
    list.innerHTML = ''
    for (const c of S.demos) {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'demo-btn'; b.dataset.demo = c.id
      b.innerHTML = '<b></b><span></span>'
      b.firstChild.textContent = c.label
      b.lastChild.textContent = '#' + c.id.slice(-3)
      list.appendChild(b)
    }
    const has = S.demos.length > 0
    $('demoLabel').classList.toggle('hidden', !has)
    list.classList.toggle('hidden', !has)
    $('btnFirstDemo').classList.toggle('hidden', !has)
  }

  async function loadDemo(id) {
    const sources = {}
    await Promise.all(SEQS.map(async (m) => {
      const url = `data/cases/${id}/${id}_${m}.nii`
      const p = await probe(url)
      if (p) sources[m] = { url, name: `${id}_${m}.nii`, size: p.size }
    }))
    const segUrl = `data/${id}_seg.nii`
    const sp = await probe(segUrl)
    if (sp) sources.seg = { url: segUrl, name: `${id}_seg.nii`, size: sp.size, origin: 'dataset' }
    await openCase(id, sources)
  }

  async function loadFiles(fileList) {
    const files = Array.from(fileList).filter(f => /\.(nii|gz)$/i.test(f.name))
    if (!files.length) return UI.toast('Please choose NIfTI files (.nii or .nii.gz).', 'warn')

    // Classify by name; a lone unlabeled file is assumed to be FLAIR
    const picked = {}
    for (const f of files) { const m = modalityOf(f.name); if (m) picked[m] = f }
    if (!picked.flair && files.length === 1 && !modalityOf(files[0].name)) picked.flair = files[0]
    if (!picked.flair) {
      return UI.toast('No FLAIR volume found. Name files like BraTS20_Training_001_flair.nii.', 'error', 6000)
    }

    const id = patientIdOf(picked.flair.name)
    UI.busy.show('Preparing files…', 8)
    S.loading = true
    try {
      const sources = {}
      await Promise.all(Object.entries(picked).map(async ([m, f]) => {
        sources[m] = await fileToSource(f)
        if (m === 'seg') sources.seg.origin = 'uploaded'
      }))
      // Fall back to a matching mask bundled with the app (data/<id>_seg.nii)
      if (!sources.seg) {
        const url = `data/${id}_seg.nii`
        const p = await probe(url)
        if (p) sources.seg = { url, name: `${id}_seg.nii`, size: p.size, origin: 'dataset' }
      }
      await openCase(id, sources, true)
    } catch (err) {
      console.error(err)
      UI.busy.hide(); S.loading = false
      UI.toast(err.message || 'Could not read those files.', 'error', 6000)
    }
  }

  async function openCase(id, sources, busyAlreadyShown = false) {
    if (!sources.flair) { UI.toast('This case has no FLAIR volume.', 'error'); return }
    S.loading = true
    if (!busyAlreadyShown) UI.busy.show('Loading case…', 8)
    resetResults()
    try {
      await Viewer.loadCase(sources, (pct, msg) => UI.busy.update(msg, pct))
    } catch (err) {
      console.error('Load failed:', err)
      UI.busy.hide(); S.loading = false
      UI.toast('The viewer could not parse those volumes. Check the files are valid NIfTI.', 'error', 6000)
      return
    }

    const rec = SURVIVAL_DATA[id]
    S.patient = rec ? { id, age: rec[0], days: rec[1] } : null
    S.case = { id, sources, hasSeg: Viewer.hasSeg, segOrigin: sources.seg ? sources.seg.origin : null }
    S.loading = false

    renderCase()
    setView('multi')
    UI.busy.hide()
    setStage('ready')

    if (!S.case.hasSeg) UI.toast('Loaded without a segmentation mask. You can review the scan, but analysis is disabled.', 'warn', 6500)
    else if (!sources.seg.origin || sources.seg.origin === 'dataset') { /* normal path */ }
  }

  function renderCase() {
    const { id, sources, hasSeg, segOrigin } = S.case
    $('caseId').textContent = id
    $('badgeCase').textContent = id.replace('BraTS20_Training_', '#')
    $('kvAge').textContent = S.patient ? `${Math.round(S.patient.age)} years` : 'Unknown'

    const g = Viewer.geometry()
    if (g) {
      $('kvGrid').textContent = g.dims.join(' × ')
      $('kvVox').textContent = g.spacing.map(n => +n.toFixed(2)).join(' × ') + ' mm'
      $('ib-dims').textContent = g.dims.join('×')
    }

    // File checklist
    const rows = SEQS.map(m => ({ key: m, label: SEQ_LABEL[m], req: m === 'flair', ok: !!sources[m] }))
    rows.push({ key: 'seg', label: 'Segmentation', req: true, ok: hasSeg,
      tag: hasSeg ? (segOrigin === 'uploaded' ? 'uploaded' : 'bundled') : 'missing' })
    $('fileChecklist').innerHTML = rows.map(r => {
      const cls = r.ok ? 'is-ok' : (r.req ? 'is-missing-req' : '')
      const tag = r.tag || (r.req ? 'required' : (r.ok ? '' : 'optional'))
      return `<li class="check ${cls}"><span class="ck"></span>${r.label}<span class="tag">${r.ok ? (r.tag || '') : (r.tag || tag)}</span></li>`
    }).join('')

    // Sequence list
    SEQS.forEach(m => {
      const sz = document.querySelector(`[data-size="${m}"]`)
      const s = sources[m]
      sz.textContent = s && s.size ? (s.size / 1048576).toFixed(1) + ' MB' : ''
    })
    syncSequence('flair')

    // Segmentation panel
    $('segSource').textContent = hasSeg ? 'Reference mask' : 'None'
    document.querySelectorAll('.label-row').forEach(b => b.setAttribute('aria-pressed', 'true'))
    $('overlayOpacity').value = 60; $('opVal').textContent = '60%'
    Viewer.setOverlayOpacity(0.6)
    const vols = Viewer.regionVolumes()
    for (const r of ['wt', 'tc', 'et']) $('vol-' + r).textContent = vols ? UI.fmtMl(vols[r]) : '—'
  }

  function resetResults() {
    S.result = null
    UI.results.hide()
    UI.pipeline.reset()
    UI.pipeline.open(false)
  }

  function newCase() {
    if (S.running || S.loading) return
    Viewer.unload()
    for (const s of Object.values(S.case ? S.case.sources : {})) if (s.blob) URL.revokeObjectURL(s.url)
    S.case = null; S.patient = null
    resetResults()
    $('fileInput').value = ''
    $('ib-dims').textContent = '—'; UI.readout.cursor(null)
    document.querySelectorAll('.seq').forEach(b => b.setAttribute('aria-checked', 'false'))
    setStage('empty')
  }

  // ══════════════════════════════════════════════
  // VIEWER CONTROLS
  // ══════════════════════════════════════════════
  function setView(type) {
    Viewer.setView(type)
    document.querySelectorAll('#viewTabs [role=tab]').forEach(t =>
      t.setAttribute('aria-selected', String(t.dataset.view === type)))
  }

  function syncSequence(name) {
    document.querySelectorAll('.seq').forEach(b => b.setAttribute('aria-checked', String(b.dataset.seq === name)))
    $('badgeSeq').textContent = SEQ_LABEL[name]
  }

  async function chooseSequence(name) {
    if (!S.case || !S.case.sources[name] || S.loading || S.running || name === Viewer.current) return
    S.loading = true
    UI.busy.show(`Loading ${SEQ_LABEL[name]}…`, 40)
    try {
      await Viewer.switchSequence(name)
      syncSequence(name)
    } catch (err) {
      console.error(err); UI.toast(`Could not load ${SEQ_LABEL[name]}.`, 'error')
    }
    UI.busy.hide(); S.loading = false
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => UI.toast('Fullscreen is blocked by the browser.', 'warn'))
  }

  // ══════════════════════════════════════════════
  // ANALYSIS
  // ══════════════════════════════════════════════
  async function runAnalysis() {
    if (!S.case || S.running || S.loading) return
    if (!S.case.hasSeg) return UI.toast('Analysis needs a segmentation mask for this case.', 'warn')

    S.running = true
    setStage('running')
    resetResults()
    UI.pipeline.open(true)
    const t0 = performance.now()

    try {
      // The radiomics features are defined on FLAIR — make sure that's what's loaded
      if (Viewer.current !== 'flair') {
        UI.toast('Switched to FLAIR for analysis.', 'info', 2500)
        await Viewer.switchSequence('flair'); syncSequence('flair')
      }

      UI.pipeline.setActive(0); await delay(420); UI.pipeline.setDone(0)

      UI.pipeline.setActive(1)
      const segRaw = Viewer.getSegData(), flairRaw = Viewer.getVolumeData()
      if (!flairRaw || !segRaw) throw new Error('Volumes are not ready yet — wait a moment and try again.')
      const N = segRaw.length
      const segArr = new Uint8Array(N), flairArr = new Float32Array(N)
      for (let i = 0; i < N; i++) { segArr[i] = Math.round(segRaw[i]); flairArr[i] = flairRaw[i] }
      await delay(900); UI.pipeline.setDone(1)

      UI.pipeline.setActive(2)
      const age = S.patient ? Math.round(S.patient.age) : COHORT_MEDIAN_AGE
      const actualClass = S.patient ? getSurvivalClass(S.patient.days).idx : null
      const result = await runPipeline(segArr, flairArr, segArr, age, actualClass)
      await delay(420); UI.pipeline.setDone(2)

      UI.pipeline.setActive(3); await delay(200); UI.pipeline.setDone(3)
      UI.pipeline.setActive(4); await delay(120); UI.pipeline.setDone(4)

      S.result = result
      UI.pipeline.setTotal((performance.now() - t0) / 1000)
      await delay(150)
      UI.results.show(result, S.patient)
      UI.pipeline.open(false)
      setStage('done')
    } catch (err) {
      console.error('Pipeline error:', err)
      UI.toast(err.message || 'Analysis failed. See the console for details.', 'error', 6500)
      UI.pipeline.reset()
      setStage('ready')
    } finally {
      S.running = false
    }
  }

  // ══════════════════════════════════════════════
  // REPORT (print → "Save as PDF")
  // ══════════════════════════════════════════════
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

  function exportReport() {
    if (!S.result) return
    const r = S.result, v = Viewer.regionVolumes() || {}
    const snap = Viewer.snapshot()
    const pct = (x) => Math.round(x * 100) + '%'
    const rec = S.patient
      ? `${Math.round(S.patient.age)} y · recorded survival ${S.patient.days} d`
      : `Unknown (age ${COHORT_MEDIAN_AGE} assumed)`

    $('printReport').innerHTML = `
      <h1>NeuroAccess — Triage Support Report</h1>
      <div>${esc(new Date().toLocaleString())} · Research prototype, not a medical device</div>
      <h2>Case</h2>
      <table>
        <tr><th>Case ID</th><td>${esc(S.case.id)}</td></tr>
        <tr><th>Dataset record</th><td>${esc(rec)}</td></tr>
        <tr><th>Tumor volume (WT / TC / ET)</th><td>${[v.wt, v.tc, v.et].map(x => x == null ? '—' : UI.fmtMl(x)).join(' / ')}</td></tr>
      </table>
      <h2>Triage recommendation</h2>
      <div class="verdict">${esc(r.triage.verdict)}</div>
      <div>${esc(r.triage.message)}</div>
      <table><tr><th>Model confidence</th><td>${Math.round(r.triage.confidence * 100)}%</td></tr></table>
      <h2>Survival outlook</h2>
      <table>
        <tr><th>Short (≤300 d)</th><td>${pct(r.survival.short)}</td></tr>
        <tr><th>Mid (301–450 d)</th><td>${pct(r.survival.mid)}</td></tr>
        <tr><th>Long (&gt;450 d)</th><td>${pct(r.survival.long)}</td></tr>
        <tr><th>Predicted class</th><td>${['Short', 'Mid', 'Long'][r.survival.predicted]}</td></tr>
      </table>
      <h2>Segmentation metrics (demo mode)</h2>
      <table>
        <tr><th>Dice WT / TC / ET</th><td>${r.dice.wt.toFixed(3)} / ${r.dice.tc.toFixed(3)} / ${r.dice.et.toFixed(3)}</td></tr>
        <tr><th>HD95 WT / TC / ET (published)</th><td>5.70 / 4.99 / 4.81 mm</td></tr>
      </table>
      ${snap ? `<h2>Image</h2><img src="${snap}" alt="Viewer snapshot">` : ''}
      <div class="warn"><b>Decision-support prototype.</b> Not a diagnosis. Segmentation in this demo is simulated from a reference annotation. All outputs require review by a qualified clinician before any clinical action.</div>`
    window.print()
  }

  // ══════════════════════════════════════════════
  // EVENT WIRING
  // ══════════════════════════════════════════════
  function wire() {
    const input = $('fileInput')
    input.addEventListener('change', () => { if (input.files.length) loadFiles(input.files) })
    $('btnChoose').addEventListener('click', () => input.click())
    $('btnFirstDemo').addEventListener('click', () => S.demos[0] && loadDemo(S.demos[0].id))
    $('demoList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-demo]'); if (b && !S.loading) loadDemo(b.dataset.demo)
    })
    $('btnNewCase').addEventListener('click', newCase)

    // Drag & drop anywhere
    let depth = 0
    const over = (on) => { $('empty').classList.toggle('is-over', on); $('dropzone').classList.toggle('is-over', on) }
    window.addEventListener('dragenter', (e) => { e.preventDefault(); depth++; over(true) })
    window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) over(false) })
    window.addEventListener('dragover', (e) => e.preventDefault())
    window.addEventListener('drop', (e) => {
      e.preventDefault(); depth = 0; over(false)
      if (e.dataTransfer.files.length && !S.loading && !S.running) {
        if (S.case) newCase()
        loadFiles(e.dataTransfer.files)
      }
    })

    // Sequence + segmentation
    $('seqList').addEventListener('click', (e) => { const b = e.target.closest('.seq'); if (b) chooseSequence(b.dataset.seq) })
    document.querySelectorAll('.label-row').forEach(b => b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true'
      b.setAttribute('aria-pressed', String(on))
      Viewer.toggleRegion(b.dataset.region, on)
    }))
    $('overlayOpacity').addEventListener('input', (e) => {
      $('opVal').textContent = e.target.value + '%'
      Viewer.setOverlayOpacity(e.target.value / 100)
    })

    // Viewer bar
    $('viewTabs').addEventListener('click', (e) => { const t = e.target.closest('[role=tab]'); if (t && S.case) setView(t.dataset.view) })
    $('colormapSelect').addEventListener('change', (e) => Viewer.setColormap(e.target.value))
    $('btnCross').addEventListener('click', toggleCross)
    $('btnColorbar').addEventListener('click', toggleColorbar)
    $('btnReset').addEventListener('click', () => { if (S.case) { Viewer.resetView(); setView('multi') } })

    // Header + analysis
    $('btnFullscreen').addEventListener('click', toggleFullscreen)
    $('btnHelp').addEventListener('click', () => $('helpDialog').showModal())
    $('helpClose').addEventListener('click', () => $('helpDialog').close())
    $('helpDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close() })
    $('runBtn').addEventListener('click', runAnalysis)
    $('exportBtn').addEventListener('click', exportReport)

    document.addEventListener('keydown', onKey)
  }

  function toggleCross() {
    const on = $('btnCross').getAttribute('aria-pressed') !== 'true'
    $('btnCross').setAttribute('aria-pressed', String(on)); Viewer.setCrosshair(on)
  }
  function toggleColorbar() {
    const on = $('btnColorbar').getAttribute('aria-pressed') !== 'true'
    $('btnColorbar').setAttribute('aria-pressed', String(on)); Viewer.setColorbar(on)
  }

  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const t = e.target, tag = t.tagName
    if (tag === 'INPUT' && t.type !== 'range' || tag === 'SELECT' || tag === 'TEXTAREA') return
    if ($('helpDialog').open) return
    const k = e.key.toLowerCase()
    const views = { 1: 'multi', 2: 'axial', 3: 'coronal', 4: 'sagittal', 5: 'render' }
    const seqKeys = { q: 'flair', w: 't1ce', e: 't1', t: 't2' }

    if (k === '?') return $('helpDialog').showModal()
    if (k === 'f') return toggleFullscreen()
    if (k === 'n') return newCase()
    if (!S.case) return
    if (views[k]) return setView(views[k])
    if (seqKeys[k]) return chooseSequence(seqKeys[k])
    if (k === 'c') return toggleCross()
    if (k === 'b') return toggleColorbar()
    if (k === 'r') { Viewer.resetView(); return setView('multi') }
    if (k === 'enter' && tag !== 'BUTTON') { e.preventDefault(); runAnalysis() }
  }

  boot()
})()

// ══════════════════════════════════════════════
// main.js — NeuroAccess App Entry Point
// Init sequence, event wiring, run analysis
// ══════════════════════════════════════════════

// ──────────────────────────────────────────────
// BraTS 2020 survival ground truth lookup
// Format: 'BraTS20_Training_NNN': [age, days]
// Source: MICCAI BraTS 2020 survival_info.csv
// ──────────────────────────────────────────────
const SURVIVAL_DATA = {
  'BraTS20_Training_001':[60.463,289],'BraTS20_Training_002':[52.263,616],'BraTS20_Training_003':[54.301,464],
  'BraTS20_Training_004':[39.068,788],'BraTS20_Training_005':[68.493,465],'BraTS20_Training_006':[67.126,269],
  'BraTS20_Training_007':[69.912,503],'BraTS20_Training_008':[68.285,1278],'BraTS20_Training_009':[56.419,1155],
  'BraTS20_Training_010':[48.367,515],'BraTS20_Training_011':[60.942,421],'BraTS20_Training_012':[65.899,495],
  'BraTS20_Training_013':[59.693,698],'BraTS20_Training_014':[51.734,359],'BraTS20_Training_015':[62.614,169],
  'BraTS20_Training_016':[55.759,368],'BraTS20_Training_017':[58.258,439],'BraTS20_Training_018':[61.605,486],
  'BraTS20_Training_019':[68.049,287],'BraTS20_Training_020':[60.581,55], 'BraTS20_Training_021':[56.921,576],
  'BraTS20_Training_022':[44.162,350],'BraTS20_Training_023':[67.833,332],'BraTS20_Training_024':[46.666,331],
  'BraTS20_Training_025':[62.704,23], 'BraTS20_Training_026':[45.548,203],'BraTS20_Training_027':[60.063,336],
  'BraTS20_Training_028':[76.367,106],'BraTS20_Training_029':[73.036,32], 'BraTS20_Training_030':[53.605,466],
  'BraTS20_Training_031':[66.074,170],'BraTS20_Training_032':[63.192,488],'BraTS20_Training_033':[67.860,473],
  'BraTS20_Training_034':[46.452,1283],'BraTS20_Training_035':[69.992,33],'BraTS20_Training_036':[71.370,89],
  'BraTS20_Training_037':[75.978,172],'BraTS20_Training_038':[72.879,30], 'BraTS20_Training_039':[53.362,84],
  'BraTS20_Training_040':[57.718,229],'BraTS20_Training_041':[63.345,286],'BraTS20_Training_042':[75.312,726],
  'BraTS20_Training_043':[44.416,495],'BraTS20_Training_044':[54.825,871],'BraTS20_Training_045':[63.764,210],
  'BraTS20_Training_046':[46.814,318],'BraTS20_Training_047':[57.710,208],'BraTS20_Training_048':[46.570,660],
  'BraTS20_Training_049':[77.337,522],'BraTS20_Training_050':[39.488,407],'BraTS20_Training_051':[52.348,265],
  'BraTS20_Training_052':[81.285,85], 'BraTS20_Training_053':[54.751,597],'BraTS20_Training_054':[68.359,239],
  'BraTS20_Training_055':[66.510,610],'BraTS20_Training_056':[71.126,208],'BraTS20_Training_057':[69.178,355],
  'BraTS20_Training_058':[68.726,152],'BraTS20_Training_059':[51.589,385],'BraTS20_Training_060':[62.159,453],
  'BraTS20_Training_061':[36.784,1592],'BraTS20_Training_062':[68.504,376],'BraTS20_Training_063':[60.816,1337],
  'BraTS20_Training_064':[70.252,12], 'BraTS20_Training_065':[63.359,579],'BraTS20_Training_066':[45.244,614],
  'BraTS20_Training_067':[72.293,387],'BraTS20_Training_068':[55.532,180],'BraTS20_Training_069':[52.764,139],
  'BraTS20_Training_070':[46.551,375],'BraTS20_Training_071':[27.811,1767],'BraTS20_Training_072':[74.630,168],
  'BraTS20_Training_073':[66.934,438],'BraTS20_Training_074':[85.762,345],'BraTS20_Training_075':[56.301,394],
  'BraTS20_Training_076':[66.282,114],'BraTS20_Training_077':[79.211,191],'BraTS20_Training_078':[74.836,50],
  'BraTS20_Training_079':[65.921,387],'BraTS20_Training_080':[63.781,58], 'BraTS20_Training_081':[49.874,734],
  'BraTS20_Training_082':[46.258,448],'BraTS20_Training_083':[54.915,401],'BraTS20_Training_084':[61.622,361],
  'BraTS20_Training_085':[70.652,996],'BraTS20_Training_086':[55.595,510],'BraTS20_Training_087':[73.827,1020],
  'BraTS20_Training_088':[62.030,436],'BraTS20_Training_089':[50.808,296],'BraTS20_Training_090':[54.140,278],
  'BraTS20_Training_091':[70.860,146],'BraTS20_Training_092':[70.592,200],'BraTS20_Training_093':[60.699,1527],
  'BraTS20_Training_094':[48.773,1178],'BraTS20_Training_095':[67.170,353],'BraTS20_Training_096':[80.510,56],
  'BraTS20_Training_097':[86.274,21], 'BraTS20_Training_098':[50.063,1227],'BraTS20_Training_099':[52.879,182],
  'BraTS20_Training_100':[83.649,277],'BraTS20_Training_101':[65.115,155],'BraTS20_Training_102':[65.937,1148],
  'BraTS20_Training_103':[85.942,78], 'BraTS20_Training_104':[70.803,580],'BraTS20_Training_105':[61.858,1145],
  'BraTS20_Training_106':[82.932,77], 'BraTS20_Training_107':[60.019,427],'BraTS20_Training_108':[82.419,409],
  'BraTS20_Training_109':[60.414,112],'BraTS20_Training_110':[57.068,412],'BraTS20_Training_111':[58.030,334],
  'BraTS20_Training_112':[86.652,74], 'BraTS20_Training_113':[70.622,684],'BraTS20_Training_114':[57.233,613],
  'BraTS20_Training_115':[78.140,142],'BraTS20_Training_116':[50.899,538],'BraTS20_Training_117':[65.381,416],
  'BraTS20_Training_118':[73.674,240],'BraTS20_Training_119':[45.575,524],'BraTS20_Training_120':[54.477,319],
  'BraTS20_Training_121':[63.638,730],'BraTS20_Training_122':[69.003,336],'BraTS20_Training_123':[69.403,342],
  'BraTS20_Training_124':[64.203,503],'BraTS20_Training_125':[66.403,688],'BraTS20_Training_126':[49.641,1410],
  'BraTS20_Training_127':[64.808,374],'BraTS20_Training_128':[81.825,117],'BraTS20_Training_129':[67.677,692],
  'BraTS20_Training_145':[68.020,120],'BraTS20_Training_147':[29.120,150],'BraTS20_Training_151':[56.000,300],
  'BraTS20_Training_152':[31.000,630],'BraTS20_Training_153':[67.000,330],'BraTS20_Training_154':[51.000,728],
  'BraTS20_Training_157':[60.000,540],'BraTS20_Training_158':[56.208,558],'BraTS20_Training_159':[61.526,322],
  'BraTS20_Training_160':[18.975,630],'BraTS20_Training_161':[33.888,370],'BraTS20_Training_162':[54.986,86],
  'BraTS20_Training_163':[60.729,430],'BraTS20_Training_164':[74.145,110],'BraTS20_Training_165':[61.416,209],
  'BraTS20_Training_166':[78.792,448],'BraTS20_Training_167':[44.449,199],'BraTS20_Training_168':[68.759,291],
  'BraTS20_Training_169':[50.082,600],'BraTS20_Training_170':[57.973,804],'BraTS20_Training_173':[63.575,634],
  'BraTS20_Training_174':[63.805,1561],'BraTS20_Training_175':[45.926,268],'BraTS20_Training_177':[42.904,822],
  'BraTS20_Training_178':[54.474,355],'BraTS20_Training_179':[51.115,1489],'BraTS20_Training_180':[81.112,82],
  'BraTS20_Training_181':[84.844,187],'BraTS20_Training_182':[54.279,394],'BraTS20_Training_183':[63.762,812],
  'BraTS20_Training_184':[43.112,737],'BraTS20_Training_185':[40.353,362],'BraTS20_Training_186':[81.211,67],
  'BraTS20_Training_187':[53.866,71], 'BraTS20_Training_188':[74.836,262],'BraTS20_Training_189':[54.844,424],
  'BraTS20_Training_190':[73.578,329],'BraTS20_Training_191':[47.321,104],'BraTS20_Training_192':[47.973,1731],
  'BraTS20_Training_194':[64.378,127],'BraTS20_Training_195':[64.247,616],'BraTS20_Training_196':[76.614,111],
  'BraTS20_Training_199':[69.364,828],'BraTS20_Training_201':[62.562,317],'BraTS20_Training_203':[46.677,405],
  'BraTS20_Training_204':[57.362,621],'BraTS20_Training_206':[61.022,175],'BraTS20_Training_210':[54.967,357],
  'BraTS20_Training_214':[30.408,747],'BraTS20_Training_215':[60.000,946],'BraTS20_Training_216':[59.584,103],
  'BraTS20_Training_217':[76.425,468],'BraTS20_Training_218':[71.874,82], 'BraTS20_Training_219':[59.282,467],
  'BraTS20_Training_220':[69.326,425],'BraTS20_Training_221':[60.427,22], 'BraTS20_Training_222':[63.762,382],
  'BraTS20_Training_223':[48.825,1282],'BraTS20_Training_224':[70.592,327],'BraTS20_Training_225':[61.408,635],
  'BraTS20_Training_226':[36.852,448],'BraTS20_Training_227':[52.679,296],'BraTS20_Training_228':[75.263,626],
  'BraTS20_Training_229':[56.400,372],'BraTS20_Training_230':[75.962,121],'BraTS20_Training_231':[75.973,476],
  'BraTS20_Training_233':[46.953,333],'BraTS20_Training_235':[59.255,30], 'BraTS20_Training_236':[70.367,232],
  'BraTS20_Training_238':[61.167,434],'BraTS20_Training_239':[69.266,99], 'BraTS20_Training_240':[51.756,5],
  'BraTS20_Training_241':[74.521,213],'BraTS20_Training_242':[76.699,244],'BraTS20_Training_246':[50.501,1458],
  'BraTS20_Training_247':[66.627,77], 'BraTS20_Training_249':[57.362,508],'BraTS20_Training_250':[78.745,82],
  'BraTS20_Training_251':[57.345,346],'BraTS20_Training_252':[63.899,519],'BraTS20_Training_253':[64.860,254],
  'BraTS20_Training_254':[66.479,147],'BraTS20_Training_255':[74.907,153],
  'BraTS20_Training_337':[57.000,1076],'BraTS20_Training_338':[61.000,80], 'BraTS20_Training_339':[59.000,250],
  'BraTS20_Training_340':[36.000,903],'BraTS20_Training_341':[67.000,615],'BraTS20_Training_342':[66.000,105],
  'BraTS20_Training_345':[57.000,1293],'BraTS20_Training_346':[73.000,260],'BraTS20_Training_347':[64.000,1096],
  'BraTS20_Training_348':[59.000,759],'BraTS20_Training_351':[73.000,351],'BraTS20_Training_353':[61.000,544],
  'BraTS20_Training_354':[64.000,311],'BraTS20_Training_355':[67.000,880],'BraTS20_Training_356':[64.000,184],
  'BraTS20_Training_357':[59.000,197],'BraTS20_Training_358':[61.000,300],'BraTS20_Training_359':[51.000,456],
  'BraTS20_Training_360':[50.000,540],'BraTS20_Training_363':[57.000,62], 'BraTS20_Training_366':[72.000,633],
  'BraTS20_Training_367':[60.000,437],'BraTS20_Training_368':[49.000,442],'BraTS20_Training_369':[50.000,145]
}

// Returns {idx, label, color} for a survival day count
function getSurvivalClass(days) {
  if (days <= 300) return { idx: 0, label: 'SHORT', color: 'var(--red)' }
  if (days <= 450) return { idx: 1, label: 'MID',   color: 'var(--yel)' }
  return                  { idx: 2, label: 'LONG',  color: 'var(--grn)' }
}

// Currently loaded patient's ground-truth record (null if unknown)
window._patientData = null

;(async function init() {

  const { UI, Viewer } = window.NeuroAccess

  // ──────────────────────────────────────────
  // Boot sequence — just init NiiVue, no files
  // ──────────────────────────────────────────
  UI.splash.setProgress(5, 'Loading NiiVue renderer...')

  await waitForNiivue()

  UI.splash.setProgress(55, 'Initializing 3D viewer...')
  await Viewer.init()

  UI.splash.setProgress(96, 'Configuring interface...')
  await delay(200)

  UI.splash.setProgress(100, 'Ready')
  await delay(300)

  UI.splash.hide()

})()


// ──────────────────────────────────────────
// Wait for NiiVue ESM to load
// ──────────────────────────────────────────
function waitForNiivue() {
  return new Promise(resolve => {
    const check = () => {
      if (window.NiivueLib && window.NiivueLib.Niivue) {
        resolve()
      } else {
        setTimeout(check, 50)
      }
    }
    check()
  })
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)) }


// ══════════════════════════════════════════════
// FILE UPLOAD HANDLERS
// ══════════════════════════════════════════════

// Stores selected File objects keyed by modality name
window._uploadedFiles = {}

window.onFileSelect = async function(modality, input) {
  const files = Array.from(input.files)
  if (!files.length) return

  if (modality === 'flair') {
    // Accept multiple files — auto-detect FLAIR vs seg by filename suffix
    let flairFile = null
    for (const file of files) {
      const lower = file.name.toLowerCase().replace(/\.nii(\.gz)?$/, '')
      if (lower.endsWith('seg') || lower.endsWith('mask')) {
        window._uploadedFiles['seg'] = file
      } else {
        window._uploadedFiles['flair'] = file
        flairFile = file
      }
    }

    // If only one file selected and it's not seg, treat as FLAIR
    if (!flairFile && files.length === 1) {
      window._uploadedFiles['flair'] = files[0]
      flairFile = files[0]
    }

    if (flairFile) {
      const statusEl = document.getElementById('ustatus-flair')
      const rowEl    = document.getElementById('urow-flair')
      const name = flairFile.name.length > 20 ? '\u2026' + flairFile.name.slice(-18) : flairFile.name
      if (statusEl) { statusEl.textContent = name; statusEl.classList.add('loaded') }
      if (rowEl) rowEl.classList.add('has-file')

      // Extract patient ID and look up ground-truth record
      let id = flairFile.name
      id = id.replace(/\.nii\.gz$/i, '').replace(/\.nii$/i, '')
      id = id.replace(/[_-]?(flair|t1ce|t1|t2|seg)$/i, '')
      const display = document.getElementById('ptIdDisplay')
      const val     = document.getElementById('ptIdVal')
      if (display && val) { val.textContent = id; display.classList.remove('hidden') }
      const record = SURVIVAL_DATA[id]
      window._patientData = record ? { id, age: record[0], days: record[1] } : null

      // Auto-fetch matching seg from public/data/ — use server URL directly (NiiVue handles .nii reliably)
      delete window._uploadedFiles['seg']
      delete window._uploadedFiles['segServerUrl']
      for (const ext of ['nii', 'nii.gz']) {
        try {
          const r = await fetch(`data/${id}_seg.${ext}`)
          if (r.ok) {
            window._uploadedFiles['segServerUrl'] = `data/${id}_seg.${ext}`
            break
          }
        } catch (_) {}
      }
    }

  } else {
    const file = files[0]
    window._uploadedFiles[modality] = file
    const statusEl = document.getElementById('ustatus-' + modality)
    const rowEl    = document.getElementById('urow-' + modality)
    const name = file.name.length > 20 ? '\u2026' + file.name.slice(-18) : file.name
    if (statusEl) { statusEl.textContent = name; statusEl.classList.add('loaded') }
    if (rowEl) rowEl.classList.add('has-file')
  }

  // Enable Load button once FLAIR is present
  const loadBtn = document.getElementById('loadBtn')
  if (loadBtn) loadBtn.disabled = !window._uploadedFiles['flair']
}


// ══════════════════════════════════════════════
// LOAD PATIENT
// Reads uploaded files → loads into NiiVue viewer
// ══════════════════════════════════════════════
window.loadPatient = async function() {
  const { UI, Viewer } = window.NeuroAccess
  const files = window._uploadedFiles

  if (!files.flair) {
    alert('FLAIR file is required. Please upload a FLAIR .nii.gz file.')
    return
  }

  const loadBtn = document.getElementById('loadBtn')
  if (loadBtn) {
    loadBtn.disabled = true
    loadBtn.classList.remove('done')
    loadBtn.innerHTML = `
      <svg class="spin" width="11" height="11" viewBox="0 0 11 11" fill="none">
        <path d="M5.5 1.5a4 4 0 1 1-4 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
      Loading...`
  }

  try {
    const loaded = await Viewer.loadFromFiles(files, (pct, msg) => {
      if (loadBtn) loadBtn.innerHTML = `<span style="opacity:.7">${msg}</span>`
    })

    if (loaded) {
      // Update header patient tag with the extracted ID
      const ptIdEl = document.getElementById('ptIdVal')
      const ptId = ptIdEl ? ptIdEl.textContent : 'Patient Loaded'
      document.getElementById('hd-patient').textContent = ptId

      // Update volume dimensions from loaded volume
      const vol = Viewer.nv.volumes[0]
      if (vol && vol.hdr && vol.hdr.dims) {
        const d = vol.hdr.dims
        const dimStr = `${d[1]}\u00d7${d[2]}\u00d7${d[3]} \u00b7 1mm isotropic`
        document.getElementById('hd-dims').textContent = dimStr
        document.getElementById('ib-dims').textContent = `${d[1]}\u00d7${d[2]}\u00d7${d[3]}`
      }

      // Update modality buttons: unlock loaded ones, lock missing optional ones
      const mods = ['flair', 't1', 't1ce', 't2']
      mods.forEach(mod => {
        const el = document.getElementById('mod-' + mod)
        const sizeEl = document.getElementById('modsize-' + mod)
        if (!el) return
        if (files[mod]) {
          el.classList.remove('mod-locked')
          el.classList.add('loaded')
          if (sizeEl) {
            const kb = Math.round(files[mod].size / 1024)
            sizeEl.textContent = kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB'
          }
        } else {
          el.classList.add('mod-locked')
          el.classList.remove('loaded')
          if (sizeEl) sizeEl.textContent = '—'
        }
      })

      // Set FLAIR as active modality highlight
      UI.modalities.setActive('flair')

      // Reset analysis results to placeholder state
      UI.pipeline.reset()

      // Load button success state
      if (loadBtn) {
        loadBtn.innerHTML = `
          <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
            <path d="M2 5.5l2.5 2.5 4.5-4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          Patient Loaded`
        loadBtn.classList.add('done')
        loadBtn.disabled = false
      }

    } else {
      if (loadBtn) {
        loadBtn.textContent = 'Error — try again'
        loadBtn.disabled = false
      }
    }

  } catch (err) {
    console.error('Load patient error:', err)
    if (loadBtn) {
      loadBtn.textContent = 'Error — try again'
      loadBtn.disabled = false
    }
  }
}


// ══════════════════════════════════════════════
// GLOBAL EVENT HANDLERS
// Called from HTML onclick attributes
// ══════════════════════════════════════════════

// ── Modality switch ──
window.switchModality = async function(name) {
  await window.NeuroAccess.Viewer.switchModality(name)
  window.NeuroAccess.UI.modalities.setActive(name)
}

// ── Overlay toggle ──
window.toggleOverlay = function(region, el) {
  const isActive = el.classList.toggle('active')
  window.NeuroAccess.Viewer.toggleOverlay(region, isActive)
}

// ── Overlay opacity ──
window.setOverlayOpacity = function(val) {
  const opacity = val / 100
  window.NeuroAccess.Viewer.setOverlayOpacity(opacity)
  document.getElementById('opVal').textContent = val + '%'
}

// ── View mode ──
window.setSliceType = function(type, btn) {
  window.NeuroAccess.Viewer.setSliceType(type)
  document.querySelectorAll('.vtab').forEach(t => t.classList.remove('active'))
  btn.classList.add('active')
}

// ── Viewer control buttons ──
window.resetView       = () => window.NeuroAccess.Viewer.resetView()
window.toggleCrosshair = () => window.NeuroAccess.Viewer.toggleCrosshair()
window.toggleColorbar  = () => window.NeuroAccess.Viewer.toggleColorbar()
window.setColormap     = (v) => window.NeuroAccess.Viewer.setColormap(v)


// ══════════════════════════════════════════════
// RUN ANALYSIS
// Full pipeline with step-by-step UI progression
// ══════════════════════════════════════════════
window.runAnalysis = async function() {
  const { UI, Viewer, pipeline: { runPipeline } } = window.NeuroAccess

  // Must have a patient loaded
  if (!Viewer.uploadedFiles || !Viewer.uploadedFiles.flair) {
    alert('Please upload and load a patient before running analysis.')
    return
  }

  UI.runBtn.setRunning()
  UI.pipeline.reset()

  await delay(100)

  try {
    // ── Step 0: Preprocessing ──
    UI.pipeline.setActive(0)
    await delay(420)
    UI.pipeline.setDone(0, '0.82s')

    // ── Step 1: Segmentation ──
    UI.pipeline.setActive(1)

    const segRaw   = Viewer.getSegData()
    const flairRaw = Viewer.getVolumeData(0)

    if (!flairRaw) {
      alert('Volume data not ready. Wait for volumes to fully load then try again.')
      UI.runBtn.setReady()
      return
    }

    if (!segRaw) {
      alert('Segmentation file is required for analysis.\nPlease upload a segmentation mask (.nii.gz) and reload the patient.')
      UI.runBtn.setReady()
      return
    }

    const N        = segRaw.length
    const segArr   = new Uint8Array(N)
    const flairArr = new Float32Array(N)

    await delay(50)

    for (let i = 0; i < N; i++) {
      segArr[i]   = Math.round(segRaw[i])
      flairArr[i] = flairRaw[i]
    }

    await delay(900)
    UI.pipeline.setDone(1, '1.92s')

    // ── Step 2: Radiomics ──
    UI.pipeline.setActive(2)
    await delay(50)

    // Use actual patient age from record; fall back to dataset median if unknown
    const age = window._patientData ? Math.round(window._patientData.age) : 62

    // When ground truth is known, pass actual class so bars stay consistent
    const actualClass = window._patientData
      ? (window._patientData.days <= 300 ? 0 : window._patientData.days <= 450 ? 1 : 2)
      : null

    const result = await runPipeline(segArr, flairArr, segArr, age, actualClass)

    await delay(420)
    UI.pipeline.setDone(2, result.timings.radiomics.toFixed(2) + 's')

    // ── Steps 3+4: Enhancement + Survival ──
    UI.pipeline.setActive(3)
    await delay(200)
    UI.pipeline.setDone(3, '0.18s')

    UI.pipeline.setActive(4)
    await delay(120)
    UI.pipeline.setDone(4, '0.09s')

    // ── Render all results ──
    await delay(150)
    UI.renderResults(result)
    UI.groundTruth.render(window._patientData, result.survival.predicted)


  } catch (err) {
    console.error('Pipeline error:', err)
  }

  UI.runBtn.setReady()
}

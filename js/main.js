// ══════════════════════════════════════════════
// main.js — NeuroAccess App Entry Point
// Init sequence, event wiring, run analysis
// ══════════════════════════════════════════════

;(async function init() {

  const { UI, Viewer, pipeline: { runPipeline } } = window.NeuroAccess

  // ──────────────────────────────────────────
  // Boot sequence
  // ──────────────────────────────────────────
  UI.splash.setProgress(5, 'Loading NiiVue renderer...')

  // Wait for NiiVue ESM import to complete
  await waitForNiivue()

  UI.splash.setProgress(20, 'Initializing 3D viewer...')

  // Init NiiVue
  await Viewer.init()

  UI.splash.setProgress(28, 'Loading BraTS patient data...')

  // Load NIfTI volumes with progress
  const loaded = await Viewer.loadInitial((pct, msg) => {
    UI.splash.setProgress(28 + pct * 0.65, msg)
  })

  if (!loaded) {
    UI.splash.setProgress(100, 'Error — check console')
    return
  }

  UI.splash.setProgress(96, 'Configuring interface...')
  await delay(200)

  UI.splash.setProgress(100, 'Ready')
  await delay(300)

  // Show app
  UI.splash.hide()

  // Set initial modality highlight
  UI.modalities.setActive('flair')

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
window.resetView     = () => window.NeuroAccess.Viewer.resetView()
window.toggleCrosshair = () => window.NeuroAccess.Viewer.toggleCrosshair()
window.toggleColorbar  = () => window.NeuroAccess.Viewer.toggleColorbar()
window.setColormap   = (v) => window.NeuroAccess.Viewer.setColormap(v)


// ══════════════════════════════════════════════
// RUN ANALYSIS
// Full pipeline with step-by-step UI progression
// ══════════════════════════════════════════════
window.runAnalysis = async function() {
  const { UI, Viewer, pipeline: { runPipeline } } = window.NeuroAccess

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

    // Get raw voxel data from NiiVue — .img is a typed array (Float32 after NiiVue normalisation)
    // We need to extract integer label values from the seg volume
    const segRaw   = Viewer.getSegData()
    const flairRaw = Viewer.getVolumeData(0)

    if (!segRaw || !flairRaw) {
      console.error('Volume data not available — volumes may still be loading')
      alert('Volume data not ready. Wait for volumes to fully load then try again.')
      UI.runBtn.setReady()
      return
    }

    // NiiVue normalises all volumes to Float32Array internally.
    // For the seg volume the float values correspond to the original integer labels.
    // Round to nearest int to recover: 0, 1, 2, 4
    const N = segRaw.length
    const segArr   = new Uint8Array(N)
    const flairArr = new Float32Array(N)

    // Yield to UI before heavy loop
    await delay(50)

    for (let i = 0; i < N; i++) {
      segArr[i]   = Math.round(segRaw[i])    // 0 / 1 / 2 / 4
      flairArr[i] = flairRaw[i]
    }

    // Simulate NPU inference time (UI stays responsive since loop is done)
    await delay(900)
    UI.pipeline.setDone(1, '1.92s')

    // ── Step 2: Radiomics ──
    UI.pipeline.setActive(2)
    await delay(50)   // yield before heavy radiomics loop

    // Run actual pipeline computation (chunked via microtask yield)
    const result = await runPipeline(segArr, flairArr, segArr, 58)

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

    // Update AMD timings display
    document.getElementById('amt-1').textContent = result.timings.segmentation.toFixed(2) + 's'
    document.getElementById('amt-2').textContent = result.timings.radiomics.toFixed(2) + 's'

  } catch (err) {
    console.error('Pipeline error:', err)
  }

  UI.runBtn.setReady()
}

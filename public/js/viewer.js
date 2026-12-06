// ══════════════════════════════════════════════
// viewer.js — NiiVue integration
// Owns the WebGL viewer only: no DOM beyond the canvas.
// main.js subscribes via Viewer.onCursor and drives the UI.
//
// A "case" is { flair, t1, t1ce, t2, seg } where each entry is a
// source descriptor: { url, name, size }. Sources are either blob
// URLs made from user-chosen Files or server URLs for demo cases.
// ══════════════════════════════════════════════

window.NeuroAccess = window.NeuroAccess || {}

const Viewer = {
  nv: null,
  sources: null,          // current case sources
  current: 'flair',       // sequence currently shown as base layer
  view: 'multi',
  overlayOpacity: 0.60,
  crosshairVisible: true,
  colorbarVisible: false,
  hasSeg: false,
  onCursor: null,         // ({ mm, value }) => void

  // BraTS label values: 1 = NCR/NET, 2 = edema, 4 = enhancing tumour
  BASE_ALPHA: { 1: 210, 2: 160, 4: 230 },
  regionState: { wt: true, tc: true, et: true },

  async init() {
    const { Niivue } = window.NiivueLib
    this.nv = new Niivue({
      show3Dcrosshair:         true,
      backColor:               [0, 0, 0, 1],
      crosshairColor:          [0.35, 0.64, 1, 0.65],
      fontColor:               [0.75, 0.8, 0.88, 0.9],
      selectionBoxColor:       [1, 1, 1, 0.5],
      clipPlaneColor:          [0.35, 0.64, 1, 0.3],
      rulerColor:              [1, 1, 1, 0.8],
      isColorbar:              false,
      isOrientCube:            false,
      multiplanarLayout:       0,
      isResizeCanvas:          true,
      dragMode:                1,   // contrast
      isNearestInterpolation:  false,
      isHighResolutionCapable: true,
    })
    await this.nv.attachTo('gl')

    this.nv.onLocationChange = (data) => {
      if (!this.onCursor || !data) return
      // values[0] is { value, … } in NiiVue ≥0.4x; older builds returned a bare number
      const first = data.values && data.values[0]
      const value = first && typeof first === 'object' ? first.value : first
      this.onCursor({ mm: data.mm, value })
    }
    return this.nv
  },

  // ── helpers ─────────────────────────────────
  _cmap(regions = this.regionState) {
    const a = this.BASE_ALPHA
    return {
      R: [0, 240, 61, 240],
      G: [0, 192, 220, 85],
      B: [0, 64, 110, 64],
      // label 1 → tumour core, label 2 → whole-tumour edema, label 4 → enhancing
      A: [0, regions.tc ? a[1] : 0, regions.wt ? a[2] : 0, regions.et ? a[4] : 0],
      I: [0, 1, 2, 4],
      labels: ['Background', 'NCR/NET', 'Edema', 'Enhancing tumor'],
    }
  },

  _specs() {
    const base = this.sources[this.current]
    const specs = [{ url: base.url, name: base.name, colormap: 'gray', opacity: 1, visible: true }]
    this.hasSeg = !!this.sources.seg
    if (this.hasSeg) {
      specs.push({
        url: this.sources.seg.url, name: this.sources.seg.name,
        colormap: 'gray', opacity: this.overlayOpacity, visible: true, cal_min: 0.5, cal_max: 4,
      })
    }
    return specs
  },

  _applySegStyle() {
    if (this.hasSeg && this.nv.volumes.length > 1) {
      this.nv.volumes[1].setColormapLabel(this._cmap())
      this.nv.setOpacity(1, this.overlayOpacity)
    }
  },

  // ── case lifecycle ──────────────────────────
  async loadCase(sources, onProgress = () => {}) {
    this.sources = sources
    this.current = 'flair'
    onProgress(25, 'Reading volumes…')
    await this.nv.loadVolumes(this._specs())
    onProgress(80, 'Applying segmentation…')
    this._applySegStyle()
    this.regionState = { wt: true, tc: true, et: true }
    this.nv.opts.multiplanarShowRender = 2
    this.setView('multi')
    this.nv.scene.crosshairPos = [0.5, 0.5, 0.5]
    this.nv.updateGLVolume()
    onProgress(100, 'Ready')
  },

  async switchSequence(name) {
    if (!this.sources || !this.sources[name] || name === this.current) return
    const pos = [...this.nv.scene.crosshairPos]
    this.current = name
    await this.nv.loadVolumes(this._specs())
    this._applySegStyle()
    this.nv.scene.crosshairPos = pos
    this.setView(this.view)
  },

  unload() {
    this.sources = null
    this.hasSeg = false
    if (this.nv) {
      for (const v of [...this.nv.volumes]) this.nv.removeVolume(v)
      this.nv.updateGLVolume()
    }
  },

  // ── display controls ────────────────────────
  setView(type) {
    this.view = type
    const nv = this.nv
    const map = {
      axial: nv.sliceTypeAxial, coronal: nv.sliceTypeCoronal, sagittal: nv.sliceTypeSagittal,
      render: nv.sliceTypeRender, multi: nv.sliceTypeMultiplanar,
    }
    if (map[type] === undefined) return
    nv.setSliceType(map[type])
    if (type === 'multi') nv.opts.multiplanarShowRender = 2
    nv.updateGLVolume()
  },

  setOverlayOpacity(o) {
    this.overlayOpacity = o
    if (this.nv && this.hasSeg && this.nv.volumes.length > 1) this.nv.setOpacity(1, o)
  },

  toggleRegion(region, on) {
    this.regionState[region] = on
    if (!this.hasSeg || this.nv.volumes.length < 2) return
    this.nv.volumes[1].setColormapLabel(this._cmap())
    this.nv.updateGLVolume()
  },

  setColormap(name) {
    if (this.nv && this.nv.volumes.length) this.nv.setColormap(this.nv.volumes[0].id, name)
  },

  setCrosshair(on) {
    this.crosshairVisible = on
    if (!this.nv) return
    this.nv.opts.crosshairWidth = on ? 1 : 0
    this.nv.updateGLVolume()
  },

  setColorbar(on) {
    this.colorbarVisible = on
    if (!this.nv) return
    this.nv.opts.isColorbar = on
    this.nv.updateGLVolume()
  },

  resetView() {
    if (!this.nv) return
    this.nv.scene.crosshairPos = [0.5, 0.5, 0.5]
    this.setView('multi')
  },

  // ── measurements ────────────────────────────
  // Voxel dimensions (mm) and grid of the base volume
  geometry() {
    const v = this.nv && this.nv.volumes[0]
    if (!v || !v.hdr) return null
    const d = v.hdr.dims, p = v.hdr.pixDims
    return { dims: [d[1], d[2], d[3]], spacing: [p[1], p[2], p[3]] }
  },

  // Tumour region volumes in mm³ computed from the segmentation labels
  regionVolumes() {
    const seg = this.getSegData(), g = this.geometry()
    if (!seg || !g) return null
    let n1 = 0, n2 = 0, n4 = 0
    for (let i = 0; i < seg.length; i++) {
      const v = Math.round(seg[i])
      if (v === 1) n1++; else if (v === 2) n2++; else if (v === 4) n4++
    }
    const vox = g.spacing[0] * g.spacing[1] * g.spacing[2]
    return { wt: (n1 + n2 + n4) * vox, tc: (n1 + n4) * vox, et: n4 * vox }
  },

  getVolumeData() { return this.nv && this.nv.volumes[0] ? this.nv.volumes[0].img : null },
  getSegData()    { return this.hasSeg && this.nv.volumes[1] ? this.nv.volumes[1].img : null },

  // Snapshot of the current canvas for the printed report (null if unavailable)
  snapshot() {
    try {
      this.nv.drawScene()
      const url = this.nv.canvas.toDataURL('image/png')
      return url && url.length > 2000 ? url : null
    } catch (_) { return null }
  },
}

// ── File → source descriptor ──────────────────
// NiiVue decides the parser from the file name and has trouble with
// gzip inside blob URLs, so .gz uploads are inflated here first.
async function fileToSource(file) {
  let blob = file
  let name = file.name
  if (/\.gz$/i.test(name)) {
    if (!('DecompressionStream' in window)) throw new Error('This browser cannot read .nii.gz — use uncompressed .nii')
    const stream = file.stream().pipeThrough(new DecompressionStream('gzip'))
    blob = await new Response(stream).blob()
    name = name.replace(/\.gz$/i, '')
  }
  return { url: URL.createObjectURL(blob), name, size: file.size, blob: true }
}

window.NeuroAccess.Viewer = Viewer
window.NeuroAccess.fileToSource = fileToSource

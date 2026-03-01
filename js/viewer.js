// ══════════════════════════════════════════════
// viewer.js — NiiVue Integration
// Loads real BraTS NIfTI files, manages overlays,
// view modes, colormap, segmentation display
// ══════════════════════════════════════════════

window.NeuroAccess = window.NeuroAccess || {}

const Viewer = {
  nv: null,
  currentModality: 'flair',
  showOverlay: true,
  overlayOpacity: 0.60,
  crosshairVisible: true,
  colorbarsVisible: false,

  // NIfTI file paths (gzipped for fast loading)
  FILES: {
    flair: 'assets/BraTS20_Training_001_flair.nii.gz',
    t1ce:  'assets/BraTS20_Training_001_t1ce.nii.gz',
    t1:    'assets/BraTS20_Training_001_t1.nii.gz',
    t2:    'assets/BraTS20_Training_001_t2.nii.gz',
    seg:   'assets/BraTS20_Training_001_seg.nii.gz',
  },

  // Colormap per modality
  COLORMAP: {
    flair: 'gray',
    t1ce:  'gray',
    t1:    'gray',
    t2:    'gray',
  },

  // BraTS segmentation label colors
  // NiiVue uses label maps — we load seg as overlay with custom LUT
  SEG_COLORMAP: 'custom_brats',

  async init() {
    const { Niivue } = window.NiivueLib

    this.nv = new Niivue({
      show3Dcrosshair:        true,
      backColor:              [0.012, 0.024, 0.055, 1],  // match --bg
      crosshairColor:         [0.24, 0.55, 0.97, 0.55],
      fontColor:              [0.55, 0.70, 0.85, 0.8],
      selectionBoxColor:      [1, 1, 1, 0.5],
      clipPlaneColor:         [0.24, 0.55, 0.97, 0.3],
      rulerColor:             [1, 1, 1, 0.8],
      isColorbar:             false,
      isOrientCube:           false,
      multiplanarLayout:      0,  // auto
      isResizeCanvas:         true,
      dragMode:               1,  // contrast
      isNearestInterpolation: false,
      isHighResolutionCapable: true,
    })

    await this.nv.attachTo('gl')

    // Event: location changed (crosshair moved)
    this.nv.onLocationChange = (data) => {
      if (data && data.mm) {
        window.NeuroAccess.UI.infoBar.setPos(data.mm[0], data.mm[1], data.mm[2])
      }
      if (data && data.values && data.values[0] !== undefined) {
        window.NeuroAccess.UI.infoBar.setVoxel(data.values[0])
      }
    }

    return this.nv
  },

  // ──────────────────────────────────────────
  // Load initial volumes (FLAIR + seg overlay)
  // ──────────────────────────────────────────
  async loadInitial(onProgress) {
    onProgress && onProgress(30, 'Loading FLAIR volume...')

    try {
      // Load FLAIR + segmentation together so they register correctly
      await this.nv.loadVolumes([
        {
          url:      this.FILES.flair,
          colormap: 'gray',
          opacity:  1.0,
          visible:  true,
        },
        {
          url:      this.FILES.seg,
          colormap: 'gray',  // will be overridden by setColormapLabel below
          opacity:  this.overlayOpacity,
          visible:  true,
          cal_min:  0.5,     // hide label 0 (background)
          cal_max:  4,
        }
      ])

      onProgress && onProgress(75, 'Applying segmentation colormap...')

      // Apply BraTS label colormap using setColormapLabel
      // BraTS labels: 0=BG, 1=NCR/NET, 2=ED, 4=ET
      // Colors: NCR=yellow(TC), ED=green(WT edema), ET=red
      const bratsCmap = {
        R:      [0,   240, 61,  240],   // BG=transparent, NCR=yellow, ED=green, ET=red
        G:      [0,   192, 220, 85],
        B:      [0,   64,  110, 64],
        A:      [0,   210, 160, 230],   // BG fully transparent, regions semi-opaque
        I:      [0,   1,   2,   4],     // explicit label indices
        labels: ['Background', 'NCR/NET', 'Edema', 'Enhancing Tumor'],
      }

      if (this.nv.volumes.length > 1) {
        this.nv.volumes[1].setColormapLabel(bratsCmap)
        this.nv.volumes[1].opacity = this.overlayOpacity
        this.nv.updateGLVolume()
      }

      onProgress && onProgress(88, 'Configuring display...')

      // Always show 3D render in multiplanar mode
      this.nv.opts.multiplanarShowRender = 2  // SHOW_RENDER.ALWAYS = 2

      // Multiplanar view with 3D render pane
      this.nv.setSliceType(this.nv.sliceTypeMultiplanar)

      // Jump crosshair to tumor center (z=64 in 155-slice volume → ~0.41 normalized)
      this.nv.scene.crosshairPos = [0.47, 0.50, 0.41]
      this.nv.updateGLVolume()

      onProgress && onProgress(100, 'Ready')
      return true

    } catch (err) {
      console.error('NiiVue load error:', err)
      onProgress && onProgress(100, 'Error — check console')
      return false
    }
  },

  // ──────────────────────────────────────────
  // Switch active modality
  // ──────────────────────────────────────────
  async switchModality(name) {
    if (name === this.currentModality) return
    this.currentModality = name

    const url = this.FILES[name]
    if (!url || !this.nv) return

    try {
      // Reload both volumes to keep correct order (base first, seg second)
      const bratsCmap = {
        R:      [0,   240, 61,  240],
        G:      [0,   192, 220, 85],
        B:      [0,   64,  110, 64],
        A:      [0,   210, 160, 230],
        I:      [0,   1,   2,   4],
        labels: ['Background', 'NCR/NET', 'Edema', 'Enhancing Tumor'],
      }

      await this.nv.loadVolumes([
        { url, colormap: this.COLORMAP[name] || 'gray', opacity: 1.0, visible: true },
        { url: this.FILES.seg, colormap: 'gray', opacity: this.overlayOpacity, visible: true, cal_min: 0.5, cal_max: 4 }
      ])

      if (this.nv.volumes.length > 1) {
        this.nv.volumes[1].setColormapLabel(bratsCmap)
        this.nv.updateGLVolume()
      }
    } catch (err) {
      console.error('Modality switch error:', err)
    }
  },

  // ──────────────────────────────────────────
  // Overlay opacity
  // ──────────────────────────────────────────
  setOverlayOpacity(opacity) {
    this.overlayOpacity = opacity
    if (!this.nv) return
    const vols = this.nv.volumes
    // Overlay is typically at index 1
    if (vols.length > 1) {
      this.nv.setOpacity(1, opacity)
    }
  },

  // ──────────────────────────────────────────
  // Toggle overlay visibility (WT/TC/ET per-label)
  // NiiVue doesn't support per-label masking natively in v0.57
  // so we toggle the entire overlay
  // ──────────────────────────────────────────
  overlayState: { wt: true, tc: true, et: true },

  toggleOverlay(region, visible) {
    this.overlayState[region] = visible
    // If all off, hide overlay entirely
    const anyOn = Object.values(this.overlayState).some(v => v)
    if (!this.nv) return
    const vols = this.nv.volumes
    if (vols.length > 1) {
      const op = anyOn ? this.overlayOpacity : 0
      this.nv.setOpacity(1, op)
    }
  },

  // ──────────────────────────────────────────
  // View mode
  // ──────────────────────────────────────────
  setSliceType(type) {
    if (!this.nv) return
    const map = {
      axial:    this.nv.sliceTypeAxial,
      coronal:  this.nv.sliceTypeCoronal,
      sagittal: this.nv.sliceTypeSagittal,
      render:   this.nv.sliceTypeRender,
      multi:    this.nv.sliceTypeMultiplanar,
    }
    if (map[type] !== undefined) {
      this.nv.setSliceType(map[type])
      // Always show 3D render pane in multiplanar mode
      if (type === 'multi') {
        this.nv.opts.multiplanarShowRender = 2  // ALWAYS
      }
      this.nv.updateGLVolume()
    }
  },

  // ──────────────────────────────────────────
  // Colormap
  // ──────────────────────────────────────────
  setColormap(name) {
    if (!this.nv || this.nv.volumes.length === 0) return
    this.nv.setColormap(this.nv.volumes[0].id, name)
  },

  // ──────────────────────────────────────────
  // Crosshair toggle
  // ──────────────────────────────────────────
  toggleCrosshair() {
    if (!this.nv) return
    this.crosshairVisible = !this.crosshairVisible
    this.nv.opts.crosshairWidth = this.crosshairVisible ? 1 : 0
    this.nv.updateGLVolume()
    const btn = document.getElementById('btn-crosshair')
    btn && btn.classList.toggle('active', this.crosshairVisible)
  },

  // ──────────────────────────────────────────
  // Colorbar toggle
  // ──────────────────────────────────────────
  toggleColorbar() {
    if (!this.nv) return
    this.colorbarsVisible = !this.colorbarsVisible
    this.nv.opts.isColorbar = this.colorbarsVisible
    this.nv.updateGLVolume()
    const btn = document.getElementById('btn-colorbar')
    btn && btn.classList.toggle('active', this.colorbarsVisible)
  },

  // ──────────────────────────────────────────
  // Reset view
  // ──────────────────────────────────────────
  resetView() {
    if (!this.nv) return
    this.nv.scene.crosshairPos = [0.47, 0.50, 0.41]
    this.nv.setSliceType(this.nv.sliceTypeAxial)
    this.nv.updateGLVolume()
    // Reset active tab
    document.querySelectorAll('.vtab').forEach(t => t.classList.remove('active'))
    document.getElementById('vt-axial').classList.add('active')
  },

  // ──────────────────────────────────────────
  // Get raw voxel data for pipeline
  // ──────────────────────────────────────────
  getVolumeData(volIndex = 0) {
    if (!this.nv || !this.nv.volumes[volIndex]) return null
    return this.nv.volumes[volIndex].img
  },

  getSegData() {
    if (!this.nv || this.nv.volumes.length < 2) return null
    return this.nv.volumes[1].img
  }
}

window.NeuroAccess.Viewer = Viewer

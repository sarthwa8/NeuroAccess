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

  // Uploaded File objects stored here after loadFromFiles()
  uploadedFiles: {},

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
  // BraTS label colormap (shared)
  // ──────────────────────────────────────────
  _bratsCmap() {
    return {
      R:      [0,   240, 61,  240],
      G:      [0,   192, 220, 85],
      B:      [0,   64,  110, 64],
      A:      [0,   210, 160, 230],
      I:      [0,   1,   2,   4],
      labels: ['Background', 'NCR/NET', 'Edema', 'Enhancing Tumor'],
    }
  },

  // ──────────────────────────────────────────
  // Load uploaded File objects into NiiVue
  // files: { flair: File, seg?: File, t1?: File, t1ce?: File, t2?: File }
  // ──────────────────────────────────────────
  async loadFromFiles(files, onProgress) {
    this.uploadedFiles = { ...files }
    this.currentModality = 'flair'

    const flairUrl  = URL.createObjectURL(files.flair)
    // Use direct server URL for seg (avoids blob URL gzip detection issues with .nii.gz)
    const segUrl    = files.segServerUrl || (files.seg ? URL.createObjectURL(files.seg) : null)
    const segName   = files.segServerUrl ? files.segServerUrl.split('/').pop() : (files.seg ? files.seg.name : null)
    const segIsBlob = !files.segServerUrl && !!files.seg

    const volumes = [
      { url: flairUrl, name: files.flair.name, colormap: 'gray', opacity: 1.0, visible: true },
    ]
    if (segUrl) {
      volumes.push({
        url:      segUrl,
        name:     segName,
        colormap: 'gray',
        opacity:  this.overlayOpacity,
        visible:  true,
        cal_min:  0.5,
        cal_max:  4,
      })
    }

    try {
      onProgress && onProgress(40, 'Loading FLAIR volume...')
      await this.nv.loadVolumes(volumes)

      onProgress && onProgress(80, 'Applying segmentation colormap...')
      if (segUrl && this.nv.volumes.length > 1) {
        this.nv.volumes[1].setColormapLabel(this._bratsCmap())
        this.nv.volumes[1].opacity = this.overlayOpacity
        this.nv.updateGLVolume()
      }

      onProgress && onProgress(92, 'Configuring display...')
      this.nv.opts.multiplanarShowRender = 2
      this.nv.setSliceType(this.nv.sliceTypeMultiplanar)
      this.nv.scene.crosshairPos = [0.5, 0.5, 0.5]
      this.nv.updateGLVolume()

      // Sync view-tab UI
      document.querySelectorAll('.vtab').forEach(t => t.classList.remove('active'))
      const mt = document.getElementById('vt-multi')
      if (mt) mt.classList.add('active')

      onProgress && onProgress(100, 'Ready')
      return true

    } catch (err) {
      console.error('NiiVue load error:', err)
      onProgress && onProgress(100, 'Error — check console')
      return false
    } finally {
      URL.revokeObjectURL(flairUrl)
      if (segIsBlob && segUrl) URL.revokeObjectURL(segUrl)
    }
  },

  // ──────────────────────────────────────────
  // Switch active modality
  // ──────────────────────────────────────────
  async switchModality(name) {
    if (name === this.currentModality || !this.nv) return
    this.currentModality = name

    const modFile = this.uploadedFiles[name]
    if (!modFile) return   // modality not uploaded — button should be locked anyway

    const modUrl       = URL.createObjectURL(modFile)
    const segServerUrl = this.uploadedFiles.segServerUrl
    const segFile      = this.uploadedFiles.seg
    const segUrl       = segServerUrl || (segFile ? URL.createObjectURL(segFile) : null)
    const segName      = segServerUrl ? segServerUrl.split('/').pop() : (segFile ? segFile.name : null)
    const segIsBlob    = !segServerUrl && !!segFile

    const volumes = [
      { url: modUrl, name: modFile.name, colormap: 'gray', opacity: 1.0, visible: true },
    ]
    if (segUrl) {
      volumes.push({ url: segUrl, name: segName, colormap: 'gray', opacity: this.overlayOpacity, visible: true, cal_min: 0.5, cal_max: 4 })
    }

    try {
      await this.nv.loadVolumes(volumes)
      if (segUrl && this.nv.volumes.length > 1) {
        this.nv.volumes[1].setColormapLabel(this._bratsCmap())
        this.nv.updateGLVolume()
      }
    } catch (err) {
      console.error('Modality switch error:', err)
    } finally {
      URL.revokeObjectURL(modUrl)
      if (segIsBlob && segUrl) URL.revokeObjectURL(segUrl)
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
  // Toggle overlay visibility — per-label via colormap alpha
  // BraTS label mapping:
  //   Label 1 (NCR/NET) → Tumor Core region
  //   Label 2 (Edema)   → Whole Tumor (not TC)
  //   Label 4 (ET)      → Enhancing Tumor (subset of TC)
  // ──────────────────────────────────────────
  overlayState: { wt: true, tc: true, et: true },
  _baseAlpha: [0, 210, 160, 230],

  toggleOverlay(region, visible) {
    this.overlayState[region] = visible
    if (!this.nv || this.nv.volumes.length < 2) return

    const { wt, tc, et } = this.overlayState
    // Each toggle independently controls its own label
    const a1 = tc ? this._baseAlpha[1] : 0  // NCR/NET  → Tumor Core (yellow)
    const a2 = wt ? this._baseAlpha[2] : 0  // Edema    → Whole Tumor (green)
    const a3 = et ? this._baseAlpha[3] : 0  // ET       → Enhancing Tumor (red)

    const cmap = {
      R:      [0, 240, 61,  240],
      G:      [0, 192, 220, 85],
      B:      [0, 64,  110, 64],
      A:      [0, a1,  a2,  a3],
      I:      [0, 1,   2,   4],
      labels: ['Background', 'NCR/NET', 'Edema', 'Enhancing Tumor'],
    }
    this.nv.volumes[1].setColormapLabel(cmap)
    this.nv.updateGLVolume()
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
    this.nv.scene.crosshairPos = [0.5, 0.5, 0.5]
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

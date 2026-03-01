// ══════════════════════════════════════════════════════════
// landing.js — NeuroAccess Landing Page
// React Bits-inspired components: Aurora, DecryptedText,
// BlurText, CountUp, SpotlightCard — all inline, no build step
// ══════════════════════════════════════════════════════════

import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'

// ──────────────────────────────────────────────────────────
// Utility
// ──────────────────────────────────────────────────────────
function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return [r, g, b]
}

// ══════════════════════════════════════════════════════════
// Aurora — animated canvas gradient background
// Params: colorStops, amplitude, blend
// ══════════════════════════════════════════════════════════
function Aurora({ colorStops = ['#0c1424', '#3d8ef8', '#25e8e8'], amplitude = 1.2, blend = 0.6 }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let raf, t = 0

    const resize = () => {
      canvas.width  = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
    }

    const drawOrb = (xBase, yBase, color, phase, alpha) => {
      const w = canvas.width, h = canvas.height
      const cx = (xBase + Math.sin(t * 0.62 + phase) * 0.22) * w
      const cy = (yBase + Math.cos(t * 0.46 + phase) * 0.14) * h
      const radius = Math.max(w, h) * 0.62
      const [r, g, b] = hexToRgb(color)
      const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
      grd.addColorStop(0,    `rgba(${r},${g},${b},${(alpha * blend).toFixed(2)})`)
      grd.addColorStop(0.42, `rgba(${r},${g},${b},${(alpha * blend * 0.32).toFixed(2)})`)
      grd.addColorStop(1,    `rgba(${r},${g},${b},0)`)
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      ctx.fillStyle = grd
      ctx.fillRect(0, 0, w, h)
      ctx.restore()
    }

    const draw = () => {
      t += 0.005
      const w = canvas.width, h = canvas.height
      if (!w || !h) { raf = requestAnimationFrame(draw); return }

      ctx.fillStyle = '#030e1a'
      ctx.fillRect(0, 0, w, h)

      drawOrb(0.18, 0.42, colorStops[2] || '#25e8e8', 0,   0.90)
      drawOrb(0.76, 0.56, colorStops[1] || '#3d8ef8', 2.1, 0.95)
      drawOrb(0.50, 0.72, '#4520aa',                  4.2, 0.70)
      drawOrb(0.64, 0.26, colorStops[1] || '#3d8ef8', 1.3, 0.60)

      raf = requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    draw()

    return () => {
      window.removeEventListener('resize', resize)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
    />
  )
}

// ══════════════════════════════════════════════════════════
// DecryptedText — scramble → reveal on scroll into view
// ══════════════════════════════════════════════════════════
const SCRAMBLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%·'

function DecryptedText({ text, speed = 52, maxIterations = 14 }) {
  const [displayed, setDisplayed] = useState(
    () => text.split('').map(c => c === ' ' ? ' ' : SCRAMBLE[0]).join('')
  )
  const [started, setStarted] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting && !started) setStarted(true) },
      { threshold: 0.3 }
    )
    if (ref.current) obs.observe(ref.current)
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    if (!started) return
    let iter = 0
    const nonSpace = text.replace(/ /g, '').length
    const id = setInterval(() => {
      setDisplayed(
        text.split('').map((char, i) => {
          if (char === ' ') return ' '
          if (i < Math.floor(iter)) return char
          return SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)]
        }).join('')
      )
      iter += nonSpace / maxIterations
      if (iter >= text.length) {
        setDisplayed(text)
        clearInterval(id)
      }
    }, speed)
    return () => clearInterval(id)
  }, [started])

  return <span ref={ref}>{displayed}</span>
}

// ══════════════════════════════════════════════════════════
// BlurText — word-by-word blur reveal on scroll
// ══════════════════════════════════════════════════════════
function BlurText({ text, delay = 75, animateBy = 'words' }) {
  const [visible, setVisible] = useState(false)
  const ref = useRef(null)
  const tokens = animateBy === 'words' ? text.split(' ') : text.split('')

  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setVisible(true) },
      { threshold: 0.2 }
    )
    if (ref.current) obs.observe(ref.current)
    return () => obs.disconnect()
  }, [])

  return (
    <p ref={ref} style={{ margin: 0 }}>
      {tokens.map((token, i) => (
        <span key={i} style={{
          display: 'inline-block',
          marginRight: animateBy === 'words' ? '0.28em' : '0',
          opacity:   visible ? 1 : 0,
          filter:    visible ? 'blur(0px)' : 'blur(10px)',
          transform: visible ? 'translateY(0px)' : 'translateY(10px)',
          transition: `opacity .55s ease ${i * delay}ms, filter .55s ease ${i * delay}ms, transform .55s ease ${i * delay}ms`
        }}>
          {token}
        </span>
      ))}
    </p>
  )
}

// ══════════════════════════════════════════════════════════
// CountUp — animated number on scroll into view
// ══════════════════════════════════════════════════════════
function CountUp({ to, suffix = '', decimals = 0, duration = 2200 }) {
  const [val, setVal]       = useState(0)
  const [started, setStarted] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting && !started) setStarted(true) },
      { threshold: 0.6 }
    )
    if (ref.current) obs.observe(ref.current)
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    if (!started) return
    const t0 = performance.now()
    const tick = now => {
      const p = Math.min((now - t0) / duration, 1)
      setVal((1 - Math.pow(1 - p, 4)) * to)
      if (p < 1) requestAnimationFrame(tick)
      else setVal(to)
    }
    requestAnimationFrame(tick)
  }, [started])

  return <span ref={ref}>{decimals > 0 ? val.toFixed(decimals) : Math.round(val)}{suffix}</span>
}

// ══════════════════════════════════════════════════════════
// SpotlightCard — mouse-tracking gradient spotlight
// ══════════════════════════════════════════════════════════
function SpotlightCard({ children, spotlightColor = 'rgba(61,142,248,0.14)' }) {
  const ref = useRef(null)

  const onMouseMove = e => {
    const rect = ref.current.getBoundingClientRect()
    ref.current.style.setProperty('--mouse-x', ((e.clientX - rect.left) / rect.width  * 100).toFixed(1) + '%')
    ref.current.style.setProperty('--mouse-y', ((e.clientY - rect.top)  / rect.height * 100).toFixed(1) + '%')
    ref.current.style.setProperty('--spotlight-color', spotlightColor)
  }

  return (
    <div ref={ref} className="card-spotlight" onMouseMove={onMouseMove}>
      {children}
    </div>
  )
}

// ══════════════════════════════════════════════════════════
// Nav
// ══════════════════════════════════════════════════════════
function Nav() {
  return (
    <nav className="ln-nav">
      <a href="landing.html" className="ln-logo">Neuro<span>Access</span></a>
      <a href="app.html" className="ln-launch-btn">Launch App →</a>
    </nav>
  )
}

// ══════════════════════════════════════════════════════════
// Hero (100vh)
// ══════════════════════════════════════════════════════════
function Hero() {
  return (
    <section className="ln-hero">
      <div className="aurora-container">
        <Aurora colorStops={['#0c1424', '#3d8ef8', '#25e8e8']} amplitude={1.2} blend={0.6} />
      </div>

      <div className="ln-hero-content">
        <div className="ln-badge">
          <span className="ln-badge-dot" />
          AI-Powered Neuro-Oncology
        </div>

        <div className="ln-title">
          <DecryptedText text="NEUROACCESS" speed={50} maxIterations={14} />
        </div>

        <div className="ln-sub">
          <BlurText text="Brain Tumor Triage, Powered by AI" delay={70} />
        </div>

        <p style={{
          fontFamily: "'DM Sans', sans-serif",
          fontSize: '14px',
          color: 'var(--mut)',
          maxWidth: '460px',
          lineHeight: '1.75',
          margin: '2px 0 8px',
          textAlign: 'center'
        }}>
          Upload MRI scans, extract radiomics features, and get instant clinical triage
          recommendations — all running locally in your browser.
        </p>

        <a href="app.html" className="ln-cta">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <polygon points="2,1 13,7 2,13" fill="white"/>
          </svg>
          Launch App
        </a>
      </div>
    </section>
  )
}

// ══════════════════════════════════════════════════════════
// Stats strip
// ══════════════════════════════════════════════════════════
function Stats() {
  return (
    <section className="ln-stats">
      <div className="ln-stat">
        <div className="ln-stat-val">
          <CountUp to={93.2} decimals={1} duration={2000} />
          <sup>%</sup>
        </div>
        <div className="ln-stat-label">Dice Score — Whole Tumor</div>
      </div>

      <div className="ln-stat">
        <div className="ln-stat-val">
          <CountUp to={45} duration={1800} />
          <sup>+</sup>
        </div>
        <div className="ln-stat-label">Radiomics Features</div>
      </div>

      <div className="ln-stat">
        <div className="ln-stat-val">
          {'< '}<CountUp to={2} duration={1400} />
          <sup>s</sup>
        </div>
        <div className="ln-stat-label">Inference Time</div>
      </div>
    </section>
  )
}

// ══════════════════════════════════════════════════════════
// Features (3 SpotlightCards)
// ══════════════════════════════════════════════════════════
const FEATURE_CARDS = [
  {
    icon: '🧠',
    title: '3D MRI Viewer',
    desc: 'NiiVue WebGL renderer with 4-modality support — FLAIR, T1, T1-CE, T2. Real-time segmentation overlay with per-region visibility toggles.',
    spotlight: 'rgba(37,232,232,0.12)'
  },
  {
    icon: '⚡',
    title: 'AI Radiomics',
    desc: '45+ IBSI-standard features extracted from whole tumor, tumor core, and enhancing tumor regions. Gaussian Naive Bayes survival probability estimation.',
    spotlight: 'rgba(61,142,248,0.15)'
  },
  {
    icon: '🎯',
    title: 'Clinical Triage',
    desc: 'URGENT · ROUTINE · MONITOR output with confidence scoring. Evidence-based thresholds from BraTS 2020 patient cohort analysis.',
    spotlight: 'rgba(61,220,110,0.11)'
  }
]

function Features() {
  return (
    <section className="ln-features">
      <div className="ln-sec-label">Core Capabilities</div>
      <div className="ln-cards">
        {FEATURE_CARDS.map((card, i) => (
          <SpotlightCard key={i} spotlightColor={card.spotlight}>
            <span className="ln-card-icon">{card.icon}</span>
            <div className="ln-card-title">{card.title}</div>
            <div className="ln-card-desc">{card.desc}</div>
          </SpotlightCard>
        ))}
      </div>
    </section>
  )
}

// ══════════════════════════════════════════════════════════
// Footer CTA
// ══════════════════════════════════════════════════════════
function FooterCTA() {
  return (
    <section className="ln-footer-cta">
      <div className="ln-footer-title">Ready to analyze?</div>
      <a href="app.html" className="ln-cta">
        Launch NeuroAccess →
      </a>
      <p className="ln-disclaimer">
        Clinical decision support only. Not a replacement for specialist diagnosis.<br />
        NeuroAccess is a research tool based on the BraTS 2020 dataset.
      </p>
    </section>
  )
}

// ══════════════════════════════════════════════════════════
// Root
// ══════════════════════════════════════════════════════════
function App() {
  return (
    <>
      <Nav />
      <Hero />
      <Stats />
      <Features />
      <FooterCTA />
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)

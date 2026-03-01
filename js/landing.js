import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { motion, useInView, useMotionValue, useSpring } from 'motion/react'
import { Renderer, Program, Mesh, Color, Triangle } from 'ogl'

/* ══════════════════════════════════════════
   AURORA  (React Bits — Backgrounds/Aurora)
   WebGL simplex-noise aurora, color-customised
   for NeuroAccess blue/cyan palette
══════════════════════════════════════════ */
const VERT = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`

const FRAG = `#version 300 es
precision highp float;
uniform float uTime;
uniform float uAmplitude;
uniform vec3 uColorStops[3];
uniform vec2 uResolution;
uniform float uBlend;
out vec4 fragColor;

vec3 permute(vec3 x) {
  return mod(((x * 34.0) + 1.0) * x, 289.0);
}
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1  = (x0.x > x0.y) ? vec2(1.0,0.0) : vec2(0.0,1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy  -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0,i1.y,1.0)) + i.x + vec3(0.0,i1.x,1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m; m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

struct ColorStop { vec3 color; float position; };

#define COLOR_RAMP(colors, factor, finalColor) {                           \
  int index = 0;                                                            \
  for (int i = 0; i < 2; i++) {                                             \
    ColorStop cc = colors[i];                                               \
    bool between = cc.position <= factor;                                   \
    index = int(mix(float(index), float(i), float(between)));               \
  }                                                                         \
  ColorStop cur  = colors[index];                                           \
  ColorStop nxt  = colors[index + 1];                                       \
  float rng      = nxt.position - cur.position;                            \
  float lf       = (factor - cur.position) / rng;                          \
  finalColor = mix(cur.color, nxt.color, lf);                              \
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  ColorStop colors[3];
  colors[0] = ColorStop(uColorStops[0], 0.0);
  colors[1] = ColorStop(uColorStops[1], 0.5);
  colors[2] = ColorStop(uColorStops[2], 1.0);
  vec3 rampColor;
  COLOR_RAMP(colors, uv.x, rampColor);
  float height = snoise(vec2(uv.x * 2.0 + uTime * 0.1, uTime * 0.25)) * 0.5 * uAmplitude;
  height = exp(height);
  height = (uv.y * 2.0 - height + 0.2);
  float intensity = 0.6 * height;
  float midPoint  = 0.20;
  float alpha     = smoothstep(midPoint - uBlend * 0.5, midPoint + uBlend * 0.5, intensity);
  fragColor = vec4(intensity * rampColor * alpha, alpha);
}
`

function Aurora({ colorStops = ['#5227FF','#7cff67','#5227FF'], amplitude = 1.0, blend = 0.5 }) {
  const propsRef = useRef({ colorStops, amplitude, blend })
  propsRef.current = { colorStops, amplitude, blend }
  const ctnDom = useRef(null)

  useEffect(() => {
    const ctn = ctnDom.current
    if (!ctn) return

    const renderer = new Renderer({ alpha: true, premultipliedAlpha: true, antialias: true })
    const gl = renderer.gl
    gl.clearColor(0, 0, 0, 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.canvas.style.backgroundColor = 'transparent'

    let program

    function resize() {
      if (!ctn) return
      const w = ctn.offsetWidth, h = ctn.offsetHeight
      renderer.setSize(w, h)
      if (program) program.uniforms.uResolution.value = [w, h]
    }
    window.addEventListener('resize', resize)

    const geometry = new Triangle(gl)
    if (geometry.attributes.uv) delete geometry.attributes.uv

    program = new Program(gl, {
      vertex: VERT, fragment: FRAG,
      uniforms: {
        uTime:       { value: 0 },
        uAmplitude:  { value: amplitude },
        uColorStops: { value: colorStops.map(hex => { const c = new Color(hex); return [c.r, c.g, c.b] }) },
        uResolution: { value: [ctn.offsetWidth, ctn.offsetHeight] },
        uBlend:      { value: blend }
      }
    })

    const mesh = new Mesh(gl, { geometry, program })
    ctn.appendChild(gl.canvas)

    let rafId = 0
    const tick = t => {
      rafId = requestAnimationFrame(tick)
      program.uniforms.uTime.value      = t * 0.001
      program.uniforms.uAmplitude.value = propsRef.current.amplitude ?? 1.0
      program.uniforms.uBlend.value     = propsRef.current.blend ?? blend
      program.uniforms.uColorStops.value = propsRef.current.colorStops.map(hex => {
        const c = new Color(hex); return [c.r, c.g, c.b]
      })
      renderer.render({ scene: mesh })
    }
    rafId = requestAnimationFrame(tick)
    resize()

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      if (ctn && gl.canvas.parentNode === ctn) ctn.removeChild(gl.canvas)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])

  return <div ref={ctnDom} className="aurora-container" />
}

/* ══════════════════════════════════════════
   BLUR TEXT  (React Bits — TextAnimations/BlurText)
   Word-by-word blur+fade reveal on scroll
══════════════════════════════════════════ */
const buildKeyframes = (from, steps) => {
  const keys = new Set([...Object.keys(from), ...steps.flatMap(s => Object.keys(s))])
  const kf = {}
  keys.forEach(k => { kf[k] = [from[k], ...steps.map(s => s[k])] })
  return kf
}

function BlurText({ text = '', delay = 200, className = '', animateBy = 'words', direction = 'top', threshold = 0.1, rootMargin = '0px', animationFrom, animationTo, easing = t => t, onAnimationComplete, stepDuration = 0.35 }) {
  const elements = animateBy === 'words' ? text.split(' ') : text.split('')
  const [inView, setInView] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!ref.current) return
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setInView(true); obs.unobserve(ref.current) }
    }, { threshold, rootMargin })
    obs.observe(ref.current)
    return () => obs.disconnect()
  }, [threshold, rootMargin])

  const defaultFrom = useMemo(() =>
    direction === 'top'
      ? { filter: 'blur(10px)', opacity: 0, y: -50 }
      : { filter: 'blur(10px)', opacity: 0, y: 50 }
  , [direction])

  const defaultTo = useMemo(() => [
    { filter: 'blur(5px)',  opacity: 0.5, y: direction === 'top' ? 5 : -5 },
    { filter: 'blur(0px)', opacity: 1,   y: 0 }
  ], [direction])

  const fromSnap = animationFrom ?? defaultFrom
  const toSnaps  = animationTo   ?? defaultTo
  const stepCount = toSnaps.length + 1
  const totalDur  = stepDuration * (stepCount - 1)
  const times = Array.from({ length: stepCount }, (_, i) => stepCount === 1 ? 0 : i / (stepCount - 1))

  return (
    <p ref={ref} className={className} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', margin: 0 }}>
      {elements.map((seg, idx) => (
        <motion.span
          key={idx}
          style={{ display: 'inline-block', willChange: 'transform, filter, opacity' }}
          initial={fromSnap}
          animate={inView ? buildKeyframes(fromSnap, toSnaps) : fromSnap}
          transition={{ duration: totalDur, times, delay: (idx * delay) / 1000, ease: easing }}
          onAnimationComplete={idx === elements.length - 1 ? onAnimationComplete : undefined}
        >
          {seg === ' ' ? '\u00A0' : seg}
          {animateBy === 'words' && idx < elements.length - 1 && '\u00A0'}
        </motion.span>
      ))}
    </p>
  )
}

/* ══════════════════════════════════════════
   DECRYPTED TEXT  (React Bits — TextAnimations/DecryptedText)
   Scramble → decode reveal effect
══════════════════════════════════════════ */
function DecryptedText({
  text,
  speed = 50,
  maxIterations = 10,
  sequential = false,
  revealDirection = 'start',
  useOriginalCharsOnly = false,
  characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%',
  className = '',
  parentClassName = '',
  encryptedClassName = '',
  animateOn = 'hover',
  ...props
}) {
  const [displayText, setDisplayText]     = useState(text)
  const [isHovering, setIsHovering]       = useState(false)
  const [isScrambling, setIsScrambling]   = useState(false)
  const [revealedIndices, setRevealedIndices] = useState(new Set())
  const [hasAnimated, setHasAnimated]     = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    let interval
    let currentIteration = 0

    const getNextIndex = revealed => {
      switch (revealDirection) {
        case 'end':    return text.length - 1 - revealed.size
        case 'center': {
          const mid = Math.floor(text.length / 2)
          const off = Math.floor(revealed.size / 2)
          const n   = revealed.size % 2 === 0 ? mid + off : mid - off - 1
          if (n >= 0 && n < text.length && !revealed.has(n)) return n
          for (let i = 0; i < text.length; i++) if (!revealed.has(i)) return i
          return 0
        }
        default: return revealed.size
      }
    }

    const availableChars = useOriginalCharsOnly
      ? Array.from(new Set(text.split(''))).filter(c => c !== ' ')
      : characters.split('')

    const shuffleText = (orig, revealed) => {
      if (useOriginalCharsOnly) {
        const positions = orig.split('').map((char, i) => ({ char, isSpace: char === ' ', index: i, isRevealed: revealed.has(i) }))
        const nonSpace = positions.filter(p => !p.isSpace && !p.isRevealed).map(p => p.char)
        for (let i = nonSpace.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [nonSpace[i], nonSpace[j]] = [nonSpace[j], nonSpace[i]]
        }
        let ci = 0
        return positions.map(p => {
          if (p.isSpace) return ' '
          if (p.isRevealed) return orig[p.index]
          return nonSpace[ci++]
        }).join('')
      }
      return orig.split('').map((char, i) => {
        if (char === ' ') return ' '
        if (revealed.has(i)) return orig[i]
        return availableChars[Math.floor(Math.random() * availableChars.length)]
      }).join('')
    }

    if (isHovering) {
      setIsScrambling(true)
      interval = setInterval(() => {
        setRevealedIndices(prev => {
          if (sequential) {
            if (prev.size < text.length) {
              const next = getNextIndex(prev)
              const newR = new Set(prev)
              newR.add(next)
              setDisplayText(shuffleText(text, newR))
              return newR
            } else { clearInterval(interval); setIsScrambling(false); return prev }
          } else {
            setDisplayText(shuffleText(text, prev))
            currentIteration++
            if (currentIteration >= maxIterations) {
              clearInterval(interval); setIsScrambling(false); setDisplayText(text)
            }
            return prev
          }
        })
      }, speed)
    } else {
      setDisplayText(text)
      setRevealedIndices(new Set())
      setIsScrambling(false)
    }

    return () => { if (interval) clearInterval(interval) }
  }, [isHovering, text, speed, maxIterations, sequential, revealDirection, characters, useOriginalCharsOnly])

  useEffect(() => {
    if (animateOn !== 'view' && animateOn !== 'both') return
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting && !hasAnimated) {
          setIsHovering(true); setHasAnimated(true)
        }
      })
    }, { root: null, rootMargin: '0px', threshold: 0.1 })
    const cur = containerRef.current
    if (cur) obs.observe(cur)
    return () => { if (cur) obs.unobserve(cur) }
  }, [animateOn, hasAnimated])

  const hoverProps = (animateOn === 'hover' || animateOn === 'both')
    ? { onMouseEnter: () => setIsHovering(true), onMouseLeave: () => setIsHovering(false) }
    : {}

  return (
    <motion.span className={parentClassName} ref={containerRef} style={{ display: 'inline-block', whiteSpace: 'pre-wrap' }} {...hoverProps} {...props}>
      <span style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', border: 0 }}>
        {displayText}
      </span>
      <span aria-hidden="true">
        {displayText.split('').map((char, i) => {
          const revealed = revealedIndices.has(i) || !isScrambling || !isHovering
          return (
            <span key={i} className={revealed ? className : encryptedClassName}>
              {char}
            </span>
          )
        })}
      </span>
    </motion.span>
  )
}

/* ══════════════════════════════════════════
   COUNT UP  (React Bits — TextAnimations/CountUp)
   Spring-animated number reveal on scroll
══════════════════════════════════════════ */
function CountUp({ to, from = 0, direction = 'up', delay = 0, duration = 2, className = '', startWhen = true, separator = '', onStart, onEnd }) {
  const ref = useRef(null)
  const motionValue = useMotionValue(direction === 'down' ? to : from)
  const springValue = useSpring(motionValue, {
    damping:   20 + 40 * (1 / duration),
    stiffness: 100 * (1 / duration)
  })
  const isInView = useInView(ref, { once: true, margin: '0px' })

  const getDecimals = n => {
    const s = n.toString()
    if (s.includes('.')) { const d = s.split('.')[1]; if (parseInt(d) !== 0) return d.length }
    return 0
  }
  const maxDec = Math.max(getDecimals(from), getDecimals(to))

  const fmt = useCallback(latest => {
    const opts = {
      useGrouping: !!separator,
      minimumFractionDigits: maxDec > 0 ? maxDec : 0,
      maximumFractionDigits: maxDec > 0 ? maxDec : 0
    }
    const n = Intl.NumberFormat('en-US', opts).format(latest)
    return separator ? n.replace(/,/g, separator) : n
  }, [maxDec, separator])

  useEffect(() => {
    if (ref.current) ref.current.textContent = fmt(direction === 'down' ? to : from)
  }, [from, to, direction, fmt])

  useEffect(() => {
    if (isInView && startWhen) {
      if (typeof onStart === 'function') onStart()
      const t1 = setTimeout(() => motionValue.set(direction === 'down' ? from : to), delay * 1000)
      const t2 = setTimeout(() => { if (typeof onEnd === 'function') onEnd() }, delay * 1000 + duration * 1000)
      return () => { clearTimeout(t1); clearTimeout(t2) }
    }
  }, [isInView, startWhen, motionValue, direction, from, to, delay, onStart, onEnd, duration])

  useEffect(() => {
    const unsub = springValue.on('change', latest => {
      if (ref.current) ref.current.textContent = fmt(latest)
    })
    return () => unsub()
  }, [springValue, fmt])

  return <span className={className} ref={ref} />
}

/* ══════════════════════════════════════════
   SPOTLIGHT CARD  (React Bits — Components/SpotlightCard)
   Mouse-tracking radial-gradient spotlight
══════════════════════════════════════════ */
function SpotlightCard({ children, className = '', spotlightColor = 'rgba(61,142,248,0.12)' }) {
  const divRef = useRef(null)
  const handleMouseMove = e => {
    const rect = divRef.current.getBoundingClientRect()
    divRef.current.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`)
    divRef.current.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`)
    divRef.current.style.setProperty('--spotlight-color', spotlightColor)
  }
  return (
    <div ref={divRef} onMouseMove={handleMouseMove} className={`card-spotlight ${className}`}>
      {children}
    </div>
  )
}

/* ══════════════════════════════════════════
   LANDING PAGE SECTIONS
══════════════════════════════════════════ */

function Nav() {
  return (
    <nav className="ln-nav">
      <span className="ln-logo">Neuro<span>Access</span></span>
      <a href="index.html" className="ln-launch-btn">
        Launch App
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M2.5 7h9M8 4l3.5 3L8 10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </a>
    </nav>
  )
}

function Hero() {
  return (
    <section className="ln-hero">
      <Aurora
        colorStops={['#020c20', '#1a4a9f', '#25e8e8']}
        amplitude={1.3}
        blend={0.55}
      />
      <div className="ln-hero-content">
        <div className="ln-badge">
          <span className="ln-badge-dot" />
          NPU Active · BraTS 2020
        </div>

        <div className="ln-title">
          <BlurText
            text="Brain Tumor Triage AI"
            delay={110}
            animateBy="words"
            direction="top"
            stepDuration={0.45}
          />
        </div>

        <div className="ln-sub">
          <BlurText
            text="Real-time radiomics, segmentation, and survival prediction — in the browser."
            delay={50}
            animateBy="words"
            direction="top"
            stepDuration={0.28}
          />
        </div>

        <a href="index.html" className="ln-cta">
          Launch NeuroAccess
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 8h10M9 5l4 3-4 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </a>
      </div>
    </section>
  )
}

function Stats() {
  return (
    <div className="ln-stats">
      <div className="ln-stat">
        <div className="ln-stat-val">
          <CountUp from={0} to={93.2} duration={2.2} />
          <sup>%</sup>
        </div>
        <div className="ln-stat-label">Avg. Dice Score</div>
      </div>
      <div className="ln-stat">
        <div className="ln-stat-val">
          <CountUp from={0} to={45} duration={1.8} />
          <sup>+</sup>
        </div>
        <div className="ln-stat-label">Radiomics Features</div>
      </div>
      <div className="ln-stat">
        <div className="ln-stat-val">
          <CountUp from={0} to={1.92} duration={1.8} />
          <sup>s</sup>
        </div>
        <div className="ln-stat-label">Inference Time</div>
      </div>
    </div>
  )
}

const FEATURES = [
  {
    icon: '🧠',
    title: '3D MRI Viewer',
    desc: 'NiiVue WebGL viewer supporting FLAIR, T1, T1-CE and T2 modalities with color-coded segmentation overlay.',
    spotlight: 'rgba(37, 232, 232, 0.14)'
  },
  {
    icon: '⚡',
    title: 'AI Radiomics Pipeline',
    desc: '45+ IBSI-validated features per tumor region. Gaussian Naive Bayes survival classification with Spearman-correlated features.',
    spotlight: 'rgba(61, 142, 248, 0.14)'
  },
  {
    icon: '🎯',
    title: 'Clinical Triage',
    desc: 'URGENT · ROUTINE · MONITOR recommendations with confidence scoring and SHORT / MID / LONG survival probability.',
    spotlight: 'rgba(61, 220, 110, 0.14)'
  }
]

function Features() {
  return (
    <section className="ln-features">
      <div className="ln-sec-label">Core Capabilities</div>
      <div className="ln-cards">
        {FEATURES.map((f, i) => (
          <SpotlightCard key={i} spotlightColor={f.spotlight}>
            <span className="ln-card-icon">{f.icon}</span>
            <div className="ln-card-title">{f.title}</div>
            <div className="ln-card-desc">{f.desc}</div>
          </SpotlightCard>
        ))}
      </div>
    </section>
  )
}

function FooterCTA() {
  return (
    <section className="ln-footer-cta">
      <div className="ln-footer-title">Ready to analyze?</div>
      <a href="index.html" className="ln-cta">
        Launch NeuroAccess
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M3 8h10M9 5l4 3-4 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </a>
      <div className="ln-disclaimer">
        Clinical decision support tool only. Does not replace specialist diagnosis or treatment planning.
      </div>
    </section>
  )
}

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

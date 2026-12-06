import GridScan from './components/GridScan'

const STEPS = [
  { n: '01', title: 'Segment', body: 'Maps whole tumor, core and enhancing regions in 3D from multi-sequence MRI.' },
  { n: '02', title: 'Characterize', body: 'Measures shape, volume and tissue signal into prognostic radiomic features.' },
  { n: '03', title: 'Prioritize', body: 'Estimates the survival outlook and recommends how urgently to refer.' },
]

export default function App() {
  return (
    <div className="landing">
      <GridScan
        linesColor="#16294d"
        scanColor="#5aa2ff"
        scanOpacity={0.5}
        gridScale={0.1}
        bloomOpacity={0.4}
        scanGlow={0.6}
        scanDuration={2.5}
        scanDelay={1.5}
        scanDirection="pingpong"
        sensitivity={0.35}
        noiseIntensity={0.006}
      />

      <main className="landing-content">
        <span className="landing-eyebrow">Brain tumor triage support</span>
        <h1 className="landing-title">
          Neuro<span>Access</span>
        </h1>
        <p className="landing-desc">
          From MRI to a triage recommendation in seconds, so the patients who need a
          neuro-oncologist first are seen first.
        </p>

        <div className="landing-cta">
          <a href="/app.html" className="landing-btn">
            Open workstation
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
          <a href="/app.html?demo=1" className="landing-btn landing-btn--ghost">
            Try a demo case
          </a>
        </div>

        <ol className="landing-steps">
          {STEPS.map((s) => (
            <li key={s.n}>
              <span className="landing-step-n">{s.n}</span>
              <h2>{s.title}</h2>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </main>

      <footer className="landing-foot">
        Research prototype. Not a medical device. Outputs require review by a qualified clinician.
      </footer>
    </div>
  )
}

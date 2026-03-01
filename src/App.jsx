import GridScan from './components/GridScan'

export default function App() {
  return (
    <div className="landing">
      <GridScan
        linesColor="#1a3a6e"
        scanColor="#25e8e8"
        scanOpacity={0.6}
        gridScale={0.1}
        bloomOpacity={0.5}
        scanGlow={0.7}
        scanDuration={2.5}
        scanDelay={1.5}
        scanDirection="pingpong"
        sensitivity={0.35}
        noiseIntensity={0.006}
      />
      <div className="landing-content">
        <h1 className="landing-title">NeuroAccess</h1>
        <p className="landing-desc">
          Brain tumor triage and survival prediction, powered by AI.
        </p>
        <a href="/app.html" className="landing-btn">
          Launch App
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path
              d="M3 8h10M9 5l4 3-4 3"
              stroke="white"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>
      </div>
    </div>
  )
}

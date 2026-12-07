import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

/**
 * 404 Not Found Page
 * Editorial composition inspired by the architectural "Are you / lost? 4 [0] 4 [ ... ]"
 * reference, adapted seamlessly to ChatRoom's Cream & Citrus (light) and Galaxy Dark themes.
 */
export default function NotFound() {
  const stageRef = useRef(null);
  const [gazeOffset, setGazeOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const prevTitle = document.title;
    document.title = '404 · Page Not Found · ChatRoom';
    return () => {
      document.title = prevTitle;
    };
  }, []);

  const handlePointerMove = (e) => {
    if (!stageRef.current) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2;
    setGazeOffset({
      x: Math.max(-0.55, Math.min(0.55, nx * 0.55)),
      y: Math.max(-0.65, Math.min(0.65, ny * 0.65)),
    });
  };

  const handlePointerLeave = () => {
    setGazeOffset({ x: 0, y: 0 });
  };

  return (
    <section
      ref={stageRef}
      className="notfound-page"
      aria-labelledby="notfound-heading"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Subtle theme-matched ambient glow (matches Home.jsx without cluttering the stage) */}
      <div className="ambient-glow-orb notfound-orb-1" aria-hidden="true" />
      <div className="ambient-glow-orb notfound-orb-2" aria-hidden="true" />

      <div className="notfound-stage">
        {/* ── Row 1: Split Display Question ───────────────────────── */}
        <header className="notfound-top-row">
          <h1 id="notfound-heading" className="notfound-question notfound-question--left">
            Are you
          </h1>
          <span className="notfound-question notfound-question--right" aria-hidden="true">
            lost?
          </span>
          <span className="notfound-sr-only">lost? Error 404 — Page not found.</span>
        </header>

        {/* ── Row 2: Giant Geometric 4  [Pixel 0 + Wandering Dot]  4 ─ */}
        <div className="notfound-hero-row" aria-hidden="true">
          <span className="notfound-digit notfound-digit--left">4</span>

          <div className="notfound-zero-wrap">
            <svg
              className="notfound-zero-svg"
              viewBox="0 0 9 11"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Crisp chamfered 9x11 pixel-art "0" frame */}
              <path
                className="notfound-zero-frame"
                fillRule="evenodd"
                clipRule="evenodd"
                fill="currentColor"
                d="M3 0H8V1H9V8H8V9H7V10H6V11H1V10H0V3H1V2H2V1H3V0ZM4 1V2H3V3H2V4H1V9H2V10H5V9H6V8H7V7H8V2H7V1H4Z"
              />
              {/* Curious scanning accent dot gliding inside the hollow center */}
              <g
                className="notfound-zero-gaze"
                style={{
                  transform: `translate(${gazeOffset.x}px, ${gazeOffset.y}px)`,
                }}
              >
                <circle
                  className="notfound-zero-dot"
                  cx="4.5"
                  cy="5.5"
                  r="0.72"
                />
              </g>
            </svg>
          </div>

          <span className="notfound-digit notfound-digit--right">4</span>
        </div>

        {/* ── Row 3: Code-Bracket Framing [  Message + CTA  ] ──────── */}
        <footer className="notfound-bottom-row">
          <span className="notfound-bracket notfound-bracket--left" aria-hidden="true">
            [
          </span>

          <div className="notfound-message-stack">
            <p className="notfound-copy">
              The page you were
              <br />
              looking for is not found.
            </p>

            <Link to="/" className="notfound-cta-btn">
              <svg
                className="notfound-cta-arrow"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 8h10" />
                <path d="M9 4l4 4-4 4" />
              </svg>
              <span>GO BACK HOME</span>
            </Link>
          </div>

          <span className="notfound-bracket notfound-bracket--right" aria-hidden="true">
            ]
          </span>
        </footer>
      </div>
    </section>
  );
}

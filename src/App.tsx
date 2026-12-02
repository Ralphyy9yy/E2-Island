import React, { useEffect, useRef, useState } from 'react';
import { GameEngine, HudState } from './game/GameEngine';
import { TouchControls } from './TouchControls';
import { Minimap } from './Minimap';

const INITIAL_HUD: HudState = {
  mode: 'walk',
  flight: 'off',
  biome: 'Main Street',
  speedKmh: 0,
  altitude: 3,
  nearbyVehicle: null,
  nearArcade: false,
  playerX: 0,
  playerZ: 36,
  headingRad: Math.PI,
  muted: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [showControls, setShowControls] = useState(() => !window.matchMedia('(any-pointer: coarse)').matches);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new GameEngine(mountRef.current, (state) => {
      setHud(state);
    });
    engineRef.current = engine;
    engine.init();

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setShowControls((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const toggleMute = () => {
    if (!engineRef.current) return;
    const next = !muted;
    engineRef.current.sound.setMuted(next);
    setMuted(next);
  };

  return (
    <div className="game-screen" style={{ position: 'relative', width: '100vw', overflow: 'hidden' }}>
      {/* 3D Canvas Mount */}
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

      {/* TOP-LEFT: Location Badge, Biome & Mini-Map */}
      <div
        className="location-hud"
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          pointerEvents: 'none',
        }}
      >
        <div
          className="hud-glass"
          style={{
            padding: '10px 16px',
            borderRadius: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: '#14b8a6',
                boxShadow: '0 0 8px #14b8a6',
              }}
            />
            <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.06em' }}>
              E2 WORLD — E2 Island
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, color: '#cbd5e1' }}>
            <span>
              Biome: <strong style={{ color: '#facc15' }}>{hud.biome}</strong>
            </span>
            <span>•</span>
            <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>{hud.speedKmh} km/h</span>
            <span>•</span>
            <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>ALT {hud.altitude}m</span>
          </div>
        </div>

        <Minimap hud={hud} />
      </div>

      {/* TOP-RIGHT: Controls Toggle, Camera Reset, Audio & Respawn */}
      <div
        className="tools-hud"
        style={{
          position: 'absolute',
          top: 16,
          right: 16,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 10,
        }}
      >
        <div className="tools-row" style={{ display: 'flex', gap: 8 }}>
          {hud.mode === 'walk' && <button className="hud-btn desktop-flight" onClick={() => engineRef.current?.toggleFlight()} title="Toggle personal flight (F)">
            <span className="kbd">F</span> {hud.flight === 'off' ? 'Fly' : hud.flight === 'landing' ? 'Hover' : 'Land'}
          </button>}
          <button className="hud-btn" onClick={toggleMute} title="Toggle Sound">
            {muted ? '🔇 Muted' : '🔊 Sound'}
          </button>
          <button
            className="hud-btn"
            onClick={() => engineRef.current?.resetCameraZoom()}
            title="Reset Camera Zoom"
          >
            📷 Reset Cam
          </button>
          <button
            className="hud-btn"
            onClick={() => engineRef.current?.respawnMainStreet()}
            title="Respawn on Main Street (R)"
          >
            <span className="kbd">R</span> Respawn
          </button>
          <button
            className="hud-btn"
            onClick={() => setShowControls((s) => !s)}
            title="Toggle Controls (H)"
          >
            <span className="kbd">H</span> {showControls ? 'Hide' : 'Controls'}
          </button>
        </div>

        {showControls && (
          <div
            className="hud-glass"
            style={{
              padding: '12px 14px',
              borderRadius: 14,
              fontSize: 12,
              lineHeight: 1.65,
              width: 248,
            }}
          >
            <div style={{ fontWeight: 800, marginBottom: 4, color: '#99f6e4' }}>
              CONTROLS
            </div>
            <div className="touch-help">Use the left stick to move or steer. Tap Fly to take off, then hold Up or Down to change height. Tap Land to descend onto solid ground. Tap Ride near a vehicle. Swipe to look; pinch to zoom.</div>
            <div className="keyboard-help">
            <div><span className="kbd">F</span> Fly / Land · Space up · Shift down</div>
            <div>
              <span className="kbd">W A S D</span> Move / Steer / Pitch
            </div>
            <div>
              <span className="kbd">Space</span> Jump / Boost
            </div>
            <div>
              <span className="kbd">Shift</span> Sprint / Brake / Slow
            </div>
            <div>
              <span className="kbd">E</span> Enter / Exit Vehicle
            </div>
            <div>
              <span className="kbd">Drag / Wheel</span> Orbit & Zoom
            </div>
            </div>
          </div>
        )}
      </div>

      {/* ARCADE PROXIMITY BANNER */}
      {hud.nearArcade && (
        <div
          className="hud-glass"
          style={{
            position: 'absolute',
            top: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 20px',
            borderRadius: 14,
            borderColor: '#ec4899',
            boxShadow: '0 0 24px rgba(236, 72, 153, 0.45)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span style={{ fontSize: 18 }}>🕹️</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#f472b6' }}>
              E2 RETRO ARCADE
            </div>
            <div style={{ fontSize: 11, color: '#e2e8f0' }}>
              Neon cabinets humming! Try flying the Jetplane to the Sky Islands!
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: Contextual vehicle interaction */}
      {hud.flight !== 'off' && <div className="flight-status" role="status">
        {hud.flight === 'landing' ? 'Landing — move over solid ground' : <>
          <span className="keyboard-help">Flying — Space to rise · Shift to descend</span>
          <span className="touch-help">Flying — hold Up or Down</span>
        </>}
      </div>}
      <div
        className="vehicle-prompt"
        style={{
          position: 'absolute',
          bottom: 20,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {(hud.nearbyVehicle || hud.mode !== 'walk') && (
          <div
            className="hud-glass"
            style={{
              padding: '6px 14px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              borderColor: '#facc15',
            }}
          >
            <span className="kbd" style={{ background: '#facc15', color: '#0f172a' }}>
              E
            </span>
            <span>
              {hud.mode === 'walk' && hud.nearbyVehicle
                ? `Enter ${hud.nearbyVehicle.label}`
                : 'Exit Vehicle'}
            </span>
          </div>
        )}


      </div>
      <TouchControls engine={engineRef} hud={hud} />
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { GameEngine, GameMode, HudState } from './game/GameEngine';

const INITIAL_HUD: HudState = {
  mode: 'walk',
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

const HOTBAR_ITEMS: { mode: GameMode; key: string; label: string; icon: string }[] = [
  { mode: 'walk', key: '1', label: 'Walk', icon: '🏃' },
  { mode: 'bike', key: '2', label: 'Bike', icon: '🏍️' },
  { mode: 'boat', key: '3', label: 'Boat', icon: '🚤' },
  { mode: 'jetplane', key: '4', label: 'Jetplane', icon: '✈️' },
];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [showControls, setShowControls] = useState(true);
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

  // Convert world coords (-120..120) to mini-map percentage (0..100)
  const mapX = Math.max(4, Math.min(96, ((hud.playerX + 120) / 240) * 100));
  const mapZ = Math.max(4, Math.min(96, ((hud.playerZ + 120) / 240) * 100));

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {/* 3D Canvas Mount */}
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

      {/* TOP-LEFT: Location Badge, Biome & Mini-Map */}
      <div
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

        {/* Compact Mini-Map */}
        <div
          className="hud-glass"
          style={{
            width: 126,
            height: 126,
            borderRadius: 14,
            position: 'relative',
            overflow: 'hidden',
            background: 'rgba(14, 116, 144, 0.55)',
          }}
        >
          {/* Island Footprint */}
          <div
            style={{
              position: 'absolute',
              left: '18%',
              top: '21%',
              width: '64%',
              height: '58%',
              background: '#4ade80',
              border: '2px solid #fde68a',
              borderRadius: 6,
            }}
          />
          {/* Main Street */}
          <div
            style={{
              position: 'absolute',
              left: '46%',
              top: '25%',
              width: '8%',
              height: '50%',
              background: '#334155',
            }}
          />
          {/* Arcade marker */}
          <div
            style={{
              position: 'absolute',
              left: '39%',
              top: '48%',
              width: 7,
              height: 7,
              borderRadius: 2,
              background: '#ec4899',
            }}
          />
          {/* Airstrip */}
          <div
            style={{
              position: 'absolute',
              left: '65%',
              top: '31%',
              width: '8%',
              height: '32%',
              background: '#64748b',
            }}
          />
          {/* Player Dot */}
          <div
            style={{
              position: 'absolute',
              left: `${mapX}%`,
              top: `${mapZ}%`,
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: '#facc15',
              border: '2px solid #ffffff',
              transform: 'translate(-50%, -50%)',
              boxShadow: '0 0 8px #facc15',
            }}
          />
        </div>
      </div>

      {/* TOP-RIGHT: Controls Toggle, Camera Reset, Audio & Respawn */}
      <div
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
        <div style={{ display: 'flex', gap: 8 }}>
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
              <span className="kbd">1 - 4</span> Quick-Switch Mode
            </div>
            <div>
              <span className="kbd">Drag / Wheel</span> Orbit & Zoom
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

      {/* BOTTOM-CENTER: Contextual [E] Prompt + Vehicle Hotbar */}
      <div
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

        <div
          className="hud-glass"
          style={{
            padding: 6,
            borderRadius: 16,
            display: 'flex',
            gap: 8,
          }}
        >
          {HOTBAR_ITEMS.map((item) => (
            <button
              key={item.mode}
              className={`hotbar-slot ${hud.mode === item.mode ? 'active' : ''}`}
              onClick={() => engineRef.current?.switchMode(item.mode)}
            >
              <span className="kbd">{item.key}</span>
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import type { GameEngine, HudState } from './game/GameEngine';

export function TouchControls({ engine, hud }: { engine: React.MutableRefObject<GameEngine | null>; hud: HudState }) {
  const pointer = useRef<number | null>(null);
  const [stick, setStick] = useState({ x: 0, y: 0 });
  const reset = () => { pointer.current = null; setStick({ x: 0, y: 0 }); engine.current?.setTouchMove(0, 0); };
  useEffect(() => {
    const hidden = () => { if (document.hidden) reset(); };
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', hidden);
      engine.current?.setTouchMove(0, 0);
    };
  }, []);
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return;
    const box = event.currentTarget.getBoundingClientRect();
    let x = (event.clientX - box.left - box.width / 2) / (box.width * 0.32);
    let y = (event.clientY - box.top - box.height / 2) / (box.width * 0.32);
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    setStick({ x: x * box.width * 0.28, y: y * box.width * 0.28 });
    const scale = length < 0.12 ? 0 : (Math.min(length, 1) - 0.12) / (0.88 * Math.min(length, 1));
    engine.current?.setTouchMove(-y * scale, -x * scale);
  };
  const hold = (action: 'Space' | 'ShiftLeft' | 'KeyQ') => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      engine.current?.setTouchAction(action, true);
    },
    onPointerUp: () => engine.current?.setTouchAction(action, false),
    onPointerCancel: () => engine.current?.setTouchAction(action, false),
    onLostPointerCapture: () => engine.current?.setTouchAction(action, false),
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
  });
  return <div className="touch-controls">
    <div className="touch-stick" role="group" aria-label={hud.mode === 'jetplane' ? 'Steer and pitch' : 'Move and steer'}
      onPointerDown={event => {
        if (pointer.current !== null) return;
        event.preventDefault(); pointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        engine.current?.sound.init(); move(event);
      }}
      onPointerMove={move}
      onPointerUp={event => { if (event.pointerId === pointer.current) reset(); }}
      onPointerCancel={event => { if (event.pointerId === pointer.current) reset(); }}
      onLostPointerCapture={event => { if (event.pointerId === pointer.current) reset(); }}>
      <span className="touch-stick-label">{hud.mode === 'jetplane' ? 'STEER / PITCH' : 'MOVE / STEER'}</span>
      <div className="touch-thumb" style={{ transform: `translate(${stick.x}px, ${stick.y}px)` }} />
    </div>
    <div className="touch-actions">
      <div className="touch-action-row">
      {hud.bikeFlying && <button className="touch-action" {...hold('KeyQ')}>Up</button>}
      {(hud.nearbyVehicle || hud.mode !== 'walk') && <button className="touch-action touch-enter"
        onClick={() => engine.current?.interact()}>{hud.mode === 'walk' ? 'Ride' : 'Exit'}</button>}
      </div>
      <div className="touch-action-row">
        <button className="touch-action" {...hold('ShiftLeft')}>{hud.bikeFlying ? 'Down' : hud.gliding ? 'Dive' : hud.mode === 'walk' ? 'Sprint' : 'Brake'}</button>
        {hud.mode==='bike' ? <button className="touch-action touch-primary" onClick={() => engine.current?.toggleBikeFlight()}>{hud.bikeFlying ? 'Land' : 'Fly'}</button> : <button className="touch-action touch-primary" {...hold('Space')}>{hud.gliding ? 'Flare' : hud.mode === 'walk' ? 'Jump' : 'Boost'}</button>}
      </div>
    </div>
    <div className="touch-camera-hint">Swipe the scene to look · Pinch to zoom</div>
  </div>;
}

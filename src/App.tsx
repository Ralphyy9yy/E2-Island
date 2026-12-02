import { useEffect, useRef, useState } from 'react';
import { GameEngine, HudState } from './game/GameEngine';
import { TouchControls } from './TouchControls';
import { Minimap } from './Minimap';

const INITIAL_HUD: HudState = {
  mode:'walk',gliding:false,bikeFlying:false,biome:'Main Street',speedKmh:0,altitude:3,
  nearbyVehicle:null,nearArcade:false,playerX:0,playerZ:62,headingRad:Math.PI,muted:false,
};

export default function App() {
  const mountRef=useRef<HTMLDivElement|null>(null);
  const engineRef=useRef<GameEngine|null>(null);
  const [hud,setHud]=useState<HudState>(INITIAL_HUD);
  const [showControls,setShowControls]=useState(false);
  const [muted,setMuted]=useState(false);
  useEffect(()=>{
    if(!mountRef.current)return;
    const engine=new GameEngine(mountRef.current,setHud);
    engineRef.current=engine;engine.init();
    const onKey=(event:KeyboardEvent)=>{
      if(event.code==='KeyH'&&!event.repeat)setShowControls(visible=>!visible);
      if(event.code==='Escape')setShowControls(false);
    };
    window.addEventListener('keydown',onKey);
    return ()=>{window.removeEventListener('keydown',onKey);engine.dispose();engineRef.current=null;};
  },[]);
  const toggleMute=()=>{
    if(!engineRef.current)return;
    engineRef.current.sound.setMuted(!muted);setMuted(!muted);
  };
  return <main className="game-screen" aria-label="E2 Island exploration game">
    <div className="game-canvas" ref={mountRef}/>
    <div className="hud-top">
      <section className="location-hud" aria-label="Location and speed">
        <div className="location-card hud-glass">
          <div className="location-title">E2 WORLD <span className="location-subtitle">/ E2 Island</span></div>
          <div className="location-stats">
            <strong>{hud.biome}</strong>
            <span>{hud.speedKmh} <small>km/h</small></span>
            <span><small>ALT</small> {hud.altitude} <small>m</small></span>
          </div>
        </div>
        <Minimap hud={hud}/>
      </section>
      <section className="tools-hud" aria-label="Game actions">
        <div className="tools-row">
          <button className="hud-btn" onClick={toggleMute} aria-pressed={muted} title="Mute or unmute sound">{muted?'Unmute':'Sound'}</button>
          <button className="hud-btn" onClick={()=>engineRef.current?.resetCameraZoom()} title="Reset camera zoom and tilt">Camera</button>
          <button className="hud-btn" onClick={()=>engineRef.current?.respawnMainStreet()} title="Return to the starting bridge (R)">Respawn</button>
          <button className={`hud-btn ${showControls?'is-active':''}`} onClick={()=>setShowControls(visible=>!visible)}
            aria-expanded={showControls} aria-controls="controls-panel" title="Show controls (H)">{showControls?'Close':'Help'}</button>
        </div>
        {showControls && <section id="controls-panel" className="controls-panel hud-glass" aria-label="Controls">
          <div className="controls-heading"><strong>Controls</strong><span className="keyboard-help">H to close</span></div>
          <dl className="control-list keyboard-help">
            <div><dt>Move / steer</dt><dd>W A S D</dd></div>
            <div><dt>{hud.mode==='bike'?'Fly / land':'Jump / boost'}</dt><dd>Space</dd></div>
            <div><dt>{hud.bikeFlying?'Descend':'Sprint / brake'}</dt><dd>Shift</dd></div>
            {hud.bikeFlying && <div><dt>Climb</dt><dd>Q</dd></div>}
            <div><dt>Enter / exit</dt><dd>E</dd></div>
            <div><dt>Look / zoom</dt><dd>Drag / wheel</dd></div>
          </dl>
          <dl className="control-list touch-help">
            <div><dt>Move / steer</dt><dd>Left stick</dd></div>
            <div><dt>Look / zoom</dt><dd>Swipe / pinch</dd></div>
            <div><dt>Actions</dt><dd>Tap Fly; hold others</dd></div>
            <div><dt>Enter / exit</dt><dd>Ride / Exit</dd></div>
          </dl>
          {hud.mode==='bike' && <p className="control-tip">Space / Fly toggles sustained flight. Q / Up climbs; Shift / Down descends. Land switches flight off. Ride straight onto water to float. Press E / Exit in the air to jump off and deploy glider wings.</p>}
          {hud.mode==='jetplane' && <p className="control-tip">Exit high above the ground to deploy glider wings.</p>}
          {hud.gliding && <p className="control-tip">Steer toward land. Flare slows descent; Dive descends faster.</p>}
        </section>}
      </section>
    </div>
    <div className="world-notices" aria-live="polite">
      {hud.nearArcade && <div className="world-notice arcade-notice">E2 Retro Arcade</div>}
      {hud.bikeFlying && <div className="world-notice">Bike flight: Up to climb, Down to descend</div>}
      {hud.gliding && <div className="world-notice">Wings deployed · steer toward land</div>}
    </div>
    {(hud.nearbyVehicle||hud.mode!=='walk') && <div className="vehicle-prompt hud-glass">
      <span className="kbd">E</span>
      <span>{hud.mode==='walk'&&hud.nearbyVehicle?`Ride ${hud.nearbyVehicle.label}`:'Exit vehicle'}</span>
    </div>}
    <TouchControls engine={engineRef} hud={hud}/>
  </main>;
}

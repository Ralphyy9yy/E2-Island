import type { HudState } from './game/GameEngine';

export function Minimap({ hud }: { hud: HudState }) {
  const x = Math.max(-109, Math.min(109, hud.playerX));
  const z = Math.max(-102, Math.min(109, hud.playerZ));
  return <div className="minimap" aria-label={`Island map. You are at ${hud.biome}.`}>
    <svg viewBox="-120 -120 240 240" role="img" aria-label="North-up island map">
      <defs>
        <radialGradient id="map-water"><stop stopColor="#246c9c"/><stop offset="1" stopColor="#102c4b"/></radialGradient>
      </defs>
      <rect x="-120" y="-120" width="240" height="240" fill="url(#map-water)"/>
      <g fill="none" stroke="#82bdd1" strokeOpacity=".13" strokeWidth="1">
        <rect x="-85" y="-79" width="170" height="154" rx="9"/>
        <rect x="-93" y="-87" width="186" height="170" rx="15"/>
      </g>
      <rect x="-76" y="-70" width="152" height="136" fill="#c6ad77"/>
      <rect x="-70" y="-64" width="140" height="124" fill="#638653"/>
      <rect x="-68" y="-62" width="136" height="120" fill="#496f47"/>
      <rect x="-15" y="-58" width="30" height="114" fill="#b2aa94"/>
      <rect x="-10" y="-58" width="20" height="114" fill="#787f7c"/>
      <rect x="-9" y="56" width="18" height="23.4" fill="#c7bda6" stroke="#ede2c8" strokeWidth="1"/>
      <rect x="36" y="-44" width="22" height="76" fill="#344754"/>
      <path d="M47 -38 V26" stroke="#d1c8a1" strokeWidth="1.6" strokeDasharray="5 5"/>
      <path d="M16 56 H25 V68 H35.5 V73.5 H25 V76.5 H16 Z" fill="#b78b5d"/>
      <g fill="#d0bca0" stroke="#80745f" strokeWidth="1">
        <rect x="-27" y="-26" width="10.8" height="12.6"/>
        <rect x="-27" y="20" width="10.8" height="12.6"/>
        <rect x="16" y="-24" width="10.8" height="12.6"/>
        <rect x="16" y="-2" width="10.8" height="14.4"/>
        <rect x="16" y="22" width="10.8" height="12.6"/>
      </g>
      <rect x="-29" y="-4" width="13.5" height="16.5" fill="#986baf"/>
      <path d="M-12 44 H12" stroke="#e3c986" strokeWidth="3"/>
      <g fill="#315c3d">
        {[-46,-32,36,48].map(y => <g key={y}><circle cx="-14.5" cy={y} r="3.2"/><circle cx="14.5" cy={y} r="3.2"/></g>)}
      </g>
      <g transform={`translate(${x} ${z}) rotate(${-hud.headingRad * 180 / Math.PI})`}>
        <circle r="9" fill="#061c30" fillOpacity=".65"/>
        <path d="M0 7 L-5 -5 L0 -2 L5 -5 Z" fill="#ffe08b" stroke="#fff8df" strokeWidth="1.3" strokeLinejoin="round"/>
      </g>
      <text x="0" y="-101" fill="#dce9ed" fontSize="16" fontFamily="system-ui" fontWeight="700" textAnchor="middle">N</text>
    </svg>
    <span className="minimap-caption">{Math.abs(hud.playerX) > 109 || Math.abs(hud.playerZ) > 109 ? 'Beyond map edge' : hud.biome}</span>
  </div>;
}

import React from 'react';
import {
  Camera,
  CloudRain,
  Crosshair,
  FastForward,
  MapPin,
  Pause,
  Play,
  Plane,
  RotateCcw,
  Shield,
  Snowflake,
  Sun,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { ENEMY_MAP } from '../data/enemies';
import { PresidentId, presidentPortraitUrl } from '../data/presidents';
import { WAVES } from '../data/waves';
import { CameraPreset } from '../game/renderer/Battlefield3DRenderer';
import { GameHUDState } from '../game/types';

interface TopHudBarProps {
  hud: GameHUDState;
  muted: boolean;
  cameraPreset: CameraPreset;
  onCycleCamera: () => void;
  onToggleSpeed: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onCycleWeather: () => void;
  onOpenMaps: () => void;
  presidentId: PresidentId;
  presidentName: string;
  onOpenPresidents: () => void;
  onRestart: () => void;
  onAirIntelHover: (hovering: boolean) => void;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  hud,
  muted,
  cameraPreset,
  onCycleCamera,
  onToggleSpeed,
  onTogglePause,
  onToggleMute,
  onCycleWeather,
  onOpenMaps,
  presidentId,
  presidentName,
  onOpenPresidents,
  onRestart,
  onAirIntelHover,
}) => {
  const displayWaveIdx = hud.waveActive
    ? Math.max(0, hud.wave - 1)
    : Math.min(WAVES.length - 1, hud.wave);
  const waveInfo = WAVES[displayWaveIdx];

  const hasAir = waveInfo.groups.some((g) => ENEMY_MAP[g.enemyId].domain === 'air');
  const hasArmor = waveInfo.groups.some((g) => ENEMY_MAP[g.enemyId].armor >= 0.35);
  const hasStealth = waveInfo.groups.some((g) => ENEMY_MAP[g.enemyId].traits.includes('stealth'));
  const hasBoss = waveInfo.groups.some((g) => ENEMY_MAP[g.enemyId].traits.includes('boss'));

  const hqPct = Math.round((hud.hqHealth / hud.maxHqHealth) * 100);

  return (
    <header className="h-12 shrink-0 bg-[#121713] border-b border-stone-700/70 px-3 flex items-center justify-between gap-2 text-xs">
      {/* Left: Title & Core Resources */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="hidden md:flex items-center gap-1.5 pr-2 border-r border-stone-700/70">
          <Crosshair className="w-4 h-4 text-amber-400" />
          <div className="leading-tight">
            <div className="font-bold tracking-wider text-stone-100 text-[11px]">IRON CORRIDOR</div>
            <div className="text-[9px] text-stone-400 uppercase tracking-widest">US Defense Command</div>
          </div>
        </div>

        {/* White House Integrity */}
        <div className="flex items-center gap-2 bg-stone-900/90 border border-stone-700/60 rounded px-2.5 py-1">
          <Shield
            className={`w-4 h-4 ${
              hqPct > 50 ? 'text-emerald-400' : hqPct > 25 ? 'text-amber-400' : 'text-red-500 animate-pulse'
            }`}
          />
          <div>
            <div className="text-[9px] text-stone-400 uppercase leading-none">White House</div>
            <div className="font-mono font-bold text-stone-100 leading-tight">
              {hud.hqHealth}/{hud.maxHqHealth}
            </div>
          </div>
        </div>

        <button
          onClick={onOpenPresidents}
          className="flex items-center gap-2 bg-stone-900/90 border border-amber-500/45 rounded px-2 py-0.5 hover:border-amber-400 hover:bg-stone-800 transition cursor-pointer"
          title="Choose which president stands on the White House roof"
        >
          <img
            src={presidentPortraitUrl(presidentId)}
            alt=""
            className="w-7 h-8 object-cover object-top rounded-sm border border-stone-600 shrink-0"
          />
          <div className="text-left leading-tight">
            <div className="text-[9px] text-amber-400/90 uppercase tracking-wider">President</div>
            <div className="font-bold text-stone-100">{presidentName}</div>
          </div>
        </button>

        {/* Funds */}
        <div className="flex items-center gap-1.5 bg-stone-900/90 border border-amber-500/35 rounded px-2.5 py-1">
          <span className="font-mono font-bold text-amber-400 text-sm">$</span>
          <div>
            <div className="text-[9px] text-stone-400 uppercase leading-none">Funds</div>
            <div className="font-mono font-bold text-amber-300 leading-tight">{hud.funds}</div>
          </div>
        </div>

        {/* Wave & Intel */}
        <div className="flex items-center gap-2 bg-stone-900/90 border border-stone-700/60 rounded px-2.5 py-1">
          <div>
            <div className="text-[9px] text-stone-400 uppercase leading-none">
              {hud.waveActive ? 'Active Wave' : 'Next Wave'}
            </div>
            <div className="font-mono font-bold text-stone-100 leading-tight">
              {hud.waveActive ? hud.wave : Math.min(hud.wave + 1, hud.totalWaves)}/{hud.totalWaves}
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1 pl-1.5 border-l border-stone-700/60">
            {hasArmor && (
              <span className="px-1.5 py-0.5 rounded bg-orange-950/90 border border-orange-500/40 text-orange-300 text-[10px] font-semibold">
                ARMOR
              </span>
            )}
            {hasAir && (
              <span
                onMouseEnter={() => onAirIntelHover(true)}
                onMouseLeave={() => onAirIntelHover(false)}
                className="px-1.5 py-0.5 rounded bg-sky-950/90 border border-sky-400/50 text-sky-300 text-[10px] font-semibold flex items-center gap-0.5 cursor-help"
                title="Hover to inspect direct aerial flight corridors"
              >
                <Plane className="w-2.5 h-2.5" /> AIR
              </span>
            )}
            {hasStealth && (
              <span className="px-1.5 py-0.5 rounded bg-purple-950/90 border border-purple-400/50 text-purple-300 text-[10px] font-semibold">
                STEALTH
              </span>
            )}
            {hasBoss && (
              <span className="px-1.5 py-0.5 rounded bg-red-950/90 border border-red-500/60 text-red-300 text-[10px] font-bold">
                BOSS
              </span>
            )}
            {!hasArmor && !hasAir && !hasStealth && !hasBoss && (
              <span className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-600 text-stone-300 text-[10px] font-semibold">
                GROUND
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Playback & System Controls */}
      <div className="flex items-center gap-1.5">
        <div className="hidden lg:flex items-center gap-1 text-[11px] text-stone-400 font-mono mr-1">
          <span>KILLS:</span>
          <span className="text-stone-200 font-bold">{hud.kills}</span>
        </div>

        <button
          onClick={onOpenMaps}
          className="flex items-center gap-1 px-2 py-1.5 rounded border bg-stone-900 border-stone-700 text-stone-200 hover:border-amber-400/70 hover:bg-stone-800 transition cursor-pointer font-mono text-[11px]"
          title="Switch Operations Theater / Map"
        >
          <MapPin className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden md:inline max-w-[110px] truncate">{hud.mapName}</span>
          <span className="md:hidden">MAPS</span>
        </button>

        <button
          onClick={onCycleCamera}
          className="flex items-center gap-1 px-2 py-1.5 rounded border bg-emerald-950/70 border-emerald-500/45 text-emerald-200 hover:bg-emerald-900/70 transition cursor-pointer font-mono text-[11px]"
          title="Cycle 3D Camera Angle (C) — Scroll to Zoom, Shift+Drag to Orbit"
        >
          <Camera className="w-3.5 h-3.5 text-emerald-300" />
          <span className="hidden sm:inline uppercase">
            {cameraPreset === 'tactical' ? '3D ANGLE' : cameraPreset === 'cinematic' ? '3D LOW' : '3D TOP'}
          </span>
        </button>

        <button
          onClick={onCycleWeather}
          className="flex items-center gap-1 px-2 py-1.5 rounded border bg-stone-900 border-stone-700 text-stone-200 hover:bg-stone-800 transition cursor-pointer font-mono text-[11px]"
          title="Cycle Battlefield Weather (W)"
        >
          {hud.weather === 'rain' && <CloudRain className="w-3.5 h-3.5 text-sky-400" />}
          {hud.weather === 'clear' && <Sun className="w-3.5 h-3.5 text-amber-300" />}
          {hud.weather === 'snow' && <Snowflake className="w-3.5 h-3.5 text-cyan-200" />}
          {hud.weather === 'sandstorm' && <Wind className="w-3.5 h-3.5 text-orange-300" />}
          <span className="hidden sm:inline uppercase">{hud.weather}</span>
        </button>

        <button
          onClick={onToggleSpeed}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded border font-mono font-bold transition cursor-pointer ${
            hud.speed === 2
              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
              : 'bg-stone-900 border-stone-700 text-stone-300 hover:bg-stone-800'
          }`}
          title="Toggle Simulation Speed (F)"
        >
          <FastForward className="w-3.5 h-3.5" />
          {hud.speed}x
        </button>

        <button
          onClick={onTogglePause}
          className={`p-1.5 rounded border transition cursor-pointer ${
            hud.paused
              ? 'bg-amber-500/25 border-amber-400 text-amber-200'
              : 'bg-stone-900 border-stone-700 text-stone-300 hover:bg-stone-800'
          }`}
          title="Pause / Resume"
        >
          {hud.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
        </button>

        <button
          onClick={onToggleMute}
          className="p-1.5 rounded border bg-stone-900 border-stone-700 text-stone-300 hover:bg-stone-800 transition cursor-pointer"
          title={muted ? 'Unmute Audio' : 'Mute Audio'}
        >
          {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
        </button>

        <button
          onClick={onRestart}
          className="p-1.5 rounded border bg-stone-900 border-stone-700 text-stone-300 hover:bg-red-950/60 hover:border-red-500/50 hover:text-red-300 transition cursor-pointer"
          title="Restart Mission"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

import React from 'react';
import { Crosshair, Flame, Plane, Radiation, Target, Zap } from 'lucide-react';
import { ACTIVE_STRIKES } from '../data/strikes';
import { ActiveStrikeId, GameHUDState } from '../game/types';

interface StrikeDockProps {
  hud: GameHUDState;
  onSelectStrike: (strikeId: ActiveStrikeId) => void;
}

export const StrikeDock: React.FC<StrikeDockProps> = ({ hud, onSelectStrike }) => {
  const lockedByNuke = hud.nukeUsedThisWave;
  const globalCd = hud.globalStrikeCooldown;
  const onCooldown = lockedByNuke || globalCd > 0;
  const pctReady = lockedByNuke
    ? 0
    : globalCd > 0
      ? Math.max(0, Math.min(100, (1 - globalCd / Math.max(1, hud.globalStrikeMaxCooldown)) * 100))
      : 100;

  return (
    <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-[#101611]/94 backdrop-blur-xs border border-stone-700/80 rounded-lg px-2 py-1.5 shadow-2xl">
      {/* Shared Global WH Cooldown Status Header */}
      <div className="hidden md:flex flex-col pr-2 border-r border-stone-700/70 leading-tight min-w-[82px]">
        <span className="text-[9px] font-black uppercase tracking-wider text-amber-400">
          WH Command
        </span>
        {lockedByNuke ? (
          <span className="text-[9px] font-mono font-bold text-lime-300">NUKE LOCKED</span>
        ) : globalCd > 0 ? (
          <span className="text-[9px] font-mono font-bold text-red-300">
            CD {globalCd.toFixed(1)}s
          </span>
        ) : hud.waveActive ? (
          <span className="text-[9px] font-mono font-bold text-emerald-300">1 STRIKE READY</span>
        ) : (
          <span className="text-[9px] text-stone-400">Shared CD</span>
        )}
        <div className="w-full h-1 bg-stone-800 rounded overflow-hidden mt-1">
          <div
            className="h-full transition-all duration-150"
            style={{
              width: `${pctReady}%`,
              backgroundColor: lockedByNuke ? '#a3e635' : globalCd > 0 ? '#f87171' : '#34d399',
            }}
          />
        </div>
      </div>

      {ACTIVE_STRIKES.map((strike) => {
        const isSelected = hud.selectedStrike === strike.id;
        const isNuke = strike.id === 'nuke';
        const isAlwaysReady = Boolean(strike.alwaysReady);
        const strikeDisabled = !isAlwaysReady && onCooldown;

        return (
          <button
            key={strike.id}
            onClick={() => onSelectStrike(strike.id)}
            title={`${strike.name} — ${strike.description}`}
            className={`relative overflow-hidden rounded-md px-2 py-1.5 border text-left transition cursor-pointer min-w-[82px] ${
              isSelected
                ? isNuke
                  ? 'bg-lime-950/75 border-lime-400 shadow-[0_0_12px_rgba(163,230,53,0.4)]'
                  : isAlwaysReady
                    ? 'bg-amber-950/75 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                    : 'bg-stone-800/95 border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.35)]'
                : strikeDisabled
                  ? 'bg-stone-950/85 border-stone-800 opacity-65 hover:opacity-90'
                  : 'bg-stone-900/90 border-stone-700/80 hover:border-stone-500'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1">
                {strike.id === 'wh_gun' && (
                  <Target className="w-3.5 h-3.5" style={{ color: strike.accentColor }} />
                )}
                {strike.id === 'tomahawk' && (
                  <Flame className="w-3.5 h-3.5" style={{ color: strike.accentColor }} />
                )}
                {strike.id === 'a10_strafe' && (
                  <Plane className="w-3.5 h-3.5" style={{ color: strike.accentColor }} />
                )}
                {strike.id === 'b2_carpet' && (
                  <Crosshair className="w-3.5 h-3.5" style={{ color: strike.accentColor }} />
                )}
                {strike.id === 'orbital_laser' && (
                  <Zap className="w-3.5 h-3.5" style={{ color: strike.accentColor }} />
                )}
                {strike.id === 'nuke' && (
                  <Radiation className="w-3.5 h-3.5" style={{ color: strike.accentColor }} />
                )}
                <span className="text-[10px] font-bold text-stone-100 whitespace-nowrap">
                  {strike.shortName}
                </span>
              </span>
              <span className="text-[9px] font-mono text-stone-500">[{strike.hotkey}]</span>
            </div>

            <div className="mt-0.5 font-mono text-[9px] flex items-center justify-between gap-1">
              {isAlwaysReady ? (
                <span className="text-amber-300 font-bold">NO CD</span>
              ) : lockedByNuke ? (
                <span className="text-lime-400/80 font-bold">NEXT WAVE</span>
              ) : globalCd > 0 ? (
                <span className="text-red-300 font-bold">{globalCd.toFixed(1)}s</span>
              ) : isNuke ? (
                <span className="text-lime-300 font-bold">1/WAVE</span>
              ) : (
                <span className="text-stone-400">{strike.cooldown}s CD</span>
              )}
              {isSelected && !strikeDisabled && hud.waveActive && (
                <span className="text-emerald-300 font-bold">
                  {isAlwaysReady ? 'HOLD' : 'ARMED'}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};

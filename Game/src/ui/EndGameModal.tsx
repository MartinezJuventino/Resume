import React from 'react';
import { Award, RotateCcw, ShieldAlert } from 'lucide-react';
import { GameHUDState } from '../game/types';

interface EndGameModalProps {
  hud: GameHUDState;
  onRestart: () => void;
}

export const EndGameModal: React.FC<EndGameModalProps> = ({ hud, onRestart }) => {
  if (hud.status === 'playing') return null;

  const isVictory = hud.status === 'victory';

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#151c16] border-2 border-stone-600 rounded-xl p-6 text-center shadow-2xl space-y-4">
        <div className="flex justify-center">
          {isVictory ? (
            <div className="p-3 rounded-full bg-emerald-950 border border-emerald-400/50 text-emerald-300">
              <Award className="w-10 h-10" />
            </div>
          ) : (
            <div className="p-3 rounded-full bg-red-950 border border-red-500/50 text-red-400">
              <ShieldAlert className="w-10 h-10" />
            </div>
          )}
        </div>

        <div>
          <h2
            className={`text-2xl font-black uppercase tracking-wider ${
              isVictory ? 'text-emerald-300' : 'text-red-400'
            }`}
          >
            {isVictory ? 'Sector Secured' : 'HQ Base Breached'}
          </h2>
          <p className="text-sm text-stone-300 mt-1">
            {isVictory
              ? `All ${hud.totalWaves} hostile ground and air waves were neutralized across ${hud.mapName}.`
              : `Defensive line overwhelmed on Wave ${hud.wave}. Adjust anti-armor and air corridor coverage.`}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
          <div className="bg-stone-900/90 border border-stone-700 rounded p-2">
            <div className="text-[10px] text-stone-400">WAVE</div>
            <div className="text-base font-bold text-stone-100">
              {hud.wave}/{hud.totalWaves}
            </div>
          </div>
          <div className="bg-stone-900/90 border border-stone-700 rounded p-2">
            <div className="text-[10px] text-stone-400">HOSTILES</div>
            <div className="text-base font-bold text-amber-300">{hud.kills}</div>
          </div>
          <div className="bg-stone-900/90 border border-stone-700 rounded p-2">
            <div className="text-[10px] text-stone-400">BEST WAVE</div>
            <div className="text-base font-bold text-emerald-300">{hud.bestWave}</div>
          </div>
        </div>

        <button
          onClick={onRestart}
          className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Redeploy Sector
        </button>
      </div>
    </div>
  );
};

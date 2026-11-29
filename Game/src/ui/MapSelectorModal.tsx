import React from 'react';
import { CloudRain, MapPin, Plane, Snowflake, Sun, Wind, X } from 'lucide-react';
import { MAP_LIST } from '../data/maps';
import { MapConfig } from '../game/types';

interface MapSelectorModalProps {
  open: boolean;
  currentMapId: string;
  onSelectMap: (map: MapConfig) => void;
  onClose: () => void;
}

export const MapSelectorModal: React.FC<MapSelectorModalProps> = ({
  open,
  currentMapId,
  onSelectMap,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-[#141b15] border-2 border-stone-600 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-700 bg-[#101511]">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-black uppercase tracking-wider text-stone-100">
              Select Operations Theater
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-stone-800 text-stone-400 hover:text-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {MAP_LIST.map((map) => {
            const isCurrent = map.id === currentMapId;
            return (
              <button
                key={map.id}
                onClick={() => {
                  onSelectMap(map);
                  onClose();
                }}
                className={`text-left rounded-lg p-3 border transition cursor-pointer space-y-2 ${
                  isCurrent
                    ? 'bg-emerald-950/50 border-emerald-400 shadow-[0_0_0_1px_rgba(52,211,153,0.4)]'
                    : 'bg-stone-900/90 border-stone-700 hover:border-amber-400/70 hover:bg-stone-800/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-stone-100 flex items-center gap-1.5">
                      {map.name}
                      {isCurrent && (
                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-stone-400">{map.sector}</div>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                      map.difficulty === 'Standard'
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                        : map.difficulty === 'Hard'
                          ? 'bg-amber-950 text-amber-300 border-amber-500/40'
                          : 'bg-red-950 text-red-300 border-red-500/40'
                    }`}
                  >
                    {map.difficulty}
                  </span>
                </div>

                <p className="text-[11px] text-stone-300 leading-snug">{map.description}</p>

                <div className="flex items-center justify-between pt-1 border-t border-stone-800 text-[10px] font-mono text-stone-400">
                  <span className="flex items-center gap-1 uppercase">
                    {map.defaultWeather === 'rain' && <CloudRain className="w-3 h-3 text-sky-400" />}
                    {map.defaultWeather === 'snow' && <Snowflake className="w-3 h-3 text-cyan-200" />}
                    {map.defaultWeather === 'sandstorm' && <Wind className="w-3 h-3 text-orange-300" />}
                    {map.defaultWeather === 'clear' && <Sun className="w-3 h-3 text-amber-300" />}
                    {map.biome}
                  </span>
                  <span className="flex items-center gap-1 text-sky-300">
                    <Plane className="w-3 h-3" /> {map.airCorridors.length} Air Lanes
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

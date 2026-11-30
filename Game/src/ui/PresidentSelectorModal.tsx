import React from 'react';
import { Landmark, X } from 'lucide-react';
import { PRESIDENT_LIST, PresidentId, presidentPortraitUrl } from '../data/presidents';

interface PresidentSelectorModalProps {
  open: boolean;
  currentPresidentId: PresidentId;
  onSelectPresident: (id: PresidentId) => void;
  onClose: () => void;
}

export const PresidentSelectorModal: React.FC<PresidentSelectorModalProps> = ({
  open,
  currentPresidentId,
  onSelectPresident,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-[#141b15] border-2 border-stone-600 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-700 bg-[#101511]">
          <div className="flex items-center gap-2">
            <Landmark className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-black uppercase tracking-wider text-stone-100">
              Select Rooftop President
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-stone-800 text-stone-400 hover:text-stone-100 cursor-pointer"
            aria-label="Close president selector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="px-4 pt-3 text-[11px] text-stone-400">
          Choose who stands on the White House roof. Official portraits; likeness updates immediately.
        </p>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {PRESIDENT_LIST.map((president) => {
            const isCurrent = president.id === currentPresidentId;
            return (
              <button
                key={president.id}
                onClick={() => {
                  onSelectPresident(president.id);
                  onClose();
                }}
                className={`text-left rounded-lg p-3 border transition cursor-pointer flex gap-3 ${
                  isCurrent
                    ? 'bg-emerald-950/50 border-emerald-400 shadow-[0_0_0_1px_rgba(52,211,153,0.4)]'
                    : 'bg-stone-900/90 border-stone-700 hover:border-amber-400/70 hover:bg-stone-800/80'
                }`}
              >
                <img
                  src={presidentPortraitUrl(president.id)}
                  alt={president.name}
                  className="w-16 h-20 object-cover object-top rounded border border-stone-600 shrink-0 bg-stone-800"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm text-stone-100 flex items-center gap-1.5 flex-wrap">
                    {president.shortName}
                    {isCurrent && (
                      <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-stone-200 mt-0.5">{president.name}</div>
                  <div className="text-[10px] font-mono text-stone-400 mt-1">
                    {president.ordinal} · {president.years}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

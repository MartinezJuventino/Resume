import React from 'react';
import { Smartphone } from 'lucide-react';

/**
 * Landscape-only guard shown on narrow portrait mobile screens.
 */
export const RotateLandscapeOverlay: React.FC = () => {
  return (
    <div className="hidden max-md:portrait:flex fixed inset-0 z-50 bg-[#0d110e] text-stone-100 flex-col items-center justify-center p-6 text-center gap-4">
      <div className="p-4 rounded-full bg-amber-950/60 border border-amber-500/50 text-amber-300 animate-pulse">
        <Smartphone className="w-10 h-10 rotate-90" />
      </div>
      <h2 className="text-lg font-bold uppercase tracking-wider">Rotate Device to Landscape</h2>
      <p className="text-sm text-stone-400 max-w-xs">
        Iron Corridor uses a tactical landscape command view. Please turn your device sideways to play.
      </p>
    </div>
  );
};

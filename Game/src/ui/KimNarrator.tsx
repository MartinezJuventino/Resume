import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Radio } from 'lucide-react';
import { KimMood } from '../game/types';

interface KimNarratorProps {
  mood: KimMood;
  line: string;
  eventId: number;
}

const MOOD_STYLES: Record<KimMood, { border: string; badge: string; label: string }> = {
  smug: {
    border: 'border-stone-500/80',
    badge: 'bg-stone-800 text-stone-200',
    label: 'SMUG',
  },
  excited: {
    border: 'border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.35)]',
    badge: 'bg-amber-950 text-amber-300',
    label: 'EXCITED',
  },
  angry: {
    border: 'border-red-500 shadow-[0_0_14px_rgba(239,68,68,0.45)]',
    badge: 'bg-red-950 text-red-300',
    label: 'FURIOUS',
  },
  panicked: {
    border: 'border-lime-400 shadow-[0_0_16px_rgba(163,230,53,0.45)]',
    badge: 'bg-lime-950 text-lime-300',
    label: 'PANIC!',
  },
};

export const KimNarrator: React.FC<KimNarratorProps> = ({ mood, line, eventId }) => {
  const [collapsed, setCollapsed] = useState(false);
  const style = MOOD_STYLES[mood];

  return (
    <div
      key={eventId}
      className={`absolute top-2.5 left-2.5 z-20 max-w-[270px] bg-[#121518]/92 backdrop-blur-xs border-2 rounded-lg overflow-hidden transition-all ${style.border}`}
    >
      {/* Tactical Bunker Feed Header */}
      <div className="flex items-center justify-between px-2 py-1 bg-black/55 border-b border-stone-700/70 text-[9px] font-mono">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          <Radio className="w-3 h-3 text-red-400" />
          <span className="font-bold tracking-wider text-stone-200">SUPREME COMMANDER</span>
        </div>
        <div className="flex items-center gap-1">
          <span className={`px-1.5 py-0.2 rounded text-[8px] font-black uppercase ${style.badge}`}>
            {style.label}
          </span>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="text-stone-400 hover:text-stone-100 cursor-pointer p-0.5"
            title={collapsed ? 'Expand Comms' : 'Minimize Comms'}
          >
            {collapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-2 flex items-center gap-2.5">
          {/* Expressive Custom SVG Portrait of Kim Jong Un */}
          <div
            className={`w-14 h-14 shrink-0 rounded-md overflow-hidden border border-stone-600 relative ${
              mood === 'angry' || mood === 'panicked' ? 'animate-bounce' : ''
            }`}
            style={{ animationDuration: mood === 'panicked' ? '0.45s' : '0.8s' }}
          >
            <svg viewBox="0 0 64 64" className="w-full h-full">
              {/* Bunker Command Background */}
              <defs>
                <linearGradient id="kimBg" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={
                      mood === 'angry'
                        ? '#7f1d1d'
                        : mood === 'panicked'
                          ? '#365314'
                          : mood === 'excited'
                            ? '#78350f'
                            : '#1e293b'
                    }
                  />
                  <stop offset="100%" stopColor="#0f172a" />
                </linearGradient>
              </defs>
              <rect width="64" height="64" fill="url(#kimBg)" />

              {/* Subtle CRT scanlines */}
              <g stroke="rgba(255,255,255,0.06)" strokeWidth="1">
                <line x1="0" y1="10" x2="64" y2="10" />
                <line x1="0" y1="22" x2="64" y2="22" />
                <line x1="0" y1="34" x2="64" y2="34" />
                <line x1="0" y1="46" x2="64" y2="46" />
                <line x1="0" y1="58" x2="64" y2="58" />
              </g>

              {/* Dark Mao-collar Military Suit */}
              <path d="M8,64 Q12,48 32,48 Q52,48 56,64 Z" fill="#18181b" stroke="#09090b" strokeWidth="1.5" />
              <path d="M25,48 L32,55 L39,48" fill="none" stroke="#3f3f46" strokeWidth="1.8" />
              {/* Iconic Tiny Red Lapel Pin */}
              <rect x="41" y="54" width="4.5" height="3.2" rx="0.8" fill="#dc2626" />
              <circle cx="43.2" cy="55.6" r="0.8" fill="#facc15" />

              {/* Neck */}
              <rect x="26" y="42" width="12" height="9" rx="3" fill="#e5b899" />

              {/* Ears */}
              <ellipse cx="17" cy="31" rx="3.2" ry="4.5" fill="#e5b899" />
              <ellipse cx="47" cy="31" rx="3.2" ry="4.5" fill="#e5b899" />

              {/* Round Face */}
              <ellipse cx="32" cy="31" rx="15.5" ry="16" fill="#f1c7a6" stroke="#c89a78" strokeWidth="1" />

              {/* Angry / Excited Cheek Flush */}
              {(mood === 'angry' || mood === 'excited') && (
                <>
                  <ellipse cx="22" cy="35" rx="3.6" ry="2.2" fill="rgba(239, 68, 68, 0.38)" />
                  <ellipse cx="42" cy="35" rx="3.6" ry="2.2" fill="rgba(239, 68, 68, 0.38)" />
                </>
              )}

              {/* Iconic High Flat-Top Tapered Hairstyle */}
              <path
                d="M16.5,24 L15.5,14 Q16,9 24,8.5 L40,8.5 Q48,9 48.5,14 L47.5,24 Q45,19 42,18 L22,18 Q19,19 16.5,24 Z"
                fill="#111317"
              />
              <path d="M18,12 Q32,10 46,12" stroke="#374151" strokeWidth="1.2" fill="none" />

              {/* Dynamic Eyebrows & Eyes */}
              {mood === 'angry' && (
                <>
                  <line x1="21" y1="24" x2="29" y2="27.5" stroke="#111317" strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="43" y1="24" x2="35" y2="27.5" stroke="#111317" strokeWidth="2.4" strokeLinecap="round" />
                  <circle cx="25.5" cy="29.5" r="2.1" fill="#111317" />
                  <circle cx="38.5" cy="29.5" r="2.1" fill="#111317" />
                  {/* Shouting angry mouth */}
                  <ellipse cx="32" cy="39" rx="5.5" ry="4.2" fill="#7f1d1d" stroke="#18181b" strokeWidth="1.2" />
                  <rect x="28" y="36" width="8" height="2" fill="#ffffff" />
                </>
              )}

              {mood === 'panicked' && (
                <>
                  <path d="M21,25 Q25,22 29,24.5" stroke="#111317" strokeWidth="2" fill="none" />
                  <path d="M35,24.5 Q39,22 43,25" stroke="#111317" strokeWidth="2" fill="none" />
                  {/* Wide shocked eyes */}
                  <circle cx="25.5" cy="29.5" r="3.4" fill="#ffffff" stroke="#111317" strokeWidth="1" />
                  <circle cx="38.5" cy="29.5" r="3.4" fill="#ffffff" stroke="#111317" strokeWidth="1" />
                  <circle cx="25.5" cy="29.5" r="1.2" fill="#111317" />
                  <circle cx="38.5" cy="29.5" r="1.2" fill="#111317" />
                  {/* Open panicked jaw + sweat drop */}
                  <ellipse cx="32" cy="40" rx="5" ry="5" fill="#450a0a" stroke="#18181b" strokeWidth="1.2" />
                  <path d="M46,18 Q50,23 46,26 Q42,23 46,18 Z" fill="#38bdf8" />
                </>
              )}

              {mood === 'excited' && (
                <>
                  <path d="M21,25 Q25.5,22 29.5,25" stroke="#111317" strokeWidth="2" fill="none" />
                  <path d="M34.5,25 Q38.5,22 43,25" stroke="#111317" strokeWidth="2" fill="none" />
                  <path d="M22.5,29.5 Q25.5,27 28.5,29.5" stroke="#111317" strokeWidth="2.1" fill="none" />
                  <path d="M35.5,29.5 Q38.5,27 41.5,29.5" stroke="#111317" strokeWidth="2.1" fill="none" />
                  {/* Big triumphant laughing grin */}
                  <path d="M24,36 Q32,45 40,36 Z" fill="#ffffff" stroke="#18181b" strokeWidth="1.2" />
                </>
              )}

              {mood === 'smug' && (
                <>
                  <line x1="21" y1="26" x2="29" y2="25.5" stroke="#111317" strokeWidth="2" strokeLinecap="round" />
                  <path d="M35,25.5 Q39,23 43,25.5" stroke="#111317" strokeWidth="2" fill="none" strokeLinecap="round" />
                  <circle cx="25.5" cy="29.5" r="1.9" fill="#111317" />
                  <circle cx="38.5" cy="29.5" r="1.9" fill="#111317" />
                  {/* Confident smirk */}
                  <path d="M26,38.5 Q33,41 39,36.5" stroke="#18181b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
                </>
              )}
            </svg>
          </div>

          {/* Live Battlefield Narration Quote */}
          <div className="min-w-0 flex-1">
            <p className="text-[11px] leading-snug text-stone-100 font-medium italic">
              &ldquo;{line}&rdquo;
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

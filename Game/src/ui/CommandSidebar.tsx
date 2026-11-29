import React from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Crosshair,
  Plane,
  Play,
  Radar,
  ShieldAlert,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { ENEMY_MAP } from '../data/enemies';
import { TOWER_LIST, TOWER_MAP } from '../data/towers';
import { WAVES } from '../data/waves';
import { GameHUDState, PlacedTower, TargetDomain, TargetingMode, TowerId } from '../game/types';
import { TowerThumbnail } from './TowerThumbnail';

interface CommandSidebarProps {
  hud: GameHUDState;
  placingTowerId: TowerId | null;
  repairMode: boolean;
  onSelectPlacingTower: (towerId: TowerId | null) => void;
  onToggleRepairMode: () => void;
  onRepairTower: (uid: string) => void;
  onUpgradeTower: (uid: string) => void;
  onSellTower: (uid: string) => void;
  onSetTargetingMode: (uid: string, mode: TargetingMode) => void;
  onDeselectTower: () => void;
  onStartWave: () => void;
}

type WeaponCategory = 'all' | 'ground' | 'air' | 'hybrid' | 'other';

const CATEGORY_SECTIONS: {
  key: Exclude<WeaponCategory, 'all'>;
  label: string;
  domain: TargetDomain;
  headerClass: string;
  dotColor: string;
}[] = [
  {
    key: 'ground',
    label: 'Ground',
    domain: 'ground',
    headerClass: 'text-amber-300 border-amber-500/35',
    dotColor: '#f59e0b',
  },
  {
    key: 'air',
    label: 'Air',
    domain: 'air',
    headerClass: 'text-sky-300 border-sky-500/35',
    dotColor: '#38bdf8',
  },
  {
    key: 'hybrid',
    label: 'Hybrid',
    domain: 'both',
    headerClass: 'text-cyan-200 border-cyan-500/35',
    dotColor: '#22d3ee',
  },
  {
    key: 'other',
    label: 'Other',
    domain: 'support',
    headerClass: 'text-emerald-300 border-emerald-500/35',
    dotColor: '#34d399',
  },
];

function DomainBadge({ domain }: { domain: TargetDomain }) {
  if (domain === 'air') {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-950 text-sky-300 border border-sky-500/40">
        <Plane className="w-2.5 h-2.5" /> AIR
      </span>
    );
  }
  if (domain === 'ground') {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-950/90 text-amber-300 border border-amber-500/40">
        GROUND
      </span>
    );
  }
  if (domain === 'support') {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-500/40">
        <Radar className="w-2.5 h-2.5" /> OTHER
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-950 text-cyan-200 border border-cyan-500/40">
      HYBRID
    </span>
  );
}

const TARGET_MODES: { mode: TargetingMode; label: string }[] = [
  { mode: 'first', label: 'First' },
  { mode: 'strong', label: 'Strong' },
  { mode: 'close', label: 'Close' },
  { mode: 'last', label: 'Last' },
];

export const CommandSidebar: React.FC<CommandSidebarProps> = ({
  hud,
  placingTowerId,
  repairMode,
  onSelectPlacingTower,
  onToggleRepairMode,
  onRepairTower,
  onUpgradeTower,
  onSellTower,
  onSetTargetingMode,
  onDeselectTower,
  onStartWave,
}) => {
  const [activeCategory, setActiveCategory] = React.useState<WeaponCategory>('all');

  const selectedTower: PlacedTower | undefined = hud.selectedTowerUid
    ? hud.towers.find((t) => t.uid === hud.selectedTowerUid)
    : undefined;

  const damagedOrOfflineCount = hud.towers.filter((t) => t.repairTimer > 0 || t.hp < t.maxHp).length;

  const nextWaveCfg = hud.wave < WAVES.length ? WAVES[hud.wave] : null;

  // Summarize next wave units cleanly
  const nextWaveCounts = React.useMemo(() => {
    if (!nextWaveCfg) return [];
    const map = new Map<string, number>();
    for (const g of nextWaveCfg.groups) {
      map.set(g.enemyId, (map.get(g.enemyId) ?? 0) + g.count);
    }
    return Array.from(map.entries()).map(([id, count]) => ({
      cfg: ENEMY_MAP[id as keyof typeof ENEMY_MAP],
      count,
    }));
  }, [nextWaveCfg]);

  return (
    <aside className="w-64 lg:w-72 shrink-0 bg-[#141a15] border-l border-stone-700/70 flex flex-col h-full overflow-hidden">
      {/* Main Content Area: Selected Tower Inspector OR Weapon Arsenal */}
      <div className="flex-1 overflow-y-auto tactical-scroll p-2.5 space-y-2.5">
        {selectedTower && !placingTowerId && !repairMode ? (
          <TowerInspector
            tower={selectedTower}
            funds={hud.funds}
            waveActive={hud.waveActive}
            onRepair={() => onRepairTower(selectedTower.uid)}
            onUpgrade={() => onUpgradeTower(selectedTower.uid)}
            onSell={() => onSellTower(selectedTower.uid)}
            onSetTargetingMode={(m) => onSetTargetingMode(selectedTower.uid, m)}
            onBack={onDeselectTower}
          />
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-300 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                US Weapons Arsenal
              </div>
              {(placingTowerId || repairMode) && (
                <button
                  onClick={() => {
                    if (placingTowerId) onSelectPlacingTower(null);
                    if (repairMode) onToggleRepairMode();
                  }}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-red-950/80 border border-red-500/40 text-red-300 hover:bg-red-900 flex items-center gap-0.5 cursor-pointer"
                >
                  <X className="w-3 h-3" /> Cancel
                </button>
              )}
            </div>

            {/* Category Filter Tabs */}
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'ground', label: 'Ground' },
                  { key: 'air', label: 'Air' },
                  { key: 'hybrid', label: 'Hybrid' },
                  { key: 'other', label: 'Other' },
                ] as { key: WeaponCategory; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveCategory(tab.key)}
                  className={`py-1 rounded text-[10px] font-bold border transition cursor-pointer ${
                    activeCategory === tab.key
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-stone-900/80 border-stone-700/70 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {placingTowerId && (
              <div className="text-[11px] bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 rounded px-2 py-1.5 leading-snug">
                Tap/click any open tile <strong>off the road</strong> to deploy{' '}
                <span className="font-bold text-white">{TOWER_MAP[placingTowerId].shortName}</span>.
              </div>
            )}

            {repairMode && (
              <div className="text-[11px] bg-lime-950/75 border border-lime-400/60 text-lime-200 rounded px-2 py-1.5 leading-snug">
                <div className="font-bold text-lime-300 flex items-center gap-1">
                  <Wrench className="w-3.5 h-3.5" /> FIELD REPAIR MODE ACTIVE
                </div>
                Click any damaged or offline weapon on the map to instantly restore it for{' '}
                <strong>50% of its cost</strong>.
              </div>
            )}

            <div className="space-y-2.5">
              {CATEGORY_SECTIONS.filter(
                (sec) => activeCategory === 'all' || activeCategory === sec.key
              ).map((section) => {
                const sectionTowers = TOWER_LIST.map((tower, index) => ({ tower, index })).filter(
                  ({ tower }) => tower.domain === section.domain
                );
                if (sectionTowers.length === 0 && section.key !== 'other') return null;
                const itemCount = sectionTowers.length + (section.key === 'other' ? 1 : 0);

                return (
                  <div key={section.key} className="space-y-1.5">
                    <div
                      className={`flex items-center justify-between text-[10px] font-bold uppercase tracking-wider border-b pb-0.5 ${section.headerClass}`}
                    >
                      <span className="flex items-center gap-1.5">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: section.dotColor }}
                        />
                        {section.label}
                      </span>
                      <span className="font-mono text-[9px] opacity-75">{itemCount}</span>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5">
                      {sectionTowers.map(({ tower, index }) => {
                        const isSelected = placingTowerId === tower.id;
                        const canAfford = hud.funds >= tower.cost;
                        return (
                          <button
                            key={tower.id}
                            onClick={() => onSelectPlacingTower(isSelected ? null : tower.id)}
                            className={`w-full text-left rounded-md p-1.5 border transition cursor-pointer flex items-center gap-2 ${
                              isSelected
                                ? 'bg-emerald-950/75 border-emerald-400 shadow-[0_0_0_1px_rgba(52,211,153,0.4)]'
                                : canAfford
                                  ? 'bg-stone-900/90 border-stone-700/80 hover:border-stone-500 hover:bg-stone-800/80'
                                  : 'bg-stone-950/70 border-stone-800 opacity-60 hover:opacity-80'
                            }`}
                          >
                            <TowerThumbnail towerId={tower.id} className="w-10 h-10" />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="font-bold text-stone-100 text-xs truncate">
                                    {tower.shortName}
                                  </span>
                                  {index < 9 && (
                                    <span className="text-[9px] font-mono text-stone-500">[{index + 1}]</span>
                                  )}
                                </div>
                                <span
                                  className={`font-mono font-bold text-xs shrink-0 ${
                                    canAfford ? 'text-amber-300' : 'text-red-400'
                                  }`}
                                >
                                  ${tower.cost}
                                </span>
                              </div>

                              <div className="flex items-center justify-between mt-1">
                                <span className="text-[10px] text-stone-400 truncate">{tower.roleLabel}</span>
                                <DomainBadge domain={tower.domain} />
                              </div>
                            </div>
                          </button>
                        );
                      })}

                      {/* Repair Weapons Tool (50% of Tower Cost) in Other category */}
                      {section.key === 'other' && (
                        <button
                          onClick={onToggleRepairMode}
                          className={`w-full text-left rounded-md p-1.5 border transition cursor-pointer flex items-center gap-2 ${
                            repairMode
                              ? 'bg-lime-950/85 border-lime-400 shadow-[0_0_0_1px_rgba(163,230,53,0.45)]'
                              : damagedOrOfflineCount > 0
                                ? 'bg-stone-900/95 border-lime-500/50 hover:border-lime-400 hover:bg-stone-800/90'
                                : 'bg-stone-900/80 border-stone-700/80 hover:border-stone-500 hover:bg-stone-800/80'
                          }`}
                        >
                          <div className="w-10 h-10 shrink-0 rounded-md border border-lime-500/50 bg-gradient-to-br from-emerald-950 to-stone-900 flex items-center justify-center relative">
                            <Wrench className="w-5 h-5 text-lime-300" />
                            {damagedOrOfflineCount > 0 && (
                              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-stone-950 text-[9px] font-black flex items-center justify-center shadow">
                                {damagedOrOfflineCount}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1 min-w-0">
                                <span className="font-bold text-lime-200 text-xs truncate">
                                  Repair Weapon
                                </span>
                                <span className="text-[9px] font-mono text-stone-500">[X]</span>
                              </div>
                              <span className="font-mono font-bold text-[11px] shrink-0 text-lime-300">
                                50% Cost
                              </span>
                            </div>
                            <div className="flex items-center justify-between mt-1">
                              <span className="text-[10px] text-stone-400 truncate">
                                {damagedOrOfflineCount > 0
                                  ? `${damagedOrOfflineCount} need repair`
                                  : 'Instant Field Restore'}
                              </span>
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-lime-950 text-lime-300 border border-lime-500/40">
                                <Wrench className="w-2.5 h-2.5" /> TOOL
                              </span>
                            </div>
                          </div>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Upcoming Wave Tactical Intel */}
            {nextWaveCfg && !hud.waveActive && (
              <div className="bg-stone-900/80 border border-stone-700/70 rounded-md p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-stone-400 font-bold">
                  <span>Wave {nextWaveCfg.waveNumber} Intel</span>
                  <span className="text-emerald-400 font-mono">+${nextWaveCfg.clearBonus} Bonus</span>
                </div>
                <div className="text-xs font-semibold text-stone-200">{nextWaveCfg.title}</div>
                <div className="flex flex-wrap gap-1">
                  {nextWaveCounts.map(({ cfg, count }) => (
                    <span
                      key={cfg.id}
                      className={`text-[10px] px-1.5 py-0.5 rounded border font-mono ${
                        cfg.domain === 'air'
                          ? 'bg-sky-950/70 border-sky-500/40 text-sky-200'
                          : cfg.traits.includes('boss')
                            ? 'bg-red-950/80 border-red-500/50 text-red-200'
                            : 'bg-stone-800 border-stone-600 text-stone-200'
                      }`}
                    >
                      {count}× {cfg.shortName}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Launch Wave Action Footer */}
      <div className="p-2.5 border-t border-stone-700/70 bg-[#101511] shrink-0">
        {hud.waveActive ? (
          <div className="w-full py-2.5 px-3 rounded-md bg-stone-900 border border-amber-500/40 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-amber-300 font-bold">
              <ShieldAlert className="w-4 h-4 animate-pulse" />
              WAVE {hud.wave} ENGAGED
            </span>
            <span className="font-mono text-stone-300">{hud.activeEnemiesCount} hostiles</span>
          </div>
        ) : (
          <button
            onClick={onStartWave}
            disabled={hud.status !== 'playing' || !nextWaveCfg}
            className="w-full py-2.5 px-3 rounded-md bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:bg-stone-800 disabled:text-stone-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 transition cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            {nextWaveCfg ? `Launch Wave ${nextWaveCfg.waveNumber}` : 'All Waves Cleared'}
          </button>
        )}
      </div>
    </aside>
  );
};

interface TowerInspectorProps {
  tower: PlacedTower;
  funds: number;
  waveActive: boolean;
  onRepair: () => void;
  onUpgrade: () => void;
  onSell: () => void;
  onSetTargetingMode: (mode: TargetingMode) => void;
  onBack: () => void;
}

const TowerInspector: React.FC<TowerInspectorProps> = ({
  tower,
  funds,
  waveActive,
  onRepair,
  onUpgrade,
  onSell,
  onSetTargetingMode,
  onBack,
}) => {
  const cfg = TOWER_MAP[tower.towerId];
  const currentTier = cfg.tiers[tower.tier - 1];
  const nextTier = tower.tier < 4 ? cfg.tiers[tower.tier] : null;
  const sellRefund = Math.round(tower.totalSpent * 0.75);
  const repairCost = Math.round(cfg.cost * 0.5);
  const needsRepair = tower.repairTimer > 0 || tower.hp < tower.maxHp;
  const canAffordRepair = funds >= repairCost;
  const canAffordUpgrade = nextTier ? funds >= nextTier.upgradeCost : false;

  return (
    <div className="space-y-2.5">
      <button
        onClick={onBack}
        className="text-[11px] text-stone-400 hover:text-stone-100 flex items-center gap-1 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Arsenal
      </button>

      {/* Header Card */}
      <div className="bg-stone-900/95 border border-stone-700 rounded-md p-2.5 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <TowerThumbnail towerId={tower.towerId} className="w-10 h-10" />
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase text-amber-400 font-bold">
                Tier {tower.tier} / 4 • {cfg.shortName}
              </div>
              <div className="font-bold text-sm text-stone-100 leading-tight truncate">{currentTier.name}</div>
            </div>
          </div>
          <DomainBadge domain={cfg.domain} />
        </div>
        <p className="text-[11px] text-stone-400 leading-snug">{currentTier.description}</p>

        {tower.buffedFireRateMult > 1 && (
          <div className="text-[10px] text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 rounded px-2 py-1 font-mono">
            EW SAT-LINK BUFF: +{Math.round((tower.buffedFireRateMult - 1) * 100)}% ROF, +
            {Math.round((tower.buffedRangeMult - 1) * 100)}% RNG
          </div>
        )}

        {/* Tower Integrity / Repair Status Bar */}
        <div className="bg-stone-950/85 rounded px-2 py-1.5 border border-stone-800 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-stone-400">
              {tower.repairTimer > 0
                ? waveActive
                  ? 'OFFLINE — REPAIRING'
                  : 'OFFLINE — PAUSED'
                : 'ARMOR INTEGRITY'}
            </span>
            <span className={tower.repairTimer > 0 ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
              {tower.repairTimer > 0
                ? `${tower.repairTimer.toFixed(1)}s`
                : `${Math.ceil(tower.hp)}/${tower.maxHp}`}
            </span>
          </div>
          <div className="w-full h-1.5 bg-stone-800 rounded overflow-hidden">
            <div
              className={`h-full transition-all ${
                tower.repairTimer > 0
                  ? 'bg-amber-400'
                  : tower.hp / tower.maxHp > 0.5
                    ? 'bg-emerald-400'
                    : 'bg-red-500'
              }`}
              style={{
                width: `${
                  tower.repairTimer > 0
                    ? Math.max(0, Math.min(100, (1 - tower.repairTimer / tower.maxRepairTime) * 100))
                    : Math.max(0, Math.min(100, (tower.hp / tower.maxHp) * 100))
                }%`,
              }}
            />
          </div>
          {tower.repairTimer > 0 && !waveActive && (
            <div className="text-[9px] text-amber-300/85 font-mono leading-tight">
              Auto-repair resumes during the next wave, or pay 50% cost to restore now.
            </div>
          )}
          {needsRepair && (
            <button
              onClick={onRepair}
              disabled={!canAffordRepair}
              className="w-full py-1.5 px-2 rounded bg-lime-600 hover:bg-lime-500 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              Instant Field Repair (${repairCost})
            </button>
          )}
        </div>

        {/* Current Stats Grid */}
        <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px] font-mono">
          {tower.towerId === 'supply_depot' ? (
            <>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800">
                <div className="text-[9px] text-stone-500">WAVE INCOME</div>
                <div className="text-lime-300 font-bold">+${currentTier.waveIncome ?? 0}</div>
              </div>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800">
                <div className="text-[9px] text-stone-500">TOWER REPAIR</div>
                <div className="text-emerald-300 font-bold">+{currentTier.towerRepairRate ?? 0}/s</div>
              </div>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800 col-span-2">
                <div className="text-[9px] text-stone-500">WHITE HOUSE REPAIR</div>
                <div className="text-emerald-300 font-bold">
                  {(currentTier.hqRepair ?? 0) > 0 ? `+${currentTier.hqRepair} HP / wave` : 'Unlocks at Tier 3'}
                </div>
              </div>
            </>
          ) : cfg.domain === 'support' ? (
            <>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800">
                <div className="text-[9px] text-stone-500">ENEMY SLOW</div>
                <div className="text-emerald-300 font-bold">-{Math.round(currentTier.slowFactor * 100)}%</div>
              </div>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800">
                <div className="text-[9px] text-stone-500">RADAR RANGE</div>
                <div className="text-stone-100 font-bold">{currentTier.range.toFixed(1)} tiles</div>
              </div>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800">
                <div className="text-[9px] text-stone-500">ALLY ROF BUFF</div>
                <div className="text-emerald-300 font-bold">+{Math.round(currentTier.buffFireRate * 100)}%</div>
              </div>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800">
                <div className="text-[9px] text-stone-500">STEALTH LOCK</div>
                <div className="text-purple-300 font-bold">ACTIVE</div>
              </div>
            </>
          ) : (
            <>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800">
                <div className="text-[9px] text-stone-500">DAMAGE</div>
                <div className="text-stone-100 font-bold">{currentTier.damage}</div>
              </div>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800">
                <div className="text-[9px] text-stone-500">FIRE RATE</div>
                <div className="text-stone-100 font-bold">
                  {(currentTier.fireRate * tower.buffedFireRateMult).toFixed(1)}/s
                </div>
              </div>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800">
                <div className="text-[9px] text-stone-500">RANGE</div>
                <div className="text-stone-100 font-bold">
                  {(currentTier.range * tower.buffedRangeMult).toFixed(1)} tiles
                </div>
              </div>
              <div className="bg-stone-950/80 rounded px-2 py-1 border border-stone-800">
                <div className="text-[9px] text-stone-500">ARMOR PIERCE</div>
                <div className="text-orange-300 font-bold">{Math.round(currentTier.armorPierce * 100)}%</div>
              </div>
            </>
          )}
        </div>

        {cfg.domain !== 'support' && (
          <div className="flex items-center justify-between text-[10px] font-mono text-stone-400 pt-1 border-t border-stone-800">
            <span>KILLS: {tower.kills}</span>
            <span>DMG: {tower.damageDealt.toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* Weapon Upgrade Panel */}
      {nextTier ? (
        <div className="bg-amber-950/25 border border-amber-500/40 rounded-md p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Upgrade to Tier {nextTier.tier}
            </span>
            <span className="font-mono font-bold text-xs text-amber-300">${nextTier.upgradeCost}</span>
          </div>
          <div className="text-xs font-bold text-stone-100">{nextTier.name}</div>
          <p className="text-[11px] text-stone-300 leading-snug">{nextTier.description}</p>

          <div className="flex flex-wrap gap-1 text-[10px] font-mono">
            {nextTier.damage > currentTier.damage && (
              <span className="px-1.5 py-0.5 rounded bg-stone-900 text-emerald-300 border border-emerald-500/30">
                +{nextTier.damage - currentTier.damage} DMG
              </span>
            )}
            {nextTier.fireRate > currentTier.fireRate && (
              <span className="px-1.5 py-0.5 rounded bg-stone-900 text-emerald-300 border border-emerald-500/30">
                +{(nextTier.fireRate - currentTier.fireRate).toFixed(1)}/s ROF
              </span>
            )}
            {nextTier.range > currentTier.range && (
              <span className="px-1.5 py-0.5 rounded bg-stone-900 text-sky-300 border border-sky-500/30">
                +{(nextTier.range - currentTier.range).toFixed(1)} RNG
              </span>
            )}
            {nextTier.armorPierce > currentTier.armorPierce && (
              <span className="px-1.5 py-0.5 rounded bg-stone-900 text-orange-300 border border-orange-500/30">
                +{Math.round((nextTier.armorPierce - currentTier.armorPierce) * 100)}% AP
              </span>
            )}
            {nextTier.detectsStealth && !currentTier.detectsStealth && (
              <span className="px-1.5 py-0.5 rounded bg-purple-950 text-purple-200 border border-purple-400/40">
                +STEALTH RADAR
              </span>
            )}
            {nextTier.slowFactor > currentTier.slowFactor && (
              <span className="px-1.5 py-0.5 rounded bg-stone-900 text-emerald-300 border border-emerald-500/30">
                -{Math.round(nextTier.slowFactor * 100)}% SLOW
              </span>
            )}
            {(nextTier.waveIncome ?? 0) > (currentTier.waveIncome ?? 0) && (
              <span className="px-1.5 py-0.5 rounded bg-stone-900 text-lime-300 border border-lime-500/30">
                +${(nextTier.waveIncome ?? 0) - (currentTier.waveIncome ?? 0)}/WAVE
              </span>
            )}
            {(nextTier.hqRepair ?? 0) > (currentTier.hqRepair ?? 0) && (
              <span className="px-1.5 py-0.5 rounded bg-stone-900 text-emerald-300 border border-emerald-500/30">
                +{nextTier.hqRepair} HQ REPAIR
              </span>
            )}
          </div>

          <button
            onClick={onUpgrade}
            disabled={!canAffordUpgrade}
            className="w-full py-2 px-3 rounded bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <ArrowUpCircle className="w-4 h-4" />
            Upgrade Weapon (${nextTier.upgradeCost})
          </button>
        </div>
      ) : (
        <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-md p-2 text-center text-xs font-bold text-emerald-300">
          ★ MAX WEAPON TIER REACHED ★
        </div>
      )}

      {/* Targeting Priority Selector */}
      {cfg.domain !== 'support' && (
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Target Priority
          </div>
          <div className="grid grid-cols-4 gap-1">
            {TARGET_MODES.map(({ mode, label }) => (
              <button
                key={mode}
                onClick={() => onSetTargetingMode(mode)}
                className={`py-1 rounded text-[10px] font-bold border transition cursor-pointer ${
                  tower.targetingMode === mode
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-stone-900 border-stone-700 text-stone-400 hover:text-stone-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Sell Button */}
      <button
        onClick={onSell}
        className="w-full py-1.5 px-2.5 rounded border border-red-500/40 bg-red-950/40 hover:bg-red-900/60 text-red-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        Salvage Weapon (+${sellRefund})
      </button>
    </div>
  );
};

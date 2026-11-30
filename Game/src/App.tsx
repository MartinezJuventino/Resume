import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PRESIDENT_MAP, PresidentId } from './data/presidents';
import { TOWER_LIST } from './data/towers';
import { soundEngine } from './game/audio/soundEngine';
import { FIXED_DT, GameEngine } from './game/engine/GameEngine';
import { Battlefield3DRenderer, CameraPreset } from './game/renderer/Battlefield3DRenderer';
import { ActiveStrikeId, GameHUDState, GridCoord, MapConfig, TargetingMode, TowerId } from './game/types';
import { platformStorage } from './platform/storage';
import { CommandSidebar } from './ui/CommandSidebar';
import { EndGameModal } from './ui/EndGameModal';
import { KimNarrator } from './ui/KimNarrator';
import { MapSelectorModal } from './ui/MapSelectorModal';
import { PresidentSelectorModal } from './ui/PresidentSelectorModal';
import { RotateLandscapeOverlay } from './ui/RotateLandscapeOverlay';
import { StrikeDock } from './ui/StrikeDock';
import { TopHudBar } from './ui/TopHudBar';

export function App() {
  const engineRef = useRef<GameEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new GameEngine();
  }

  const stageRef = useRef<HTMLDivElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderer3DRef = useRef<Battlefield3DRenderer | null>(null);
  const orbitDragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const whGunHoldRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const [hud, setHud] = useState<GameHUDState>(() => engineRef.current!.getHUDState());
  const [placingTowerId, setPlacingTowerId] = useState<TowerId | null>(null);
  const [repairMode, setRepairMode] = useState(false);
  const [hoverTile, setHoverTile] = useState<GridCoord | null>(null);
  const [highlightAirCorridors, setHighlightAirCorridors] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('tactical');
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [presidentModalOpen, setPresidentModalOpen] = useState(false);
  const [presidentId, setPresidentId] = useState<PresidentId>(() => platformStorage.getPresident());
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());

  // Mutable interaction mirror for 60fps 3D render loop without re-subscribing RAF
  const interactionRef = useRef({
    placingTowerId: null as TowerId | null,
    repairMode: false,
    hoverTile: null as GridCoord | null,
    highlightAirCorridors: false,
  });

  useEffect(() => {
    interactionRef.current = {
      placingTowerId,
      repairMode,
      hoverTile,
      highlightAirCorridors,
    };
  }, [placingTowerId, repairMode, hoverTile, highlightAirCorridors]);

  // Mount Three.js 3D WebGL renderer, ResizeObserver, engine callbacks, and 60Hz sim + render loop
  useEffect(() => {
    const engine = engineRef.current!;
    const glCanvas = glCanvasRef.current;
    const stageEl = stageRef.current;
    if (!glCanvas || !stageEl) return;

    const renderer3D = new Battlefield3DRenderer(glCanvas);
    renderer3D.setPresident(platformStorage.getPresident());
    renderer3DRef.current = renderer3D;

    const syncSize = () => {
      const rect = stageEl.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      renderer3D.resize(w, h);
      const hudCanvas = hudCanvasRef.current;
      if (hudCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        hudCanvas.width = Math.floor(w * dpr);
        hudCanvas.height = Math.floor(h * dpr);
      }
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(stageEl);

    engine.bindCallbacks(
      (snapshot) => setHud(snapshot),
      (event) => soundEngine.play(event)
    );

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;

    const frame = (now: number) => {
      const rawDt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      accumulator += rawDt * engine.speed;
      let steps = 0;
      while (accumulator >= FIXED_DT && steps < 6) {
        // Continuous fire when holding left-click with White House Roof Gun selected!
        if (whGunHoldRef.current.active && engine.selectedStrike === 'wh_gun') {
          engine.fireWhiteHouseGun(whGunHoldRef.current.x, whGunHoldRef.current.y);
        }
        engine.step(FIXED_DT);
        accumulator -= FIXED_DT;
        steps += 1;
      }

      const hudCanvas = hudCanvasRef.current;
      let hudCtx: CanvasRenderingContext2D | null = null;
      let cssW = 0;
      let cssH = 0;
      if (hudCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cssW = hudCanvas.width / dpr;
        cssH = hudCanvas.height / dpr;
        hudCtx = hudCanvas.getContext('2d');
        if (hudCtx) {
          hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }

      renderer3D.render(engine, interactionRef.current, hudCtx, cssW, cssH);
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer3D.dispose();
      renderer3DRef.current = null;
    };
  }, []);

  // Keyboard shortcuts for snappy desktop play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current!;
      if (e.key === 'Escape') {
        setPlacingTowerId(null);
        setRepairMode(false);
        engine.selectTower(null);
      } else if (e.key === 'x' || e.key === 'X') {
        setPlacingTowerId(null);
        engine.selectTower(null);
        setRepairMode((prev) => !prev);
      } else if (e.key === 'c' || e.key === 'C') {
        if (renderer3DRef.current) {
          setCameraPreset(renderer3DRef.current.cycleCameraPreset());
        }
      } else if (e.key === 'f' || e.key === 'F') {
        engine.toggleSpeed();
      } else if (e.key === 'w' || e.key === 'W') {
        engine.cycleWeather();
      } else if (e.key === 'g' || e.key === 'G') {
        setPlacingTowerId(null);
        setRepairMode(false);
        engine.selectStrike('wh_gun');
      } else if (e.key === 'q' || e.key === 'Q') {
        setPlacingTowerId(null);
        setRepairMode(false);
        engine.selectStrike('tomahawk');
      } else if (e.key === 'e' || e.key === 'E') {
        setPlacingTowerId(null);
        setRepairMode(false);
        engine.selectStrike('a10_strafe');
      } else if (e.key === 'r' || e.key === 'R') {
        setPlacingTowerId(null);
        setRepairMode(false);
        engine.selectStrike('b2_carpet');
      } else if (e.key === 't' || e.key === 'T') {
        setPlacingTowerId(null);
        setRepairMode(false);
        engine.selectStrike('orbital_laser');
      } else if (e.key === 'n' || e.key === 'N') {
        setPlacingTowerId(null);
        setRepairMode(false);
        engine.selectStrike('nuke');
      } else if (e.key === ' ') {
        e.preventDefault();
        soundEngine.unlock();
        if (!engine.waveActive && engine.status === 'playing') {
          engine.startNextWave();
        } else {
          engine.togglePause();
        }
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = Number.parseInt(e.key, 10) - 1;
        const tower = TOWER_LIST[idx];
        if (tower) {
          setRepairMode(false);
          setPlacingTowerId((prev) => (prev === tower.id ? null : tower.id));
          engine.selectTower(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pointerToLogical = useCallback((clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = glCanvasRef.current;
    const renderer3D = renderer3DRef.current;
    const engine = engineRef.current;
    if (!canvas || !renderer3D || !engine) return null;
    return renderer3D.screenToLogical(clientX, clientY, canvas.getBoundingClientRect(), engine);
  }, []);

  const pointerToGrid = useCallback(
    (clientX: number, clientY: number): GridCoord | null => {
      const engine = engineRef.current;
      const pt = pointerToLogical(clientX, clientY);
      if (!pt || !engine) return null;
      const col = Math.floor(pt.x / engine.map.tileSize);
      const row = Math.floor(pt.y / engine.map.tileSize);
      if (col < 0 || col >= engine.map.cols || row < 0 || row >= engine.map.rows) return null;
      return { col, row };
    },
    [pointerToLogical]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (orbitDragRef.current.active && renderer3DRef.current) {
        const dx = e.clientX - orbitDragRef.current.lastX;
        orbitDragRef.current.lastX = e.clientX;
        renderer3DRef.current.adjustOrbit(dx * 0.0045);
        return;
      }
      const pt = pointerToLogical(e.clientX, e.clientY);
      if (pt) {
        // Smoothly track aim for White House Roof Gun even while moving mouse!
        const engine = engineRef.current!;
        const ts = engine.map.tileSize;
        const hqWp = engine.map.roadWaypoints[engine.map.roadWaypoints.length - 1];
        engine.whGunAngle = Math.atan2(pt.y - (hqWp.row * ts + ts * 0.5), pt.x - (hqWp.col * ts + ts * 0.2));
        if (whGunHoldRef.current.active) {
          whGunHoldRef.current.x = pt.x;
          whGunHoldRef.current.y = pt.y;
        }
      }
      const tile = pointerToGrid(e.clientX, e.clientY);
      setHoverTile(tile);
    },
    [pointerToGrid, pointerToLogical]
  );

  const handlePointerUp = useCallback(() => {
    orbitDragRef.current.active = false;
    whGunHoldRef.current.active = false;
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    renderer3DRef.current?.adjustZoom(e.deltaY * 0.0006);
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      soundEngine.unlock();
      // Middle-click or Shift+Left-Drag gently orbits the 3D camera!
      if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
        orbitDragRef.current = { active: true, lastX: e.clientX };
        return;
      }
      if (e.button === 2) {
        setPlacingTowerId(null);
        setRepairMode(false);
        engineRef.current?.selectTower(null);
        return;
      }

      const pt = pointerToLogical(e.clientX, e.clientY);
      const tile = pointerToGrid(e.clientX, e.clientY);
      setHoverTile(tile);
      if (!tile || !pt) return;

      const engine = engineRef.current!;
      if (repairMode) {
        const existing = engine.getTowerAt(tile.col, tile.row);
        if (existing) {
          const repaired = engine.repairTowerNow(existing.uid);
          if (repaired) {
            const moreDamaged = engine.towers.some((t) => t.repairTimer > 0 || t.hp < t.maxHp);
            if (!moreDamaged) setRepairMode(false);
          }
        } else {
          setRepairMode(false);
        }
        return;
      }

      if (placingTowerId) {
        const placed = engine.placeTower(placingTowerId, tile.col, tile.row);
        if (placed) {
          setPlacingTowerId(null);
        } else {
          const existing = engine.getTowerAt(tile.col, tile.row);
          if (existing) {
            setPlacingTowerId(null);
            engine.selectTower(existing.uid);
          }
        }
      } else {
        const existing = engine.getTowerAt(tile.col, tile.row);
        if (existing) {
          engine.selectTower(existing.uid);
        } else if (engine.waveActive) {
          if (engine.selectedStrike === 'wh_gun') {
            whGunHoldRef.current = { active: true, x: pt.x, y: pt.y };
          }
          engine.triggerSelectedStrike(pt.x, pt.y);
        } else {
          engine.selectTower(null);
        }
      }
    },
    [placingTowerId, repairMode, pointerToGrid, pointerToLogical]
  );

  const handleSelectPlacingTower = useCallback((towerId: TowerId | null) => {
    soundEngine.unlock();
    setRepairMode(false);
    setPlacingTowerId(towerId);
    if (towerId) {
      engineRef.current?.selectTower(null);
    }
  }, []);

  const handleToggleRepairMode = useCallback(() => {
    soundEngine.unlock();
    setPlacingTowerId(null);
    engineRef.current?.selectTower(null);
    setRepairMode((prev) => !prev);
  }, []);

  const handleRepairTower = useCallback((uid: string) => {
    soundEngine.unlock();
    engineRef.current?.repairTowerNow(uid);
  }, []);

  const handleUpgradeTower = useCallback((uid: string) => {
    soundEngine.unlock();
    engineRef.current?.upgradeTower(uid);
  }, []);

  const handleSellTower = useCallback((uid: string) => {
    soundEngine.unlock();
    engineRef.current?.sellTower(uid);
  }, []);

  const handleSetTargetingMode = useCallback((uid: string, mode: TargetingMode) => {
    engineRef.current?.setTargetingMode(uid, mode);
  }, []);

  const handleStartWave = useCallback(() => {
    soundEngine.unlock();
    setPlacingTowerId(null);
    engineRef.current?.startNextWave();
  }, []);

  const handleRestart = useCallback(() => {
    soundEngine.unlock();
    setPlacingTowerId(null);
    setRepairMode(false);
    engineRef.current?.reset();
  }, []);

  const handleSelectMap = useCallback((map: MapConfig) => {
    soundEngine.unlock();
    setPlacingTowerId(null);
    setRepairMode(false);
    renderer3DRef.current?.resetCamera();
    engineRef.current?.loadMap(map);
  }, []);

  const handleSelectPresident = useCallback((id: PresidentId) => {
    platformStorage.setPresident(id);
    setPresidentId(id);
    renderer3DRef.current?.setPresident(id);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !soundEngine.isMuted();
    soundEngine.setMuted(next);
    setMuted(next);
  }, []);

  const handleCycleCamera = useCallback(() => {
    if (renderer3DRef.current) {
      setCameraPreset(renderer3DRef.current.cycleCameraPreset());
    }
  }, []);

  const handleSelectStrike = useCallback((strikeId: ActiveStrikeId) => {
    soundEngine.unlock();
    setPlacingTowerId(null);
    setRepairMode(false);
    engineRef.current?.selectTower(null);
    engineRef.current?.selectStrike(strikeId);
  }, []);

  return (
    <div className="w-full h-full flex flex-col bg-[#0d110e] text-stone-100 overflow-hidden">
      <RotateLandscapeOverlay />

      <TopHudBar
        hud={hud}
        muted={muted}
        cameraPreset={cameraPreset}
        onCycleCamera={handleCycleCamera}
        onToggleSpeed={() => engineRef.current?.toggleSpeed()}
        onTogglePause={() => engineRef.current?.togglePause()}
        onToggleMute={handleToggleMute}
        onCycleWeather={() => engineRef.current?.cycleWeather()}
        onOpenMaps={() => setMapModalOpen(true)}
        presidentId={presidentId}
        presidentName={PRESIDENT_MAP[presidentId].shortName}
        onOpenPresidents={() => setPresidentModalOpen(true)}
        onRestart={handleRestart}
        onAirIntelHover={setHighlightAirCorridors}
      />

      <main className="flex-1 flex min-h-0 overflow-hidden">
        {/* Full-Viewport Interactive 3D WebGL Battlefield Container */}
        <div ref={stageRef} className="flex-1 relative bg-[#0a0e0b] overflow-hidden select-none">
          <canvas
            ref={glCanvasRef}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              orbitDragRef.current.active = false;
              whGunHoldRef.current.active = false;
              setHoverTile(null);
            }}
            onWheel={handleWheel}
            onContextMenu={(e) => {
              e.preventDefault();
              setPlacingTowerId(null);
              setRepairMode(false);
              engineRef.current?.selectTower(null);
            }}
            className="w-full h-full block cursor-crosshair"
          />

          {/* Screen-Projected Crisp 2D Tactical HUD Overlay (HP bars, floating damage, Obama callout) */}
          <canvas
            ref={hudCanvasRef}
            className="pointer-events-none absolute inset-0 w-full h-full block"
          />

          <KimNarrator mood={hud.kimMood} line={hud.kimLine} eventId={hud.kimEventId} />

          <StrikeDock hud={hud} onSelectStrike={handleSelectStrike} />

          {/* Pause Overlay Banner */}
          {hud.paused && hud.status === 'playing' && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center pointer-events-none">
              <div className="px-6 py-3 rounded-lg bg-[#141a15]/95 border border-amber-400/60 text-amber-300 font-black tracking-widest text-lg uppercase shadow-xl">
                Operations Paused
              </div>
            </div>
          )}

          {/* First-wave tactical hint bar */}
          {hud.wave === 0 && hud.towers.length === 0 && !placingTowerId && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-[#111712]/90 border border-stone-600/80 px-3.5 py-1.5 rounded-full text-[11px] text-stone-200 shadow-lg pointer-events-none">
              3D Tactical View: Scroll to Zoom • Shift+Drag to Orbit • Press [C] to Switch Angles
            </div>
          )}
        </div>

        <CommandSidebar
          hud={hud}
          placingTowerId={placingTowerId}
          repairMode={repairMode}
          onSelectPlacingTower={handleSelectPlacingTower}
          onToggleRepairMode={handleToggleRepairMode}
          onRepairTower={handleRepairTower}
          onUpgradeTower={handleUpgradeTower}
          onSellTower={handleSellTower}
          onSetTargetingMode={handleSetTargetingMode}
          onDeselectTower={() => engineRef.current?.selectTower(null)}
          onStartWave={handleStartWave}
        />
      </main>

      <EndGameModal hud={hud} onRestart={handleRestart} />
      <MapSelectorModal
        open={mapModalOpen}
        currentMapId={hud.mapId}
        onSelectMap={handleSelectMap}
        onClose={() => setMapModalOpen(false)}
      />
      <PresidentSelectorModal
        open={presidentModalOpen}
        currentPresidentId={presidentId}
        onSelectPresident={handleSelectPresident}
        onClose={() => setPresidentModalOpen(false)}
      />
    </div>
  );
}

export default App;

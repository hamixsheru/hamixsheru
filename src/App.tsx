import { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Play,
  RotateCcw,
  Shield,
  Siren,
  Square,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Minimap } from './components/Minimap';
import { SheruGameEngine } from './game/engine';
import { CameraMode, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  betaFollow: true,
  guardsFollow: true,
  protocolActive: true,
  inCar: true,
  speedKmh: 0,
  areaName: 'Sheru Mahal',
  cameraMode: 'front34',
  muted: false,
  sirenOn: true,
  visitedZafarwal: false,
  score: 0,
  checkpointsCollected: 0,
  checkpointsTotal: 6,
  missionComplete: false,
  voicePlaying: false,
  voiceLoading: false,
  activeSpeaker: null,
  toastText: null,
  minimap: [],
};

const CAMERA_OPTIONS: { id: CameraMode; label: string }[] = [
  { id: 'front34', label: 'Front' },
  { id: 'follow', label: 'Chase' },
  { id: 'cabin', label: 'Cabin' },
  { id: 'wide', label: 'Wide' },
];

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SheruGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [dockOpen, setDockOpen] = useState(true);
  const [isMobileView, setIsMobileView] = useState(false);

  useEffect(() => {
    const updateViewport = () => {
      const portrait = window.innerHeight > window.innerWidth;
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      setIsMobileView(portrait || coarse || window.innerWidth < 820);
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new SheruGameEngine(el, setHud);
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'c') {
        engine.cycleCameraMode();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const topBtnBase =
    'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[36px]';
  const activeGold = 'border-[#e2b342] bg-[#e2b342] text-[#11151d]';
  const inactiveDark = 'border-white/15 bg-[#171d29] text-slate-100 hover:bg-[#222b3d]';
  const pedalBase =
    'flex items-center justify-center rounded-xl border border-white/20 bg-[#0e131d]/88 text-white shadow-lg active:bg-[#e2b342] active:text-[#11151d] touch-none select-none';

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#0d1118]">
      {/* Isolated Full-Viewport WebGL Canvas */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Adaptive Top Command Bar (Portrait & Landscape Phone Friendly, Zero Urdu Text) */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex flex-col items-center p-2 sm:p-3">
        <div className="pointer-events-auto flex w-full max-w-[1160px] flex-col gap-2 rounded-xl border border-[#dca834]/35 bg-[#0e131d]/92 px-3 py-2 shadow-xl sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#f2c85b] whitespace-nowrap">
              Sheru Drive
            </span>

            {/* Compact Score / Stops Pill right on mobile header row */}
            <div className="flex items-center gap-2 text-xs tabular-nums sm:hidden">
              <span className="font-mono font-semibold text-emerald-300">${hud.score}</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono text-slate-200">
                {hud.checkpointsCollected}/{hud.checkpointsTotal}
              </span>
              <span className="text-slate-500">·</span>
              <span className="font-mono text-slate-200">{hud.speedKmh} km/h</span>
            </div>
          </div>

          <nav
            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:justify-end sm:pb-0"
            aria-label="Vehicle and Protocol Controls"
          >
            <button
              type="button"
              onClick={() => engineRef.current?.toggleProtocol()}
              className={`${topBtnBase} ${
                hud.protocolActive ? 'border-red-400 bg-[#b91c1c] text-white' : inactiveDark
              }`}
              title="Toggle Rear Protocol Convoy (P)"
            >
              <Siren className="h-3.5 w-3.5 shrink-0" />
              <span>Protocol: {hud.protocolActive ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleDrive()}
              className={`${topBtnBase} ${hud.inCar ? activeGold : inactiveDark}`}
              title="Sit in Car / Step Out (E)"
            >
              <Car className="h-3.5 w-3.5 shrink-0" />
              <span>{hud.inCar ? 'Exit' : 'Car'}</span>
            </button>

            <button
              type="button"
              onClick={() => void engineRef.current?.playVoiceScene()}
              className={`${topBtnBase} ${
                hud.voicePlaying
                  ? 'border-emerald-400 bg-emerald-600 text-white'
                  : 'border-[#f5c842] bg-[#f5c842] text-[#11151d] hover:bg-[#ffd866]'
              }`}
              title="Play Voice Scene (V)"
            >
              {hud.voicePlaying ? (
                <Square className="h-3.5 w-3.5 shrink-0 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
              )}
              <span>{hud.voicePlaying ? 'Stop' : 'Voice'}</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleBetaFollow()}
              className={`${topBtnBase} ${hud.betaFollow ? activeGold : inactiveDark}`}
              title="Toggle Son Riding Along (B)"
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Son</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleGuardsFollow()}
              className={`${topBtnBase} ${hud.guardsFollow ? activeGold : inactiveDark}`}
              title="Toggle Guards Follow (G)"
            >
              <Shield className="h-3.5 w-3.5 shrink-0" />
              <span>Guards</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.resetGame()}
              className={`${topBtnBase} ${inactiveDark}`}
              title="Restart Game"
              aria-label="Restart Game"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              className={`${topBtnBase} ${inactiveDark}`}
              title={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
              aria-label={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {hud.muted ? (
                <VolumeX className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
              )}
            </button>
          </nav>
        </div>

        {/* Mobile Quick Camera + Dollars Strip (right below header on tall screens) */}
        {isMobileView && (
          <div className="pointer-events-auto mt-1.5 flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0e131d]/85 px-2 py-1 shadow-md">
            {CAMERA_OPTIONS.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => engineRef.current?.setCameraMode(cam.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  hud.cameraMode === cam.id ? 'bg-[#e2b342] text-[#11151d]' : 'text-slate-300'
                }`}
              >
                {cam.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => engineRef.current?.triggerDollarToss()}
              className="ml-1 flex items-center gap-1 rounded-md bg-emerald-900/70 px-2 py-1 text-[11px] font-semibold text-emerald-200 cursor-pointer"
              aria-label="Toss Dollars"
            >
              <Banknote className="h-3 w-3" />
              <span>$</span>
            </button>
          </div>
        )}

        {/* Crisp English Toast Feedback */}
        {hud.toastText && (
          <div
            role="status"
            className="mt-1.5 rounded-lg border border-[#dca834]/35 bg-[#0e131d]/92 px-3 py-1 text-xs font-medium text-[#f7e7bb] shadow-lg"
          >
            {hud.toastText}
          </div>
        )}
      </header>

      {/* Tour Complete Victory Banner */}
      {hud.missionComplete && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-4">
          <div className="pointer-events-auto flex flex-col items-center gap-3 rounded-2xl border border-[#e2b342]/65 bg-[#0e131d]/95 px-8 py-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#f5c842]">Zafarwal Tour Complete</h2>
            <div className="flex items-center gap-3 text-sm text-slate-200 tabular-nums">
              <span>${hud.score}</span>
              <span className="text-slate-500">·</span>
              <span>
                {hud.checkpointsCollected}/{hud.checkpointsTotal} Stops
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void engineRef.current?.playVoiceScene()}
                className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#171d29] px-4 py-2 text-xs font-semibold text-white hover:bg-[#222b3d] cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Play Voice</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.resetGame()}
                className="flex items-center gap-1.5 rounded-lg bg-[#e2b342] px-5 py-2 text-xs font-semibold text-[#11151d] hover:bg-[#f0c558] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Play Again</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Edge: Adaptive Touch Steering/Pedals (Mobile/Portrait) + Desktop Dock + Minimap */}
      <div className="pointer-events-none absolute bottom-3 left-2.5 right-2.5 z-20 flex items-end justify-between gap-2 sm:left-3 sm:right-3">
        {/* Bottom-left: Steering pad on mobile/portrait, Speed & Area on desktop */}
        <div className="flex flex-col items-start gap-2">
          {isMobileView && (
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                aria-label="Steer Left"
                onPointerDown={() => engineRef.current?.setTouchInput({ left: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ left: false })}
                onPointerLeave={() => engineRef.current?.setTouchInput({ left: false })}
                onPointerCancel={() => engineRef.current?.setTouchInput({ left: false })}
                className={`${pedalBase} h-14 w-14`}
              >
                <ChevronLeft className="h-7 w-7" />
              </button>
              <button
                type="button"
                aria-label="Steer Right"
                onPointerDown={() => engineRef.current?.setTouchInput({ right: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ right: false })}
                onPointerLeave={() => engineRef.current?.setTouchInput({ right: false })}
                onPointerCancel={() => engineRef.current?.setTouchInput({ right: false })}
                className={`${pedalBase} h-14 w-14`}
              >
                <ChevronRight className="h-7 w-7" />
              </button>
            </div>
          )}

          <div className="hidden rounded-lg border border-white/12 bg-[#0e131d]/90 px-3 py-1.5 shadow-md sm:block">
            <div className="flex items-center gap-2 text-xs text-slate-200">
              <span className="font-semibold text-[#f2c85b]">{hud.areaName}</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono tabular-nums text-emerald-300">${hud.score}</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono tabular-nums text-slate-200">
                {hud.checkpointsCollected}/{hud.checkpointsTotal}
              </span>
              <span className="text-slate-500">·</span>
              <span className="font-mono tabular-nums text-slate-100">{hud.speedKmh} km/h</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              WASD / Arrows · E Car · P Protocol · V Voice · H Horn
            </div>
          </div>
        </div>

        {/* Center Collapsible Desktop Control Dock */}
        {!isMobileView && (
          <div className="pointer-events-auto flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-white/15 bg-[#0e131d]/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="h-3 w-3" />
                  <span>Hide</span>
                </>
              ) : (
                <>
                  <ChevronUp className="h-3 w-3" />
                  <span>Controls</span>
                </>
              )}
            </button>
            {dockOpen && (
              <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#0e131d]/92 px-3 py-2 shadow-xl">
                <div className="flex items-center gap-1 rounded-lg bg-[#171d29] p-1">
                  {CAMERA_OPTIONS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => engineRef.current?.setCameraMode(cam.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        hud.cameraMode === cam.id
                          ? 'bg-[#e2b342] text-[#11151d]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>

                <div className="h-5 w-px bg-white/15" />

                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerDollarToss()}
                  className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#171d29] px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-[#222b3d] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Banknote className="h-3.5 w-3.5 shrink-0" />
                  <span>Dollars</span>
                </button>

                <button
                  type="button"
                  onClick={() => engineRef.current?.honk()}
                  className="rounded-lg border border-white/12 bg-[#171d29] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#222b3d] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Horn
                </button>

                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleSiren()}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    hud.sirenOn && hud.protocolActive
                      ? 'border-red-400/60 bg-red-950/70 text-red-200'
                      : 'border-white/12 bg-[#171d29] text-slate-300 hover:bg-[#222b3d]'
                  }`}
                >
                  Siren: {hud.sirenOn ? 'On' : 'Off'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Bottom-right: Gas/Reverse Pedals (mobile/portrait) + Responsive Minimap */}
        <div className="flex flex-col items-end gap-2">
          <Minimap
            entities={hud.minimap}
            protocolActive={hud.protocolActive}
            visitedZafarwal={hud.visitedZafarwal}
          />
          {isMobileView && (
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                aria-label="Reverse"
                onPointerDown={() => engineRef.current?.setTouchInput({ back: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ back: false })}
                onPointerLeave={() => engineRef.current?.setTouchInput({ back: false })}
                onPointerCancel={() => engineRef.current?.setTouchInput({ back: false })}
                className={`${pedalBase} h-14 w-14`}
              >
                <ChevronDown className="h-7 w-7" />
              </button>
              <button
                type="button"
                aria-label="Gas"
                onPointerDown={() => engineRef.current?.setTouchInput({ forward: true })}
                onPointerUp={() => engineRef.current?.setTouchInput({ forward: false })}
                onPointerLeave={() => engineRef.current?.setTouchInput({ forward: false })}
                onPointerCancel={() => engineRef.current?.setTouchInput({ forward: false })}
                className={`${pedalBase} h-14 w-16 border-[#e2b342]/70 bg-[#241e0d]/92 text-[#f5c842]`}
              >
                <ChevronUp className="h-8 w-8" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;

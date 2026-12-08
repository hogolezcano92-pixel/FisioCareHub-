import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Headphones, Sparkles, Volume2 } from 'lucide-react';
import Logo from './Logo';

const TRACKS = [
  { id: '1XTfyWvUgVlZo8iVq3i9Qb', title: 'Far Away', artist: 'Serenade Studio' },
  { id: '2jSG5zNdHpSBbYX8HLt7rY', title: 'The Reason (Rock Cover)', artist: 'Serenade Studio' },
];

type SpotifyController = {
  loadUri: (uri: string) => void;
  play?: () => void;
  pause: () => void;
  destroy: () => void;
  addListener: (event: string, callback: (event: any) => void) => void;
};

type SpotifyIframeApi = {
  createController: (
    element: HTMLElement,
    options: { uri: string; width: string; height: string },
    callback: (controller: SpotifyController) => void,
  ) => void;
};

let spotifyIframeApi: SpotifyIframeApi | null = null;

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIframeApi) => void;
  }
}

export default function WelcomeMusic() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const selectedTrackRef = useRef(TRACKS[0]);
  const embedRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SpotifyController | null>(null);

  useEffect(() => {
    if (!embedRef.current) return;

    let cancelled = false;
    let script = document.querySelector<HTMLScriptElement>('script[data-fch-spotify-iframe]');
    const previousReady = window.onSpotifyIframeApiReady;

    const initialize = (api: SpotifyIframeApi) => {
      if (cancelled || !embedRef.current || controllerRef.current) return;
      api.createController(
        embedRef.current,
        {
          uri: `spotify:track:${selectedTrackRef.current.id}`,
          width: '100%',
          height: '152',
        },
        (controller) => {
          if (cancelled) {
            controller.destroy();
            return;
          }
          controllerRef.current = controller;
          // Permite autoplay delegado no iframe; a reprodução com som ainda depende
          // do toque real do visitante em Safari e Chrome.
          embedRef.current?.querySelector('iframe')?.setAttribute(
            'allow',
            'autoplay; encrypted-media; fullscreen; picture-in-picture',
          );
          controller.addListener('ready', () => setIsPlayerReady(true));
          controller.addListener('playback_started', () => setIsPlaying(true));
          controller.addListener('playback_update', (event) => {
            const { position, isPaused } = event.data || {};
            setIsPlaying(!isPaused);
            if (!isPaused && typeof position === 'number' && position >= 30000) {
              controller.pause();
              setIsPlaying(false);
            }
          });
        },
      );
    };

    if (spotifyIframeApi) {
      initialize(spotifyIframeApi);
    } else {
      window.onSpotifyIframeApiReady = (api) => {
        spotifyIframeApi = api;
        initialize(api);
      };
    }

    if (!script && !spotifyIframeApi) {
      script = document.createElement('script');
      script.src = 'https://open.spotify.com/embed/iframe-api/v1';
      script.async = true;
      script.dataset.fchSpotifyIframe = 'true';
      document.body.appendChild(script);
    }

    return () => {
      cancelled = true;
      window.onSpotifyIframeApiReady = previousReady;
      controllerRef.current?.destroy();
      controllerRef.current = null;
    };
  }, []);

  const startMusic = () => {
    // A chamada ocorre diretamente no gesto do visitante, depois que o player está pronto.
    if (!isPlayerReady || !controllerRef.current) return;
    try {
      controllerRef.current.play?.();
    } catch {
      // O navegador ainda pode exigir uma nova interação.
    }
  };

  const enterWithMusic = () => {
    startMusic();
    setShowIntro(false);
  };

  const toggleMusic = () => {
    if (isPlaying) {
      controllerRef.current?.pause();
      setIsPlaying(false);
    } else {
      startMusic();
    }
  };

  return (
    <>
      <AnimatePresence>
        {showIntro && (
          <motion.div
            key="fch-welcome-intro"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.025, transition: { duration: 0.75, ease: 'easeInOut' } }}
            className="fixed inset-0 z-[220] flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#071426] px-6 text-center"
            aria-label="Boas-vindas ao FisioCareHub"
          >
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(37,99,235,0.26),transparent_52%),linear-gradient(135deg,#071426_0%,#101b38_55%,#071426_100%)]" />
            <motion.div
              className="absolute -left-24 top-[15%] h-72 w-72 rounded-full bg-sky-500/15 blur-[90px]"
              animate={{ x: [0, 35, 0], y: [0, 24, 0], scale: [1, 1.16, 1] }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.div
              className="absolute -right-24 bottom-[12%] h-80 w-80 rounded-full bg-violet-500/15 blur-[100px]"
              animate={{ x: [0, -28, 0], y: [0, -20, 0], scale: [1.1, 0.92, 1.1] }}
              transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            />

            {/* Fogos coloridos: explosões radiais em três pontos da abertura */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              {[
                { left: '18%', top: '25%', color: '#38bdf8', delay: 0 },
                { left: '82%', top: '22%', color: '#f472b6', delay: 0.8 },
                { left: '50%', top: '12%', color: '#facc15', delay: 1.6 },
                { left: '28%', top: '72%', color: '#a78bfa', delay: 2.4 },
                { left: '76%', top: '68%', color: '#34d399', delay: 3.2 },
              ].map((burst, burstIndex) => (
                <div key={burstIndex} className="absolute" style={{ left: burst.left, top: burst.top }}>
                  <motion.div
                    className="absolute h-3 w-3 rounded-full"
                    style={{ backgroundColor: burst.color, boxShadow: `0 0 24px 8px ${burst.color}` }}
                    animate={{ opacity: [0, 1, 0], scale: [0.2, 1.5, 0.1] }}
                    transition={{ duration: 1.5, delay: burst.delay, repeat: Infinity, repeatDelay: 2.2, ease: 'easeOut' }}
                  />
                  {Array.from({ length: 18 }, (_, particle) => {
                    const angle = (particle / 18) * Math.PI * 2;
                    const distance = 48 + ((particle * 17 + burstIndex * 11) % 55);
                    return (
                      <motion.span
                        key={particle}
                        className="absolute h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: burst.color, boxShadow: `0 0 10px 2px ${burst.color}` }}
                        initial={{ x: 0, y: 0, opacity: 0, scale: 0.3 }}
                        animate={{
                          x: Math.cos(angle) * distance,
                          y: Math.sin(angle) * distance,
                          opacity: [0, 1, 0],
                          scale: [0.3, 1.2, 0],
                        }}
                        transition={{ duration: 1.35, delay: burst.delay + 0.08, repeat: Infinity, repeatDelay: 2.35, ease: 'easeOut' }}
                      />
                    );
                  })}
                </div>
              ))}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,transparent_25%,rgba(2,8,23,0.3)_100%)]" />
            </div>

            <div className="pointer-events-none absolute inset-0 opacity-30">
              {Array.from({ length: 18 }, (_, i) => (
                <motion.span
                  key={i}
                  className="absolute h-1 w-1 rounded-full bg-sky-200 shadow-[0_0_12px_rgba(125,211,252,0.9)]"
                  style={{ left: `${(i * 37 + 11) % 100}%`, top: `${(i * 53 + 7) % 100}%` }}
                  animate={{ opacity: [0.15, 0.8, 0.15], y: [0, -16, 0] }}
                  transition={{ duration: 2.8 + (i % 4), delay: (i % 6) * 0.25, repeat: Infinity }}
                />
              ))}
            </div>

            <div className="relative z-10 flex w-full max-w-xl flex-col items-center">
              <motion.div
                initial={{ opacity: 0, y: 22, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <Logo variant="light" size="lg" className="justify-center" />
              </motion.div>
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: '7rem' }}
                transition={{ delay: 0.9, duration: 0.8 }}
                className="mt-10 h-px bg-gradient-to-r from-transparent via-sky-300 to-transparent"
              />
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.15, duration: 0.8 }}
                className="mt-7 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-sky-200/80"
              >
                <Sparkles size={14} />
                Cuidado que conecta
              </motion.div>
              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.45, duration: 0.85 }}
                className="mt-4 text-2xl font-semibold leading-tight tracking-tight text-white sm:text-3xl"
              >
                Cuidar é transformar.
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.9, duration: 0.9 }}
                className="mt-3 max-w-sm text-sm leading-relaxed text-slate-300"
              >
                Bem-vindo ao seu espaço de reabilitação e performance.
              </motion.p>
              <motion.button
                type="button"
                onClick={enterWithMusic}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 2.25, duration: 0.65 }}
                className="mt-9 inline-flex items-center gap-2 rounded-full border border-sky-200/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white shadow-[0_0_35px_rgba(56,189,248,0.16)] backdrop-blur-md transition hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-sky-300 disabled:cursor-wait disabled:opacity-50"
              >
                <Headphones size={17} className="text-sky-200" />
                Entrar com música
              </motion.button>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 2.7, duration: 0.6 }}
                className="mt-4 text-[10px] tracking-wide text-slate-500"
              >
                Toque para entrar e iniciar sua trilha sonora
              </motion.p>
              <button
                type="button"
                onClick={() => setShowIntro(false)}
                className="mt-4 rounded-full px-5 py-2 text-xs font-medium text-slate-300/80 transition hover:text-white"
              >
                Entrar sem música
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        ref={embedRef}
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 -z-10 h-[152px] w-[300px] overflow-hidden opacity-0"
      />
      {!showIntro && (
        <button
          type="button"
          onClick={toggleMusic}
          disabled={!isPlayerReady}
          className="fixed bottom-5 right-4 z-[120] flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/90 px-4 py-3 text-sm font-semibold text-white shadow-xl backdrop-blur-xl transition hover:bg-slate-900 disabled:cursor-wait disabled:opacity-60 sm:right-6"
          aria-label={isPlaying ? "Pausar trilha sonora" : "Tocar trilha sonora"}
        >
          <Headphones size={17} className="text-emerald-400" />
          <span>{!isPlayerReady ? "Preparando música..." : isPlaying ? "Pausar trilha sonora" : "Tocar trilha sonora"}</span>
        </button>
      )}
    </>
  );
}
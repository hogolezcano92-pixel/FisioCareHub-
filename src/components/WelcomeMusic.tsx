import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Headphones } from 'lucide-react';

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
  const [hasStarted, setHasStarted] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const embedRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SpotifyController | null>(null);
  const playbackStartedRef = useRef(false);

  useEffect(() => {
    if (!embedRef.current) return;

    let cancelled = false;
    let script = document.querySelector<HTMLScriptElement>('script[data-fch-spotify-iframe]');
    const previousReady = window.onSpotifyIframeApiReady;

    const initialize = (api: SpotifyIframeApi) => {
      if (cancelled || !embedRef.current || controllerRef.current) return;
      api.createController(
        embedRef.current,
        { uri: `spotify:track:${TRACKS[0].id}`, width: '100%', height: '152' },
        (controller) => {
          if (cancelled) {
            controller.destroy();
            return;
          }
          controllerRef.current = controller;
          embedRef.current?.querySelector('iframe')?.setAttribute(
            'allow',
            'autoplay; encrypted-media; fullscreen; picture-in-picture',
          );
          controller.addListener('ready', () => {
            setIsPlayerReady(true);
            // Tenta iniciar automaticamente; o navegador pode exigir um gesto do visitante.
            try {
              controller.play?.();
            } catch {
              // O convite de um toque será exibido caso o navegador bloqueie o áudio.
            }
            window.setTimeout(() => {
              if (!playbackStartedRef.current) setNeedsTap(true);
            }, 2500);
          });
          controller.addListener('playback_started', () => {
            playbackStartedRef.current = true;
            setNeedsTap(false);
            setIsPlaying(true);
          });
          controller.addListener('playback_update', (event) => {
            const { position, isPaused } = event.data || {};
            setIsPlaying(!isPaused);
            if (!isPaused) {
              playbackStartedRef.current = true;
              setNeedsTap(false);
            }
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
    if (!isPlayerReady || !controllerRef.current) return;
    setHasStarted(true);
    setNeedsTap(false);
    try {
      controllerRef.current.play?.();
    } catch {
      // Safari e Chrome podem exigir uma interação válida do visitante.
    }
  };

  const toggleMusic = () => {
    if (isPlaying) {
      controllerRef.current?.pause();
      setIsPlaying(false);
    } else {
      startMusic();
    }
  };

  const bursts = [
    { left: '16%', top: '24%', color: '#38bdf8', delay: 0 },
    { left: '82%', top: '20%', color: '#f472b6', delay: 0.45 },
    { left: '52%', top: '14%', color: '#facc15', delay: 0.9 },
    { left: '28%', top: '72%', color: '#a78bfa', delay: 1.35 },
    { left: '76%', top: '68%', color: '#34d399', delay: 1.8 },
  ];

  return (
    <>
      <div
        className="pointer-events-none fixed inset-0 z-[5] overflow-hidden"
        aria-hidden="true"
      >
        {bursts.map((burst, burstIndex) => (
          <div key={burstIndex} className="absolute" style={{ left: burst.left, top: burst.top }}>
            {Array.from({ length: 18 }, (_, particle) => {
              const angle = (particle / 18) * Math.PI * 2;
              const distance = 42 + ((particle * 13 + burstIndex * 9) % 48);
              return (
                <motion.span
                  key={particle}
                  className="absolute h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: burst.color, boxShadow: `0 0 10px 2px ${burst.color}` }}
                  initial={{ x: 0, y: 0, opacity: 0, scale: 0.2 }}
                  animate={{
                    x: Math.cos(angle) * distance,
                    y: Math.sin(angle) * distance,
                    opacity: [0, 1, 0],
                    scale: [0.2, 1.15, 0],
                  }}
                  transition={{ duration: 1.25, delay: burst.delay, ease: 'easeOut' }}
                />
              );
            })}
          </div>
        ))}
      </div>

      <div
        ref={embedRef}
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 h-[152px] w-[300px] overflow-hidden opacity-0"
      />

      <button
        type="button"
        onClick={toggleMusic}
        disabled={!isPlayerReady}
        className="fixed bottom-5 right-4 z-[60] flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/90 px-4 py-3 text-sm font-semibold text-white shadow-xl backdrop-blur-xl transition hover:bg-slate-900 disabled:cursor-wait disabled:opacity-70 sm:right-6"
        aria-label={isPlaying ? 'Pausar trilha sonora' : 'Entrar com música'}
      >
        <Headphones size={17} className={isPlaying ? 'text-emerald-400' : 'text-sky-300'} />
        <span>
          {!isPlayerReady
            ? 'Preparando música...'
            : isPlaying
              ? 'Pausar trilha sonora'
              : needsTap
                ? 'Toque para ativar o som'
                : hasStarted
                  ? 'Tentar música novamente'
                  : 'Preparando experiência sonora...'}
        </span>
      </button>
    </>
  );
}

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

const TRACKS = [
  { id: '7x7m8RV22vCOd552mceSOP', title: 'Romantic (Slow Music)', artist: 'Instrumental Music Academy' },
  { id: '2DBQOVW9wHi8rCS5SfS7y6', title: 'Gymnopedie No. 1', artist: 'Love Songs' },
  { id: '7wQ36k6uKfDFManZauYaNC', title: 'Piano Notes', artist: 'Instrumental Music Academy' },
  { id: '6vpMjs3xpLmKj7whNaXuEt', title: 'Romantic Piano Music', artist: 'Classical Study Music' },
  { id: '2tGkKTMx5elDEnFSCP5MB3', title: 'Release', artist: 'Piano Pianissimo' },
  { id: '52ocS3UMWpJQcrfJvIqara', title: 'Soulmate', artist: 'Andrea Vanzo' },
  { id: '67PntYf5G1anxgUpOWBl99', title: 'When You Love Someone (Piano Version)', artist: 'Pianaura' },
];

type SpotifyController = {
  loadUri: (uri: string) => void;
  play?: () => void;
  pause: () => void;
  seek?: (seconds: number) => void;
  restart?: () => void;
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
  const embedRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SpotifyController | null>(null);
  const startedRef = useRef(false);
  const attemptingRef = useRef(false);
  const retryTimerRef = useRef<number | null>(null);
  const stopTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!embedRef.current) return;

    // Sorteia uma faixa por visita e evita repetir a última escolhida.
    let lastTrackId = '';
    try {
      lastTrackId = window.localStorage.getItem('fch_last_welcome_track') || '';
    } catch {
      // Armazenamento pode estar indisponível em navegação privada.
    }
    const availableTracks = TRACKS.filter((track) => track.id !== lastTrackId);
    const trackPool = availableTracks.length > 0 ? availableTracks : TRACKS;
    const selectedTrack = trackPool[Math.floor(Math.random() * trackPool.length)];
    try {
      window.localStorage.setItem('fch_last_welcome_track', selectedTrack.id);
    } catch {
      // A seleção aleatória continua funcionando sem persistência.
    }

    let cancelled = false;
    let script = document.querySelector<HTMLScriptElement>('script[data-fch-spotify-iframe]');
    const previousReady = window.onSpotifyIframeApiReady;

    const initialize = (api: SpotifyIframeApi) => {
      if (cancelled || !embedRef.current || controllerRef.current) return;
      api.createController(
        embedRef.current,
        { uri: `spotify:track:${selectedTrack.id}`, width: '100%', height: '152' },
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
          controller.addListener('playback_update', (event) => {
            if (event?.data?.isPaused === false && attemptingRef.current && !startedRef.current) {
              startedRef.current = true;
              attemptingRef.current = false;
              if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current);
              stopTimerRef.current = window.setTimeout(() => {
                try {
                  controller.pause();
                } catch {
                  // O player pode já ter sido encerrado.
                }
              }, 60_000);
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
      if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current);
      if (stopTimerRef.current !== null) window.clearTimeout(stopTimerRef.current);
      controllerRef.current?.destroy();
      controllerRef.current = null;
    };
  }, []);

  const startMusicOnce = (controller: SpotifyController) => {
    if (startedRef.current || attemptingRef.current) return;
    attemptingRef.current = true;
    try {
      // O restart() do Spotify reinicia a faixa no 0:00 e inicia a reprodução.
      // Mantemos o fallback seek + play para versões antigas da API.
      if (controller.restart) {
        controller.restart();
      } else {
        controller.seek?.(0);
        controller.play?.();
      }
      // Se o navegador bloquear, libera nova tentativa no próximo toque.
      retryTimerRef.current = window.setTimeout(() => {
        if (!startedRef.current) attemptingRef.current = false;
      }, 1_500);
    } catch {
      attemptingRef.current = false;
    }
  };

  useEffect(() => {
    const tryStartFromVisitorGesture = () => {
      if (startedRef.current) return;
      const controller = controllerRef.current;
      if (controller) startMusicOnce(controller);
    };

    // O primeiro toque/clique ou tecla inicia a música. Os próximos não reiniciam.
    document.addEventListener('touchstart', tryStartFromVisitorGesture, { capture: true, passive: true });
    document.addEventListener('pointerdown', tryStartFromVisitorGesture, true);
    document.addEventListener('keydown', tryStartFromVisitorGesture, true);
    return () => {
      document.removeEventListener('touchstart', tryStartFromVisitorGesture, true);
      document.removeEventListener('pointerdown', tryStartFromVisitorGesture, true);
      document.removeEventListener('keydown', tryStartFromVisitorGesture, true);
    };
  }, []);

  const bursts = [
    { left: '16%', top: '24%', color: '#38bdf8', delay: 0 },
    { left: '82%', top: '20%', color: '#f472b6', delay: 1.2 },
    { left: '52%', top: '14%', color: '#facc15', delay: 2.4 },
    { left: '28%', top: '72%', color: '#a78bfa', delay: 3.6 },
    { left: '76%', top: '68%', color: '#34d399', delay: 4.8 },
    { left: '8%', top: '56%', color: '#fb923c', delay: 6 },
    { left: '90%', top: '48%', color: '#e879f9', delay: 7.2 },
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
                  transition={{ duration: 1.8, delay: burst.delay, ease: 'easeOut' }}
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
    </>
  );
}

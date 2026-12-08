import { useEffect, useRef, useState } from 'react';
import { Headphones, Music2, X } from 'lucide-react';

const TRACKS = [
  { id: '1XTfyWvUgVlZo8iVq3i9Qb', title: 'Far Away', artist: 'Serenade Studio' },
  { id: '2jSG5zNdHpSBbYX8HLt7rY', title: 'The Reason (Rock Cover)', artist: 'Serenade Studio' },
];

type SpotifyController = {
  loadUri: (uri: string) => void;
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

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIframeApi) => void;
  }
}

export default function WelcomeMusic() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState(TRACKS[0]);
  const [isReady, setIsReady] = useState(false);
  const [hasPausedAtLimit, setHasPausedAtLimit] = useState(false);
  const embedRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SpotifyController | null>(null);
  const selectedTrackRef = useRef(selectedTrack);

  useEffect(() => {
    selectedTrackRef.current = selectedTrack;
  }, [selectedTrack]);

  useEffect(() => {
    if (!isOpen || !embedRef.current) return;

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
          controller.addListener('ready', () => setIsReady(true));
          controller.addListener('playback_update', (event) => {
            const { position, isPaused } = event.data || {};
            if (!isPaused && typeof position === 'number' && position >= 30000) {
              controller.pause();
              setHasPausedAtLimit(true);
            }
          });
        },
      );
    };

    window.onSpotifyIframeApiReady = initialize;

    if (!script) {
      script = document.createElement('script');
      script.src = 'https://open.spotify.com/embed/iframe-api/v1';
      script.async = true;
      script.dataset.fchSpotifyIframe = 'true';
      document.body.appendChild(script);
    } else {
      // The API may already be loaded; its callback is invoked when it becomes available.
      const retry = window.setInterval(() => {
        const api = (window as any).SpotifyIframeApi as SpotifyIframeApi | undefined;
        if (api) {
          window.clearInterval(retry);
          initialize(api);
        }
      }, 250);
      window.setTimeout(() => window.clearInterval(retry), 8000);
    }

    return () => {
      cancelled = true;
      window.onSpotifyIframeApiReady = previousReady;
      controllerRef.current?.destroy();
      controllerRef.current = null;
      setIsReady(false);
    };
  }, [isOpen]);

  const chooseTrack = (track: (typeof TRACKS)[number]) => {
    setSelectedTrack(track);
    setHasPausedAtLimit(false);
    controllerRef.current?.loadUri(`spotify:track:${track.id}`);
  };

  return (
    <div className="fixed bottom-5 right-4 z-[120] sm:right-6">
      {isOpen ? (
        <section
          aria-label="Trilha sonora do FisioCareHub"
          className="w-[min( calc(100vw - 2rem), 360px)] rounded-2xl border border-white/10 bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur-xl"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Music2 size={18} />
              </span>
              <div>
                <p className="text-sm font-bold">Trilha sonora</p>
                <p className="text-[11px] text-slate-400">Uma pausa musical de 30 segundos</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Fechar player"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-2">
            {TRACKS.map((track) => (
              <button
                key={track.id}
                type="button"
                onClick={() => chooseTrack(track)}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  selectedTrack.id === track.id
                    ? 'border-emerald-400/60 bg-emerald-400/10'
                    : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <span className="block text-xs font-semibold">{track.title}</span>
                <span className="mt-1 block text-[10px] text-slate-400">{track.artist}</span>
              </button>
            ))}
          </div>

          <div ref={embedRef} className="min-h-[152px] overflow-hidden rounded-xl bg-slate-900" />
          {!isReady && <p className="mt-2 text-center text-[11px] text-slate-400">Conectando ao Spotify…</p>}
          {hasPausedAtLimit && (
            <p className="mt-2 text-center text-[11px] text-emerald-300">
              Reprodução pausada após 30 segundos.
            </p>
          )}
          <p className="mt-2 text-center text-[10px] leading-relaxed text-slate-500">
            Toque em reproduzir no Spotify. O navegador pode bloquear início automático.
          </p>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/90 px-4 py-3 text-sm font-semibold text-white shadow-xl backdrop-blur-xl transition hover:bg-slate-900"
          aria-label="Abrir trilha sonora"
        >
          <Headphones size={17} className="text-emerald-400" />
          <span>Ouvir trilha sonora</span>
        </button>
      )}
    </div>
  );
}

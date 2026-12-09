import type { LearnerPlayback, LearnerQuizMarker } from '@univerwin/contracts/types';
import {
  ArrowRight,
  CircleCheck,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { Button, buttonClass } from '../../ui/Button';
import { ErrorState } from '../../ui/States';
import { toasts } from '../../ui/toast-store';
import { formatClock } from '../courses/next-action';
import { markSubmitted } from '../quiz/quiz-rules';
import { QuizOverlay } from '../quiz/QuizOverlay';
import type { NextItem } from './lesson-state';
import {
  clampSeek,
  crossedQuiz,
  isValidated,
  reportPosition,
  SEEK_STEP_SECONDS,
  startPosition,
} from './player-rules';
import { SeekBar } from './SeekBar';
import { SpeedMenu } from './SpeedMenu';
import { useProgressReporter } from './use-progress-reporter';

const REPORT_EVERY_MS = 15_000;

/** iOS Safari only has fullscreen on the `<video>` itself (L10). */
type IosVideo = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
};

type Props = {
  playback: LearnerPlayback;
  courseId: string;
  poster: string | null;
  /** `?t=` from a deep link, in seconds. */
  requestedStart: number | null;
  next: NextItem | null;
  /** `?quiz=` from the outline: open this in-video quiz at once (L9). */
  openQuizId: string | null;
  onValidated: () => void;
  /** A new signed URL when the current one stopped working (expired). */
  refreshUrl: () => Promise<string | null>;
};

const iconButton = 'inline-flex size-10 items-center justify-center max-md:size-11';

/** §4.3 player: resumes, reports progress, never seeks past what was reached, pauses at quizzes. */
export function VideoPlayer({
  playback,
  courseId,
  poster,
  requestedStart,
  next,
  openQuizId,
  onValidated,
  refreshUrl,
}: Props) {
  const duration = playback.durationSeconds;
  const video = useRef<IosVideo>(null);
  const container = useRef<HTMLDivElement>(null);
  const nextLink = useRef<HTMLAnchorElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);

  const [initial] = useState(() => {
    const reached = Math.max(playback.creditedSeconds, playback.resumeAt);
    const asked = playback.quizMarkers.find((marker) => marker.quizId === openQuizId);
    return {
      reached,
      quizId: asked?.quizId ?? null,
      start:
        asked && asked.atSecond <= reached
          ? asked.atSecond
          : startPosition(playback.resumeAt, reached, requestedStart),
      free: playback.completed || isValidated(playback.creditedSeconds, duration),
    };
  });
  const [url, setUrl] = useState(playback.url);
  const [free, setFree] = useState(initial.free);
  const [reached, setReached] = useState(initial.reached);
  const [time, setTime] = useState(initial.start);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [broken, setBroken] = useState(false);
  const [quizId, setQuizId] = useState<string | null>(initial.quizId);
  // Submitted here: the player no longer stops at them (A-24), without refetching the signed URL.
  const [submitted, setSubmitted] = useState<readonly string[]>([]);
  const markers = submitted.reduce(markSubmitted, playback.quizMarkers);
  const limit = free ? duration : Math.min(reached, duration);
  // Media state that changes on every frame; kept out of renders.
  const media = useRef({
    last: initial.start,
    loaded: false,
    started: false,
    refreshed: false,
    returnFocus: false,
  });

  const stopAtQuiz = (marker: LearnerQuizMarker) => {
    const element = video.current;
    if (!element) return;
    element.pause();
    element.currentTime = marker.atSecond;
    media.current.last = marker.atSecond;
    setTime(marker.atSecond);
    if (element.webkitDisplayingFullscreen) element.webkitExitFullscreen?.();
    setQuizId(marker.quizId);
  };

  /** L9: a submitted quiz's marker reopens it for a retake. */
  const retakeQuiz = (marker: LearnerQuizMarker) => {
    video.current?.pause();
    if (marker.atSecond <= limit) seekTo(marker.atSecond);
    setQuizId(marker.quizId);
  };

  /** "Continuer la vidéo": playback resumes and focus goes back to the player (NFR-EDU-6). */
  const closeQuiz = () => {
    setQuizId(null);
    media.current.returnFocus = true;
    void video.current?.play().catch(() => undefined);
  };

  const { report, waiting } = useProgressReporter(playback.videoId, {
    onSaved: (state) => {
      setReached((value) => Math.max(value, state.creditedSeconds));
      if (!free && (state.completed || isValidated(state.creditedSeconds, duration))) {
        setFree(true);
        toasts.show({ tone: 'success', title: 'Vidéo validée', detail: '90 % visionnés' });
        onValidated();
      }
    },
    onQuizNotAnswered: (quizId) => {
      const marker = markers.find((item) => item.quizId === quizId);
      if (marker) stopAtQuiz(marker);
    },
  });

  const sendReport = useCallback(() => {
    const element = video.current;
    if (element && media.current.started) report(reportPosition(element.currentTime, duration));
  }, [report, duration]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(sendReport, REPORT_EVERY_MS);
    return () => clearInterval(timer);
  }, [playing, sendReport]);

  // L11: closing or hiding the tab still sends the last seconds (keepalive).
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') sendReport();
    };
    window.addEventListener('pagehide', sendReport);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pagehide', sendReport);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [sendReport]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === container.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (ended) nextLink.current?.focus();
  }, [ended]);

  useEffect(() => {
    if (quizId !== null || !media.current.returnFocus) return;
    media.current.returnFocus = false;
    playButton.current?.focus();
  }, [quizId]);

  const seekTo = (target: number) => {
    const element = video.current;
    if (!element) return;
    const { position, snapped } = clampSeek(target, limit);
    element.currentTime = position;
    setTime(position);
    if (snapped) {
      toasts.show({
        tone: 'info',
        title: 'Avance limitée',
        detail: `Vous pouvez avancer jusqu'à ${formatClock(limit)}, la partie déjà vue.`,
      });
    }
  };

  const togglePlay = () => {
    const element = video.current;
    if (!element) return;
    if (element.paused) void element.play().catch(() => undefined);
    else element.pause();
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (document.fullscreenEnabled) void container.current?.requestFullscreen();
    else video.current?.webkitEnterFullscreen?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const element = video.current;
    if (!element || quizId !== null || target.closest('[role="listbox"]')) return;
    switch (event.key) {
      case ' ':
        if (target.closest('button, a')) return;
        togglePlay();
        break;
      case 'ArrowLeft':
        seekTo(element.currentTime - SEEK_STEP_SECONDS);
        break;
      case 'ArrowRight':
        seekTo(element.currentTime + SEEK_STEP_SECONDS);
        break;
      case 'Home':
        seekTo(0);
        break;
      case 'End':
        seekTo(limit);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const onLoadedMetadata = () => {
    const element = video.current;
    if (!element) return;
    element.currentTime = media.current.last;
    element.playbackRate = speed;
    media.current.refreshed = false;
    if (media.current.loaded) return;
    media.current.loaded = true;
    if (initial.start > 0 && initial.quizId === null) {
      toasts.show({
        tone: 'info',
        title: `Reprise à ${formatClock(initial.start)}`,
        action: { label: 'Revoir depuis le début', onClick: () => seekTo(0) },
      });
    }
  };

  const onTimeUpdate = () => {
    const element = video.current;
    if (!element) return;
    const now = element.currentTime;
    const quiz = crossedQuiz(markers, media.current.last, now);
    if (quiz) {
      stopAtQuiz(quiz);
      return;
    }
    media.current.last = now;
    setTime(now);
    // Every seek is clamped, so the playhead itself is the furthest point reached.
    setReached((value) => Math.max(value, now));
  };

  const onPlay = () => {
    setPlaying(true);
    setEnded(false);
    // A-29: the first report sets the server's baseline.
    if (!media.current.started) {
      media.current.started = true;
      sendReport();
    }
  };

  const onPause = () => {
    setPlaying(false);
    if (!video.current?.ended) sendReport();
  };

  const onEnded = () => {
    setPlaying(false);
    setEnded(true);
    sendReport();
  };

  // 06b review #1: an expired signed URL fails the next range request; ask for a fresh one once.
  const onError = async () => {
    if (media.current.refreshed) {
      setBroken(true);
      return;
    }
    media.current.refreshed = true;
    const fresh = await refreshUrl();
    if (fresh) setUrl(fresh);
    else setBroken(true);
  };

  const rewatch = () => {
    seekTo(0);
    setEnded(false);
    togglePlay();
  };

  return (
    <div
      ref={container}
      onKeyDown={onKeyDown}
      className="relative aspect-video w-full overflow-hidden bg-slate-900 max-md:-mx-4 max-md:-mt-6 max-md:w-auto md:rounded-xl"
    >
      <video
        ref={video}
        src={url}
        poster={poster ?? undefined}
        preload="metadata"
        playsInline
        inert={quizId !== null}
        muted={muted}
        onClick={togglePlay}
        onLoadedMetadata={onLoadedMetadata}
        onTimeUpdate={onTimeUpdate}
        onPlay={onPlay}
        onPause={onPause}
        onEnded={onEnded}
        onError={() => void onError()}
        className="absolute inset-0 size-full object-contain"
      />

      {broken && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/72 p-3">
          <ErrorState
            error={new TypeError('media')}
            title="Vidéo indisponible"
            onRetry={() => {
              setBroken(false);
              media.current.refreshed = false;
              void onError();
            }}
          />
        </div>
      )}

      {!ended && !broken && (
        <div
          inert={quizId !== null}
          className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-slate-900/85 px-4 pt-2 pb-2.5 text-white max-md:px-2 max-md:pt-1 max-md:pb-1.5"
        >
          <SeekBar
            time={time}
            duration={duration}
            limit={limit}
            free={free}
            markers={markers}
            onSeek={seekTo}
            onRetake={retakeQuiz}
          />
          <div className="flex items-center gap-1 text-[13px] max-md:text-xs">
            <button
              ref={playButton}
              type="button"
              aria-label={playing ? 'Pause' : 'Lecture'}
              onClick={togglePlay}
              className={iconButton}
            >
              {playing ? (
                <Pause aria-hidden="true" className="size-5" />
              ) : (
                <Play aria-hidden="true" className="size-5" />
              )}
            </button>
            <span className="min-w-23 tabular-nums max-md:flex-1">
              {formatClock(time)} / {formatClock(duration)}
            </span>
            <span className="flex-1 text-xs text-slate-300 max-md:hidden">
              {free
                ? 'Vidéo validée · avance libre pour réviser'
                : 'Avance limitée à la partie déjà vue'}
            </span>
            <SpeedMenu
              speed={speed}
              onChange={(value) => {
                setSpeed(value);
                if (video.current) video.current.playbackRate = value;
              }}
            />
            <button
              type="button"
              aria-label={muted ? 'Remettre le son' : 'Couper le son'}
              onClick={() => setMuted(!muted)}
              className={`${iconButton} max-md:hidden`}
            >
              {muted ? (
                <VolumeX aria-hidden="true" className="size-5" />
              ) : (
                <Volume2 aria-hidden="true" className="size-5" />
              )}
            </button>
            <button
              type="button"
              aria-label={fullscreen ? 'Quitter le plein écran' : 'Plein écran'}
              onClick={toggleFullscreen}
              className={iconButton}
            >
              {fullscreen ? (
                <Minimize aria-hidden="true" className="size-5" />
              ) : (
                <Maximize aria-hidden="true" className="size-5" />
              )}
            </button>
          </div>
        </div>
      )}

      {waiting && (
        <div
          role="status"
          className="absolute end-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[13px] font-medium text-amber-700"
        >
          <WifiOff aria-hidden="true" className="size-3.5" />
          Hors ligne, progression en attente
        </div>
      )}

      {quizId !== null && (
        <QuizOverlay
          quizId={quizId}
          courseId={courseId}
          onSubmitted={() => setSubmitted((ids) => [...ids, quizId])}
          onContinue={closeQuiz}
        />
      )}

      {ended && quizId === null && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/72 p-3">
          <div
            role="dialog"
            aria-labelledby="video-end-title"
            className="flex w-130 max-w-full flex-col items-center gap-2.5 rounded-xl bg-white px-6 py-5 text-center shadow-pop max-md:gap-1.5 max-md:px-4 max-md:py-3"
          >
            <CircleCheck aria-hidden="true" className="size-9 text-emerald-600 max-md:size-6" />
            <h2 id="video-end-title" className="text-lg font-semibold">
              Vidéo terminée
            </h2>
            <p className="text-sm text-slate-600">
              {next ? (
                <>
                  Suivant : <b className="font-semibold text-slate-900">{next.title}</b>
                  {next.required && ' · requis'}
                </>
              ) : (
                "C'était la dernière vidéo de la formation."
              )}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={rewatch}>
                <RotateCcw aria-hidden="true" className="size-4.5" />
                Revoir
              </Button>
              <Link
                ref={nextLink}
                to={next?.to ?? `/courses/${courseId}`}
                className={buttonClass('primary')}
              >
                {next ? 'Suivant' : 'Voir la formation'}
                <ArrowRight aria-hidden="true" className="size-4.5 rtl:rotate-180" />
              </Link>
            </div>
            <p className="text-xs text-slate-500">Pas de lecture automatique</p>
          </div>
        </div>
      )}
    </div>
  );
}

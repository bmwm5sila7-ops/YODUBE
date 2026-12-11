import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize,
  Minimize,
  Pause,
  Play,
  RectangleHorizontal,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { VideoItem } from '../../shared/types';
import { formatDuration } from '../utils/formatters';

interface YoudubePlayerProps {
  video: VideoItem;
  resolvedVideoUrl: string | null;
  theaterMode: boolean;
  onToggleTheater: () => void;
}

export const YoudubePlayer: React.FC<YoudubePlayerProps> = ({
  video,
  resolvedVideoUrl,
  theaterMode,
  onToggleTheater,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const thumbImgRef = useRef<HTMLImageElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  const isNativeVideo = Boolean(resolvedVideoUrl && video.sourceType !== 'demo-stream');

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(video.durationSeconds || 120);
  const [volume, setVolume] = useState(0.75);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [streamMissingError, setStreamMissingError] = useState(false);

  // Reset player state whenever video changes
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(video.durationSeconds || 120);
    setStreamMissingError(
      video.sourceType === 'local-indexeddb' && !resolvedVideoUrl
    );
  }, [video.id, video.durationSeconds, video.sourceType, resolvedVideoUrl]);

  // Preload thumbnail for procedural demo video canvas
  useEffect(() => {
    if (isNativeVideo) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.src = video.thumbnailUrl;
    img.onload = () => {
      thumbImgRef.current = img;
    };
  }, [video.thumbnailUrl, isNativeVideo]);

  // Subtle ambient Web Audio synth for demo-stream playback when unmuted
  const ensureAmbientAudio = (playing: boolean, vol: number, muted: boolean) => {
    if (isNativeVideo) return;
    try {
      if (playing && !audioCtxRef.current && typeof window !== 'undefined') {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const gain = ctx.createGain();
        gain.gain.value = muted ? 0 : vol * 0.04;

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.value = 174.61; // F3 calm pad
        osc2.frequency.value = 261.63; // C4 fifth

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 460;

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc1.start();
        osc2.start();
        audioCtxRef.current = ctx;
        gainNodeRef.current = gain;
      }

      if (audioCtxRef.current && gainNodeRef.current) {
        if (playing && audioCtxRef.current.state === 'suspended') {
          void audioCtxRef.current.resume();
        }
        gainNodeRef.current.gain.setTargetAtTime(
          playing && !muted ? vol * 0.04 : 0,
          audioCtxRef.current.currentTime,
          0.08
        );
      }
    } catch {
      // Audio context blocked or unsupported — visual playback continues seamlessly
    }
  };

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
        gainNodeRef.current = null;
      }
    };
  }, [video.id]);

  // Procedural HD Canvas Renderer for curated demo videos
  useEffect(() => {
    if (isNativeVideo) return;

    let rafId = 0;
    let lastTs = performance.now();

    const drawFrame = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      if (isPlaying) {
        setCurrentTime((prev) => {
          const next = prev + dt * playbackRate;
          if (next >= duration) {
            setIsPlaying(false);
            ensureAmbientAudio(false, volume, isMuted);
            return duration;
          }
          return next;
        });
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Base gradient
          const grad = ctx.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, video.accentPalette[1] || '#09090B');
          grad.addColorStop(1, '#09090B');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          // Draw thumbnail with smooth cinematic Ken Burns motion
          const img = thumbImgRef.current;
          if (img && img.complete && img.naturalWidth > 0) {
            const zoom = 1.04 + Math.sin(currentTime * 0.25) * 0.035;
            const dw = w * zoom;
            const dh = h * zoom;
            const dx = (w - dw) / 2 + Math.cos(currentTime * 0.18) * 14;
            const dy = (h - dh) / 2 + Math.sin(currentTime * 0.15) * 8;
            ctx.save();
            ctx.globalAlpha = isPlaying ? 0.92 : 0.78;
            ctx.drawImage(img, dx, dy, dw, dh);
            ctx.restore();
          }

          // Contrast scrim
          const scrim = ctx.createLinearGradient(0, h * 0.45, 0, h);
          scrim.addColorStop(0, 'rgba(9,9,11,0.05)');
          scrim.addColorStop(1, 'rgba(9,9,11,0.82)');
          ctx.fillStyle = scrim;
          ctx.fillRect(0, 0, w, h);

          // Subtle live kinetic equalizer when playing
          if (isPlaying) {
            const barCount = 24;
            const startX = 36;
            const baseY = h - 78;
            for (let i = 0; i < barCount; i++) {
              const wave =
                Math.abs(Math.sin(currentTime * 3.8 + i * 0.55)) * 22 +
                Math.abs(Math.cos(currentTime * 2.1 + i * 0.3)) * 10;
              ctx.fillStyle = i % 3 === 0 ? '#F25C05' : 'rgba(255,255,255,0.68)';
              ctx.fillRect(startX + i * 8, baseY - wave, 4, wave);
            }
          }

          // Clean corner label
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(`${video.channelName} · ${video.category}`, 36, h - 42);
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [isNativeVideo, isPlaying, playbackRate, duration, currentTime, video, volume, isMuted]);

  // Sync Native <video> element properties
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !isNativeVideo) return;
    el.volume = isMuted ? 0 : volume;
    el.playbackRate = playbackRate;
  }, [volume, isMuted, playbackRate, isNativeVideo]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const togglePlay = () => {
    if (streamMissingError) return;

    if (isNativeVideo && videoRef.current) {
      if (videoRef.current.paused) {
        void videoRef.current.play();
        setIsPlaying(true);
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }

    const next = !isPlaying;
    if (next && currentTime >= duration) {
      setCurrentTime(0);
    }
    setIsPlaying(next);
    ensureAmbientAudio(next, volume, isMuted);
  };

  const handleSeek = (nextTime: number) => {
    const clamped = Math.max(0, Math.min(duration, nextTime));
    setCurrentTime(clamped);
    if (isNativeVideo && videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    const mutedNext = val === 0;
    setIsMuted(mutedNext);
    ensureAmbientAudio(isPlaying, val, mutedNext);
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    ensureAmbientAudio(isPlaying, volume, nextMuted);
  };

  const cycleSpeed = () => {
    const speeds = [0.5, 1, 1.25, 1.5, 2];
    const nextIdx = (speeds.indexOf(playbackRate) + 1) % speeds.length;
    setPlaybackRate(speeds[nextIdx]);
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen().catch(() => undefined);
    } else {
      await document.exitFullscreen().catch(() => undefined);
    }
  };

  // Keyboard shortcuts when player is focused
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === ' ' || e.key.toLowerCase() === 'k') {
      e.preventDefault();
      togglePlay();
    } else if (e.key.toLowerCase() === 'm') {
      e.preventDefault();
      toggleMute();
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      void toggleFullscreen();
    } else if (e.key.toLowerCase() === 't') {
      e.preventDefault();
      onToggleTheater();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleSeek(currentTime - 5);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleSeek(currentTime + 5);
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseMove={() => setShowControls(true)}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      className={`group relative w-full overflow-hidden rounded-2xl bg-zinc-950 border border-zinc-200/20 dark:border-zinc-800 focus-visible:outline-2 focus-visible:outline-[#F25C05] ${
        theaterMode ? 'aspect-[21/9] max-h-[75vh]' : 'aspect-video'
      }`}
    >
      {streamMissingError ? (
        <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-zinc-200">
          <RotateCcw className="mb-3 h-10 w-10 text-[#F25C05]" />
          <p className="text-base font-semibold">Mahalliy video fayl ushbu brauzerda topilmadi</p>
          <p className="mt-1 max-w-md text-sm text-zinc-400">
            Demo rejimida yuklangan video fayllar faqat yuklangan brauzerning IndexedDB xotirasida saqlanadi.
          </p>
        </div>
      ) : isNativeVideo && resolvedVideoUrl ? (
        <video
          ref={videoRef}
          src={resolvedVideoUrl}
          playsInline
          onClick={togglePlay}
          onLoadedMetadata={(e) => {
            const vidDur = e.currentTarget.duration;
            if (Number.isFinite(vidDur) && vidDur > 0) {
              setDuration(vidDur);
            }
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => setIsPlaying(false)}
          className="h-full w-full cursor-pointer object-contain bg-black"
        />
      ) : (
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          onClick={togglePlay}
          className="h-full w-full cursor-pointer object-cover"
        />
      )}

      {/* Center Play Overlay when paused */}
      {!isPlaying && !streamMissingError && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Videoni ijro etish"
          className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F25C05]/95 text-white shadow-xl transition-transform duration-150 hover:scale-105"
        >
          <Play className="ml-1 h-7 w-7 fill-current" />
        </button>
      )}

      {/* Demo mode stream indicator */}
      {video.sourceType === 'demo-stream' && (
        <div className="pointer-events-none absolute top-3 left-3 rounded-md bg-zinc-950/75 px-2.5 py-1 text-[11px] font-medium text-zinc-200 backdrop-blur-sm">
          Demo pleer oqimi
        </div>
      )}

      {/* Bottom Controls Bar */}
      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 pt-8 pb-3 transition-opacity duration-200 ${
          showControls || !isPlaying ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Timeline Scrub */}
        <div className="mb-2.5 flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={currentTime}
            onChange={(e) => handleSeek(Number(e.target.value))}
            aria-label="Vaqt chizig‘i"
            className="youdube-range h-1.5 w-full rounded-full"
            style={{
              background: `linear-gradient(to right, #F25C05 ${progressPct}%, rgba(255,255,255,0.28) ${progressPct}%)`,
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pauza' : 'Ijro'}
              className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15 transition-colors"
            >
              {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15 transition-colors"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-5 w-5" />
                ) : (
                  <Volume2 className="h-5 w-5" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="Ovoz balandligi"
                className="youdube-range hidden w-20 sm:block h-1 rounded-full"
                style={{
                  background: `linear-gradient(to right, #FFFFFF ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.28) ${(isMuted ? 0 : volume) * 100}%)`,
                }}
              />
            </div>

            <span className="font-mono-tabular text-xs text-zinc-200 whitespace-nowrap">
              {formatDuration(currentTime)} / {formatDuration(duration)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cycleSpeed}
              aria-label="Ijro tezligi"
              className="font-mono-tabular rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-white/15 transition-colors"
            >
              {playbackRate}x
            </button>

            <button
              type="button"
              onClick={onToggleTheater}
              aria-label="Keng rejim"
              title="Keng rejim (T)"
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15 transition-colors"
            >
              <RectangleHorizontal className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran'}
              title="To‘liq ekran (F)"
              className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15 transition-colors"
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import { useCallback, useEffect, useRef, useState } from 'react';

type YTPlayerState = -1 | 0 | 1 | 2 | 3 | 5;

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead?: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  loadVideoById(
    videoIdOrOptions: string | { videoId: string; startSeconds?: number },
  ): void;
  cueVideoById(
    videoIdOrOptions: string | { videoId: string; startSeconds?: number },
  ): void;
  mute(): void;
  unMute(): void;
  destroy(): void;
}

interface YTPlayerEvent {
  target: YTPlayer;
  data: YTPlayerState;
}

interface YTNamespace {
  Player: new (
    elementId: string,
    config: {
      videoId?: string;
      playerVars?: Record<string, unknown>;
      events?: {
        onReady?: (e: YTPlayerEvent) => void;
        onStateChange?: (e: YTPlayerEvent) => void;
      };
    },
  ) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const API_SRC = 'https://www.youtube.com/iframe_api';

let apiLoadPromise: Promise<void> | null = null;

function loadYouTubeApi(): Promise<void> {
  if (apiLoadPromise) return apiLoadPromise;

  apiLoadPromise = new Promise((resolve) => {
    if (window.YT?.Player) {
      resolve();
      return;
    }

    const existing = document.querySelector(`script[src="${API_SRC}"]`);
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = API_SRC;
      document.head.appendChild(tag);
    }

    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };
  });

  return apiLoadPromise;
}

export type PlayerControls = {
  isReady: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  loadedVideoId: string | undefined;
  play: () => void;
  pause: () => void;
  seekTo: (sec: number) => void;
  loadVideo: (videoId: string, startSec?: number) => void;
  cueVideo: (videoId: string, startSec?: number) => void;
  getCurrentTimeNow: () => number;
  mute: () => void;
  unMute: () => void;
};

export function useYouTubePlayer(
  elementId: string,
  initialVideoId?: string,
  onEnded?: () => void,
): PlayerControls {
  const playerRef = useRef<YTPlayer | null>(null);
  const pollRef = useRef<number | null>(null);
  // onEnded는 매 렌더마다 새 클로저가 들어와도 player를 재생성하지 않도록 ref에 보관
  const onEndedRef = useRef(onEnded);
  useEffect(() => {
    onEndedRef.current = onEnded;
  });

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loadedVideoId, setLoadedVideoId] = useState<string | undefined>(initialVideoId);

  useEffect(() => {
    let cancelled = false;

    loadYouTubeApi().then(() => {
      if (cancelled) return;
      const YT = window.YT;
      if (!YT) return;

      // `videoId: undefined`를 명시적으로 넘기면 YT API가 "Invalid video id" 에러를
      // 던지므로 키 자체를 조건부로 포함시킨다.
      const config: {
        videoId?: string;
        playerVars: Record<string, unknown>;
        events: {
          onReady: () => void;
          onStateChange: (e: YTPlayerEvent) => void;
        };
      } = {
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            if (cancelled) return;
            setIsReady(true);
            setDuration(playerRef.current?.getDuration() ?? 0);
          },
          onStateChange: (e) => {
            if (cancelled) return;
            // -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued
            setIsPlaying(e.data === 1);
            if (e.data === 1 || e.data === 5) {
              setDuration(playerRef.current?.getDuration() ?? 0);
            }
            if (e.data === 0) {
              onEndedRef.current?.();
            }
          },
        },
      };
      if (initialVideoId) config.videoId = initialVideoId;
      playerRef.current = new YT.Player(elementId, config);
    });

    return () => {
      cancelled = true;
      if (pollRef.current != null) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
      setIsReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elementId]);

  useEffect(() => {
    if (!isReady) return;

    if (isPlaying) {
      pollRef.current = window.setInterval(() => {
        const p = playerRef.current;
        if (!p) return;
        setCurrentTime(p.getCurrentTime() ?? 0);
        const d = p.getDuration() ?? 0;
        if (d && d !== duration) setDuration(d);
      }, 250);
    } else if (pollRef.current != null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
      const p = playerRef.current;
      if (p) setCurrentTime(p.getCurrentTime() ?? 0);
    }

    return () => {
      if (pollRef.current != null) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [isReady, isPlaying, duration]);

  const play = useCallback(() => playerRef.current?.playVideo(), []);
  const pause = useCallback(() => playerRef.current?.pauseVideo(), []);
  const seekTo = useCallback((sec: number) => {
    playerRef.current?.seekTo(sec, true);
    setCurrentTime(sec);
  }, []);
  const loadVideo = useCallback((videoId: string, startSec?: number) => {
    const p = playerRef.current;
    if (!p) return;
    if (startSec !== undefined && startSec >= 0) {
      p.loadVideoById({ videoId, startSeconds: startSec });
      setCurrentTime(startSec);
    } else {
      p.loadVideoById(videoId);
      setCurrentTime(0);
    }
    setDuration(0);
    setLoadedVideoId(videoId);
  }, []);
  const cueVideo = useCallback((videoId: string, startSec?: number) => {
    const p = playerRef.current;
    if (!p) return;
    if (startSec !== undefined && startSec >= 0) {
      p.cueVideoById({ videoId, startSeconds: startSec });
      setCurrentTime(startSec);
    } else {
      p.cueVideoById(videoId);
      setCurrentTime(0);
    }
    setDuration(0);
    setLoadedVideoId(videoId);
  }, []);
  const getCurrentTimeNow = useCallback(() => {
    return playerRef.current?.getCurrentTime() ?? 0;
  }, []);
  const mute = useCallback(() => playerRef.current?.mute(), []);
  const unMute = useCallback(() => playerRef.current?.unMute(), []);

  return {
    isReady,
    isPlaying,
    currentTime,
    duration,
    loadedVideoId,
    play,
    pause,
    seekTo,
    loadVideo,
    cueVideo,
    getCurrentTimeNow,
    mute,
    unMute,
  };
}

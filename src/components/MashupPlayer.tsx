import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import type { PlayerControls } from '../hooks/useYouTubePlayer';
import type { Mashup, Track } from '../types';

/**
 * Mashup의 두 section을 두 iframe에 매핑.
 * 규약: Side === activeSide === mashup 현재 section ('A' = left, 'B' = right).
 *
 * 전환 매끄러움 전략 (continuous mute swap):
 *  - 양쪽 iframe 모두 자기 section을 항상 재생 (looping).
 *  - active 쪽은 unmuted (audible), inactive 쪽은 muted (silent, buffer만 채움).
 *  - section 끝/seek 시점에 mute toggle + 시작점으로 seek → audio 전환 즉시.
 */
export type Side = 'A' | 'B';

export type MashupPlayerHandle = {
  /** 활성 section 내에서 sec로 시킹. side가 현재와 다르면 다른 section으로 swap. */
  seek: (side: Side, sec: number) => void;
};

type Props = {
  playing: Mashup | null;
  tracks: Track[];
  playerA: PlayerControls;
  playerB: PlayerControls;
  activeSide: Side;
  onSwapSide: (next: Side) => void;
  startAt?: { side: Side; sec: number } | null;
  onUpdate?: (mashupSide: Side, currentTime: number) => void;
};

const POLL_INTERVAL_MS = 100;
const END_MARGIN_SEC = 0.05;
const SEEK_SETTLE_MS = 350;

const MashupPlayer = forwardRef<MashupPlayerHandle, Props>(function MashupPlayer(
  {
    playing,
    tracks,
    playerA,
    playerB,
    activeSide,
    onSwapSide,
    startAt,
    onUpdate,
  },
  ref,
) {
  const intervalRef = useRef<number | null>(null);
  const playingRef = useRef<Mashup | null>(null);
  const startAtRef = useRef(startAt);
  const onUpdateRef = useRef(onUpdate);
  const activeSideRef = useRef(activeSide);
  const lastSeekAtRef = useRef<number>(0);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  });
  useEffect(() => {
    startAtRef.current = startAt;
  });
  useEffect(() => {
    activeSideRef.current = activeSide;
  });

  function trackVideoId(trackId: string): string | null {
    return tracks.find((t) => t.id === trackId)?.videoId ?? null;
  }

  function getPlayer(side: Side): PlayerControls {
    return side === 'A' ? playerA : playerB;
  }

  function sectionTrackId(m: Mashup, side: Side): string {
    return side === 'A' ? m.leftTrackId : m.rightTrackId;
  }
  function sectionStart(m: Mashup, side: Side): number {
    return side === 'A' ? m.leftStartSec : m.rightStartSec;
  }
  function sectionEnd(m: Mashup, side: Side): number {
    return side === 'A' ? m.leftEndSec : m.rightEndSec;
  }

  function clearPolling() {
    if (intervalRef.current != null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }

  /** 양쪽 iframe 모두 재생 시작 — 한쪽 unmuted(audible), 다른 쪽 muted(loop buffer 유지). */
  function activateSide(m: Mashup, side: Side, sec: number) {
    const vid = trackVideoId(sectionTrackId(m, side));
    if (!vid) return;
    // active: unmute + load (지정한 위치부터)
    getPlayer(side).unMute();
    getPlayer(side).loadVideo(vid, sec);
    // inactive: muted load (자기 section start부터, background에서 looping)
    const other: Side = side === 'A' ? 'B' : 'A';
    const otherVid = trackVideoId(sectionTrackId(m, other));
    if (otherVid) {
      getPlayer(other).mute();
      getPlayer(other).loadVideo(otherVid, sectionStart(m, other));
    }
    if (activeSideRef.current !== side) onSwapSide(side);
    activeSideRef.current = side;
    lastSeekAtRef.current = Date.now();
    onUpdateRef.current?.(side, sec);
  }

  function startMashup(m: Mashup) {
    clearPolling();
    const sa = startAtRef.current;
    const initialSide: Side = sa?.side ?? 'A';
    const initialSec = sa
      ? Math.max(
          sectionStart(m, initialSide),
          Math.min(sectionEnd(m, initialSide) - 0.1, sa.sec),
        )
      : sectionStart(m, initialSide);
    activateSide(m, initialSide, initialSec);
    playingRef.current = m;
    intervalRef.current = window.setInterval(tick, POLL_INTERVAL_MS);
  }

  function tick() {
    const m = playingRef.current;
    if (!m) return;
    if (Date.now() - lastSeekAtRef.current < SEEK_SETTLE_MS) return;

    const active = activeSideRef.current;
    const inactive: Side = active === 'A' ? 'B' : 'A';

    // active 쪽 진행 및 section 끝 도달 시 swap
    const activeCur = getPlayer(active).getCurrentTimeNow();
    onUpdateRef.current?.(active, activeCur);
    if (activeCur + END_MARGIN_SEC >= sectionEnd(m, active)) {
      switchSide();
      return;
    }

    // inactive 쪽도 section 끝나면 자기 section 시작으로 loop (buffer 캐싱 유지)
    const inactiveCur = getPlayer(inactive).getCurrentTimeNow();
    if (inactiveCur + END_MARGIN_SEC >= sectionEnd(m, inactive)) {
      getPlayer(inactive).seekTo(sectionStart(m, inactive));
    }
  }

  /** 다음 section으로 전환 — mute toggle + 양쪽 모두 자기 section start로 seek. */
  function switchSide() {
    const m = playingRef.current;
    if (!m) return;
    const prev: Side = activeSideRef.current;
    const next: Side = prev === 'A' ? 'B' : 'A';
    // 새 active: section start로 seek + unmute (audio 즉시 시작)
    getPlayer(next).seekTo(sectionStart(m, next));
    getPlayer(next).unMute();
    // 새 inactive: 자기 section start로 seek + mute, 계속 재생 (loop)
    getPlayer(prev).seekTo(sectionStart(m, prev));
    getPlayer(prev).mute();
    onSwapSide(next);
    activeSideRef.current = next;
    lastSeekAtRef.current = Date.now();
    onUpdateRef.current?.(next, sectionStart(m, next));
  }

  useEffect(() => {
    if (playing == null) {
      clearPolling();
      playingRef.current = null;
      // 두 iframe 모두 정지 + unmute reset.
      // (active를 정지할지는 호출자가 결정 — 핸드오프면 player.pause 안 함, 정지면 호출됨.)
      // 여기서는 inactive만 정지해서 background stream 끔.
      const active = activeSideRef.current;
      const inactive: Side = active === 'A' ? 'B' : 'A';
      getPlayer(inactive).pause();
      getPlayer(inactive).unMute();
      return;
    }
    if (playingRef.current?.id === playing.id) return;
    startMashup(playing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  useEffect(() => {
    return () => {
      clearPolling();
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      seek(side: Side, sec: number) {
        const m = playingRef.current;
        if (!m) return;
        const start = sectionStart(m, side);
        const end = sectionEnd(m, side);
        const clamped = Math.max(start, Math.min(end - 0.1, sec));
        const cur = activeSideRef.current;
        lastSeekAtRef.current = Date.now();
        if (side === cur) {
          // 같은 side seek
          onUpdateRef.current?.(side, clamped);
          getPlayer(side).seekTo(clamped);
        } else {
          // 다른 side로 점프 — mute toggle + seek. 양쪽 모두 계속 재생.
          getPlayer(side).seekTo(clamped);
          getPlayer(side).unMute();
          // 이전 active도 자기 section start로 reset + mute (background loop 유지)
          getPlayer(cur).seekTo(sectionStart(m, cur));
          getPlayer(cur).mute();
          onSwapSide(side);
          activeSideRef.current = side;
          onUpdateRef.current?.(side, clamped);
        }
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return null;
});

export default MashupPlayer;

import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import type { AppContext } from '../Layout';
import MashupRow from '../components/MashupRow';
import type { Side } from '../components/MashupPlayer';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export default function MashupsPage() {
  const ctx = useOutletContext<AppContext>();
  const {
    mashups,
    tracks,
    player,
    handleDeleteMashup,
    handleViewMashupSide,
    setMashupPlaying,
    mashupSession,
    setMashupSession,
    mashupPlayState,
    mashupPlayerHandleRef,
  } = ctx;
  const [hasEverPlayed, setHasEverPlayed] = useState(false);
  const navigate = useNavigate();

  const playingId = mashupSession?.mashup.id ?? null;
  const playingMashup = mashupSession?.mashup ?? null;

  // 첫 mashup 재생 시 글로벌 player pause + MiniPlayer 숨김
  useEffect(() => {
    if (playingId) {
      if (player.isPlaying) player.pause();
      setMashupPlaying(true);
      setHasEverPlayed(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingId]);

  // 페이지 떠날 때: mashupPlaying만 false. mashupSession 정리는 Layout이
  // 네비게이션 destination에 따라 처리 (handoff to '/' or stop).
  useEffect(() => {
    return () => {
      setMashupPlaying(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 삭제된 mashup이 활성이면 정지
  useEffect(() => {
    if (playingId && !mashups.some((m) => m.id === playingId)) {
      setMashupSession(null);
    }
  }, [mashups, playingId, setMashupSession]);

  // ←/→ 화살표로 활성 mashup 시킹. 섹션 경계를 넘으면 다른 side로 자동 점프.
  useEffect(() => {
    if (!playingMashup) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (isTypingTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const ps = mashupPlayState;
      const m = playingMashup;
      if (!ps || !m) return;
      const base = e.shiftKey ? 1 : 5;
      const delta = e.key === 'ArrowLeft' ? -base : base;
      const leftDur = m.leftEndSec - m.leftStartSec;
      const rightDur = m.rightEndSec - m.rightStartSec;
      const totalDur = leftDur + rightDur;
      if (totalDur <= 0) return;
      const absPos =
        ps.activeSide === 'A'
          ? ps.currentTime - m.leftStartSec
          : leftDur + (ps.currentTime - m.rightStartSec);
      const newAbs = Math.max(0, Math.min(totalDur - 0.1, absPos + delta));
      let side: Side;
      let sec: number;
      if (newAbs < leftDur) {
        side = 'A';
        sec = m.leftStartSec + newAbs;
      } else {
        side = 'B';
        sec = m.rightStartSec + (newAbs - leftDur);
      }
      mashupPlayerHandleRef.current?.seek(side, sec);
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [playingMashup, mashupPlayState, mashupPlayerHandleRef]);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="w-full max-w-5xl mx-auto px-8">
        <div className="sticky top-0 z-20 bg-neutral-100 dark:bg-neutral-950 pt-10 pb-4">
          <header>
            <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
              Mashup
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
              {mashups.length}개 · 트랙 재생 중{' '}
              <kbd className="px-1 mx-0.5 text-[10px] bg-neutral-200 dark:bg-neutral-800 rounded">
                M
              </kbd>{' '}
              →{' '}
              <kbd className="px-1 mx-0.5 text-[10px] bg-neutral-200 dark:bg-neutral-800 rounded">
                I
              </kbd>{' '}
              /{' '}
              <kbd className="px-1 mx-0.5 text-[10px] bg-neutral-200 dark:bg-neutral-800 rounded">
                O
              </kbd>{' '}
              로 mashup을 만들 수 있어요
            </p>
          </header>
        </div>

        {mashups.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              아직 만들어진 Mashup이 없습니다.
            </p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-2">
              트랙을 재생하면서{' '}
              <kbd className="px-1 mx-0.5 bg-neutral-200 dark:bg-neutral-800 rounded">
                M
              </kbd>{' '}
              →{' '}
              <kbd className="px-1 mx-0.5 bg-neutral-200 dark:bg-neutral-800 rounded">
                I
              </kbd>{' '}
              →{' '}
              <kbd className="px-1 mx-0.5 bg-neutral-200 dark:bg-neutral-800 rounded">
                O
              </kbd>{' '}
              로 첫 트랙 구간을 찍고,
              <br />
              다른 트랙에서도 같은 동작을 반복하면 Mashup이 만들어집니다.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 pb-10">
            {mashups.map((m) => {
              const isThisPlaying = playingId === m.id;
              return (
                <MashupRow
                  key={m.id}
                  mashup={m}
                  tracks={tracks}
                  isPlaying={isThisPlaying}
                  playState={isThisPlaying ? mashupPlayState : null}
                  onTogglePlay={() => {
                    if (isThisPlaying) {
                      // 정지 — active iframe도 멈춰서 audio 끔
                      player.pause();
                      setMashupSession(null);
                    } else {
                      setMashupSession({ mashup: m, startAt: null });
                    }
                  }}
                  onDelete={() => handleDeleteMashup(m.id)}
                  onSeek={(side, sec) => {
                    if (isThisPlaying) {
                      mashupPlayerHandleRef.current?.seek(side, sec);
                    } else {
                      // 정지된 mashup의 바 클릭 → 그 위치부터 재생 시작
                      setMashupSession({
                        mashup: m,
                        startAt: { side, sec },
                      });
                    }
                  }}
                  onSideClick={(side) => {
                    handleViewMashupSide(m.id, side);
                    navigate('/');
                  }}
                />
              );
            })}
          </div>
        )}
      </div>
      {/* hasEverPlayed 사용 — lint 무시용 (TS warning 방지) */}
      <span data-mashup-played={hasEverPlayed ? '1' : '0'} className="hidden" />
    </div>
  );
}

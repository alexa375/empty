import { useRef, useState } from 'react';
import type { Comment, Skill, Tag } from '../types';
import type { MashupMarkEdge, MashupMarkTarget } from '../Layout';
import TimelineFlag from './TimelineFlag';

export type MashupMark = {
  startSec: number;
  endSec: number | null;
  target: MashupMarkTarget;
};

type Props = {
  currentTime: number;
  duration: number;
  comments: Comment[];
  skills: Skill[];
  tags: Tag[];
  onSeek: (sec: number) => void;
  onDeleteComment: (id: string) => void;
  onUpdateCommentText: (id: string, text: string) => void;
  onUpdateCommentTime: (id: string, timeSec: number) => void;
  /** mashup 모드가 활성화된 동안만 truthy. 활성 트랙에 그릴 mark들. */
  mashupActive?: boolean;
  mashupMarks?: MashupMark[];
  /** mashup flag 드래그로 시점 이동 */
  onMashupSetMark?: (
    target: MashupMarkTarget,
    edge: MashupMarkEdge,
    newSec: number,
  ) => void;
};

const MASHUP_PURPLE = '#a78bfa'; // violet-400
const MASHUP_DARK_BG = '#2e1065'; // violet-950

export default function Timeline({
  currentTime,
  duration,
  comments,
  skills,
  tags,
  onSeek,
  onDeleteComment,
  onUpdateCommentText,
  onUpdateCommentTime,
  mashupActive = false,
  mashupMarks = [],
  onMashupSetMark,
}: Props) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragTime, setDragTime] = useState(0);

  const displayTime = dragging ? dragTime : currentTime;
  const ratio = duration > 0 ? Math.min(1, Math.max(0, displayTime / duration)) : 0;
  const interactive = duration > 0;

  // mashup commit된 구간(endSec 있음) — 클릭/드래그를 이 안으로만 제한
  const loopSection =
    mashupActive
      ? mashupMarks.find(
          (m): m is MashupMark & { endSec: number } => m.endSec != null,
        )
      : undefined;

  function isInsideLoop(sec: number): boolean {
    if (!loopSection) return true;
    return sec >= loopSection.startSec && sec <= loopSection.endSec;
  }

  function timeFromEvent(clientX: number): number | null {
    if (!trackRef.current || duration <= 0) return null;
    const rect = trackRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    return (x / rect.width) * duration;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!interactive) return;
    const t = timeFromEvent(e.clientX);
    if (t == null) return;
    // mashup loop 구간 밖 클릭은 완전히 무시 — UI 변화 X
    if (!isInsideLoop(t)) return;
    e.preventDefault();
    setDragging(true);
    setDragTime(t);
    onSeek(t);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    const t = timeFromEvent(e.clientX);
    if (t == null) return;
    if (!isInsideLoop(t)) return;
    setDragTime(t);
    onSeek(t);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  return (
    <div className="relative w-full pt-6 pb-4">
      <div
        ref={trackRef}
        data-timeline-bar
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative h-2 w-full rounded-full ${
          mashupActive ? '' : 'bg-neutral-200 dark:bg-neutral-800'
        } ${
          interactive
            ? loopSection
              ? 'cursor-default'
              : mashupActive
                ? 'cursor-pointer'
                : 'cursor-pointer hover:bg-neutral-300 dark:hover:bg-neutral-700'
            : 'cursor-default'
        } transition-colors touch-none select-none`}
        style={mashupActive ? { backgroundColor: MASHUP_DARK_BG } : undefined}
      >
        {/* mashup 모드가 아니면 일반 progress fill */}
        {!mashupActive && (
          <div
            className="absolute top-0 left-0 h-full bg-neutral-400 rounded-full pointer-events-none"
            style={{ width: `${ratio * 100}%` }}
          />
        )}

        {/* mashup 모드: 각 mark에 대해 연보라 fill (start→end 또는 start→currentTime) */}
        {mashupActive &&
          duration > 0 &&
          mashupMarks.map((m, i) => {
            const liveEnd = m.endSec ?? displayTime;
            const startFrac = Math.max(0, Math.min(1, m.startSec / duration));
            const endFrac = Math.max(0, Math.min(1, liveEnd / duration));
            const left = Math.min(startFrac, endFrac);
            const width = Math.abs(endFrac - startFrac);
            return (
              <div
                key={`mashup-fill-${i}`}
                className="absolute top-0 h-full rounded-full pointer-events-none"
                style={{
                  left: `${left * 100}%`,
                  width: `${width * 100}%`,
                  backgroundColor: MASHUP_PURPLE,
                }}
              />
            );
          })}

        {/* loop section 위에 cursor:pointer 영역 (외부는 default 커서로 유지) */}
        {loopSection && duration > 0 && (
          <div
            className="absolute top-0 h-full cursor-pointer"
            style={{
              left: `${(loopSection.startSec / duration) * 100}%`,
              width: `${
                ((loopSection.endSec - loopSection.startSec) / duration) * 100
              }%`,
            }}
          />
        )}

        {/* Playhead */}
        <div
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full shadow pointer-events-none ${
            mashupActive
              ? 'bg-white border-2'
              : 'bg-white dark:bg-neutral-200 border-2 border-neutral-400'
          }`}
          style={{
            left: `${ratio * 100}%`,
            ...(mashupActive ? { borderColor: MASHUP_PURPLE } : undefined),
          }}
        />

        {/* mashup 모드: 각 mark의 start/end에 연보라 flag — 드래그로 시점 이동 */}
        {mashupActive &&
          duration > 0 &&
          mashupMarks.map((m, i) => {
            const startFrac = Math.max(0, Math.min(1, m.startSec / duration));
            const endFrac =
              m.endSec != null
                ? Math.max(0, Math.min(1, m.endSec / duration))
                : null;
            return (
              <div key={`mashup-flags-${i}`}>
                <MashupFlag
                  fracX={startFrac}
                  draggable={!!onMashupSetMark}
                  onDrag={(newSec) =>
                    onMashupSetMark?.(m.target, 'start', newSec)
                  }
                  duration={duration}
                  barRef={trackRef}
                />
                {endFrac != null && (
                  <MashupFlag
                    fracX={endFrac}
                    draggable={!!onMashupSetMark}
                    onDrag={(newSec) =>
                      onMashupSetMark?.(m.target, 'end', newSec)
                    }
                    duration={duration}
                    barRef={trackRef}
                  />
                )}
              </div>
            );
          })}

        {/* mashup 모드가 아닐 때만 코멘트 flag 표시 */}
        {!mashupActive &&
          comments.map((c) => (
            <TimelineFlag
              key={c.id}
              comment={c}
              duration={duration}
              skills={skills}
              tags={tags}
              onSeek={onSeek}
              onDelete={onDeleteComment}
              onUpdateText={onUpdateCommentText}
              onUpdateTime={onUpdateCommentTime}
            />
          ))}
      </div>
    </div>
  );
}

function MashupFlag({
  fracX,
  draggable,
  onDrag,
  duration,
  barRef,
}: {
  fracX: number;
  draggable: boolean;
  onDrag: (newSec: number) => void;
  duration: number;
  barRef: React.RefObject<HTMLDivElement | null>;
}) {
  const draggingRef = useRef(false);

  function secFromClientX(clientX: number): number | null {
    const el = barRef.current;
    if (!el || duration <= 0) return null;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    return (x / rect.width) * duration;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggable) return;
    e.preventDefault();
    e.stopPropagation();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    e.stopPropagation();
    const sec = secFromClientX(e.clientX);
    if (sec != null) onDrag(sec);
  }
  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  return (
    <div
      className={`absolute -translate-x-1/2 -top-4 z-10 flex flex-col items-center ${
        draggable ? 'cursor-ew-resize touch-none' : 'pointer-events-none'
      }`}
      style={{ left: `${fracX * 100}%` }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* 클릭/드래그 히트 영역 확장 */}
      <div className="px-2 -mx-2 flex flex-col items-center">
        <div
          className="w-3 h-3 rounded-sm"
          style={{ backgroundColor: MASHUP_PURPLE }}
        />
        <div className="w-px h-4" style={{ backgroundColor: MASHUP_PURPLE }} />
      </div>
    </div>
  );
}

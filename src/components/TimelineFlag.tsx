import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Comment, Skill, Tag } from '../types';
import { formatTime } from '../lib/format';
import TagChip from './TagChip';

const DRAG_THRESHOLD_PX = 3;

type Props = {
  comment: Comment;
  duration: number;
  skills: Skill[];
  tags: Tag[];
  onSeek: (sec: number) => void;
  onDelete: (id: string) => void;
  onUpdateText: (id: string, text: string) => void;
  onUpdateTime: (id: string, timeSec: number) => void;
};

export default function TimelineFlag({
  comment,
  duration,
  skills,
  tags,
  onSeek,
  onDelete,
  onUpdateText,
  onUpdateTime,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [editText, setEditText] = useState(comment.text);
  const [dragTime, setDragTime] = useState<number | null>(null);
  const dragStartRef = useRef<{ x: number; barRect: DOMRect } | null>(null);
  const draggedRef = useRef(false);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  // Grace period before closing the tooltip so the mouse can travel
  // through the small gap between the flag and the tooltip / caret without
  // the tooltip vanishing.
  const closeTimerRef = useRef<number | null>(null);

  function cancelClose() {
    if (closeTimerRef.current != null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }
  function scheduleClose() {
    cancelClose();
    setHovering(false);
  }
  useEffect(() => () => cancelClose(), []);

  const displayTime = dragTime ?? comment.timeSec;
  const ratio = duration > 0 ? Math.min(1, Math.max(0, displayTime / duration)) : 0;
  const tooltipOpen = editing || hovering;

  const navigate = useNavigate();
  const skillsById = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);
  const tagsById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);
  const taggedTags = (comment.tagIds ?? [])
    .map((id) => tagsById.get(id))
    .filter((t): t is Tag => Boolean(t));
  const hasTags = taggedTags.length > 0;

  useEffect(() => {
    if (editing) {
      setEditText(comment.text);
      const id = window.setTimeout(() => editTextareaRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    }
  }, [editing, comment.text]);

  function timeFromClientX(clientX: number, barRect: DOMRect): number {
    const x = Math.max(0, Math.min(barRect.width, clientX - barRect.left));
    return duration > 0 ? (x / barRect.width) * duration : 0;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (editing || duration <= 0) return;
    e.stopPropagation();
    e.preventDefault();
    const barEl = (e.currentTarget as HTMLElement).closest(
      '[data-timeline-bar]',
    ) as HTMLElement | null;
    if (!barEl) return;
    dragStartRef.current = { x: e.clientX, barRect: barEl.getBoundingClientRect() };
    draggedRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = Math.abs(e.clientX - start.x);
    if (!draggedRef.current && dx < DRAG_THRESHOLD_PX) return;
    draggedRef.current = true;
    setDragTime(timeFromClientX(e.clientX, start.barRect));
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const start = dragStartRef.current;
    if (!start) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (draggedRef.current) {
      const finalTime = timeFromClientX(e.clientX, start.barRect);
      onUpdateTime(comment.id, finalTime);
    } else {
      onSeek(comment.timeSec);
    }
    dragStartRef.current = null;
    draggedRef.current = false;
    setDragTime(null);
  }

  function handleSaveEdit() {
    const trimmed = editText.trim();
    if (!trimmed) return;
    onUpdateText(comment.id, trimmed);
    setEditing(false);
  }

  function handleCancelEdit() {
    setEditing(false);
    setEditText(comment.text);
  }

  return (
    <div
      className="absolute -translate-x-1/2 -top-4 z-10"
      style={{ left: `${ratio * 100}%` }}
      onPointerEnter={() => {
        cancelClose();
        setHovering(true);
      }}
      onPointerLeave={scheduleClose}
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="button"
        aria-label={`${formatTime(displayTime)} 코멘트`}
        className="relative flex flex-col items-center cursor-pointer touch-none select-none px-2 -mx-2 group/flag"
      >
        <div
          className={`w-3 h-3 rounded-sm bg-neutral-900 dark:bg-white transition-transform duration-150 ${
            dragTime != null ? 'scale-125' : 'group-hover/flag:scale-125'
          }`}
        />
        <div className="w-px h-4 bg-neutral-900 dark:bg-white" />
      </div>

      {tooltipOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onPointerLeave={() => {
            if (!editing) {
              cancelClose();
              setHovering(false);
            }
          }}
          className="absolute left-1/2 -translate-x-1/2 top-9 w-64 z-30"
          role="tooltip"
        >
          <div className="absolute left-1/2 -translate-x-1/2 -top-1.5 w-3 h-3 rotate-45 bg-white dark:bg-neutral-900 border-l border-t border-neutral-200 dark:border-neutral-700 shadow-sm" />

          <div className="relative bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg shadow-lg dark:shadow-black/40 overflow-hidden animate-[fadeInUp_120ms_ease-out]">
            <div className="flex items-center justify-between px-3 py-2 bg-neutral-50 dark:bg-neutral-800/60 border-b border-neutral-200 dark:border-neutral-700">
              <span className="text-[11px] font-mono tabular-nums text-neutral-900 dark:text-white font-medium">
                {formatTime(displayTime)}
              </span>
              {!editing && (
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                  >
                    수정
                  </button>
                  <span className="text-neutral-300 dark:text-neutral-600">|</span>
                  <button
                    type="button"
                    onClick={() => onDelete(comment.id)}
                    className="text-neutral-500 dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  >
                    삭제
                  </button>
                </div>
              )}
            </div>

            <div className="px-3 py-2.5">
              {editing ? (
                <div className="flex flex-col gap-2">
                  <textarea
                    ref={editTextareaRef}
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        handleCancelEdit();
                      }
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSaveEdit();
                      }
                    }}
                    rows={3}
                    className="w-full px-2 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent resize-none"
                  />
                  <div className="flex justify-end gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="px-2 py-0.5 text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      disabled={!editText.trim()}
                      className="px-2 py-0.5 bg-accent text-white rounded hover:bg-accent-hover disabled:bg-neutral-300 dark:disabled:bg-neutral-700"
                    >
                      저장
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {hasTags && (
                    <div className="flex flex-wrap gap-1">
                      {taggedTags.map((t) => {
                        const skill = skillsById.get(t.skillId);
                        return (
                          <TagChip
                            key={t.id}
                            label={t.name}
                            skillName={skill?.name}
                            color={skill?.color}
                            onClick={() =>
                              navigate(`/skills/${t.skillId}/tags/${t.id}`)
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                  <div className="text-xs text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap break-words leading-relaxed">
                    {comment.text}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

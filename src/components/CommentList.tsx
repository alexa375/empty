import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import type { Comment, Skill, Tag } from '../types';
import { formatTime } from '../lib/format';
import TagChip from './TagChip';

type Props = {
  comments: Comment[];
  currentTime: number;
  skills: Skill[];
  tags: Tag[];
  onSeek: (sec: number) => void;
  onDelete: (id: string) => void;
  onUpdateText: (id: string, text: string) => void;
};

const ACTIVE_WINDOW_SEC = 0.5;

export default function CommentList({
  comments,
  currentTime,
  skills,
  tags,
  onSeek,
  onDelete,
  onUpdateText,
}: Props) {
  const navigate = useNavigate();
  const skillsById = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);
  const tagsById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  function closeMenu() {
    setMenuOpenId(null);
    setMenuPos(null);
  }

  useEffect(() => {
    if (editingId) {
      const ta = textareaRef.current;
      if (!ta) return;
      ta.focus();
      const len = ta.value.length;
      ta.setSelectionRange(len, len);
    }
  }, [editingId]);

  useEffect(() => {
    if (!menuOpenId) return;
    function onDocMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-comment-menu]')) {
        closeMenu();
      }
    }
    function onScroll() {
      closeMenu();
    }
    document.addEventListener('mousedown', onDocMouseDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [menuOpenId]);

  function startEdit(c: Comment) {
    setEditingId(c.id);
    setEditText(c.text);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditText('');
  }

  function saveEdit() {
    if (!editingId) return;
    const trimmed = editText.trim();
    if (!trimmed) return;
    onUpdateText(editingId, trimmed);
    setEditingId(null);
    setEditText('');
  }

  return (
    <ul className="flex flex-col gap-1">
      {comments.map((c) => {
        const isActive = Math.abs(currentTime - c.timeSec) <= ACTIVE_WINDOW_SEC;
        const isEditing = editingId === c.id;

        const taggedTags = (c.tagIds ?? [])
          .map((id) => tagsById.get(id))
          .filter((t): t is Tag => Boolean(t));

        return (
          <li
            key={c.id}
            className={`group flex items-center gap-3 px-3 py-2 rounded-md border transition-colors ${
              isActive
                ? 'bg-blue-50 dark:bg-accent/10 border-accent/30'
                : 'border-transparent hover:bg-white dark:hover:bg-neutral-800 hover:border-neutral-200 dark:hover:border-neutral-700'
            }`}
          >
            <button
              type="button"
              onClick={() => onSeek(c.timeSec)}
              className="text-xs leading-5 text-neutral-900 dark:text-white font-mono tabular-nums shrink-0 px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 transition-colors"
            >
              {formatTime(c.timeSec)}
            </button>

            {isEditing ? (
              <div className="flex-1 flex flex-col gap-2">
                <textarea
                  ref={textareaRef}
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      cancelEdit();
                    }
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      saveEdit();
                    }
                  }}
                  rows={1}
                  className="w-full px-2 py-1 text-sm border border-neutral-300 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-500 dark:focus:border-neutral-400 resize-none [field-sizing:content] max-h-[3.125rem] overflow-y-auto"
                />
                <div className="flex justify-end gap-2 text-xs">
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={saveEdit}
                    disabled={!editText.trim()}
                    className="text-accent hover:underline disabled:text-neutral-400 dark:disabled:text-neutral-600"
                  >
                    저장
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="flex-1 flex flex-col gap-1 cursor-text"
                onDoubleClick={() => startEdit(c)}
              >
                <div className="text-sm leading-5 text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap break-words">
                  {c.text}
                </div>
                {taggedTags.length > 0 && (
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
                            navigate(`/skills/${t.skillId}/tags/${t.id}`, {
                              state: { scrollToVideoId: c.videoId },
                            })
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {!isEditing && (
              <div
                data-comment-menu
                className={`relative shrink-0 self-center ${
                  menuOpenId === c.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (menuOpenId === c.id) {
                      closeMenu();
                      return;
                    }
                    const rect = e.currentTarget.getBoundingClientRect();
                    setMenuPos({
                      top: rect.bottom + 4,
                      right: window.innerWidth - rect.right,
                    });
                    setMenuOpenId(c.id);
                  }}
                  className="w-7 h-7 flex items-center justify-center rounded-md text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  aria-label="메뉴"
                  title="메뉴"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <circle cx="12" cy="5" r="1.6" />
                    <circle cx="12" cy="12" r="1.6" />
                    <circle cx="12" cy="19" r="1.6" />
                  </svg>
                </button>
                {menuOpenId === c.id && menuPos &&
                  createPortal(
                    <div
                      data-comment-menu
                      style={{
                        position: 'fixed',
                        top: menuPos.top,
                        right: menuPos.right,
                      }}
                      className="z-50 min-w-[6rem] py-1 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md shadow-lg dark:shadow-black/40"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          closeMenu();
                          startEdit(c);
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                      >
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          closeMenu();
                          onDelete(c.id);
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs text-neutral-700 dark:text-neutral-200 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                      >
                        삭제
                      </button>
                    </div>,
                    document.body,
                  )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ImageCrop } from '../types';
import { cropAspectRatio, cropToBackground, normalizeCrop } from '../lib/crop';

type Props = {
  name: string;
  subtitle?: string;
  color?: string;
  imageUrl?: string;
  imageCrop?: ImageCrop;
  onClick?: () => void;
  onRename?: (name: string, mergeIntoId?: string) => void;
  onDelete?: () => void;
  onEditImage?: () => void;
  // Optional controlled confirm-delete state. If provided, parent
  // coordinates so only one Box shows the overlay at a time.
  confirmingDelete?: boolean;
  onRequestDelete?: () => void;
  onCancelDelete?: () => void;
  // Optional rename autocomplete. If provided, typing in the rename
  // input shows a list of matching candidates; selecting one signals
  // a merge intent via the second arg of onRename.
  renameSuggestions?: { id: string; name: string }[];
  // Optional controlled menu (점 세 개) state. If provided, parent
  // coordinates so only one Box shows the menu at a time.
  menuOpen?: boolean;
  onMenuOpenChange?: (open: boolean) => void;
};

export default function Box({
  name,
  subtitle,
  color,
  imageUrl,
  imageCrop,
  onClick,
  onRename,
  onDelete,
  onEditImage,
  confirmingDelete,
  onRequestDelete,
  onCancelDelete,
  renameSuggestions,
  menuOpen: menuOpenProp,
  onMenuOpenChange,
}: Props) {
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(name);
  const [internalConfirm, setInternalConfirm] = useState(false);
  const [internalMenuOpen, setInternalMenuOpen] = useState(false);
  const isMenuControlled = menuOpenProp !== undefined;
  const menuOpen = isMenuControlled ? menuOpenProp : internalMenuOpen;
  const setMenuOpen = (next: boolean) => {
    if (isMenuControlled) onMenuOpenChange?.(next);
    else setInternalMenuOpen(next);
  };
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(
    null,
  );
  const [renameMenuIndex, setRenameMenuIndex] = useState(0);
  const [renameMenuPos, setRenameMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const [renamePendingCommit, setRenamePendingCommit] = useState(false);
  const [mergeConfirm, setMergeConfirm] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [suppressSuggestions, setSuppressSuggestions] = useState(false);
  const renameRef = useRef<HTMLInputElement | null>(null);

  function closeMenu() {
    setMenuOpen(false);
    setMenuPos(null);
  }

  useEffect(() => {
    if (!menuOpen) return;
    function onDocMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-box-menu]')) {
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
  }, [menuOpen]);

  const isControlled = confirmingDelete !== undefined;
  const showConfirm = isControlled ? confirmingDelete : internalConfirm;

  function startConfirm() {
    if (isControlled) onRequestDelete?.();
    else setInternalConfirm(true);
  }
  function cancelConfirm() {
    if (isControlled) onCancelDelete?.();
    else setInternalConfirm(false);
  }
  function confirmDeleteAction() {
    onDelete?.();
    cancelConfirm();
  }

  useEffect(() => {
    if (renaming) {
      renameRef.current?.focus();
      renameRef.current?.select();
    }
  }, [renaming]);

  // 자동완성 list 위치 계산 (portal 좌표).
  // input 자체의 getBoundingClientRect 기반 fixed 좌표.
  // 페이지 스크롤·리사이즈에도 위치 따라가도록 listener 등록.
  useEffect(() => {
    if (!renaming) {
      setRenameMenuPos(null);
      return;
    }
    function update() {
      const input = renameRef.current;
      if (!input) return;
      const rect = input.getBoundingClientRect();
      setRenameMenuPos({
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
      });
    }
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [renaming]);

  const renameCandidates = useMemo(() => {
    if (!renameSuggestions || renameSuggestions.length === 0) return [];
    const q = renameValue.trim().toLowerCase();
    if (!q) return [];
    return renameSuggestions.filter((s) =>
      s.name.toLowerCase().includes(q),
    );
  }, [renameSuggestions, renameValue]);

  function commitRename(matched?: { id: string; name: string }) {
    const v = renameValue.trim();
    if (!onRename) {
      setRenaming(false);
      return;
    }
    // 통합 의도: 자동완성 항목 선택 또는 입력값이 후보와 정확히 일치
    let mergeTarget: { id: string; name: string } | null = matched ?? null;
    if (!mergeTarget && v && renameSuggestions) {
      const exact = renameSuggestions.find(
        (s) => s.name.trim().toLowerCase() === v.toLowerCase(),
      );
      if (exact) mergeTarget = exact;
    }
    if (mergeTarget) {
      // 박스 내부 오버레이로 confirm
      setMergeConfirm(mergeTarget);
      return;
    }
    // 단순 rename
    if (v && v !== name) onRename(v);
    setRenaming(false);
  }

  function confirmMerge() {
    if (!mergeConfirm || !onRename) return;
    onRename(mergeConfirm.name, mergeConfirm.id);
    setMergeConfirm(null);
    setRenaming(false);
    setRenamePendingCommit(false);
  }

  function cancelMerge() {
    setMergeConfirm(null);
    setRenamePendingCommit(false);
    setSuppressSuggestions(true);
  }

  const dotColor = color ?? '#737373';
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const normalizedCrop = useMemo(() => normalizeCrop(imageCrop), [imageCrop]);
  const aspect = imageUrl ? cropAspectRatio(normalizedCrop) : 1;
  // Inner is sized to the crop's true aspect within a fixed-size square
  // outer, so all boxes in the grid share the same height. Letterboxing
  // (neutral background) fills any remaining space.
  const innerStyle: React.CSSProperties =
    aspect >= 1
      ? { width: '100%', height: `${100 / aspect}%` }
      : { width: `${aspect * 100}%`, height: '100%' };

  return (
    <div
      data-box-confirm={showConfirm ? 'active' : undefined}
      className="group relative flex flex-col rounded-lg overflow-hidden bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
    >
      <button
        type="button"
        onClick={onClick}
        className={`relative w-full cursor-pointer overflow-hidden brightness-50 group-hover:brightness-100 transition duration-500 ${
          imageUrl ? 'bg-neutral-100 dark:bg-neutral-800' : ''
        }`}
        style={
          imageUrl
            ? { aspectRatio: '1' }
            : { aspectRatio: '1', backgroundColor: dotColor }
        }
        aria-label={`${name} 열기`}
      >
        {imageUrl ? (
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{
              ...innerStyle,
              backgroundImage: `url(${imageUrl})`,
              ...cropToBackground(normalizedCrop),
              backgroundRepeat: 'no-repeat',
            }}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-5xl font-bold text-white/80 select-none">
            {initial}
          </span>
        )}

        {(onRename || onDelete || onEditImage) && (
          <div
            data-box-menu
            className={`absolute top-2 right-2 z-10 transition-opacity ${
              menuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (menuOpen) {
                  closeMenu();
                  return;
                }
                const rect = e.currentTarget.getBoundingClientRect();
                setMenuPos({
                  top: rect.bottom - 4,
                  right: window.innerWidth - rect.right,
                });
                setMenuOpen(true);
              }}
              aria-label="메뉴"
              title="메뉴"
              className="w-6 h-6 flex items-center justify-center rounded-md bg-black/50 text-white hover:bg-black/70 backdrop-blur-sm"
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="12" cy="5" r="1.6" />
                <circle cx="12" cy="12" r="1.6" />
                <circle cx="12" cy="19" r="1.6" />
              </svg>
            </button>
            {menuOpen &&
              menuPos &&
              createPortal(
                <div
                  data-box-menu
                  style={{
                    position: 'fixed',
                    top: menuPos.top,
                    right: menuPos.right,
                  }}
                  className="z-50 inline-flex flex-col overflow-hidden bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md shadow-lg dark:shadow-black/40"
                >
                  {onEditImage && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeMenu();
                        onEditImage();
                      }}
                      className="px-5 py-2 text-left text-xs whitespace-nowrap text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                    >
                      이미지 변경
                    </button>
                  )}
                  {onRename && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeMenu();
                        setRenameValue(name);
                        setRenaming(true);
                      }}
                      className="px-5 py-2 text-left text-xs whitespace-nowrap text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                    >
                      이름 변경
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeMenu();
                        startConfirm();
                      }}
                      className="px-5 py-2 text-left text-xs whitespace-nowrap text-neutral-700 dark:text-neutral-200 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                    >
                      삭제
                    </button>
                  )}
                </div>,
                document.body,
              )}
          </div>
        )}
      </button>

      <div className="px-3 py-2 min-h-[44px] flex items-center">
        {renaming ? (
          <div className="flex items-center gap-1 w-full">
            <input
              ref={renameRef}
              value={renameValue}
              onChange={(e) => {
                setRenameValue(e.target.value);
                setRenameMenuIndex(0);
                setRenamePendingCommit(false);
                setSuppressSuggestions(false);
              }}
              onBlur={() => {
                if (mergeConfirm) return;
                if (renameSuggestions) {
                  // 명시적 commit 모드: 외부 클릭 시 변경사항 버리고 닫음
                  setRenameValue(name);
                  setRenaming(false);
                  setRenamePendingCommit(false);
                } else {
                  commitRename();
                }
              }}
              onKeyDown={(e) => {
                if (renameCandidates.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setRenameMenuIndex((i) =>
                      Math.min(renameCandidates.length - 1, i + 1),
                    );
                    setRenamePendingCommit(false);
                    setSuppressSuggestions(false);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setRenameMenuIndex((i) => Math.max(0, i - 1));
                    setRenamePendingCommit(false);
                    setSuppressSuggestions(false);
                    return;
                  }
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (renamePendingCommit) {
                      const matched = renameCandidates[renameMenuIndex];
                      commitRename(matched);
                      setRenamePendingCommit(false);
                    } else {
                      setRenamePendingCommit(true);
                    }
                    return;
                  }
                }
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (renamePendingCommit) {
                    commitRename();
                    setRenamePendingCommit(false);
                  } else {
                    setRenamePendingCommit(true);
                  }
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setRenameValue(name);
                  setRenaming(false);
                  setRenamePendingCommit(false);
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                setRenamePendingCommit(false);
              }}
              className="flex-1 min-w-0 px-1.5 py-0.5 text-sm bg-neutral-50 dark:bg-neutral-800 border border-neutral-400 dark:border-neutral-500 rounded text-neutral-900 dark:text-neutral-100 focus:outline-none selection:bg-neutral-300 dark:selection:bg-neutral-600"
            />
            {renameSuggestions && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  commitRename();
                  setRenamePendingCommit(false);
                }}
                aria-label="이름 적용"
                title="이름 적용"
                className={`shrink-0 w-6 h-6 flex items-center justify-center rounded transition-colors ${
                  renamePendingCommit
                    ? 'text-neutral-900 dark:text-white'
                    : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700'
                }`}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </button>
            )}
          </div>
        ) : (
          <div className="min-w-0 w-full">
            <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
              {name}
            </div>
            {subtitle && (
              <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                {subtitle}
              </div>
            )}
          </div>
        )}
      </div>

      {renaming &&
        !mergeConfirm &&
        !suppressSuggestions &&
        renameCandidates.length > 0 &&
        renameMenuPos &&
        createPortal(
          <ul
            style={{
              position: 'fixed',
              top: renameMenuPos.top,
              left: renameMenuPos.left,
              width: renameMenuPos.width,
            }}
            className="z-50 max-h-48 overflow-y-auto bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded shadow-lg dark:shadow-black/40"
            onMouseDown={(e) => e.preventDefault()}
          >
            {renameCandidates.map((cand, i) => (
              <li key={cand.id}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setRenameMenuIndex(i)}
                  onClick={() => commitRename(cand)}
                  className={`w-full text-left px-2 py-1 text-xs truncate ${
                    i === renameMenuIndex
                      ? 'bg-neutral-100 dark:bg-neutral-700 text-neutral-900 dark:text-white'
                      : 'text-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  {cand.name}
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )}

      {showConfirm && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 backdrop-blur-md bg-black/55 px-4"
          onClick={(e) => e.stopPropagation()}
        >
          <p className="text-sm font-medium text-white text-center">
            삭제하시겠습니까?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                cancelConfirm();
              }}
              className="px-3 py-1 text-xs rounded-md bg-white/15 hover:bg-white/25 text-white transition-colors"
            >
              취소
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                confirmDeleteAction();
              }}
              className="px-3 py-1 text-xs rounded-md bg-white/15 hover:bg-red-500 text-white font-medium transition-colors duration-300 ease-out"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {mergeConfirm && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 backdrop-blur-md bg-black/55 px-4"
          onClick={(e) => e.stopPropagation()}
        >
          <p
            className="text-sm font-medium text-white text-center break-words"
            style={{ wordBreak: 'keep-all' }}
          >
            <span className="whitespace-nowrap">'{mergeConfirm.name}'</span>{' '}
            <span className="whitespace-nowrap">캐릭터와 통합하시겠습니까?</span>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                cancelMerge();
              }}
              className="px-3 py-1 text-xs rounded-md bg-white/15 hover:bg-white/25 text-white transition-colors"
            >
              취소
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                confirmMerge();
              }}
              className="px-3 py-1 text-xs rounded-md bg-white/15 hover:bg-blue-500 text-white font-medium transition-colors duration-300 ease-out"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

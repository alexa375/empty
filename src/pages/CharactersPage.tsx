import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import type { AppContext } from '../Layout';
import Box from '../components/Box';
import ImageCropper from '../components/ImageCropper';

export default function CharactersPage() {
  const navigate = useNavigate();
  const ctx = useOutletContext<AppContext>();
  const {
    characters,
    tracks,
    handleCreateCharacter,
    handleRenameCharacter,
    handleDeleteCharacter,
    handleUpdateCharacterImage,
    handleMergeCharacters,
  } = ctx;
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingCharacter = useMemo(
    () => characters.find((c) => c.id === editingId) ?? null,
    [characters, editingId],
  );

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);

  useEffect(() => {
    if (!confirmingDeleteId) return;
    function onDocMouseDown(e: MouseEvent) {
      const target = e.target as Element | null;
      if (!target) return;
      if (target.closest('[data-box-confirm="active"]')) return;
      setConfirmingDeleteId(null);
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [confirmingDeleteId]);

  const trackCountByCharacter = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tracks) {
      if (!t.characterId) continue;
      map.set(t.characterId, (map.get(t.characterId) ?? 0) + 1);
    }
    return map;
  }, [tracks]);

  const sortedCharacters = useMemo(
    () =>
      [...characters].sort((a, b) => {
        const ca = trackCountByCharacter.get(a.id) ?? 0;
        const cb = trackCountByCharacter.get(b.id) ?? 0;
        return cb - ca;
      }),
    [characters, trackCountByCharacter],
  );

  function commitAdd() {
    const v = name.trim();
    if (v) handleCreateCharacter(v);
    setName('');
    setAdding(false);
  }

  return (
    <div className="flex-1 overflow-y-auto px-8 py-10">
      <div className="w-full max-w-5xl mx-auto">
        <header className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
              Characters
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
              {characters.length}개 · 박스를 클릭하면 그 캐릭터의 트랙들을 볼 수 있어요
            </p>
          </div>
          {(characters.length > 0 || adding) && (
            <div className="flex items-center">
              <input
                ref={inputRef}
                type="text"
                readOnly={!adding}
                value={adding ? name : ''}
                placeholder={adding ? '새 캐릭터 이름' : '+ 새 캐릭터'}
                onClick={() => {
                  if (!adding) setAdding(true);
                }}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => {
                  if (!adding) return;
                  if (name.trim()) commitAdd();
                  else {
                    setName('');
                    setAdding(false);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitAdd();
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setName('');
                    setAdding(false);
                  }
                }}
                className={`px-3 py-1.5 text-sm border border-neutral-300 dark:border-neutral-700 rounded-md transition-all duration-200 focus:outline-none ${
                  adding
                    ? 'w-72 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-neutral-500 dark:focus:border-neutral-400'
                    : 'w-32 cursor-pointer bg-neutral-300 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 placeholder:text-neutral-700 dark:placeholder:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                }`}
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={commitAdd}
                disabled={!adding || !name.trim()}
                aria-label="추가"
                title="추가 (Enter)"
                className={`shrink-0 h-8 flex items-center justify-center rounded-md overflow-hidden text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-[width,margin-left,opacity] duration-200 ease-out ${
                  adding && name.trim()
                    ? 'w-8 ml-1.5 opacity-100'
                    : 'w-0 ml-0 opacity-0 pointer-events-none'
                }`}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0"
                >
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </div>
          )}
        </header>

        {characters.length === 0 && !adding ? (
          <div className="text-center py-20">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              아직 캐릭터가 없습니다.
            </p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-2">
              YouTube URL을 추가하면 채널명이 자동으로 캐릭터로 등록돼요
            </p>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="mt-4 px-4 py-2 text-sm border border-neutral-300 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
            >
              첫 캐릭터 만들기
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {sortedCharacters.map((c) => {
              const count = trackCountByCharacter.get(c.id) ?? 0;
              return (
                <Box
                  key={c.id}
                  name={c.name}
                  subtitle={`트랙 ${count}`}
                  color={c.color}
                  imageUrl={c.imageUrl}
                  imageCrop={c.imageCrop}
                  onClick={() => navigate(`/characters/${c.id}`)}
                  renameSuggestions={characters
                    .filter((other) => other.id !== c.id)
                    .map((other) => ({ id: other.id, name: other.name }))}
                  onRename={(newName, mergeIntoId) => {
                    if (mergeIntoId) {
                      handleMergeCharacters(c.id, mergeIntoId);
                    } else {
                      handleRenameCharacter(c.id, newName);
                    }
                  }}
                  onDelete={() => {
                    handleDeleteCharacter(c.id);
                    setConfirmingDeleteId(null);
                  }}
                  onEditImage={() => setEditingId(c.id)}
                  confirmingDelete={confirmingDeleteId === c.id}
                  onRequestDelete={() => setConfirmingDeleteId(c.id)}
                  onCancelDelete={() => setConfirmingDeleteId(null)}
                  menuOpen={menuOpenId === c.id}
                  onMenuOpenChange={(open) =>
                    setMenuOpenId(open ? c.id : null)
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      <ImageCropper
        open={editingId !== null}
        title={editingCharacter ? `"${editingCharacter.name}" 이미지` : '이미지 변경'}
        initialUrl={editingCharacter?.imageUrl}
        initialCrop={editingCharacter?.imageCrop}
        onCancel={() => setEditingId(null)}
        onApply={(url, crop) => {
          if (editingId) handleUpdateCharacterImage(editingId, url, crop);
          setEditingId(null);
        }}
        onRemove={
          editingCharacter?.imageUrl
            ? () => {
                if (editingId) handleUpdateCharacterImage(editingId, null, null);
                setEditingId(null);
              }
            : undefined
        }
      />
    </div>
  );
}

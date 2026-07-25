import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import type { AppContext } from '../Layout';
import Box from '../components/Box';
import ImageCropper from '../components/ImageCropper';

export default function SkillsPage() {
  const navigate = useNavigate();
  const ctx = useOutletContext<AppContext>();
  const {
    skills,
    tags,
    handleCreateSkill,
    handleRenameSkill,
    handleDeleteSkill,
    handleUpdateSkillImage,
  } = ctx;
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingSkill = useMemo(
    () => skills.find((s) => s.id === editingId) ?? null,
    [skills, editingId],
  );

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);

  // Close delete-confirm overlay when user clicks anywhere outside the
  // currently-confirming box (or any other box's × that opens a new one).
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

  const tagCountBySkill = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tags) {
      map.set(t.skillId, (map.get(t.skillId) ?? 0) + 1);
    }
    return map;
  }, [tags]);

  function commitAdd() {
    const v = name.trim();
    if (v) handleCreateSkill(v);
    setName('');
    setAdding(false);
  }

  return (
    <div className="flex-1 overflow-y-auto px-8 py-10">
      <div className="w-full max-w-5xl mx-auto">
        <header className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
              Skills
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
              {skills.length}개 · 박스를 클릭하면 안의 태그들을 볼 수 있어요
            </p>
          </div>
          {(skills.length > 0 || adding) && (
            <div className="flex items-center">
              <input
                ref={inputRef}
                type="text"
                readOnly={!adding}
                value={adding ? name : ''}
                placeholder={adding ? '새 스킬 이름 (예: character)' : '+ 새 스킬'}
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
                    : 'w-28 cursor-pointer bg-neutral-300 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 placeholder:text-neutral-700 dark:placeholder:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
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

        {skills.length === 0 && !adding ? (
          <div className="text-center py-20">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              아직 스킬이 없습니다.
            </p>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="mt-4 px-4 py-2 text-sm border border-neutral-300 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
            >
              첫 스킬 만들기
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {skills.map((s) => {
              const count = tagCountBySkill.get(s.id) ?? 0;
              return (
                <Box
                  key={s.id}
                  name={s.name}
                  subtitle={`태그 ${count}`}
                  color={s.color}
                  imageUrl={s.imageUrl}
                  imageCrop={s.imageCrop}
                  onClick={() => navigate(`/skills/${s.id}`)}
                  onRename={(name) => handleRenameSkill(s.id, name)}
                  onDelete={() => {
                    handleDeleteSkill(s.id);
                    setConfirmingDeleteId(null);
                  }}
                  onEditImage={() => setEditingId(s.id)}
                  confirmingDelete={confirmingDeleteId === s.id}
                  onRequestDelete={() => setConfirmingDeleteId(s.id)}
                  onCancelDelete={() => setConfirmingDeleteId(null)}
                  menuOpen={menuOpenId === s.id}
                  onMenuOpenChange={(open) =>
                    setMenuOpenId(open ? s.id : null)
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      <ImageCropper
        open={editingId !== null}
        title={editingSkill ? `"${editingSkill.name}" 이미지` : '이미지 변경'}
        initialUrl={editingSkill?.imageUrl}
        initialCrop={editingSkill?.imageCrop}
        onCancel={() => setEditingId(null)}
        onApply={(url, crop) => {
          if (editingId) handleUpdateSkillImage(editingId, url, crop);
          setEditingId(null);
        }}
        onRemove={
          editingSkill?.imageUrl
            ? () => {
                if (editingId) handleUpdateSkillImage(editingId, null, null);
                setEditingId(null);
              }
            : undefined
        }
      />
    </div>
  );
}

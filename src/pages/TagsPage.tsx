import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import type { AppContext } from '../Layout';
import Box from '../components/Box';
import Breadcrumb from '../components/Breadcrumb';
import ImageCropper from '../components/ImageCropper';

export default function TagsPage() {
  const navigate = useNavigate();
  const { skillId } = useParams();
  const ctx = useOutletContext<AppContext>();
  const {
    skills,
    tags,
    comments,
    handleCreateTag,
    handleRenameTag,
    handleDeleteTag,
    handleUpdateTagImage,
  } = ctx;
  const [editingId, setEditingId] = useState<string | null>(null);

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

  const skill = useMemo(
    () => skills.find((s) => s.id === skillId) ?? null,
    [skills, skillId],
  );

  const skillTags = useMemo(
    () => (skillId ? tags.filter((t) => t.skillId === skillId) : []),
    [tags, skillId],
  );

  const editingTag = useMemo(
    () => skillTags.find((t) => t.id === editingId) ?? null,
    [skillTags, editingId],
  );

  const commentCountByTag = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of comments) {
      if (!c.tagIds) continue;
      for (const tid of c.tagIds) {
        map.set(tid, (map.get(tid) ?? 0) + 1);
      }
    }
    return map;
  }, [comments]);

  if (!skill) {
    return <Navigate to="/skills" replace />;
  }

  function commitAdd() {
    const v = name.trim();
    if (v && skillId) handleCreateTag(skillId, v);
    setName('');
    setAdding(false);
  }

  return (
    <div className="flex-1 overflow-y-auto px-8 py-10">
      <div className="w-full max-w-5xl mx-auto">
        <Breadcrumb
          crumbs={[{ label: 'Skills', to: '/skills' }]}
        />

        <header className="flex items-end justify-between gap-4 mt-3 mb-6">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100 truncate">
              {skill.name}
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
              {skillTags.length}개 태그
            </p>
          </div>
          {(skillTags.length > 0 || adding) && (
            <div className="flex items-center">
              <input
                ref={inputRef}
                type="text"
                readOnly={!adding}
                value={adding ? name : ''}
                placeholder={adding ? `새 태그 이름 (${skill.name})` : '+ 새 태그'}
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

        {skillTags.length === 0 && !adding ? (
          <div className="text-center py-20">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              아직 태그가 없습니다.
            </p>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="mt-4 px-4 py-2 text-sm border border-neutral-300 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
            >
              첫 태그 만들기
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {skillTags.map((t) => {
              const count = commentCountByTag.get(t.id) ?? 0;
              return (
                <Box
                  key={t.id}
                  name={t.name}
                  subtitle={`코멘트 ${count}`}
                  color={skill.color}
                  imageUrl={t.imageUrl}
                  imageCrop={t.imageCrop}
                  onClick={() => navigate(`/skills/${skillId}/tags/${t.id}`)}
                  onRename={(name) => handleRenameTag(t.id, name)}
                  onDelete={() => {
                    handleDeleteTag(t.id);
                    setConfirmingDeleteId(null);
                  }}
                  onEditImage={() => setEditingId(t.id)}
                  confirmingDelete={confirmingDeleteId === t.id}
                  onRequestDelete={() => setConfirmingDeleteId(t.id)}
                  onCancelDelete={() => setConfirmingDeleteId(null)}
                  menuOpen={menuOpenId === t.id}
                  onMenuOpenChange={(open) =>
                    setMenuOpenId(open ? t.id : null)
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      <ImageCropper
        open={editingId !== null}
        title={editingTag ? `"${editingTag.name}" 이미지` : '이미지 변경'}
        initialUrl={editingTag?.imageUrl}
        initialCrop={editingTag?.imageCrop}
        onCancel={() => setEditingId(null)}
        onApply={(url, crop) => {
          if (editingId) handleUpdateTagImage(editingId, url, crop);
          setEditingId(null);
        }}
        onRemove={
          editingTag?.imageUrl
            ? () => {
                if (editingId) handleUpdateTagImage(editingId, null, null);
                setEditingId(null);
              }
            : undefined
        }
      />
    </div>
  );
}

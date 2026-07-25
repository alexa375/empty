import { useEffect, useRef, useState } from 'react';
import type { Skill, Tag } from '../types';
import { tagColor, type ColorMode } from '../lib/storage';

type Props = {
  skills: Skill[];
  tagsBySkill: Map<string, Tag[]>;
  mode: ColorMode;
  onChange: (mode: ColorMode) => void;
  usedSkillIds?: Set<string>;
  usedTagIds?: Set<string>;
};

export default function SkillFilterPanel({
  skills,
  tagsBySkill,
  mode,
  onChange,
  usedSkillIds,
  usedTagIds,
}: Props) {
  const [showSkills, setShowSkills] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // row 1 chip이 사라질 때 exit 애니메이션을 끝까지 보여주기 위한 lag state.
  // selectedSkill/selectedTag이 null이 돼도 displaySkill/displayTag는
  // exit 애니메이션이 끝나는 onAnimationEnd 시점까지 유지됨.
  const [displaySkill, setDisplaySkill] = useState<Skill | null>(null);
  const [skillExiting, setSkillExiting] = useState(false);
  const [displayTag, setDisplayTag] = useState<Tag | null>(null);
  const [tagExiting, setTagExiting] = useState(false);

  // skill/tag 모드면 skills 행 항상 펼쳐진 상태
  useEffect(() => {
    if (mode.type === 'skill' || mode.type === 'tag') setShowSkills(true);
  }, [mode.type]);

  // 외부 클릭 시 옵션 행 모두 닫기 (row 2 skills, row 3 tags)
  useEffect(() => {
    if (!showSkills && !showTags) return;
    function onDocMouseDown(e: MouseEvent) {
      if (rootRef.current?.contains(e.target as Node)) return;
      setShowSkills(false);
      setShowTags(false);
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [showSkills, showTags]);

  const activeSkillId =
    mode.type === 'skill' || mode.type === 'tag' ? mode.skillId : null;

  const visibleSkills = (
    usedSkillIds ? skills.filter((s) => usedSkillIds.has(s.id)) : skills
  ).filter((s) => s.id !== activeSkillId);

  const allSkillTags = activeSkillId
    ? tagsBySkill.get(activeSkillId) ?? []
    : [];
  const visibleSkillTags = usedTagIds
    ? allSkillTags.filter((t) => usedTagIds.has(t.id))
    : allSkillTags;

  const selectedSkill = activeSkillId
    ? skills.find((s) => s.id === activeSkillId) ?? null
    : null;
  const selectedTag =
    mode.type === 'tag'
      ? allSkillTags.find((t) => t.id === mode.tagId) ?? null
      : null;

  // selectedSkill 동기화: 새로 선택되면 즉시 표시 (emerge), null이 되면
  // exit 애니메이션 시작 (display 유지)
  useEffect(() => {
    if (selectedSkill) {
      setDisplaySkill(selectedSkill);
      setSkillExiting(false);
    } else if (displaySkill) {
      setSkillExiting(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSkill?.id]);

  // selectedTag 동기화 (동일)
  useEffect(() => {
    if (selectedTag) {
      setDisplayTag(selectedTag);
      setTagExiting(false);
    } else if (displayTag) {
      setTagExiting(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTag?.id]);

  function handleAllClick() {
    if (mode.type !== 'all') {
      onChange({ type: 'all' });
      setShowSkills(false);
      setShowTags(false);
    } else {
      setShowSkills((v) => !v);
    }
  }

  function handleSkillClick(skillId: string) {
    const isSelected =
      (mode.type === 'skill' || mode.type === 'tag') &&
      mode.skillId === skillId;
    if (!isSelected) {
      onChange({ type: 'skill', skillId });
      setShowTags(false);
      return;
    }
    // tag 모드에서 같은 skill 클릭 → tag 해제만 (옵션은 펼치지 않음)
    if (mode.type === 'tag') {
      onChange({ type: 'skill', skillId });
      setShowTags(false);
      return;
    }
    // skill 모드에서 같은 skill 클릭 → tag 옵션 토글
    setShowTags((v) => !v);
  }

  function handleTagClick(tagId: string, skillId: string) {
    const isSelected = mode.type === 'tag' && mode.tagId === tagId;
    if (!isSelected) {
      onChange({ type: 'tag', tagId, skillId });
      setShowTags(false);
    } else {
      onChange({ type: 'skill', skillId });
      setShowTags(true);
    }
  }

  const showRow2 = showSkills && visibleSkills.length > 0;
  const showRow3 =
    showTags && activeSkillId !== null && visibleSkillTags.length > 0;

  return (
    <div ref={rootRef} className="relative">
      {/* Row 1: 선택된 path. row 1만이 패널 width를 결정 → 다른 row 토글 시 위치 고정 */}
      <div className="flex flex-wrap gap-1">
        <div className="relative">
          <Chip
            color="#737373"
            active={mode.type === 'all'}
            onClick={handleAllClick}
          >
            전체
          </Chip>
          {/* Row 2: skills — 전체 chip 가로 가운데에 맞춰 띄움 */}
          {showRow2 && (
            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 flex flex-wrap gap-1">
              {visibleSkills.map((s) => (
                <Chip
                  key={s.id}
                  color={s.color ?? '#737373'}
                  active={
                    (mode.type === 'skill' || mode.type === 'tag') &&
                    mode.skillId === s.id
                  }
                  onClick={() => handleSkillClick(s.id)}
                >
                  {s.name}
                </Chip>
              ))}
            </div>
          )}
        </div>
        {displaySkill && (
          <div className="relative">
            <Chip
              key={`row1-skill-${displaySkill.id}`}
              color={displaySkill.color ?? '#737373'}
              active={mode.type === 'skill'}
              onClick={() => handleSkillClick(displaySkill.id)}
              className={
                skillExiting ? 'filter-chip-exit' : 'filter-chip-emerge'
              }
              onAnimationEnd={() => {
                if (skillExiting) {
                  setDisplaySkill(null);
                  setSkillExiting(false);
                }
              }}
            >
              {displaySkill.name}
            </Chip>
            {/* Row 3: tags — selected skill chip 가로 가운데에 맞춰 띄움 */}
            {showRow3 && activeSkillId && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 flex flex-col gap-1 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg p-2 shadow-lg">
                {visibleSkillTags.map((t) => (
                  <Chip
                    key={t.id}
                    color={tagColor(t.id, allSkillTags)}
                    active={mode.type === 'tag' && mode.tagId === t.id}
                    onClick={() => handleTagClick(t.id, activeSkillId)}
                  >
                    {t.name}
                  </Chip>
                ))}
              </div>
            )}
          </div>
        )}
        {displayTag && (
          <Chip
            key={`row1-tag-${displayTag.id}`}
            color={tagColor(
              displayTag.id,
              tagsBySkill.get(displayTag.skillId) ?? [],
            )}
            active={mode.type === 'tag'}
            onClick={() => {}}
            className={tagExiting ? 'filter-chip-exit' : 'filter-chip-emerge'}
            onAnimationEnd={() => {
              if (tagExiting) {
                setDisplayTag(null);
                setTagExiting(false);
              }
            }}
          >
            {displayTag.name}
          </Chip>
        )}
      </div>

    </div>
  );
}

function Chip({
  color,
  active,
  onClick,
  children,
  className,
  onAnimationEnd,
}: {
  color: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
  onAnimationEnd?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onAnimationEnd={onAnimationEnd}
      className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
        active
          ? 'bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white'
          : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-700/60'
      } ${className ?? ''}`}
    >
      <span
        className="w-2.5 h-2.5 rounded-sm shrink-0"
        style={{ backgroundColor: color }}
      />
      <span>{children}</span>
    </button>
  );
}

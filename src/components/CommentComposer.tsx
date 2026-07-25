import { useEffect, useMemo, useRef, useState } from 'react';
import type { Skill, Tag } from '../types';
import { formatTime } from '../lib/format';
import { detectSlashTrigger, type SlashTrigger } from '../lib/slashCommands';
import SlashMenu, { type SlashMenuItem } from './SlashMenu';
import TagChip from './TagChip';

type Props = {
  open: boolean;
  disabled?: boolean;
  currentTime: number;
  skills: Skill[];
  tags: Tag[];
  onOpenChange: (open: boolean) => void;
  onSubmit: (text: string, timeSec: number, tagIds: string[]) => void;
  onCreateSkill: (name: string) => Skill;
  onCreateTag: (skillId: string, name: string) => Tag;
};

export default function CommentComposer({
  open,
  disabled,
  currentTime,
  skills,
  tags,
  onOpenChange,
  onSubmit,
  onCreateSkill,
  onCreateTag,
}: Props) {
  const [pinnedTime, setPinnedTime] = useState(0);
  const [text, setText] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [trigger, setTrigger] = useState<SlashTrigger | null>(null);
  const [menuIndex, setMenuIndex] = useState(0);
  const lastTriggerKeyRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;

  useEffect(() => {
    if (open) {
      setPinnedTime(currentTimeRef.current);
      setText('');
      setSelectedTagIds([]);
      setTrigger(null);
      setMenuIndex(0);
      lastTriggerKeyRef.current = null;
      const id = window.setTimeout(() => inputRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  const skillsById = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);
  const tagsById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  const menuItems: SlashMenuItem[] = useMemo(() => {
    if (!trigger) return [];
    const q = trigger.query.trim().toLowerCase();

    if (trigger.stage === 'skill') {
      const matching = skills.filter((s) => s.name.toLowerCase().includes(q));
      const items: SlashMenuItem[] = matching.map((s) => ({
        id: `skill:${s.id}`,
        label: s.name,
        hint: '스킬',
      }));
      const exact = matching.find((s) => s.name.toLowerCase() === q);
      if (q && !exact) {
        items.push({
          id: `create-skill:${trigger.query.trim()}`,
          label: `새 스킬 만들기: "${trigger.query.trim()}"`,
          isCreate: true,
        });
      }
      return items;
    }

    const skillId = trigger.skillId;
    if (!skillId) return [];
    const skillTags = tags.filter((t) => t.skillId === skillId);
    const matching = skillTags.filter((t) => t.name.toLowerCase().includes(q));
    const items: SlashMenuItem[] = matching.map((t) => ({
      id: `tag:${t.id}`,
      label: t.name,
    }));
    const exact = matching.find((t) => t.name.toLowerCase() === q);
    if (q && !exact) {
      const skill = skillsById.get(skillId);
      items.push({
        id: `create-tag:${trigger.query.trim()}`,
        label: `${skill?.name ?? '스킬'}에 "${trigger.query.trim()}" 추가`,
        isCreate: true,
      });
    }
    return items;
  }, [trigger, skills, tags, skillsById]);

  useEffect(() => {
    if (menuIndex >= menuItems.length) {
      setMenuIndex(Math.max(0, menuItems.length - 1));
    }
  }, [menuItems.length, menuIndex]);

  function refreshTriggerFromTextarea() {
    const ta = inputRef.current;
    if (!ta) return;
    const t = detectSlashTrigger(ta.value, ta.selectionStart, skills);
    setTrigger(t);
    const key = t ? `${t.stage}:${t.skillId ?? ''}:${t.query}` : null;
    if (key !== lastTriggerKeyRef.current) {
      setMenuIndex(0);
      lastTriggerKeyRef.current = key;
    }
  }

  function handleClose() {
    onOpenChange(false);
  }

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSubmit(trimmed, pinnedTime, selectedTagIds);
    onOpenChange(false);
  }

  function applySelection(item: SlashMenuItem) {
    if (!trigger) return;
    const ta = inputRef.current;
    if (!ta) return;

    if (item.id.startsWith('skill:')) {
      const id = item.id.slice('skill:'.length);
      const skill = skillsById.get(id);
      if (!skill) return;
      const replacement = `/${skill.name}/`;
      const newText =
        text.slice(0, trigger.startIndex) +
        replacement +
        text.slice(trigger.endIndex);
      const newCaret = trigger.startIndex + replacement.length;
      setText(newText);
      window.setTimeout(() => {
        ta.focus();
        ta.setSelectionRange(newCaret, newCaret);
        const t = detectSlashTrigger(newText, newCaret, skills);
        setTrigger(t);
        const key = t ? `${t.stage}:${t.skillId ?? ''}:${t.query}` : null;
        lastTriggerKeyRef.current = key;
        setMenuIndex(0);
      }, 0);
      return;
    }

    if (item.id.startsWith('create-skill:')) {
      const name = item.id.slice('create-skill:'.length);
      const skill = onCreateSkill(name);
      const replacement = `/${skill.name}/`;
      const newText =
        text.slice(0, trigger.startIndex) +
        replacement +
        text.slice(trigger.endIndex);
      const newCaret = trigger.startIndex + replacement.length;
      setText(newText);
      window.setTimeout(() => {
        ta.focus();
        ta.setSelectionRange(newCaret, newCaret);
        const t = detectSlashTrigger(newText, newCaret, [...skills, skill]);
        setTrigger(t);
        const key = t ? `${t.stage}:${t.skillId ?? ''}:${t.query}` : null;
        lastTriggerKeyRef.current = key;
        setMenuIndex(0);
      }, 0);
      return;
    }

    let newSelected = selectedTagIds;
    if (item.id.startsWith('tag:')) {
      const id = item.id.slice('tag:'.length);
      if (!selectedTagIds.includes(id)) newSelected = [...selectedTagIds, id];
    } else if (item.id.startsWith('create-tag:')) {
      if (!trigger.skillId) return;
      const name = item.id.slice('create-tag:'.length);
      const created = onCreateTag(trigger.skillId, name);
      if (!selectedTagIds.includes(created.id)) {
        newSelected = [...selectedTagIds, created.id];
      }
    } else {
      return;
    }

    const newText =
      text.slice(0, trigger.startIndex) + text.slice(trigger.endIndex);
    const newCaret = trigger.startIndex;
    setText(newText);
    setSelectedTagIds(newSelected);
    setTrigger(null);
    lastTriggerKeyRef.current = null;
    window.setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(newCaret, newCaret);
    }, 0);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (trigger && menuItems.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMenuIndex((i) => Math.min(menuItems.length - 1, i + 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMenuIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        applySelection(menuItems[menuIndex]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setTrigger(null);
        return;
      }
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      handleClose();
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        disabled={disabled}
        className="px-4 py-2 text-sm border border-neutral-300 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        + 코멘트 남기기 <span className="text-neutral-400 dark:text-neutral-500 ml-1">(C)</span>
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full max-w-xl">
      <div className="pl-2 text-xs text-neutral-500 dark:text-neutral-400">
        <span className="text-neutral-900 dark:text-white font-medium">{formatTime(pinnedTime)}</span>
        <span className="ml-1">지점에 코멘트 추가</span>
        <span className="ml-2 text-neutral-400 dark:text-neutral-500">
          /스킬/태그 로 분류
        </span>
      </div>

      {selectedTagIds.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedTagIds.map((id) => {
            const t = tagsById.get(id);
            if (!t) return null;
            const skill = skillsById.get(t.skillId);
            return (
              <TagChip
                key={`t-${id}`}
                label={t.name}
                skillName={skill?.name}
                color={skill?.color}
                onRemove={() =>
                  setSelectedTagIds((prev) => prev.filter((x) => x !== id))
                }
              />
            );
          })}
        </div>
      )}

      <div className="relative">
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            window.setTimeout(refreshTriggerFromTextarea, 0);
          }}
          onKeyUp={refreshTriggerFromTextarea}
          onClick={refreshTriggerFromTextarea}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder="이 부분에 대한 메모를 남겨보세요... (Enter 저장, Shift+Enter 줄바꿈, Esc 취소)"
          className="w-full px-3 py-2 text-sm border border-neutral-300 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500 dark:focus:border-neutral-400 resize-none [field-sizing:content] max-h-[3.625rem] overflow-y-auto"
        />

        {trigger && (
          <SlashMenu
            items={menuItems}
            selectedIndex={menuIndex}
            emptyText={
              trigger.stage === 'skill'
                ? '검색어를 입력하면 새 스킬을 만들 수 있어요'
                : '검색어를 입력하면 새 태그를 만들 수 있어요'
            }
            onSelect={applySelection}
            onMouseEnterIndex={(i) => setMenuIndex(i)}
          />
        )}
      </div>

      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={handleClose}
          className="px-3 py-1.5 text-sm text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
        >
          취소
        </button>
        <button
          type="submit"
          disabled={!text.trim()}
          className="px-3 py-1.5 text-sm bg-accent text-white rounded-md hover:bg-accent-hover disabled:bg-neutral-300 dark:disabled:bg-neutral-700 disabled:cursor-not-allowed transition-colors"
        >
          저장
        </button>
      </div>
    </form>
  );
}

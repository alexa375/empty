import type { Skill } from '../types';

export type SlashStage = 'skill' | 'tag';

export type SlashTrigger = {
  stage: SlashStage;
  query: string;
  skillId?: string;
  startIndex: number;
  endIndex: number;
};

export function detectSlashTrigger(
  text: string,
  caret: number,
  skills: Skill[],
): SlashTrigger | null {
  let i = caret - 1;
  let outerSlashIdx = -1;

  while (i >= 0) {
    const ch = text[i];
    if (/\s/.test(ch)) return null;
    if (ch === '/') {
      if (i === 0 || /\s/.test(text[i - 1])) {
        outerSlashIdx = i;
        break;
      }
    }
    i--;
  }

  if (outerSlashIdx === -1) return null;

  const tokenContent = text.slice(outerSlashIdx + 1, caret);
  const innerSlashIdx = tokenContent.indexOf('/');

  if (innerSlashIdx === -1) {
    // Stage 1: choosing a skill
    return {
      stage: 'skill',
      query: tokenContent,
      startIndex: outerSlashIdx,
      endIndex: caret,
    };
  }

  const skillName = tokenContent.slice(0, innerSlashIdx);
  const tagQuery = tokenContent.slice(innerSlashIdx + 1);
  const matchedSkill = skills.find(
    (s) => s.name.toLowerCase() === skillName.toLowerCase(),
  );
  if (!matchedSkill) return null;

  return {
    stage: 'tag',
    query: tagQuery,
    skillId: matchedSkill.id,
    startIndex: outerSlashIdx,
    endIndex: caret,
  };
}

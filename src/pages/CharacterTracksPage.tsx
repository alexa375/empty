import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Navigate,
  useLocation,
  useOutletContext,
  useParams,
} from 'react-router-dom';
import type { AppContext } from '../Layout';
import type { Comment } from '../types';
import Breadcrumb from '../components/Breadcrumb';
import CommentTimelineRow from '../components/CommentTimelineRow';
import SkillFilterPanel from '../components/SkillFilterPanel';
import { tagColor, type ColorMode } from '../lib/storage';

export default function CharacterTracksPage() {
  const { characterId } = useParams();
  const ctx = useOutletContext<AppContext>();
  const {
    characters,
    tracks,
    comments,
    skills,
    tags,
    activeTrackId,
    player,
    handlePlayFromTime,
    handleStopAndSeek,
    handleSelectTrack,
    setPlaybackQueue,
  } = ctx;

  const [mode, setMode] = useState<ColorMode>({ type: 'all' });
  const startSecRef = useRef<number>(0);
  const location = useLocation();
  const scrollToVideoId =
    (location.state as { scrollToVideoId?: string } | null)?.scrollToVideoId;

  // navigate state로 들어온 videoId가 있으면 해당 트랙 행으로 스크롤
  useEffect(() => {
    if (!scrollToVideoId) return;
    const id = window.setTimeout(() => {
      const el = document.querySelector(
        `[data-track-row-videoid="${scrollToVideoId}"]`,
      );
      if (el) {
        el.scrollIntoView({ behavior: 'auto', block: 'center' });
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [scrollToVideoId]);

  const character = useMemo(
    () => characters.find((c) => c.id === characterId) ?? null,
    [characters, characterId],
  );

  const characterTracks = useMemo(
    () =>
      characterId
        ? tracks.filter((t) => t.characterId === characterId)
        : [],
    [tracks, characterId],
  );

  const groupedByTrack = useMemo(() => {
    return characterTracks.map((track) => {
      const trackComments = comments
        .filter((c) => c.videoId === track.videoId)
        .sort((a, b) => a.timeSec - b.timeSec);
      return { track, comments: trackComments };
    });
  }, [characterTracks, comments]);

  const filteredGroupedByTrack = useMemo(() => {
    if (mode.type !== 'tag') return groupedByTrack;
    const tagId = mode.tagId;
    return groupedByTrack
      .map(({ track, comments }) => ({
        track,
        comments: comments.filter((c) => c.tagIds?.includes(tagId)),
      }))
      .filter(({ comments }) => comments.length > 0);
  }, [groupedByTrack, mode]);

  const totalComments = filteredGroupedByTrack.reduce(
    (sum, g) => sum + g.comments.length,
    0,
  );

  const skillById = useMemo(() => {
    const m = new Map<string, (typeof skills)[number]>();
    for (const s of skills) m.set(s.id, s);
    return m;
  }, [skills]);

  const tagById = useMemo(() => {
    const m = new Map<string, (typeof tags)[number]>();
    for (const t of tags) m.set(t.id, t);
    return m;
  }, [tags]);

  const tagsBySkill = useMemo(() => {
    const m = new Map<string, typeof tags>();
    for (const t of tags) {
      const arr = m.get(t.skillId) ?? [];
      arr.push(t);
      m.set(t.skillId, arr);
    }
    return m;
  }, [tags]);

  // 이 캐릭터의 코멘트들이 실제로 사용하는 tag/skill만 panel에 노출
  const usedTagIds = useMemo(() => {
    const set = new Set<string>();
    for (const g of groupedByTrack) {
      for (const c of g.comments) {
        for (const id of c.tagIds ?? []) set.add(id);
      }
    }
    return set;
  }, [groupedByTrack]);

  const usedSkillIds = useMemo(() => {
    const set = new Set<string>();
    for (const tagId of usedTagIds) {
      const tag = tagById.get(tagId);
      if (tag) set.add(tag.skillId);
    }
    return set;
  }, [usedTagIds, tagById]);

  function commentColorOf(c: Comment): string {
    if (mode.type === 'tag') {
      const skillTags = tagsBySkill.get(mode.skillId) ?? [];
      return tagColor(mode.tagId, skillTags);
    }
    if (mode.type === 'all') {
      // 첫 태그 → 그 태그가 속한 skill 색
      const tagId = c.tagIds?.[0];
      if (!tagId) return '#737373';
      const tag = tagById.get(tagId);
      if (!tag) return '#737373';
      const skill = skillById.get(tag.skillId);
      return skill?.color ?? '#737373';
    }
    // 특정 skill 모드: 그 skill에 속한 첫 태그 → 자동 매핑 색
    const skillTags = tagsBySkill.get(mode.skillId) ?? [];
    const matched = c.tagIds?.find((id) => {
      const t = tagById.get(id);
      return t?.skillId === mode.skillId;
    });
    if (!matched) return '#404040';
    return tagColor(matched, skillTags);
  }

  if (!character) {
    return <Navigate to="/characters" replace />;
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="w-full max-w-5xl mx-auto px-8">
        <div className="sticky top-0 z-20 bg-neutral-100 dark:bg-neutral-950 pt-10 pb-4 relative">
          <Breadcrumb
            crumbs={[{ label: 'Characters', to: '/characters' }]}
          />

          <header className="flex items-start justify-between gap-4 mt-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                {character.name}
              </h1>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
                {characterTracks.length}개 트랙 · {totalComments}개 코멘트
              </p>
            </div>
            {skills.length > 0 && (
              <SkillFilterPanel
                skills={skills}
                tagsBySkill={tagsBySkill}
                mode={mode}
                onChange={setMode}
                usedSkillIds={usedSkillIds}
                usedTagIds={usedTagIds}
              />
            )}
          </header>
        </div>

        {characterTracks.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              이 캐릭터로 등록된 트랙이 아직 없어요.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 pb-10">
            {filteredGroupedByTrack.map(({ track, comments: cs }) => (
              <div key={track.id} data-track-row-videoid={track.videoId}>
                <CommentTimelineRow
                  track={track}
                  comments={cs}
                  dotColor={character.color}
                  commentColor={commentColorOf}
                  isPlaying={activeTrackId === track.id && player.isPlaying}
                  onPlay={(trackId, sec) => {
                    startSecRef.current = sec;
                    setPlaybackQueue(
                      filteredGroupedByTrack.map((g) => g.track.id),
                    );
                    handlePlayFromTime(trackId, sec);
                  }}
                  onStop={() => {
                    handleStopAndSeek(startSecRef.current);
                  }}
                  onOpenTrack={handleSelectTrack}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

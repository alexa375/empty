import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useOutletContext, useParams } from 'react-router-dom';
import type { AppContext } from '../Layout';
import type { Comment, Track } from '../types';
import Breadcrumb from '../components/Breadcrumb';
import CommentTimelineRow from '../components/CommentTimelineRow';

export default function CommentsPage() {
  const { skillId, tagId } = useParams();
  const location = useLocation();
  const scrollToVideoId =
    (location.state as { scrollToVideoId?: string } | null)?.scrollToVideoId;
  const ctx = useOutletContext<AppContext>();
  const {
    skills,
    tags,
    comments,
    tracks,
    activeTrackId,
    player,
    handlePlayFromTime,
    handleStopAndSeek,
    handleSelectTrack,
    setPlaybackQueue,
  } = ctx;
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  // Track the start sec we're currently anchored to so stop can return there.
  const startSecRef = useRef<number>(0);

  // If the active track changes via something other than this page (e.g., sidebar),
  // drop our local "playing" state so the row stops showing as paused-able.
  useEffect(() => {
    if (playingTrackId && playingTrackId !== activeTrackId) {
      setPlayingTrackId(null);
    }
  }, [activeTrackId, playingTrackId]);

  // 코멘트 행 태그를 클릭해서 들어왔다면 해당 트랙의 행으로 자동 스크롤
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

  const skill = useMemo(
    () => skills.find((s) => s.id === skillId) ?? null,
    [skills, skillId],
  );
  const tag = useMemo(
    () => tags.find((t) => t.id === tagId) ?? null,
    [tags, tagId],
  );

  const groupedByTrack = useMemo(() => {
    if (!tagId) return [];
    const tagged = comments.filter((c) => c.tagIds?.includes(tagId));
    const map = new Map<string, Comment[]>();
    for (const c of tagged) {
      const arr = map.get(c.videoId) ?? [];
      arr.push(c);
      map.set(c.videoId, arr);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => a.timeSec - b.timeSec);
    }
    const entries: { track: Track; comments: Comment[] }[] = [];
    for (const [videoId, cs] of map.entries()) {
      const track = tracks.find((t) => t.videoId === videoId);
      if (track) entries.push({ track, comments: cs });
    }
    // Sort tracks by their earliest comment's createdAt (most recent activity first)
    entries.sort((a, b) => {
      const aMax = Math.max(...a.comments.map((c) => c.createdAt));
      const bMax = Math.max(...b.comments.map((c) => c.createdAt));
      return bMax - aMax;
    });
    return entries;
  }, [comments, tagId, tracks]);

  if (!skill || !tag) {
    return <Navigate to="/skills" replace />;
  }

  const totalComments = groupedByTrack.reduce(
    (sum, g) => sum + g.comments.length,
    0,
  );

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="w-full max-w-5xl mx-auto px-8">
        <div className="sticky top-0 z-20 bg-neutral-100 dark:bg-neutral-950 pt-10 pb-4">
          <Breadcrumb
            crumbs={[
              { label: 'Skills', to: '/skills' },
              { label: skill.name, to: `/skills/${skill.id}` },
            ]}
          />

          <header className="mt-3">
            <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100 truncate">
              {tag.name}
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
              {totalComments}개 코멘트 · {groupedByTrack.length}개 트랙
            </p>
          </header>
        </div>

        {groupedByTrack.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              이 태그가 붙은 코멘트가 아직 없어요.
            </p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-2">
              플레이어에서 코멘트 작성 시{' '}
              <kbd className="px-1 bg-neutral-100 dark:bg-neutral-800 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 text-[10px]">
                /{skill.name}/{tag.name}
              </kbd>{' '}
              로 태그하세요
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 pb-10">
            {groupedByTrack.map(({ track, comments: cs }) => (
              <div key={track.id} data-track-row-videoid={track.videoId}>
                <CommentTimelineRow
                  track={track}
                  comments={cs}
                  dotColor={skill.color}
                  isPlaying={
                    activeTrackId === track.id && player.isPlaying
                  }
                  onPlay={(trackId, sec) => {
                    startSecRef.current = sec;
                    setPlayingTrackId(trackId);
                    setPlaybackQueue(groupedByTrack.map((g) => g.track.id));
                    handlePlayFromTime(trackId, sec);
                  }}
                  onStop={() => {
                    handleStopAndSeek(startSecRef.current);
                    setPlayingTrackId(null);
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

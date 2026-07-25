import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import type { AppContext } from '../Layout';
import { youtubeThumbnailUrl } from '../lib/storage';
import Timeline, { type MashupMark } from '../components/Timeline';
import TransportControls from '../components/TransportControls';
import CommentComposer from '../components/CommentComposer';
import CommentList from '../components/CommentList';

export default function PlayerView() {
  const ctx = useOutletContext<AppContext>();
  const navigate = useNavigate();
  const {
    activeTrack,
    visibleComments,
    player,
    composerOpen,
    setComposerOpen,
    skills,
    tags,
    characters,
    mashupDraft,
    handleMashupSetMark,
    handleSeek,
    handleDeleteComment,
    handleUpdateCommentText,
    handleUpdateCommentTime,
    handleTogglePlay,
    handleStartComment,
    handleSubmitComment,
    handleCreateSkill,
    handleCreateTag,
  } = ctx;

  const activeCharacter = useMemo(() => {
    if (!activeTrack?.characterId) return null;
    return characters.find((c) => c.id === activeTrack.characterId) ?? null;
  }, [activeTrack?.characterId, characters]);

  // mashup 모드 활성 여부 + 현재 트랙에 그릴 마크들 계산
  const mashupActive = mashupDraft.phase !== 'off';
  const mashupMarks = useMemo<MashupMark[]>(() => {
    if (!activeTrack) return [];
    const marks: MashupMark[] = [];
    if (
      mashupDraft.phase === 'awaiting-out' &&
      mashupDraft.trackId === activeTrack.id
    ) {
      marks.push({
        startSec: mashupDraft.startSec,
        endSec: null,
        target: 'awaiting',
      });
    }
    if (
      mashupDraft.phase === 'left-committed' &&
      mashupDraft.left.trackId === activeTrack.id
    ) {
      marks.push({
        startSec: mashupDraft.left.startSec,
        endSec: mashupDraft.left.endSec,
        target: 'left',
      });
    }
    if (mashupDraft.phase === 'left-committed-awaiting-out') {
      if (mashupDraft.left.trackId === activeTrack.id) {
        marks.push({
          startSec: mashupDraft.left.startSec,
          endSec: mashupDraft.left.endSec,
          target: 'left',
        });
      }
      if (mashupDraft.trackId === activeTrack.id) {
        marks.push({
          startSec: mashupDraft.startSec,
          endSec: null,
          target: 'right-awaiting',
        });
      }
    }
    return marks;
  }, [mashupDraft, activeTrack]);

  const rowWrapperRef = useRef<HTMLDivElement>(null);
  const rowInnerRef = useRef<HTMLDivElement>(null);
  const commentSectionRef = useRef<HTMLElement>(null);
  const commentListRef = useRef<HTMLDivElement>(null);
  const [atMax, setAtMax] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCopyLink() {
    if (!activeTrack) return;
    const url = `https://www.youtube.com/watch?v=${activeTrack.videoId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // 복사 실패 시 무시
    }
  }

  const COMMENT_SECTION_MAX = 250;
  // py-5 (40px) + border 1px*2 (2px)
  const SECTION_VERTICAL_CHROME = 42;

  useLayoutEffect(() => {
    const wrapper = rowWrapperRef.current;
    const inner = rowInnerRef.current;
    if (!wrapper || !inner) return;
    wrapper.style.height = `${inner.offsetHeight}px`;
  }, [composerOpen]);

  useEffect(() => {
    const wrapper = rowWrapperRef.current;
    const inner = rowInnerRef.current;
    if (!wrapper || !inner) return;
    const observer = new ResizeObserver(() => {
      wrapper.style.height = `${inner.offsetHeight}px`;
    });
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const section = commentSectionRef.current;
    const listWrapper = commentListRef.current;
    if (!section || !listWrapper) return;
    const ul = listWrapper.querySelector('ul');
    if (!ul) return;

    const update = () => {
      const ulHeight = ul.getBoundingClientRect().height;
      const totalNeeded = ulHeight + SECTION_VERTICAL_CHROME;
      const reachedMax = totalNeeded > COMMENT_SECTION_MAX;
      section.style.height = `${reachedMax ? COMMENT_SECTION_MAX : totalNeeded}px`;
      setAtMax(reachedMax);
    };
    update();

    const observer = new ResizeObserver(update);
    observer.observe(ul);
    return () => observer.disconnect();
  }, [visibleComments.length]);

  return (
    <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center px-8 py-12">
      {activeTrack ? (
        <div className="w-full max-w-3xl">
          <div className="bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-8 shadow-sm dark:shadow-lg dark:shadow-black/40 flex flex-col gap-8">
            <header className="flex items-center gap-4">
              <img
                src={youtubeThumbnailUrl(activeTrack.videoId)}
                alt=""
                loading="lazy"
                className="w-20 h-20 rounded-md object-cover bg-neutral-100 dark:bg-neutral-800 shrink-0 border border-neutral-200 dark:border-neutral-700"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
                }}
              />
              <div className="flex flex-col gap-1 min-w-0">
                <div className="text-xs uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  Now playing
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100 truncate min-w-0">
                    {activeTrack.title}
                  </h2>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    aria-label="링크 복사"
                    title={copied ? '복사됨' : '링크 복사'}
                    className="shrink-0 w-7 h-7 flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors"
                  >
                    {copied ? (
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : (
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                    )}
                  </button>
                </div>
                {activeCharacter && (
                  <div className="text-sm text-neutral-500 dark:text-neutral-400">
                    Author:{' '}
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/characters/${activeCharacter.id}`, {
                          state: { scrollToVideoId: activeTrack?.videoId },
                        })
                      }
                      className="hover:text-neutral-900 dark:hover:text-white transition-colors"
                    >
                      {activeCharacter.name}
                    </button>
                  </div>
                )}
              </div>
            </header>

            <section className="bg-white dark:bg-[#2e2e2e] border border-neutral-200 dark:border-neutral-700 rounded-lg px-6 py-5">
              <Timeline
                currentTime={player.currentTime}
                duration={player.duration}
                comments={visibleComments}
                skills={skills}
                tags={tags}
                onSeek={handleSeek}
                onDeleteComment={handleDeleteComment}
                onUpdateCommentText={handleUpdateCommentText}
                onUpdateCommentTime={handleUpdateCommentTime}
                mashupActive={mashupActive}
                mashupMarks={mashupMarks}
                onMashupSetMark={handleMashupSetMark}
              />
              <div className="flex items-start justify-between gap-4 mt-4">
                <TransportControls
                  isPlaying={player.isPlaying}
                  currentTime={player.currentTime}
                  duration={player.duration}
                  disabled={!player.isReady}
                  onTogglePlay={handleTogglePlay}
                />
                <div
                  ref={rowWrapperRef}
                  className="flex-1 min-w-0 max-w-xl overflow-hidden transition-[height] duration-200 ease-out"
                >
                  <div ref={rowInnerRef} className="flex justify-end">
                    <CommentComposer
                      open={composerOpen}
                      disabled={!player.isReady}
                      currentTime={player.currentTime}
                      skills={skills}
                      tags={tags}
                      onOpenChange={(open) => {
                        if (open) handleStartComment();
                        else setComposerOpen(false);
                      }}
                      onSubmit={handleSubmitComment}
                      onCreateSkill={handleCreateSkill}
                      onCreateTag={handleCreateTag}
                    />
                  </div>
                </div>
              </div>
            </section>

            {visibleComments.length > 0 && (
              <div className="relative">
                <div className="absolute -top-2 left-4 z-10 bg-neutral-50 dark:bg-neutral-900 px-3 text-xs uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  코멘트 ({visibleComments.length})
                </div>
                <section
                  ref={commentSectionRef}
                  className="border border-neutral-300 dark:border-neutral-400 rounded-lg px-6 py-5 overflow-hidden transition-[height] duration-300 ease-out"
                >
                  <div
                    ref={commentListRef}
                    className={`h-full ${
                      atMax ? 'overflow-y-auto comment-scroll' : 'overflow-hidden'
                    }`}
                  >
                    <CommentList
                      comments={visibleComments}
                      currentTime={player.currentTime}
                      skills={skills}
                      tags={tags}
                      onSeek={handleSeek}
                      onDelete={handleDeleteComment}
                      onUpdateText={handleUpdateCommentText}
                    />
                  </div>
                </section>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="text-center text-neutral-500 dark:text-neutral-400">
          <div className="text-sm">왼쪽 사이드바에서 YouTube URL을 추가하세요</div>
          <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-2">
            추가한 트랙은 브라우저(LocalStorage)에 저장됩니다
          </div>
        </div>
      )}
    </div>
  );
}

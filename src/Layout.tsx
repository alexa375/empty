import { useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useYouTubePlayer, type PlayerControls } from './hooks/useYouTubePlayer';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import {
  STORAGE_KEYS,
  commentsForVideo,
  exportAllData,
  genId,
  nextSkillColor,
  parseImportedData,
  resolveCharacterForTrack,
} from './lib/storage';
import { fetchOEmbedInfo } from './lib/youtube';
import type {
  Character,
  Comment,
  ImageCrop,
  Mashup,
  Skill,
  Tag,
  Track,
} from './types';
import Sidebar from './components/Sidebar';
import PlayerHost from './components/PlayerHost';
import MiniPlayer from './components/MiniPlayer';
import DataIOButtons from './components/DataIOButtons';
import SearchModal from './components/SearchModal';
import MashupModeHUD from './components/MashupModeHUD';
import MashupPlayer, {
  type MashupPlayerHandle,
  type Side as MashupSide,
} from './components/MashupPlayer';

const PLAYER_ELEMENT_ID = 'yt-player-host';
const PLAYER_ELEMENT_ID_2 = 'yt-player-host-2';

export type MashupDraft =
  | { phase: 'off' }
  | { phase: 'awaiting-in' }
  | { phase: 'awaiting-out'; trackId: string; startSec: number }
  | {
      phase: 'left-committed';
      left: { trackId: string; startSec: number; endSec: number };
    }
  | {
      phase: 'left-committed-awaiting-out';
      left: { trackId: string; startSec: number; endSec: number };
      trackId: string;
      startSec: number;
    };

export type MashupMarkTarget = 'awaiting' | 'left' | 'right-awaiting';
export type MashupMarkEdge = 'start' | 'end';

export type MashupSessionStart = { side: MashupSide; sec: number };
export type MashupSession = {
  mashup: Mashup;
  startAt?: MashupSessionStart | null;
} | null;
export type MashupPlayStateInfo = {
  activeSide: MashupSide;
  currentTime: number;
};

export type AppContext = {
  // data
  tracks: Track[];
  comments: Comment[];
  skills: Skill[];
  tags: Tag[];
  characters: Character[];
  mashups: Mashup[];
  mashupDraft: MashupDraft;
  activeTrackId: string | null;
  activeTrack: Track | null;
  visibleComments: Comment[];

  // player
  player: PlayerControls;

  // composer
  composerOpen: boolean;
  setComposerOpen: (open: boolean) => void;

  // handlers
  handleAddTrack: (videoId: string) => void;
  handleDeleteTrack: (trackId: string) => void;
  handleSelectTrack: (trackId: string) => void;
  handleTogglePlay: () => void;
  handleSeek: (sec: number) => void;
  handleStartComment: () => void;
  handleSubmitComment: (text: string, timeSec: number, tagIds: string[]) => void;
  handleDeleteComment: (id: string) => void;
  handleUpdateCommentText: (id: string, text: string) => void;
  handleUpdateCommentTime: (id: string, timeSec: number) => void;
  handleCreateSkill: (name: string) => Skill;
  handleRenameSkill: (skillId: string, name: string) => void;
  handleDeleteSkill: (skillId: string) => void;
  handleUpdateSkillImage: (
    skillId: string,
    imageUrl: string | null,
    imageCrop: ImageCrop | null,
  ) => void;
  handleCreateTag: (skillId: string, name: string) => Tag;
  handleRenameTag: (tagId: string, name: string) => void;
  handleDeleteTag: (tagId: string) => void;
  handleUpdateTagImage: (
    tagId: string,
    imageUrl: string | null,
    imageCrop: ImageCrop | null,
  ) => void;
  handleCreateCharacter: (name: string) => Character;
  handleRenameCharacter: (characterId: string, name: string) => void;
  handleDeleteCharacter: (characterId: string) => void;
  handleUpdateCharacterImage: (
    characterId: string,
    imageUrl: string | null,
    imageCrop: ImageCrop | null,
  ) => void;
  handleSetTrackCharacter: (
    trackId: string,
    characterId: string | null,
  ) => void;
  handleMergeCharacters: (sourceId: string, targetId: string) => void;
  handleSeekComment: (commentId: string) => void;
  handlePlayFromTime: (trackId: string, sec: number) => void;
  handleStopAndSeek: (sec: number) => void;
  setPlaybackQueue: (queue: string[] | null) => void;
  handleMashupToggle: () => void;
  handleMashupMarkIn: () => void;
  handleMashupMarkOut: () => void;
  handleMashupSetMark: (
    target: MashupMarkTarget,
    edge: MashupMarkEdge,
    newSec: number,
  ) => void;
  handleDeleteMashup: (mashupId: string) => void;
  handleViewMashupSide: (
    mashupId: string,
    side: 'left' | 'right',
    atSec?: number,
  ) => void;
  mashupPlaying: boolean;
  setMashupPlaying: (v: boolean) => void;
  // Layout-level mashup session (페이지 전환에도 audio 끊김 없도록)
  mashupSession: MashupSession;
  setMashupSession: (s: MashupSession) => void;
  mashupPlayState: MashupPlayStateInfo | null;
  mashupPlayerHandleRef: React.RefObject<MashupPlayerHandle | null>;
};

export default function Layout() {
  const navigate = useNavigate();
  const [tracks, setTracks] = useLocalStorage<Track[]>(STORAGE_KEYS.tracks, []);
  const [comments, setComments] = useLocalStorage<Comment[]>(STORAGE_KEYS.comments, []);
  const [activeTrackId, setActiveTrackId] = useLocalStorage<string | null>(
    STORAGE_KEYS.activeTrackId,
    null,
  );
  const [skills, setSkills] = useLocalStorage<Skill[]>(STORAGE_KEYS.skills, []);
  const [tags, setTags] = useLocalStorage<Tag[]>(STORAGE_KEYS.tags, []);
  const [characters, setCharacters] = useLocalStorage<Character[]>(
    STORAGE_KEYS.characters,
    [],
  );
  const [mashups, setMashups] = useLocalStorage<Mashup[]>(
    STORAGE_KEYS.mashups,
    [],
  );
  const [mashupDraft, setMashupDraft] = useState<MashupDraft>({ phase: 'off' });
  const [mashupPlaying, setMashupPlaying] = useState(false);
  const [mashupSession, setMashupSession] = useState<MashupSession>(null);
  const [mashupPlayState, setMashupPlayState] =
    useState<MashupPlayStateInfo | null>(null);
  const mashupPlayerHandleRef = useRef<MashupPlayerHandle | null>(null);
  // mashup row의 제목 클릭으로 들어왔을 때 어떤 mashup의 어느 side를 보고 있는지.
  // flag 드래그가 일어나면 mashups[mashupId]의 해당 side도 동기화.
  const editingMashupSideRef = useRef<{
    mashupId: string;
    side: 'left' | 'right';
  } | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pendingStartSecRef = useRef<number | null>(null);
  // 현재 재생 컨텍스트의 트랙 ID 순서. null이면 sidebar의 전체 tracks 순서.
  // 캐릭터/태그 페이지에서 트랙을 재생하면 그 페이지의 정렬된 list로 설정됨.
  const playbackQueueRef = useRef<string[] | null>(null);
  const location = useLocation();

  function setPlaybackQueue(queue: string[] | null) {
    playbackQueueRef.current = queue;
  }

  // 라우트 변경 시 검색 모달 자동 닫힘
  useEffect(() => {
    setSearchOpen(false);
  }, [location.pathname]);

  const activeTrack = useMemo(
    () => tracks.find((t) => t.id === activeTrackId) ?? null,
    [tracks, activeTrackId],
  );

  function handleTrackEnded() {
    // mashup 진행 중에는 자동 advance 금지 (mashup 자체 polling이 처리)
    if (mashupSession) return;
    if (!activeTrackId) return;
    const order = playbackQueueRef.current ?? tracks.map((t) => t.id);
    const idx = order.indexOf(activeTrackId);
    if (idx < 0) return;
    const nextId = order[idx + 1];
    if (!nextId) return; // queue 끝
    pendingStartSecRef.current = 0;
    setActiveTrackId(nextId);
  }

  const [activePlayerSide, setActivePlayerSide] = useState<'A' | 'B'>('A');
  const playerA = useYouTubePlayer(
    PLAYER_ELEMENT_ID,
    activeTrack?.videoId,
    handleTrackEnded,
  );
  const playerB = useYouTubePlayer(
    PLAYER_ELEMENT_ID_2,
    undefined,
    handleTrackEnded,
  );
  const player = activePlayerSide === 'A' ? playerA : playerB;

  useEffect(() => {
    if (!player.isReady || !activeTrack) return;
    // 이미 같은 비디오가 iframe에 로드되어 있으면 reload 스킵 (audio 끊김 방지).
    // mashup 페이지에서 title 클릭 시 activeTrackId만 동기화되는 케이스를 위한 가드.
    if (player.loadedVideoId === activeTrack.videoId) {
      pendingStartSecRef.current = null;
      return;
    }
    const startSec = pendingStartSecRef.current;
    pendingStartSecRef.current = null;
    player.loadVideo(activeTrack.videoId, startSec ?? undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.isReady, activeTrack?.videoId]);

  // /mashups에서 mashup이 재생 중인 채로 다른 페이지로 이동하면:
  //  - '/' (main player)로 가는 경우 (sidebar Mashup 아이콘): mashup 모드 끄고 현재 audible한
  //    트랙으로 동기화. section 표시·HUD 모두 사라지고 일반 PlayerView로 audio만 이어짐.
  //  - 그 외 페이지: mashup 정지 (audio 끔, session 정리).
  // (title 클릭 케이스는 handleViewMashupSide가 먼저 mashupSession을 null로 만들어두므로 여기 skip)
  const prevPathRef = useRef(location.pathname);
  useEffect(() => {
    const prev = prevPathRef.current;
    const cur = location.pathname;
    prevPathRef.current = cur;
    if (prev !== '/mashups' || cur === '/mashups') return;
    if (!mashupSession || !mashupPlayState) return;
    if (cur === '/') {
      // 현재 듣고 있던 side의 트랙으로 activeTrackId 동기화 + mashup 모드 OFF.
      // audio는 active iframe이 그대로 재생 중이므로 끊김 없이 이어짐.
      const trackId =
        mashupPlayState.activeSide === 'A'
          ? mashupSession.mashup.leftTrackId
          : mashupSession.mashup.rightTrackId;
      editingMashupSideRef.current = null;
      setMashupDraft({ phase: 'off' });
      if (activeTrackId !== trackId) {
        setActiveTrackId(trackId);
      }
      setMashupSession(null);
    } else {
      player.pause();
      setMashupSession(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Cache duration of active track when player reports it. Guarded by
  // loadedVideoId so we don't apply a stale duration from the previous track
  // during the brief render before the new video finishes loading.
  useEffect(() => {
    if (!activeTrack) return;
    if (player.duration <= 0) return;
    if (player.loadedVideoId !== activeTrack.videoId) return;
    const rounded = Math.round(player.duration);
    if (activeTrack.durationSec === rounded) return;
    setTracks((prev) =>
      prev.map((t) =>
        t.id === activeTrack.id ? { ...t, durationSec: rounded } : t,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrack?.id, player.duration, player.loadedVideoId]);

  const visibleComments = useMemo(
    () => (activeTrack ? commentsForVideo(comments, activeTrack.videoId) : []),
    [comments, activeTrack],
  );

  // 활성 트랙에 commit된 mashup 구간이 있으면 그 구간 안에서만 반복 재생.
  // (awaiting-out / right-awaiting 같이 한쪽만 찍힌 상태는 loop 안 함.)
  // mashupSession이 active일 때는 MashupPlayer가 A↔B 전환을 처리하므로 section loop 비활성.
  const mashupLoopSection = useMemo(() => {
    if (!activeTrack) return null;
    if (mashupSession) return null;
    const d = mashupDraft;
    if (
      (d.phase === 'left-committed' ||
        d.phase === 'left-committed-awaiting-out') &&
      d.left.trackId === activeTrack.id
    ) {
      return { startSec: d.left.startSec, endSec: d.left.endSec };
    }
    return null;
  }, [mashupDraft, activeTrack, mashupSession]);

  // 자동 loop — currentTime이 구간을 벗어나면 시작점으로 점프
  useEffect(() => {
    if (!mashupLoopSection) return;
    if (!player.isReady) return;
    const { startSec, endSec } = mashupLoopSection;
    if (
      player.currentTime >= endSec - 0.05 ||
      player.currentTime < startSec - 0.05
    ) {
      player.seekTo(startSec);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mashupLoopSection, player.currentTime, player.isReady]);

  function handleAddTrack(videoId: string) {
    const existing = tracks.find((t) => t.videoId === videoId);
    if (existing) {
      playbackQueueRef.current = null;
      setActiveTrackId(existing.id);
      navigate('/');
      return;
    }
    const next: Track = {
      id: genId(),
      videoId,
      title: `Video ${videoId}`,
      addedAt: Date.now(),
    };
    setTracks((prev) => [...prev, next]);
    playbackQueueRef.current = null;
    setActiveTrackId(next.id);
    navigate('/');

    fetchOEmbedInfo(videoId).then(({ title, authorName }) => {
      // 3단계 resolve: 1차 정규화 → 2차 동치 매칭 → 3차 제목 검색
      const { match, normalizedName } = resolveCharacterForTrack(
        authorName,
        title,
        characters,
      );
      let characterId: string | undefined;
      if (match) {
        characterId = match.id;
      } else if (normalizedName) {
        const created: Character = {
          id: genId(),
          name: normalizedName,
          color: nextSkillColor(characters.length),
          createdAt: Date.now(),
        };
        setCharacters((prev) => [...prev, created]);
        characterId = created.id;
      }

      if (!title && !characterId) return;
      setTracks((prev) =>
        prev.map((t) => {
          if (t.id !== next.id) return t;
          const updated = { ...t };
          if (title) updated.title = title;
          if (characterId) updated.characterId = characterId;
          return updated;
        }),
      );
    });
  }

  function handleDeleteTrack(trackId: string) {
    const removed = tracks.find((t) => t.id === trackId);
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    if (removed) {
      setComments((prev) => prev.filter((c) => c.videoId !== removed.videoId));
    }
    // 해당 트랙을 참조하는 mashup도 함께 삭제 (cascade)
    setMashups((prev) =>
      prev.filter(
        (m) => m.leftTrackId !== trackId && m.rightTrackId !== trackId,
      ),
    );
    if (activeTrackId === trackId) {
      setActiveTrackId(null);
    }
  }

  function handleSelectTrack(trackId: string) {
    // sidebar/검색에서 트랙 선택 → 전역 tracks 순서를 따르도록 queue 초기화
    playbackQueueRef.current = null;
    setActiveTrackId(trackId);
    setSearchOpen(false);
    navigate('/');
  }

  function handleTogglePlay() {
    if (!player.isReady) return;
    if (player.isPlaying) player.pause();
    else player.play();
  }

  function clampToMashupLoop(sec: number): number {
    if (!mashupLoopSection) return sec;
    return Math.max(
      mashupLoopSection.startSec,
      Math.min(mashupLoopSection.endSec - 0.05, sec),
    );
  }

  function handleSeek(sec: number) {
    // mashup 구간이 commit된 상태에서 구간 밖을 seek 시도하면 무시
    if (mashupLoopSection) {
      if (
        sec < mashupLoopSection.startSec ||
        sec > mashupLoopSection.endSec
      ) {
        return;
      }
    }
    player.seekTo(sec);
  }

  function handleStartComment() {
    if (!activeTrack || !player.isReady) return;
    setComposerOpen(true);
  }

  function handleSeekRelative(delta: number) {
    if (!player.isReady || player.duration <= 0) return;
    const next = Math.max(
      0,
      Math.min(player.duration, player.currentTime + delta),
    );
    player.seekTo(clampToMashupLoop(next));
  }

  function handleSubmitComment(text: string, timeSec: number, tagIds: string[]) {
    if (!activeTrack) return;
    const next: Comment = {
      id: genId(),
      videoId: activeTrack.videoId,
      timeSec,
      text,
      createdAt: Date.now(),
      ...(tagIds.length > 0 ? { tagIds } : {}),
    };
    setComments((prev) => [...prev, next]);
  }

  function handleDeleteComment(id: string) {
    setComments((prev) => prev.filter((c) => c.id !== id));
  }


  function handleExportData() {
    const payload = exportAllData();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const date = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `music-explorer-backup-${date}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleImportData(file: File) {
    try {
      const text = await file.text();
      const data = parseImportedData(text);
      if (
        !window.confirm(
          '현재 데이터를 백업 파일의 내용으로 덮어쓰시겠습니까?',
        )
      ) {
        return;
      }
      setTracks(data.tracks);
      setComments(data.comments);
      setSkills(data.skills);
      setTags(data.tags);
      setActiveTrackId(data.activeTrackId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '알 수 없는 오류';
      window.alert(`가져오기 실패: ${msg}`);
    }
  }

  function handleUpdateCommentText(id: string, text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, text: trimmed } : c)),
    );
  }

  function handleUpdateCommentTime(id: string, timeSec: number) {
    if (!Number.isFinite(timeSec) || timeSec < 0) return;
    const clamped = player.duration > 0 ? Math.min(player.duration, timeSec) : timeSec;
    setComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, timeSec: clamped } : c)),
    );
  }

  function handleCreateSkill(name: string): Skill {
    const trimmed = name.trim();
    const exists = skills.find(
      (s) => s.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (exists) return exists;
    const next: Skill = {
      id: genId(),
      name: trimmed,
      color: nextSkillColor(skills.length),
      createdAt: Date.now(),
    };
    setSkills((prev) => [...prev, next]);
    return next;
  }

  function handleRenameSkill(skillId: string, name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSkills((prev) =>
      prev.map((s) => (s.id === skillId ? { ...s, name: trimmed } : s)),
    );
  }

  function handleDeleteSkill(skillId: string) {
    const removedTagIds = tags
      .filter((t) => t.skillId === skillId)
      .map((t) => t.id);
    setSkills((prev) => prev.filter((s) => s.id !== skillId));
    setTags((prev) => prev.filter((t) => t.skillId !== skillId));
    if (removedTagIds.length > 0) {
      setComments((prev) =>
        prev.map((c) => {
          if (!c.tagIds || c.tagIds.length === 0) return c;
          const filtered = c.tagIds.filter((id) => !removedTagIds.includes(id));
          if (filtered.length === c.tagIds.length) return c;
          return { ...c, tagIds: filtered };
        }),
      );
    }
  }

  function handleUpdateSkillImage(
    skillId: string,
    imageUrl: string | null,
    imageCrop: ImageCrop | null,
  ) {
    setSkills((prev) =>
      prev.map((s) => {
        if (s.id !== skillId) return s;
        const next = { ...s };
        if (imageUrl) next.imageUrl = imageUrl;
        else delete next.imageUrl;
        if (imageCrop) next.imageCrop = imageCrop;
        else delete next.imageCrop;
        return next;
      }),
    );
  }

  function handleCreateTag(skillId: string, name: string): Tag {
    const trimmed = name.trim();
    const exists = tags.find(
      (t) =>
        t.skillId === skillId &&
        t.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (exists) return exists;
    const next: Tag = {
      id: genId(),
      skillId,
      name: trimmed,
      createdAt: Date.now(),
    };
    setTags((prev) => [...prev, next]);
    return next;
  }

  function handleRenameTag(tagId: string, name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setTags((prev) =>
      prev.map((t) => (t.id === tagId ? { ...t, name: trimmed } : t)),
    );
  }

  function handleDeleteTag(tagId: string) {
    setTags((prev) => prev.filter((t) => t.id !== tagId));
    setComments((prev) =>
      prev.map((c) => {
        if (!c.tagIds || !c.tagIds.includes(tagId)) return c;
        return { ...c, tagIds: c.tagIds.filter((id) => id !== tagId) };
      }),
    );
  }

  function handleUpdateTagImage(
    tagId: string,
    imageUrl: string | null,
    imageCrop: ImageCrop | null,
  ) {
    setTags((prev) =>
      prev.map((t) => {
        if (t.id !== tagId) return t;
        const next = { ...t };
        if (imageUrl) next.imageUrl = imageUrl;
        else delete next.imageUrl;
        if (imageCrop) next.imageCrop = imageCrop;
        else delete next.imageCrop;
        return next;
      }),
    );
  }

  function handleCreateCharacter(name: string): Character {
    const trimmed = name.trim();
    const existing = characters.find(
      (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) return existing;
    const created: Character = {
      id: genId(),
      name: trimmed,
      color: nextSkillColor(characters.length),
      createdAt: Date.now(),
    };
    setCharacters((prev) => [...prev, created]);
    return created;
  }

  function handleRenameCharacter(characterId: string, name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCharacters((prev) =>
      prev.map((c) => (c.id === characterId ? { ...c, name: trimmed } : c)),
    );
  }

  function handleDeleteCharacter(characterId: string) {
    setCharacters((prev) => prev.filter((c) => c.id !== characterId));
    // 트랙의 characterId 연결 해제
    setTracks((prev) =>
      prev.map((t) => {
        if (t.characterId !== characterId) return t;
        const next = { ...t };
        delete next.characterId;
        return next;
      }),
    );
  }

  function handleUpdateCharacterImage(
    characterId: string,
    imageUrl: string | null,
    imageCrop: ImageCrop | null,
  ) {
    setCharacters((prev) =>
      prev.map((c) => {
        if (c.id !== characterId) return c;
        const next = { ...c };
        if (imageUrl) next.imageUrl = imageUrl;
        else delete next.imageUrl;
        if (imageCrop) next.imageCrop = imageCrop;
        else delete next.imageCrop;
        return next;
      }),
    );
  }

  function handleSetTrackCharacter(
    trackId: string,
    characterId: string | null,
  ) {
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== trackId) return t;
        const next = { ...t };
        if (characterId) next.characterId = characterId;
        else delete next.characterId;
        return next;
      }),
    );
  }

  function handleMergeCharacters(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;
    setTracks((prev) =>
      prev.map((t) =>
        t.characterId === sourceId ? { ...t, characterId: targetId } : t,
      ),
    );
    setCharacters((prev) => prev.filter((c) => c.id !== sourceId));
  }

  // ============================================================
  // Mashup 모드 — M/I/O 키보드 워크플로
  // ============================================================

  function handleMashupToggle() {
    // 진행 중이든 off든 무조건 토글: off이면 awaiting-in으로, 아니면 모두 폐기
    editingMashupSideRef.current = null;
    setMashupDraft((d) => (d.phase === 'off' ? { phase: 'awaiting-in' } : { phase: 'off' }));
  }

  function handleMashupMarkIn() {
    if (!activeTrackId) return;
    editingMashupSideRef.current = null;
    const sec = player.currentTime;
    setMashupDraft((d) => {
      if (d.phase === 'awaiting-in' || d.phase === 'awaiting-out') {
        return { phase: 'awaiting-out', trackId: activeTrackId, startSec: sec };
      }
      if (d.phase === 'left-committed' || d.phase === 'left-committed-awaiting-out') {
        const left = d.phase === 'left-committed' ? d.left : d.left;
        return {
          phase: 'left-committed-awaiting-out',
          left,
          trackId: activeTrackId,
          startSec: sec,
        };
      }
      return d;
    });
  }

  function handleMashupMarkOut() {
    if (!activeTrackId) return;
    editingMashupSideRef.current = null;
    const sec = player.currentTime;
    setMashupDraft((d) => {
      if (d.phase === 'awaiting-out') {
        if (d.trackId !== activeTrackId) return d; // 트랙 바뀐 상태에서 O는 무시
        if (sec <= d.startSec) return d; // 끝 ≤ 시작은 무시
        return {
          phase: 'left-committed',
          left: { trackId: d.trackId, startSec: d.startSec, endSec: sec },
        };
      }
      if (d.phase === 'left-committed-awaiting-out') {
        if (d.trackId !== activeTrackId) return d;
        if (sec <= d.startSec) return d;
        // mashup 저장 + reset
        const newMashup: Mashup = {
          id: genId(),
          leftTrackId: d.left.trackId,
          leftStartSec: d.left.startSec,
          leftEndSec: d.left.endSec,
          rightTrackId: d.trackId,
          rightStartSec: d.startSec,
          rightEndSec: sec,
          createdAt: Date.now(),
        };
        setMashups((prev) => [...prev, newMashup]);
        return { phase: 'off' };
      }
      return d;
    });
  }

  function handleDeleteMashup(mashupId: string) {
    setMashups((prev) => prev.filter((m) => m.id !== mashupId));
  }

  // mashup row의 트랙 제목 클릭. 두 iframe 운영이므로:
  //  - 클릭한 side가 현재 mashup의 active side와 같으면: 그 iframe이 이미 그 곡을 재생 중 → 그대로 유지.
  //  - 다르면: mashupPlayer.seek(side, sectionStart)으로 active iframe을 swap.
  // 모든 경우 audio는 끊김 없이 이어짐.
  function handleViewMashupSide(
    mashupId: string,
    side: 'left' | 'right',
    _atSec?: number,
  ) {
    void _atSec;
    const m = mashups.find((x) => x.id === mashupId);
    if (!m) return;
    const trackId = side === 'left' ? m.leftTrackId : m.rightTrackId;
    const startSec = side === 'left' ? m.leftStartSec : m.rightStartSec;
    const endSec = side === 'left' ? m.leftEndSec : m.rightEndSec;
    if (!tracks.some((t) => t.id === trackId)) return;
    playbackQueueRef.current = null;
    editingMashupSideRef.current = { mashupId, side };

    // mashup이 진행 중이고 클릭한 side가 현재 active mashup side와 다르면 swap.
    const targetMashupSide: 'A' | 'B' = side === 'left' ? 'A' : 'B';
    if (
      mashupSession &&
      mashupPlayState &&
      mashupPlayState.activeSide !== targetMashupSide
    ) {
      mashupPlayerHandleRef.current?.seek(targetMashupSide, startSec);
    }

    setMashupDraft({
      phase: 'left-committed',
      left: { trackId, startSec, endSec },
    });
    if (activeTrackId !== trackId) {
      setActiveTrackId(trackId);
    }
    // mashup polling 중지 — 단, iframe 자체는 그대로 재생 중 → audio 끊김 없음.
    setMashupSession(null);
  }

  // mashupSession이 null이 되면 playState도 초기화
  useEffect(() => {
    if (!mashupSession) setMashupPlayState(null);
  }, [mashupSession]);

  function handleMashupSetMark(
    target: MashupMarkTarget,
    edge: MashupMarkEdge,
    newSec: number,
  ) {
    setMashupDraft((d) => {
      if (target === 'awaiting' && d.phase === 'awaiting-out' && edge === 'start') {
        return { ...d, startSec: Math.max(0, newSec) };
      }
      if (
        target === 'left' &&
        (d.phase === 'left-committed' ||
          d.phase === 'left-committed-awaiting-out')
      ) {
        const left = { ...d.left };
        if (edge === 'start') {
          // start는 end 미만으로만 이동
          left.startSec = Math.max(0, Math.min(left.endSec - 0.1, newSec));
        } else {
          // end는 start 초과로만 이동
          left.endSec = Math.max(left.startSec + 0.1, newSec);
        }
        return { ...d, left };
      }
      if (
        target === 'right-awaiting' &&
        d.phase === 'left-committed-awaiting-out' &&
        edge === 'start'
      ) {
        return { ...d, startSec: Math.max(0, newSec) };
      }
      return d;
    });

    // 저장된 mashup을 viewing 중이면 그 mashup에도 동일하게 mirror
    const editing = editingMashupSideRef.current;
    if (editing && target === 'left') {
      setMashups((prev) =>
        prev.map((m) => {
          if (m.id !== editing.mashupId) return m;
          const isLeftSide = editing.side === 'left';
          if (isLeftSide) {
            if (edge === 'start') {
              return {
                ...m,
                leftStartSec: Math.max(0, Math.min(m.leftEndSec - 0.1, newSec)),
              };
            }
            return {
              ...m,
              leftEndSec: Math.max(m.leftStartSec + 0.1, newSec),
            };
          }
          if (edge === 'start') {
            return {
              ...m,
              rightStartSec: Math.max(
                0,
                Math.min(m.rightEndSec - 0.1, newSec),
              ),
            };
          }
          return {
            ...m,
            rightEndSec: Math.max(m.rightStartSec + 0.1, newSec),
          };
        }),
      );
    }
  }

  function handleSeekComment(commentId: string) {
    const comment = comments.find((c) => c.id === commentId);
    if (!comment) return;
    const track = tracks.find((t) => t.videoId === comment.videoId);
    if (!track) return;
    handlePlayFromTime(track.id, comment.timeSec);
  }

  function handlePlayFromTime(trackId: string, sec: number) {
    if (trackId === activeTrackId) {
      // Same track: already loaded, seek + play directly
      player.seekTo(sec);
      player.play();
    } else {
      // Different track: queue start time, the load effect will pass it
      // to YouTube's loadVideoById which atomically loads + seeks + plays.
      pendingStartSecRef.current = sec;
      setActiveTrackId(trackId);
    }
  }

  function handleStopAndSeek(sec: number) {
    player.pause();
    player.seekTo(sec);
  }

  useKeyboardShortcuts(
    {
      onTogglePlay: handleTogglePlay,
      onStartComment: handleStartComment,
      onSeekRelative: handleSeekRelative,
      onMashupToggle: handleMashupToggle,
      onMashupMarkIn: handleMashupMarkIn,
      onMashupMarkOut: handleMashupMarkOut,
    },
    !!activeTrack,
  );

  const ctx: AppContext = {
    tracks,
    comments,
    skills,
    tags,
    characters,
    mashups,
    mashupDraft,
    activeTrackId,
    activeTrack,
    visibleComments,
    player,
    composerOpen,
    setComposerOpen,
    handleAddTrack,
    handleDeleteTrack,
    handleSelectTrack,
    handleTogglePlay,
    handleSeek,
    handleStartComment,
    handleSubmitComment,
    handleDeleteComment,
    handleUpdateCommentText,
    handleUpdateCommentTime,
    handleCreateSkill,
    handleRenameSkill,
    handleDeleteSkill,
    handleUpdateSkillImage,
    handleCreateTag,
    handleRenameTag,
    handleDeleteTag,
    handleUpdateTagImage,
    handleCreateCharacter,
    handleRenameCharacter,
    handleDeleteCharacter,
    handleUpdateCharacterImage,
    handleSetTrackCharacter,
    handleMergeCharacters,
    handleSeekComment,
    handlePlayFromTime,
    handleStopAndSeek,
    setPlaybackQueue,
    handleMashupToggle,
    handleMashupMarkIn,
    handleMashupMarkOut,
    handleMashupSetMark,
    handleDeleteMashup,
    handleViewMashupSide,
    mashupPlaying,
    setMashupPlaying,
    mashupSession,
    setMashupSession,
    mashupPlayState,
    mashupPlayerHandleRef,
  };

  return (
    <div className="h-full flex bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
      <Sidebar
        tracks={tracks}
        activeTrackId={activeTrackId}
        onSelect={handleSelectTrack}
        onAdd={handleAddTrack}
        onDelete={handleDeleteTrack}
        onOpenSearch={() => setSearchOpen(true)}
        onCloseSearch={() => setSearchOpen(false)}
        searchOpen={searchOpen}
      />

      <main className="flex-1 flex flex-col overflow-hidden relative">
        <PlayerHost elementId={PLAYER_ELEMENT_ID} />
        <PlayerHost elementId={PLAYER_ELEMENT_ID_2} />
        <Outlet context={ctx} />
        <DataIOButtons
          onExport={handleExportData}
          onImport={handleImportData}
        />
        {!/^\/characters\/[^/]+$/.test(location.pathname) && !mashupPlaying && (
          <MiniPlayer
            tracks={tracks}
            activeTrack={activeTrack}
            characters={characters}
            player={player}
            onSelectTrack={(id) => setActiveTrackId(id)}
            onTogglePlay={handleTogglePlay}
            searchOpen={searchOpen}
            onCloseSearch={() => setSearchOpen(false)}
          />
        )}
        <SearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          tracks={tracks}
          comments={comments}
          characters={characters}
          onSelectTrack={handleSelectTrack}
          onPlayComment={handlePlayFromTime}
        />
        <MashupModeHUD
          draft={mashupDraft}
          tracks={tracks}
          onCancel={handleMashupToggle}
        />
        {/* MashupPlayer는 Layout의 두 player를 운영. activeSide에 맞춰 ctx.player 자동 swap. */}
        <MashupPlayer
          ref={mashupPlayerHandleRef}
          playing={mashupSession?.mashup ?? null}
          tracks={tracks}
          playerA={playerA}
          playerB={playerB}
          activeSide={activePlayerSide}
          onSwapSide={setActivePlayerSide}
          startAt={mashupSession?.startAt ?? null}
          onUpdate={(activeSide, currentTime) =>
            setMashupPlayState({ activeSide, currentTime })
          }
        />
      </main>
    </div>
  );
}

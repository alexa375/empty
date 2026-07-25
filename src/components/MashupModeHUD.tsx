import type { MashupDraft } from '../Layout';
import type { Track } from '../types';
import { formatTime } from '../lib/format';

type Props = {
  draft: MashupDraft;
  tracks: Track[];
  onCancel: () => void;
};

function trackName(tracks: Track[], id: string): string {
  return tracks.find((t) => t.id === id)?.title ?? '알 수 없는 트랙';
}

export default function MashupModeHUD({ draft, tracks, onCancel }: Props) {
  if (draft.phase === 'off') return null;

  let message: string;
  switch (draft.phase) {
    case 'awaiting-in':
      message = 'Mashup 모드 — I로 시작 마크';
      break;
    case 'awaiting-out':
      message = `왼쪽 후보 · ${trackName(tracks, draft.trackId)} · ${formatTime(draft.startSec)} — O로 끝 마크`;
      break;
    case 'left-committed':
      message = `왼쪽 저장됨 · ${trackName(tracks, draft.left.trackId)} ${formatTime(draft.left.startSec)}–${formatTime(draft.left.endSec)} · 다른 트랙에서 I로 시작`;
      break;
    case 'left-committed-awaiting-out':
      message = `오른쪽 후보 · ${trackName(tracks, draft.trackId)} · ${formatTime(draft.startSec)} — O로 완료`;
      break;
  }

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] pointer-events-auto">
      <div className="flex items-center gap-3 px-4 py-2 rounded-full bg-purple-600/95 text-white shadow-lg backdrop-blur border border-purple-400/30 text-sm">
        <span className="inline-flex w-2 h-2 rounded-full bg-white animate-pulse" />
        <span className="font-medium">{message}</span>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Mashup 모드 종료"
          title="Mashup 모드 종료 (M)"
          className="ml-1 w-6 h-6 flex items-center justify-center rounded-full hover:bg-white/20 transition-colors"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>
  );
}

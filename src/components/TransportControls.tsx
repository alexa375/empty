import { formatTime } from '../lib/format';

type Props = {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  disabled?: boolean;
  onTogglePlay: () => void;
};

export default function TransportControls({
  isPlaying,
  currentTime,
  duration,
  disabled,
  onTogglePlay,
}: Props) {
  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={onTogglePlay}
        disabled={disabled}
        className="w-10 h-10 flex items-center justify-center rounded-full bg-neutral-600 text-white hover:bg-neutral-500 disabled:bg-neutral-300 dark:disabled:bg-neutral-800 disabled:cursor-not-allowed transition-colors"
        aria-label={isPlaying ? '일시정지' : '재생'}
      >
        {isPlaying ? (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
            <rect x="2" y="1" width="3.5" height="12" rx="0.5" />
            <rect x="8.5" y="1" width="3.5" height="12" rx="0.5" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
            <path d="M2.5 1.5 L12 7 L2.5 12.5 Z" />
          </svg>
        )}
      </button>

      <div className="text-sm text-neutral-600 dark:text-neutral-400 tabular-nums">
        <span className="text-neutral-900 dark:text-neutral-100">{formatTime(currentTime)}</span>
        <span className="mx-1 text-neutral-400 dark:text-neutral-600">/</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  );
}

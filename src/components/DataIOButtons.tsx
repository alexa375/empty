import { useRef } from 'react';
import { useLocation } from 'react-router-dom';

type Props = {
  onExport: () => void;
  onImport: (file: File) => void;
};

export default function DataIOButtons({ onExport, onImport }: Props) {
  const location = useLocation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (location.pathname !== '/') return null;

  return (
    <div className="absolute top-4 right-4 z-30 flex items-center gap-1">
      <button
        type="button"
        onClick={onExport}
        title="내보내기"
        aria-label="내보내기"
        className="w-8 h-8 flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors"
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
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        title="가져오기"
        aria-label="가져오기"
        className="w-8 h-8 flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors"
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
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImport(file);
          e.target.value = '';
        }}
        className="hidden"
      />
    </div>
  );
}

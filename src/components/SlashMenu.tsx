import { useEffect, useRef } from 'react';

export type SlashMenuItem = {
  id: string;
  label: string;
  hint?: string;
  isCreate?: boolean;
};

type Props = {
  items: SlashMenuItem[];
  selectedIndex: number;
  emptyText?: string;
  onSelect: (item: SlashMenuItem) => void;
  onMouseEnterIndex?: (index: number) => void;
};

export default function SlashMenu({
  items,
  selectedIndex,
  emptyText,
  onSelect,
  onMouseEnterIndex,
}: Props) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = listRef.current?.children[selectedIndex] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  return (
    <div className="absolute z-40 left-0 top-full mt-1 w-72 max-h-60 overflow-y-auto bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg shadow-lg dark:shadow-black/40 py-1">
      {items.length === 0 ? (
        <div className="px-3 py-2 text-xs text-neutral-400 dark:text-neutral-500">
          {emptyText ?? '결과 없음'}
        </div>
      ) : (
        <div ref={listRef}>
          {items.map((item, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={item.id}
                type="button"
                onMouseDown={(e) => {
                  // prevent textarea blur
                  e.preventDefault();
                  onSelect(item);
                }}
                onMouseEnter={() => onMouseEnterIndex?.(idx)}
                className={`w-full text-left px-3 py-1.5 flex items-center gap-2 text-xs ${
                  isSelected
                    ? 'bg-neutral-100 dark:bg-neutral-800'
                    : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
                } ${item.isCreate ? 'text-accent' : 'text-neutral-800 dark:text-neutral-200'}`}
              >
                {item.isCreate ? (
                  <span className="w-4 h-4 flex items-center justify-center text-accent">+</span>
                ) : null}
                <span className="flex-1 truncate">{item.label}</span>
                {item.hint && (
                  <span className="text-[10px] text-neutral-400 dark:text-neutral-500 shrink-0">
                    {item.hint}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

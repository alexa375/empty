type Props = {
  label: string;
  skillName?: string;
  color?: string;
  onClick?: () => void;
  onRemove?: () => void;
  size?: 'sm' | 'md';
};

export default function TagChip({
  label,
  skillName,
  color,
  onClick,
  onRemove,
  size = 'sm',
}: Props) {
  const dotColor = color ?? '#737373';
  const padding = size === 'sm' ? 'px-1.5 py-0.5' : 'px-2 py-1';
  const fontSize = size === 'sm' ? 'text-[10px]' : 'text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full ${padding} ${fontSize} bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 max-w-[200px] ${
        onClick
          ? 'cursor-pointer hover:bg-neutral-200 dark:hover:bg-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 transition-colors'
          : ''
      }`}
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
      role={onClick ? 'button' : undefined}
      title={skillName ? `${skillName}/${label}` : label}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: dotColor }}
      />
      {skillName && (
        <span className="text-neutral-900 dark:text-white shrink-0">
          {skillName}/
        </span>
      )}
      <span className="truncate">{label}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="text-neutral-400 dark:text-neutral-500 hover:text-red-500 ml-0.5"
          aria-label="태그 제거"
        >
          ×
        </button>
      )}
    </span>
  );
}

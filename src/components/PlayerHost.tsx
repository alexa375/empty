type Props = {
  elementId: string;
};

export default function PlayerHost({ elementId }: Props) {
  return (
    <div
      aria-hidden
      style={{
        position: 'absolute',
        width: 0,
        height: 0,
        overflow: 'hidden',
        opacity: 0,
        pointerEvents: 'none',
      }}
    >
      <div id={elementId} />
    </div>
  );
}

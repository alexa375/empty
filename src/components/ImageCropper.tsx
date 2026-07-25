import { useEffect, useMemo, useRef, useState } from 'react';
import type { ImageCrop } from '../types';
import { cropAspectRatio, cropToBackground, normalizeCrop } from '../lib/crop';

const MAX_CONTAINER_W = 420;
const MAX_CONTAINER_H = 320;
const MIN_CROP_PCT = 10; // crop side must be at least 10% of corresponding dimension
// When the crop's pixel aspect comes within this fraction of 1:1 during a
// resize, snap exactly to a square so the thumbnail preview has no letterbox.
const SNAP_THRESHOLD = 0.05;

type Handle = 'tl' | 'tr' | 'bl' | 'br';

type Drag =
  | { type: 'move'; startX: number; startY: number; cropAtStart: ImageCrop }
  | {
      type: 'resize';
      handle: Handle;
      startX: number;
      startY: number;
      cropAtStart: ImageCrop;
    };

type Props = {
  open: boolean;
  initialUrl?: string;
  initialCrop?: ImageCrop;
  title?: string;
  onCancel: () => void;
  onApply: (url: string, crop: ImageCrop) => void;
  onRemove?: () => void;
};

const DEFAULT_CROP: ImageCrop = {
  x: 0,
  y: 0,
  width: 100,
  height: 100,
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/** Compute display dimensions to fit-contain natural inside max box. */
function fitContain(
  natural: { w: number; h: number },
  max: { w: number; h: number },
): { w: number; h: number } {
  const scale = Math.min(max.w / natural.w, max.h / natural.h, 1);
  return { w: natural.w * scale, h: natural.h * scale };
}

export default function ImageCropper({
  open,
  initialUrl,
  initialCrop,
  title,
  onCancel,
  onApply,
  onRemove,
}: Props) {
  const [url, setUrl] = useState(initialUrl ?? '');
  const [committedUrl, setCommittedUrl] = useState(initialUrl ?? '');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [error, setError] = useState(false);
  const [crop, setCrop] = useState<ImageCrop>(
    () => normalizeCrop(initialCrop) ?? DEFAULT_CROP,
  );
  const dragRef = useRef<Drag | null>(null);
  const imageBoxRef = useRef<HTMLDivElement | null>(null);
  const urlInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      const u = initialUrl ?? '';
      setUrl(u);
      setCommittedUrl(u);
      setNaturalSize(null);
      setError(false);
      setCrop(normalizeCrop(initialCrop) ?? DEFAULT_CROP);
      window.setTimeout(() => urlInputRef.current?.focus(), 0);
    }
  }, [open, initialUrl, initialCrop]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  const display = useMemo(() => {
    if (!naturalSize) return null;
    return fitContain(naturalSize, { w: MAX_CONTAINER_W, h: MAX_CONTAINER_H });
  }, [naturalSize]);

  if (!open) return null;

  const hasImage = committedUrl.length > 0 && naturalSize !== null && !error;

  function handleLoadUrl() {
    const trimmed = url.trim();
    if (!trimmed) return;
    setError(false);
    setNaturalSize(null);
    setCommittedUrl(trimmed);
    setCrop(DEFAULT_CROP);
  }

  function handleImgLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const img = e.currentTarget;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    setNaturalSize({ w, h });
    setError(false);
    setCrop((prev) => ({ ...prev, naturalWidth: w, naturalHeight: h }));
  }

  function handleImgError() {
    setError(true);
    setNaturalSize(null);
  }

  function pxDeltaToPct(dx: number, dy: number) {
    if (!display) return { dx: 0, dy: 0 };
    return {
      dx: (dx / display.w) * 100,
      dy: (dy / display.h) * 100,
    };
  }

  function handlePointerDown(
    e: React.PointerEvent<HTMLDivElement>,
    drag: Drag,
  ) {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = drag;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const dxPx = e.clientX - drag.startX;
    const dyPx = e.clientY - drag.startY;
    const { dx, dy } = pxDeltaToPct(dxPx, dyPx);
    const c = drag.cropAtStart;

    if (drag.type === 'move') {
      setCrop({
        ...c,
        x: clamp(c.x + dx, 0, 100 - c.width),
        y: clamp(c.y + dy, 0, 100 - c.height),
        naturalWidth: naturalSize?.w,
        naturalHeight: naturalSize?.h,
      });
      return;
    }

    // resize: keep crop square in IMAGE PIXELS, which means width% / height% are independent
    // but enforced to represent same pixel size. Since display is uniformly scaled, we can
    // use the smaller delta and recompute both dims.
    let newX = c.x;
    let newY = c.y;
    let newW = c.width;
    let newH = c.height;

    switch (drag.handle) {
      case 'br':
        newW = c.width + dx;
        newH = c.height + dy;
        break;
      case 'bl':
        newW = c.width - dx;
        newH = c.height + dy;
        newX = c.x + dx;
        break;
      case 'tr':
        newW = c.width + dx;
        newH = c.height - dy;
        newY = c.y + dy;
        break;
      case 'tl':
        newW = c.width - dx;
        newH = c.height - dy;
        newX = c.x + dx;
        newY = c.y + dy;
        break;
    }

    // Free rectangle: allow independent width/height resize.
    // Clamp to image bounds and minimum size.
    if (newX < 0) {
      newW += newX;
      newX = 0;
    }
    if (newY < 0) {
      newH += newY;
      newY = 0;
    }
    if (newX + newW > 100) newW = 100 - newX;
    if (newY + newH > 100) newH = 100 - newY;

    if (newW < MIN_CROP_PCT || newH < MIN_CROP_PCT) return;

    // Magnetic snap to a perfectly square (1:1 in pixels) crop. When the
    // user gets within SNAP_THRESHOLD of a square, force the dimensions to
    // be exactly equal in pixel space so the thumbnail has no letterbox.
    if (naturalSize) {
      const wPx = (newW / 100) * naturalSize.w;
      const hPx = (newH / 100) * naturalSize.h;
      const maxPx = Math.max(wPx, hPx);
      if (maxPx > 0 && Math.abs(wPx - hPx) / maxPx < SNAP_THRESHOLD) {
        const side = (wPx + hPx) / 2;
        const snapWPct = (side / naturalSize.w) * 100;
        const snapHPct = (side / naturalSize.h) * 100;
        // Anchor the opposite corner so the side that's NOT being dragged
        // stays put.
        if (drag.handle === 'bl' || drag.handle === 'tl') {
          newX = c.x + c.width - snapWPct;
        }
        if (drag.handle === 'tr' || drag.handle === 'tl') {
          newY = c.y + c.height - snapHPct;
        }
        newW = snapWPct;
        newH = snapHPct;
        // Re-clamp after snap
        if (newX < 0) {
          newW += newX;
          newX = 0;
        }
        if (newY < 0) {
          newH += newY;
          newY = 0;
        }
        if (newX + newW > 100) newW = 100 - newX;
        if (newY + newH > 100) newH = 100 - newY;
      }
    }

    setCrop({
      x: newX,
      y: newY,
      width: newW,
      height: newH,
      naturalWidth: naturalSize?.w,
      naturalHeight: naturalSize?.h,
    });
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
  }

  function handleApply() {
    if (!hasImage || !naturalSize) return;
    onApply(committedUrl, {
      ...crop,
      naturalWidth: naturalSize.w,
      naturalHeight: naturalSize.h,
    });
  }

  // Crop rect in display pixels
  const rect =
    display && naturalSize
      ? {
          left: (crop.x / 100) * display.w,
          top: (crop.y / 100) * display.h,
          width: (crop.width / 100) * display.w,
          height: (crop.height / 100) * display.h,
        }
      : null;

  // True when the crop is exactly square in image pixels (the thumbnail
  // preview will be borderless / no letterbox in this case).
  const isSquare = !!naturalSize && (() => {
    const wPx = (crop.width / 100) * naturalSize.w;
    const hPx = (crop.height / 100) * naturalSize.h;
    return Math.abs(wPx - hPx) < 0.5;
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/70 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-[480px] bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {title ?? '이미지 변경'}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="닫기"
            className="w-7 h-7 flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            ×
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label className="text-xs text-neutral-600 dark:text-neutral-400">
              이미지 URL
            </label>
            <div className="flex gap-2">
              <input
                ref={urlInputRef}
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleLoadUrl();
                  }
                }}
                placeholder="https://example.com/image.jpg"
                className="flex-1 min-w-0 px-3 py-1.5 text-sm border border-neutral-300 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500 dark:focus:border-neutral-400"
              />
              <button
                type="button"
                onClick={handleLoadUrl}
                disabled={!url.trim() || url.trim() === committedUrl}
                className="shrink-0 px-3 py-1.5 text-sm bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-md disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                불러오기
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div
              className="relative bg-neutral-100 dark:bg-neutral-800 rounded-md overflow-hidden flex items-center justify-center"
              style={{
                width: `${MAX_CONTAINER_W}px`,
                height: `${MAX_CONTAINER_H}px`,
              }}
            >
              {!committedUrl && (
                <div className="text-xs text-neutral-400 dark:text-neutral-500 px-3 text-center">
                  URL을 입력하고 불러오기를 눌러주세요
                </div>
              )}
              {committedUrl && error && (
                <div className="text-xs text-red-500 dark:text-red-400 px-3 text-center">
                  이미지를 불러올 수 없습니다.
                  <br />
                  URL을 확인해주세요.
                </div>
              )}
              {committedUrl && !error && !naturalSize && (
                <div className="text-xs text-neutral-400 dark:text-neutral-500">
                  불러오는 중…
                </div>
              )}

              {/* Hidden img to detect load + measure natural size. Always rendered when URL set
                  so the events fire regardless of display state. */}
              {committedUrl && (
                <img
                  src={committedUrl}
                  alt=""
                  onLoad={handleImgLoad}
                  onError={handleImgError}
                  style={{ display: 'none' }}
                />
              )}

              {hasImage && display && rect && (
                <div
                  ref={imageBoxRef}
                  className="relative"
                  style={{ width: `${display.w}px`, height: `${display.h}px` }}
                >
                  <img
                    src={committedUrl}
                    alt=""
                    draggable={false}
                    className="absolute inset-0 w-full h-full select-none pointer-events-none"
                  />

                  {/* Dim overlays around the crop rect (4 rectangles) */}
                  <div
                    className="absolute bg-black/55 pointer-events-none"
                    style={{
                      left: 0,
                      top: 0,
                      right: 0,
                      height: `${rect.top}px`,
                    }}
                  />
                  <div
                    className="absolute bg-black/55 pointer-events-none"
                    style={{
                      left: 0,
                      top: `${rect.top + rect.height}px`,
                      right: 0,
                      bottom: 0,
                    }}
                  />
                  <div
                    className="absolute bg-black/55 pointer-events-none"
                    style={{
                      left: 0,
                      top: `${rect.top}px`,
                      width: `${rect.left}px`,
                      height: `${rect.height}px`,
                    }}
                  />
                  <div
                    className="absolute bg-black/55 pointer-events-none"
                    style={{
                      left: `${rect.left + rect.width}px`,
                      top: `${rect.top}px`,
                      right: 0,
                      height: `${rect.height}px`,
                    }}
                  />

                  {/* Crop rect with handles */}
                  <div
                    onPointerDown={(e) =>
                      handlePointerDown(e, {
                        type: 'move',
                        startX: e.clientX,
                        startY: e.clientY,
                        cropAtStart: crop,
                      })
                    }
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className="absolute touch-none cursor-move"
                    style={{
                      left: `${rect.left}px`,
                      top: `${rect.top}px`,
                      width: `${rect.width}px`,
                      height: `${rect.height}px`,
                    }}
                  >

                    {(['tl', 'tr', 'bl', 'br'] as Handle[]).map((h) => {
                      const cursor =
                        h === 'tl' || h === 'br' ? 'nwse-resize' : 'nesw-resize';
                      const handleSize = 18;
                      // Anchor each handle INSIDE the crop rect's corner so
                      // the bracket renders within the image bounds even when
                      // the crop is flush against the top or bottom edge.
                      const pos: React.CSSProperties = {
                        position: 'absolute',
                        width: handleSize,
                        height: handleSize,
                        cursor,
                      };
                      if (h.startsWith('t')) pos.top = 0;
                      else pos.bottom = 0;
                      if (h.endsWith('l')) pos.left = 0;
                      else pos.right = 0;
                      // ㄱ as drawn (top-horizontal + right-vertical, vertex
                      // at top-right) frames the TR corner. Rotating by 90°
                      // each step CW maps it onto the remaining corners.
                      const rotationMap: Record<Handle, number> = {
                        tr: 0,
                        br: 90,
                        bl: 180,
                        tl: 270,
                      };
                      const rotation = rotationMap[h];
                      return (
                        <div
                          key={h}
                          onPointerDown={(e) =>
                            handlePointerDown(e, {
                              type: 'resize',
                              handle: h,
                              startX: e.clientX,
                              startY: e.clientY,
                              cropAtStart: crop,
                            })
                          }
                          onPointerMove={handlePointerMove}
                          onPointerUp={handlePointerUp}
                          onPointerCancel={handlePointerUp}
                          className={`touch-none transition-transform duration-150 ${
                            isSquare ? 'scale-110' : ''
                          }`}
                          style={pos}
                        >
                          <svg
                            width="100%"
                            height="100%"
                            viewBox="0 0 12 12"
                            style={{
                              transform: `rotate(${rotation}deg)`,
                              filter:
                                'drop-shadow(0 0 1px rgb(0 0 0 / 0.6))',
                            }}
                          >
                            <path
                              d="M2 2 L10 2 L10 10"
                              stroke={isSquare ? '#facc15' : '#ffffff'}
                              strokeWidth="2.5"
                              fill="none"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {hasImage && (
              <div className="flex items-center gap-3 w-full">
                <div className="text-[11px] text-neutral-400 dark:text-neutral-500 flex-1">
                  사각형을 드래그해서 이동, 모서리를 끌어 크기 조절
                </div>
                {/* Mini preview matches final box: 1:1 outer with the crop
                    letterboxed at its true aspect inside. */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    미리보기
                  </span>
                  <div
                    className="rounded border border-neutral-300 dark:border-neutral-500 bg-neutral-100 dark:bg-neutral-800 overflow-hidden flex items-center justify-center"
                    style={{ width: '56px', height: '56px' }}
                  >
                    {(() => {
                      const a = cropAspectRatio({
                        ...crop,
                        naturalWidth: naturalSize?.w,
                        naturalHeight: naturalSize?.h,
                      });
                      const inner: React.CSSProperties =
                        a >= 1
                          ? { width: '100%', height: `${100 / a}%` }
                          : { width: `${a * 100}%`, height: '100%' };
                      return (
                        <div
                          style={{
                            ...inner,
                            backgroundImage: `url(${committedUrl})`,
                            backgroundRepeat: 'no-repeat',
                            ...cropToBackground(crop),
                          }}
                        />
                      );
                    })()}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                className="text-xs text-neutral-500 dark:text-neutral-400 hover:text-red-500"
              >
                이미지 제거
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 text-sm text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={!hasImage}
              className="px-3 py-1.5 text-sm bg-accent text-white rounded-md hover:bg-accent-hover disabled:bg-neutral-300 dark:disabled:bg-neutral-700 disabled:cursor-not-allowed transition-colors"
            >
              적용
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

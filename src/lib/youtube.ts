export type OEmbedInfo = {
  title: string | null;
  authorName: string | null;
};

export async function fetchOEmbedInfo(videoId: string): Promise<OEmbedInfo> {
  try {
    const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&format=json`;
    const res = await fetch(url);
    if (!res.ok) return { title: null, authorName: null };
    const data = (await res.json()) as {
      title?: unknown;
      author_name?: unknown;
    };
    const title =
      typeof data.title === 'string' && data.title.trim()
        ? data.title.trim()
        : null;
    const authorName =
      typeof data.author_name === 'string' && data.author_name.trim()
        ? data.author_name.trim()
        : null;
    return { title, authorName };
  } catch {
    return { title: null, authorName: null };
  }
}

// 기존 호환을 위한 thin wrapper
export async function fetchOEmbedTitle(videoId: string): Promise<string | null> {
  const info = await fetchOEmbedInfo(videoId);
  return info.title;
}

export function parseVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.slice(1);
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const v = url.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;

      const segs = url.pathname.split('/').filter(Boolean);
      const idx = segs.findIndex((s) => s === 'embed' || s === 'shorts' || s === 'v');
      if (idx >= 0 && segs[idx + 1] && /^[A-Za-z0-9_-]{11}$/.test(segs[idx + 1])) {
        return segs[idx + 1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

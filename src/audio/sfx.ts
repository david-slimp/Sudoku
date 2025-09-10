import { Howl } from 'howler';

type SfxName = 'place' | 'error' | 'toggle' | 'win';

interface SfxMap { [k: string]: Howl | null }

const files: Record<SfxName, string> = {
  place: './sfx/place.ogg',
  error: './sfx/error.ogg',
  toggle: './sfx/toggle.ogg',
  win: './sfx/win.ogg',
};

const sfx: SfxMap = {};

function safeHowl(src: string): Howl | null {
  try {
    return new Howl({ src: [src], preload: true, volume: 0.4 });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('SFX disabled or failed to load:', src, e);
    return null;
  }
}

for (const key of Object.keys(files) as SfxName[]) {
  sfx[key] = safeHowl(files[key]);
}

export function play(name: SfxName): void {
  const h = sfx[name];
  if (h) {
    try { h.play(); } catch { /* no-op */ }
  }
}

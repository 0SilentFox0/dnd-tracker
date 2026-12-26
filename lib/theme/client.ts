import {
    DEFAULT_PALETTE,
    LEGACY_PALETTES,
    LIGHT_PALETTES,
    PALETTE_IDS,
    paletteFor,
    UNTHEMED_PATH,
} from '@/lib/theme/palettes';
import type { PaletteId, PaletteSettings } from '@/types/platform/theme';

export const ACTIVE_PALETTE_KEY = 'dnd-palette-active';
export const paletteStorageKey = (userId: string) => `dnd-palette:${userId}`;

export function readCachedPalette(userId: string): PaletteId {
    try {
        return paletteFor(localStorage.getItem(paletteStorageKey(userId)));
    } catch {
        return DEFAULT_PALETTE;
    }
}

export function cachePalette(settings: PaletteSettings): void {
    try {
        localStorage.setItem(
            paletteStorageKey(settings.userId),
            settings.palette
        );
        localStorage.setItem(ACTIVE_PALETTE_KEY, JSON.stringify(settings));
    } catch {
        /* Browsers with disabled storage still support the account setting. */
    }
}

export function clearActivePalette(): void {
    try {
        localStorage.removeItem(ACTIVE_PALETTE_KEY);
    } catch {
        /* Storage is optional. */
    }
}

export function applyPalette(palette: PaletteId | null): void {
    const root = document.documentElement;

    if (palette === null) {
        root.removeAttribute('data-palette');
        root.classList.add('dark');

        return;
    }

    root.dataset.palette = palette;
    root.classList.toggle('dark', !LIGHT_PALETTES.includes(palette));
}

// Runs before paint; only validated identifiers enter the DOM. The root stays static.
// Data only, no `fn.toString()`: the CSP allows this script by its hash, and a minifier would change it.
export const PALETTE_BOOTSTRAP = `(()=>{try{if(${UNTHEMED_PATH}.test(location.pathname))return;const s=JSON.parse(localStorage.getItem(${JSON.stringify(ACTIVE_PALETTE_KEY)})||'null');if(!s||typeof s.userId!=='string')return;const m=${JSON.stringify(LEGACY_PALETTES)};const p=${JSON.stringify(PALETTE_IDS)}.includes(s.palette)?s.palette:Object.hasOwn(m,s.palette)?m[s.palette]:null;if(!p)return;const r=document.documentElement;r.dataset.palette=p;r.classList.toggle('dark',!${JSON.stringify(LIGHT_PALETTES)}.includes(p));}catch{}})();`;

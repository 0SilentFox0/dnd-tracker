import { SHARP_DELAY_MS } from '@/lib/utils/canvas/terrain/settlement/render/sharp';
import type { SheetView, TileSurface } from '@/lib/utils/canvas/terrain/settlement/render/tile-surface';

export interface CloseUp {
    follow(close: SheetView | null): void;
    dispose(): void;
}

/** The close picture is painted once the view has rested, and dropped as soon as it moves on. */
export function createCloseUp(sheet: TileSurface, onStart: () => void): CloseUp {
    let rest: { key: string; timer: ReturnType<typeof setTimeout> } | null = null;

    function stop(): void {
        if (rest) clearTimeout(rest.timer);

        rest = null;
    }

    return {
        follow(close) {
            if (sheet.key !== null && sheet.key !== close?.key) sheet.clear();

            const key = close && sheet.key === null ? close.key : null;

            if (rest && rest.key !== key) stop();

            if (!close || key === null || rest) return;

            const timer = setTimeout(() => {
                rest = null;
                sheet.start(close);
                onStart();
            }, SHARP_DELAY_MS);

            rest = { key, timer };
        },
        dispose: stop,
    };
}

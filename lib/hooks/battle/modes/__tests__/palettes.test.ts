import { describe, expect, it } from 'vitest';

import { type PaletteState, palettesToClose } from '../palettes';

const state = (open: Partial<PaletteState> = {}): PaletteState => ({
    mode: false,
    terrain: false,
    weather: false,
    light: false,
    motion: false,
    moveColor: false,
    background: false,
    fog: false,
    ...open,
});

describe('palettesToClose', () => {
    it('opening motion closes the others', () => {
        expect(
            palettesToClose(
                state({ weather: true }),
                state({ weather: true, motion: true })
            )
        ).toEqual(['weather']);
    });

    it('відкриття палітри режиму закриває погоду й місцевість', () => {
        expect(
            palettesToClose(
                state({ terrain: true, weather: true }),
                state({ mode: true, terrain: true, weather: true })
            ).sort()
        ).toEqual(['terrain', 'weather']);
    });

    it('відкриття місцевості чи погоди закриває палітру режиму', () => {
        expect(
            palettesToClose(
                state({ mode: true }),
                state({ mode: true, terrain: true })
            )
        ).toEqual(['mode']);
        expect(
            palettesToClose(
                state({ mode: true }),
                state({ mode: true, weather: true })
            )
        ).toEqual(['mode']);
    });

    it('закриття й відсутність змін нічого не закривають', () => {
        expect(palettesToClose(state({ mode: true }), state())).toEqual([]);
        expect(
            palettesToClose(state({ weather: true }), state({ weather: true }))
        ).toEqual([]);
    });

    it('ambient light is exclusive with the other palettes', () => {
        expect(
            palettesToClose(
                state({ weather: true }),
                state({ weather: true, light: true })
            )
        ).toEqual(['weather']);
        expect(
            palettesToClose(
                state({ light: true }),
                state({ light: true, terrain: true })
            )
        ).toEqual(['light']);
    });
});

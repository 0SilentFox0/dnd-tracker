import { describe, expect, it, vi } from 'vitest';

import { portraitRoom } from '../portrait-room';

type Screen = Parameters<typeof portraitRoom>[0];

const timerUnderWith = (placed: Record<string, object>) => {
    const portraitNeed = vi.fn(() => ({ w: 1, h: 1 }));

    const screen = {
        hud: {
            resolveHud: () => ({
                placed: { hero: { px: { x: 0, y: 0, w: 1, h: 1 } }, ...placed },
            }),
        },
        portraitNeed,
    } as unknown as Screen;

    const hero = { z: 'bl', w: 4, h: 4, s: { avatar: 150 } };

    portraitRoom(screen, { hero } as never, 'dm', { w: 1, h: 1 }).short('hero');

    expect(portraitNeed).toHaveBeenCalled();

    return (portraitNeed.mock.calls[0] as unknown[])[1];
};

describe('portraitRoom', () => {
    it('counts the timer copy like the timer itself', () => {
        for (const key of ['timer', 'timer~2'])
            expect(timerUnderWith({ [key]: {} })).toMatchObject({
                timerUnder: false,
            });

        expect(timerUnderWith({})).toMatchObject({ timerUnder: true });
    });
});

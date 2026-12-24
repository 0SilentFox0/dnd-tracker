import { describe, expect, it } from 'vitest';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { createBlurMemo, gaussBlur, isBlank, readChannel } from '@/lib/utils/terrain/world/blur';

describe('createBlurMemo', () => {
    it('matches a plain blur, reuses unchanged channels and sees edits', () => {
        const set = createMaskSet(24, 16, 3);

        const { mask, channel } = worldSlot('forest');

        set.data[mask][(5 * 24 + 7) * 4 + channel] = 255;

        const first = createBlurMemo(set)('forest', 2);

        expect(Array.from(first)).toEqual(Array.from(gaussBlur(readChannel(set, 'forest'), 24, 16, 2)));
        expect(createBlurMemo(set)('forest', 2)).toBe(first);

        set.data[mask][(9 * 24 + 3) * 4 + channel] = 200;

        const edited = createBlurMemo(set)('forest', 2);

        expect(edited).not.toBe(first);
        expect(Array.from(edited)).toEqual(Array.from(gaussBlur(readChannel(set, 'forest'), 24, 16, 2)));
        expect(Math.max(...createBlurMemo(set)('snow', 2))).toBe(0);
    });

    it('gives every unpainted channel the same empty field and keeps the blurs of the largest mask', () => {
        const set = createMaskSet(1024, 1024, 8);

        const painted = ['land', 'forest', 'mount', 'hills', 'snow', 'desert', 'swamp', 'jungle', 'badlands', 'ash', 'steppe', 'savanna', 'hell'] as const;

        painted.forEach((c, i) => {
            const { mask, channel } = worldSlot(c);

            set.data[mask][i * 4 + channel] = 255;
        });

        const first = createBlurMemo(set);

        const fields = painted.map((c) => first(c, 2));

        expect(isBlank(first('cave', 2))).toBe(true);
        expect(first('cave', 2)).toBe(first('crystal', 3));
        expect(first('cave', 2)).toHaveLength(1024 * 1024);

        const second = createBlurMemo(set);

        expect(painted.every((c, i) => second(c, 2) === fields[i])).toBe(true);
    });
});

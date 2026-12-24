import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { levelUpAvailable } from '@/lib/utils/characters/xp';
import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems';

const { dnd5e, homm, wfrp } = RULE_SYSTEM_REGISTRY;

describe('levelUpAvailable', () => {
    it.each([dnd5e, homm])(
        '$key respects the threshold and the campaign max level',
        ({ progression }) => {
            const ready = (level: number, experience: number, max: number) =>
                levelUpAvailable(progression, { level, experience }, max);

            expect(ready(1, 300, 20)).toBe(true);
            expect(ready(1, 299, 20)).toBe(false);
            expect(ready(5, 999999, 5)).toBe(false);
            expect(ready(20, 999999, 30)).toBe(false);
        }
    );

    it('wfrp has no XP track', () =>
        expect(wfrp.progression.xpFor).toBeUndefined());

    it('a system without an XP track never offers a level', () =>
        expect(
            levelUpAvailable(
                wfrp.progression,
                { level: 1, experience: 999999 },
                20
            )
        ).toBe(false));
});

import { describe, expect, it } from 'vitest';

import { mazeMap } from '../maze/__tests__/fixtures';

import { ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import {
    modeSees,
    modeSightedTargets,
    modeTargetHiddenText,
} from '@/lib/utils/battle/modes/engine';
import { LIGHT_TEXTS } from '@/lib/utils/battle/vision/texts';

const hero = placed('hero', { side: ParticipantSide.ALLY, at: { x: 0, y: 0 } });

const near = placed('near', { at: { x: 1, y: 0 } });

const far = placed('far', { at: { x: 4, y: 0 } });

const dark = testMap(12, 12, { ambientLight: 'darkness' });

const all = [hero, near, far];

describe('engine dispatchers without a map mode', () => {
    it('modeSees follows light on a dimmed map', () => {
        expect(modeSees(dark, hero, far, 5, all)).toBe(false);
        expect(modeSees(dark, hero, near, 5, all)).toBe(true);
        expect(modeSees(testMap(12), hero, far, 5, all)).toBe(true);
        expect(modeSees(null, hero, far, 5, all)).toBe(true);
    });

    it('modeTargetHiddenText names an unseen target and is null otherwise', () => {
        expect(modeTargetHiddenText(dark, hero, [far], 5, all)).toEqual(
            textRef(LIGHT_TEXTS.targetOutOfSight)
        );
        expect(modeTargetHiddenText(dark, hero, [near], 5, all)).toBeNull();
        expect(
            modeTargetHiddenText(testMap(12), hero, [far], 5, all)
        ).toBeNull();
    });

    it('modeTargetHiddenText does not block an unseen ally', () => {
        const ally = placed('ally', {
            side: ParticipantSide.ALLY,
            at: { x: 6, y: 0 },
        });

        const ps = [...all, ally];

        expect(modeTargetHiddenText(dark, hero, [ally], 5, ps)).toBeNull();
        expect(modeTargetHiddenText(dark, hero, [ally, far], 5, ps)).toEqual(
            textRef(LIGHT_TEXTS.targetOutOfSight)
        );
    });

    it('modeSightedTargets drops unseen hostile ids and keeps allies', () => {
        const ally = placed('ally', {
            side: ParticipantSide.ALLY,
            at: { x: 6, y: 0 },
        });

        const ps = [...all, ally];

        expect(
            modeSightedTargets(
                dark,
                ps,
                hero,
                ['near', 'far', 'ally', 'ghost'],
                5
            )
        ).toEqual(['near', 'ally', 'ghost']);
        expect(modeSightedTargets(testMap(12), ps, hero, ['far'], 5)).toEqual([
            'far',
        ]);
    });

    it('a maze map keeps its own hooks', () => {
        const maze = { ...mazeMap({}, 12), ambientLight: 'darkness' as const };

        const text = modeTargetHiddenText(maze, hero, [far], 5, all);

        expect(text).toEqual(textRef(LIGHT_TEXTS.targetOutOfSight));
    });
});

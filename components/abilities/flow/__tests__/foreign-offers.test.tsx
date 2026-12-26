// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const rules = vi.hoisted(() => ({ key: 'wfrp' }));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: { system: { key: rules.key } } }),
}));

import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { newEffect } from '@/lib/utils/abilities/editor';
import { LEAVE_MAP_FIELDS } from '@/lib/utils/abilities/registry/effects/movement/leave-map-fields';
import type { Trigger } from '@/lib/utils/abilities/schema';
import { newSpellOnlyEffect } from '@/lib/utils/spells/editor/spell-only';

afterEach(cleanup);

const action: Trigger = { event: 'action' };

const offerIn = (key: string) => {
    rules.key = key;

    return renderHook(() => useAbilityComposition('c1')).result.current;
};

const escape = (key: string) => {
    const offer = offerIn(key);

    const effect = newEffect('leaveMap', action);

    return LEAVE_MAP_FIELDS.filter((f) => f.name.startsWith('escape.')).filter(
        (f) => offer.offersField(f, effect)
    ).length;
};

describe('what a base without saves or slots is offered', () => {
    it('leaving the map has no way back by a save', () => {
        expect(escape('dnd5e')).toBe(2);
        expect(escape('wfrp')).toBe(0);
    });

    it('slot effects are not among the kinds', () => {
        for (const [key, offered] of [
            ['dnd5e', true],
            ['wfrp', false],
        ] as const) {
            const kinds = offerIn(key).kinds(action);

            expect(kinds.includes('restoreSpellSlot')).toBe(offered);
            expect(kinds.includes('drainSpellSlot')).toBe(offered);
        }
    });

    it('a new maneuver is one the base can play', () => {
        const fitted = (key: string) =>
            offerIn(key).fitted(newEffect('maneuver', action));

        expect(fitted('dnd5e')).toMatchObject({ maneuver: 'fireBurst' });
        expect(fitted('wfrp')).toMatchObject({ maneuver: 'dive' });
    });

    it('a new burst around the target asks for no save', () => {
        const burst = (key: string) =>
            newSpellOnlyEffect('burst', offerIn(key).offers);

        expect(burst('dnd5e')).toHaveProperty('trigger.save');
        expect(burst('wfrp')).not.toHaveProperty('trigger.save');
        expect(burst('wfrp')).toHaveProperty('trigger.effects');
    });
});

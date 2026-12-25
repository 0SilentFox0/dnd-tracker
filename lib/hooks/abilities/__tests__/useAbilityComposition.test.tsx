// @vitest-environment happy-dom

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const rules = vi.hoisted(() => ({
    system: undefined as { key: string; modules?: string[] } | undefined,
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({
        data: rules.system && { system: rules.system },
    }),
}));

import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';

const pick = (system?: { key: string; modules?: string[] }) => {
    rules.system = system;

    return renderHook(() => useAbilityComposition('c1')).result.current;
};

describe('useAbilityComposition', () => {
    it('bare dnd5e hides morale kinds, flags and variables', () => {
        const c = pick({ key: 'dnd5e' });

        expect(c.kinds({ event: 'roundStart' })).not.toContain('changeMorale');
        expect(c.flags).not.toContain('moraleChance');
        expect(c.variables).not.toContain('morale');
    });

    it('dnd5e + morale offers them', () => {
        const c = pick({ key: 'dnd5e', modules: ['morale'] });

        expect(c.kinds({ event: 'roundStart' })).toContain('changeMorale');
        expect(c.flags).toContain('moraleChance');
        expect(c.variables).toContain('morale');
    });

    it('without rules everything is offered', () => {
        expect(pick(undefined).kinds({ event: 'roundStart' })).toContain(
            'changeMorale'
        );
        expect([...pick(undefined).foreignLimits]).toEqual([]);
    });

    it('a base without temporary hit points offers no effect that gives them', () => {
        const kinds = (key: string) =>
            pick({ key }).kinds({ event: 'action' });

        expect(kinds('wfrp')).not.toContain('tempHp');
        expect(kinds('wfrp')).toContain('heal');
        expect(kinds('dnd5e')).toContain('tempHp');
        expect(kinds('d20')).toContain('tempHp');
        expect(pick({ key: 'wfrp' }).tempHp).toBe(false);
        expect(pick({ key: 'dnd5e' }).tempHp).toBe(true);
        expect(pick(undefined).tempHp).toBe(true);
    });

    it('names the limits the rules of the campaign do not know', () => {
        expect([...pick({ key: 'wfrp' }).foreignLimits].sort()).toEqual([
            'lair',
            'legendaryCost',
            'perRest',
        ]);
        expect([...pick({ key: 'd20' }).foreignLimits]).toEqual(['lair']);
        expect([...pick({ key: 'dnd5e' }).foreignLimits]).toEqual([]);
    });

    it('a base without saves offers nothing that rolls or changes one', () => {
        const wfrp = pick({ key: 'wfrp' });

        expect(wfrp.kinds({ event: 'action' })).not.toContain('repeatSave');
        expect(wfrp.flags).not.toContain('saveAdvantage');
        expect(wfrp.flags).toContain('advantage');
        expect(wfrp.stats).not.toContain('savingThrow');
        expect(wfrp.offers('save')).toBe(false);

        const field = { name: 'saveEnds', input: 'saveEnds' } as const;

        expect(wfrp.offersField(field, {})).toBe(false);
        expect(wfrp.offersField(field, { saveEnds: {} })).toBe(true);

        for (const c of [pick({ key: 'dnd5e' }), pick(undefined)]) {
            expect(c.kinds({ event: 'action' })).toContain('repeatSave');
            expect(c.flags).toContain('saveAdvantage');
            expect(c.stats).toContain('savingThrow');
            expect(c.offers('save')).toBe(true);
            expect(c.offersField(field, {})).toBe(true);
        }
    });
});

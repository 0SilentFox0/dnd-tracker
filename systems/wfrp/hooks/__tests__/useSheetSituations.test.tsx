// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { makeParticipant, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { useSheetSituations } from '@/systems/wfrp/hooks/useSheetSituations';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpSheetBlock } from '@/systems/wfrp/rules/characteristics/sheet-block';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const profile = vi.hoisted(() => ({ systemSlot: undefined as unknown }));

vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({ campaignId: 'c', sheet: profile }),
}));

const setSlot = (...effects: object[]) => {
    const p = makeParticipant({ id: 'h' });

    profile.systemSlot = wfrpSheetBlock({
        characteristics: DEFAULT_CHARACTERISTICS,
        resources: {},
        rules: WFRP_RULES,
        participant: {
            ...p,
            battleData: {
                ...p.battleData,
                resolvedAbilities: effects.map((e, i) =>
                    resolved({
                        id: `a${i}`,
                        name: 'Alms Charm',
                        trigger: { event: 'passive' },
                        effects: [e],
                    } as never)
                ),
            },
        },
    });
};

const alms = {
    kind: 'wfrpTestMod',
    test: 'charm',
    advantage: 'advantage',
    when: 'begging',
};

const hook = (skill: string, extra = {}, setExtra = vi.fn()) =>
    renderHook(() =>
        useSheetSituations({
            request: { label: 'x', subject: { kind: 'test', skill } as never },
            extra,
            setExtra,
        })
    ).result.current;

describe('useSheetSituations', () => {
    it('lists the entries of the rolled test only', () => {
        setSlot(alms);

        expect(hook('charm')?.entries).toEqual([
            { test: 'charm', when: 'begging', source: 'Alms Charm' },
        ]);
    });

    it('is null when no entry applies', () => {
        setSlot(alms);

        expect(hook('cool')).toBeNull();
        setSlot();
        expect(hook('charm')).toBeNull();
    });

    it('toggling writes and clears extra.situations, keeping the rest', () => {
        setSlot(alms);

        const setExtra = vi.fn();

        const on = hook('charm', { fortune: 'reroll' }, setExtra);

        on?.toggle('begging', true);
        expect(setExtra).toHaveBeenLastCalledWith({
            fortune: 'reroll',
            situations: ['begging'],
        });

        const off = hook(
            'charm',
            { fortune: 'reroll', situations: ['begging'] },
            setExtra
        );

        expect(off?.isOn('begging')).toBe(true);
        off?.toggle('begging', false);
        expect(setExtra).toHaveBeenLastCalledWith({ fortune: 'reroll' });
    });
});

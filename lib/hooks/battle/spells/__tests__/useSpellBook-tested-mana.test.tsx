// @vitest-environment happy-dom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSourceType } from '@/lib/constants/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { castBlocked } from '@/lib/hooks/battle/spells/spellBookView';
import { useSpellBook } from '@/lib/hooks/battle/spells/useSpellBook';
import { withMagicLayer } from '@/lib/utils/battle/spell/pay/build';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BookSpell } from '@/types/content/spells';

const spellOf = (id: string, cn: number) =>
    ({
        id,
        name: id,
        level: 1,
        cost: 'action',
        dice: 0,
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        casting: { magic: { kind: 'arcane', cn } },
    }) as unknown as BookSpell;

const dart = spellOf('dart', 4);

const free = spellOf('free', 0);

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({ data: [] }),
    useSpellsByIds: () => ({ data: [dart, free] }),
    usePrefetchSpellsByIds: () => undefined,
}));

function book(layers: Partial<MagicLayersRules>, left: number, spell = dart) {
    const { wrapper, me, value } = fakeScene({
        system: 'wfrp',
        knownSpells: ['dart', 'free'],
    });

    const rules = {
        ...WFRP_RULES,
        magicLayers: {
            ...MAGIC_LAYERS_DEFAULTS,
            ...layers,
            mana: { ...MAGIC_LAYERS_DEFAULTS.mana, max: { formula: '10' } },
        },
    } as typeof WFRP_RULES;

    value.battle.rules = rules;

    const hero = {
        ...me,
        basicInfo: {
            ...me.basicInfo,
            sourceType: ParticipantSourceType.CHARACTER,
        },
    };

    const marked = withMagicLayer(hero, {
        rules,
        stored: {},
        levels: { dart: 1, free: 1 },
        weights: { dart: 4, free: 0 },
    });

    const caster = {
        ...marked,
        battleData: {
            ...marked.battleData,
            abilityUsage: {
                [MANA_KEY]: { battle: 10 - left, round: 0, turn: 0 },
            },
        },
    };

    const { result } = renderHook(() => useSpellBook(caster), { wrapper });

    act(() => {
        result.current.actions.open();
        result.current.actions.pick(spell);
    });

    return result;
}

const MANA = { payment: 'mana' } as const;

const HEALTH = { payment: 'mana', shortfall: 'health' } as const;

describe('spell book of a base with a casting test, on mana', () => {
    it('refuses with the reason before the test when mana is short', () => {
        const { view } = book(MANA, 2).current;

        expect(view.payBlock(dart)).toMatchObject({
            params: { need: 4, have: 2 },
        });
        expect(castBlocked(view, dart)).toBe(true);
    });

    it('lets a spell the mana covers and a free one through', () => {
        const paid = book(MANA, 4).current.view;

        expect(paid.payBlock(dart)).toBeUndefined();
        expect(castBlocked(paid, dart)).toBe(false);
        expect(castBlocked(book(MANA, 0, free).current.view, free)).toBe(false);
    });

    it('offers health on a shortfall, and only the player picks it', () => {
        const result = book(HEALTH, 2);

        expect(result.current.view.slot.options).toMatchObject([
            { key: 'hp:1', explicit: true },
        ]);
        expect(castBlocked(result.current.view, dart)).toBe(true);

        act(() => result.current.actions.setSlot('hp:1'));

        expect(result.current.view.healthChosen).toBe(true);
        expect(castBlocked(result.current.view, dart)).toBe(false);
    });

    it('asks nothing without the campaign payment', () => {
        const { view } = book({}, 0).current;

        expect(view.slot.options).toEqual([]);
        expect(castBlocked(view, dart)).toBe(false);
    });
});

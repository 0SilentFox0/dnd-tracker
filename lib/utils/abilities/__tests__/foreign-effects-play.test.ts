import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Effect } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const play = (key: string, effect: Effect) => {
    const ability = resolved({
        trigger: { event: 'action' },
        effects: [effect],
    });

    const base = makeParticipant({ id: 'mage', abilities: [ability] });

    const mage = {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: { '1': { max: 3, current: 1 } },
        },
    };

    const r = runAbilities(
        [mage],
        {
            type: 'action',
            actorId: 'mage',
            abilityKey: ability.key,
            targetIds: ['mage'],
        },
        { rules: { ...DEFAULT_RULES, system: { key } }, round: 1, rng: () => 0 }
    );

    return {
        slot: r.participants[0].spellcasting.spellSlots['1'].current,
        log: JSON.stringify(r.messages),
    };
};

describe.each([
    [{ kind: 'restoreSpellSlot', count: 1, target: 'self' }, 2],
    [{ kind: 'drainSpellSlot', count: 1, target: 'eventTarget' }, 0],
] as const)('a stored %o', (effect, after) => {
    it('changes a slot where there are slots', () => {
        expect(play('dnd5e', effect as Effect).slot).toBe(after);
    });

    it('changes nothing and says why where there are none', () => {
        const r = play('wfrp', effect as Effect);

        expect(r.slot).toBe(1);
        expect(r.log).toContain('abilityText.log.noSlots');
    });
});

import { describe, expect, it } from 'vitest';

import { textOf } from '@/lib/i18n/test/text';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { offTurnActionsOf } from '@/lib/utils/battle/actions/access';
import type { BattleParticipant } from '@/types/battle';

const wing = resolved({
    id: 'wing',
    name: 'Wing attack',
    trigger: { event: 'action' },
    limits: { legendaryCost: 2 },
    effects: [{ kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 }],
});

const dragon = (): BattleParticipant => {
    const p = makeParticipant({ id: 'd', abilities: [wing] });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            legendary: { actions: 3, actionsLeft: 3, resistLeft: 0 },
        },
    };
};

const other = makeParticipant({ id: 'o' });

describe('offTurnActionsOf', () => {
    it.each(['d20', 'dnd5e', 'homm'])('%s: the legendary pool', (key) => {
        const rules = offTurnActionsOf({ system: { key } });

        expect(rules.abilities(dragon()).map((a) => a.id)).toEqual(['wing']);
        expect(rules.blocker(dragon(), other, wing)).toBeNull();
        expect(textOf(rules.badge(dragon())!)).toContain('3/3');
        expect(
            rules.spend(dragon(), wing).battleData.legendary?.actionsLeft
        ).toBe(1);
        expect(rules.spend(dragon()).battleData.legendary?.actionsLeft).toBe(2);
    });

    it('a base without the hook has no such actions, whatever the row carries', () => {
        const rules = offTurnActionsOf({ system: { key: 'wfrp' } });

        const p = dragon();

        expect(rules.abilities(p)).toEqual([]);
        expect(rules.blocker(p, other)).not.toBeNull();
        expect(rules.badge(p)).toBeNull();
        expect(rules.spend(p, wing)).toBe(p);
    });
});

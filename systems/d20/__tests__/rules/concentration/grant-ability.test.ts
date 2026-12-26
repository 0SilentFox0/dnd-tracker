import { describe, expect, it } from 'vitest';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    grantedAbilitiesOf,
    resolvedAbilitiesOf,
} from '@/lib/utils/abilities/engine/core/participants';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { dropConcentration } from '@/systems/d20/rules/concentration/sustain';
import type { BattleParticipant } from '@/types/battle';

const rules = {
    ...DEFAULT_RULES,
    concentration: { enabled: true, dcCap: null },
};

const spell: CastableSpell = {
    id: 'sp',
    name: 'Ward',
    level: 1,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'action',
        targeting: { kind: 'ally' },
        resolution: { kind: 'auto' },
        concentration: true,
        effects: [
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: { rounds: 10 },
                ability: {
                    id: 'g',
                    name: 'Granted',
                    trigger: { event: 'turnEnd' },
                    effects: [
                        {
                            kind: 'changeScale',
                            scale: 'courage',
                            op: 'add',
                            amount: 1,
                        },
                    ],
                },
            },
        ],
        raceModifiers: [],
    },
};

describe('grantAbility and concentration', () => {
    it('dropping concentration removes the granted ability', () => {
        const base = makeParticipant({ id: 'c' });

        const caster: BattleParticipant = {
            ...base,
            spellcasting: {
                ...base.spellcasting,
                spellSlots: { '1': { max: 3, current: 3 } },
            },
        };

        const ps = [caster, makeParticipant({ id: 't' })];

        const cast = castSpell({
            caster,
            spell,
            targetIds: ['t'],
            allParticipants: ps,
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: seq(0.5),
            rules,
        }).allParticipantsUpdated as BattleParticipant[];

        const target = cast.find((p) => p.basicInfo.id === 't');

        expect(grantedAbilitiesOf(target as BattleParticipant)).toHaveLength(1);

        const dropped = dropConcentration(
            cast,
            'c',
            textRef('battleLog.concentration.reasons.newSpell')
        );

        const after = dropped.participants.find((p) => p.basicInfo.id === 't');

        expect(resolvedAbilitiesOf(after as BattleParticipant)).toEqual([]);
    });
});

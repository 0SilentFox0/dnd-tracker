import { describe, expect, it } from 'vitest';

import { momentumMutation } from '../battle/momentum-mutation';
import { movementMutation } from '../battle/movement-mutation';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import {
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { psychologyState } from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';

const rules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const talent = (name: 'strongLegs' | 'warLeader') =>
    resolved({
        id: name,
        trigger: { event: 'passive' },
        effects: [{ kind: 'wfrpTalent', talent: name }],
    } as never);

const heroWith = (
    abilities: ReturnType<typeof talent>[],
    over: Partial<{ ag: number; fel: number }> = {}
): BattleParticipant => {
    const base = participant('hero', { controlledBy: 'user-1' });

    return withWfrpState(
        {
            ...base,
            abilities: {
                ...base.abilities,
                system: slotOf({
                    ...DEFAULT_CHARACTERISTICS,
                    base: { ...DEFAULT_CHARACTERISTICS.base, ag: 50, fel: 50, ...over },
                }),
            },
            battleData: {
                ...base.battleData,
                resolvedAbilities: abilities,
                position: { x: 0, y: 0 },
            },
        },
        { momentum: true }
    );
};

const ctxOf = (participants: BattleParticipant[]) => {
    const c = context({ participants, rng: () => 0.5 });

    return { ...c, meta: { ...c.meta, rules } };
};

const find = (out: { participants: BattleParticipant[] }, id: string) =>
    out.participants.find((p) => p.basicInfo.id === id)!;

describe('E-TAL: Strong Legs sprint', () => {
    const slOf = (hero: BattleParticipant): number => {
        const out = movementMutation(ctxOf([hero]), {
            kind: 'sprint',
            participantId: 'hero',
            roll: 47,
        });

        const line = JSON.stringify(out.events);

        return Number(/"sl":(-?\d+),"yards"/.exec(line)?.[1] ?? NaN);
    };

    it('takes the units of the roll over a lower SL', () => {
        expect(slOf(heroWith([talent('strongLegs')]))).toBe(7);
        expect(slOf(heroWith([]))).toBeLessThan(7);
    });
});

describe('E-WL: War Leader hand-off', () => {
    const ally = () =>
        participant('ally', { controlledBy: 'dm', side: ParticipantSide.ALLY });

    const lead = {
        mode: 'leadership',
        participantId: 'hero',
        allyId: 'ally',
        roll: 10,
    } as const;

    it('marks the lifted ally with the leader', () => {
        const out = momentumMutation(
            ctxOf([heroWith([talent('warLeader')]), ally()]),
            lead
        );

        expect(psychologyState(find(out, 'ally')).fearTestBy).toBe('hero');
    });

    it('does nothing without the talent', () => {
        const out = momentumMutation(ctxOf([heroWith([]), ally()]), lead);

        expect(psychologyState(find(out, 'ally')).fearTestBy).toBeUndefined();
    });
});


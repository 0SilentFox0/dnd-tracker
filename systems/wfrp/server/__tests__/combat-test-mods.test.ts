import { describe, expect, it } from 'vitest';

import { disengageMutation } from '../battle/disengage-mutation';
import { movementMutation } from '../battle/movement-mutation';
import { talentActionMutation } from '../battle/talent-action-mutation';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const rules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const HEX = trait([{ kind: 'wfrpTestMod', test: '*', sl: -2 }]);

const system = slotOf({
    ...DEFAULT_CHARACTERISTICS,
    base: { ...DEFAULT_CHARACTERISTICS.base, ag: 40, ws: 40 },
    skillAdvances: { athletics: 10, dodge: 10 },
});

const hero = (hexed: boolean): BattleParticipant => {
    const base = participant('hero', { controlledBy: 'user-1' });

    return {
        ...base,
        abilities: { ...base.abilities, system },
        battleData: {
            ...base.battleData,
            position: { x: 0, y: 0 },
            resolvedAbilities: [
                trait([{ kind: 'wfrpTalent', talent: 'distract' }], {
                    id: 'tal',
                    key: 'tal',
                }),
                ...(hexed ? [HEX] : []),
            ],
        },
    };
};

const foe = (): BattleParticipant => {
    const base = participant('foe', {
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
    });

    return withWfrpState(
        {
            ...base,
            abilities: { ...base.abilities, system },
            battleData: { ...base.battleData, position: { x: 1, y: 0 } },
        },
        { engagedWith: { hero: 2 } }
    );
};

const slOf = (
    run: (ctx: ReturnType<typeof context>) => { events: unknown[] },
    hexed: boolean
) => {
    const c = context({ participants: [hero(hexed), foe()], rng: () => 0.5 });

    const out = run({ ...c, meta: { ...c.meta, rules } });

    return Number(/"sl":(-?\d+)/.exec(JSON.stringify(out.events))![1]);
};

const body = { participantId: 'hero', roll: 20 };

describe('a test modifier on the bearer reaches every combat test', () => {
    it.each([
        [
            'disengage',
            (ctx: ReturnType<typeof context>) => disengageMutation(ctx, body),
        ],
        [
            'sprint',
            (ctx: ReturnType<typeof context>) =>
                movementMutation(ctx, { kind: 'sprint', ...body }),
        ],
        [
            'distract',
            (ctx: ReturnType<typeof context>) =>
                talentActionMutation(ctx, {
                    ...body,
                    targetId: 'foe',
                    talent: 'distract',
                }),
        ],
    ])('%s', (_, run) => {
        expect(slOf(run, true)).toBe(slOf(run, false) - 2);
    });
});

import { describe, expect, it } from 'vitest';

import { context, participant } from './fixtures';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import { abilityActionMutation } from '@/lib/server/battles/mutations/ability-action/ability-action-mutation';
import { bonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { assertAbilityTargets } from '@/lib/utils/battle/validation/ability-targets';
import type { BattleParticipant } from '@/types/battle';

const curse = (event: 'action' | 'bonusAction') =>
    resolved({
        id: event,
        name: 'Curse',
        trigger: { event },
        targetSide: 'enemy',
        limits: { perBattle: 1 },
        effects: [
            {
                kind: 'dealDamage',
                amount: 3,
                damageType: 'necrotic',
                target: 'eventTarget',
            },
        ],
    });

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 2 } },
});

const base = participant('hero', { controlledBy: 'user-1' });

const abilities = { action: curse('action'), bonusAction: curse('bonusAction') };

const hero = at(
    {
        ...base,
        battleData: {
            ...base.battleData,
            resolvedAbilities: Object.values(abilities),
        },
    },
    1
);

const foe = (id: string, x: number) =>
    at(participant(id, { side: ParticipantSide.ENEMY, controlledBy: 'dm' }), x);

const run = {
    action: (id: string, isDM = false) =>
        abilityActionMutation(ctx(isDM), {
            participantId: 'hero',
            abilityKey: abilities.action.key,
            targetParticipantIds: [id],
        }),
    bonusAction: (id: string, isDM = false) =>
        bonusActionMutation(ctx(isDM), {
            participantId: 'hero',
            abilityKey: abilities.bonusAction.key,
            targetParticipantId: id,
        }),
};

function ctx(isDM: boolean) {
    const c = context({
        participants: [hero, foe('near', 3), foe('far', 20)],
        isDM,
    });

    return {
        ...c,
        meta: {
            ...c.meta,
            map: { cols: 30, rows: 5, background: null, opacity: 1 },
            mapState: {
                removedEdges: [],
                doors: {},
                fog: { mode: 'vision' as const, revealed: [], visionRadius: 3 },
            },
        },
    };
}

// the owner limited the fog rule to spells: other abilities still reach whoever is in the battle
describe.each(['action', 'bonusAction'] as const)(
    'an ability used as %s in a battle with fog',
    (slot) => {
        it('an id that is not in the battle is refused', async () => {
            await expect(run[slot]('ghost')).rejects.toMatchObject({
                code: 'invalid_target',
                message: API_ERRORS.NOT_FOUND,
                params: undefined,
            });
        });

        it.each([
            ['an enemy in sight', 'near', false],
            ['an enemy in the fog', 'far', false],
            ['the DM picks an enemy in the fog', 'far', true],
        ])('%s: accepted', async (_name, id, isDM) => {
            const out = await run[slot](id, isDM);

            expect(
                out.participants.find((p) => p.basicInfo.id === id)?.combatStats
                    .currentHp
            ).toBe(17);
        });
    }
);

it('assertAbilityTargets answers an unseen target like an unknown one', () => {
    const check = (id: string) => () =>
        assertAbilityTargets(abilities.action, [hero, foe('far', 20)], [id], {
            owner: hero,
            unseen: new Set(['far']),
        });

    for (const id of ['far', 'ghost'])
        expect(check(id)).toThrow(
            expect.objectContaining({
                code: 'invalid_target',
                message: API_ERRORS.NOT_FOUND,
            })
        );
});

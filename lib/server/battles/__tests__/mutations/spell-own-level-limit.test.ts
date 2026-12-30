import type { Spell } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { context, goblin, participant } from './fixtures';

import '@/lib/server/systems/registry';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { packAbilities } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import type { BattleParticipant, SpellGrant } from '@/types/battle';

const spell = (id: string, level: number) =>
    ({
        id,
        campaignId: 'c1',
        name: id,
        level,
        groupId: null,
        icon: null,
        dice: 0,
        cost: 'bonusAction',
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        raceModifiers: [],
        spellEffects: [],
    }) as unknown as Spell;

const orcTrait = packAbilities('races', 'orcs').map((a) =>
    resolved(a, { id: 'orcs' })
);

const caster = (
    over: { grants?: SpellGrant[]; limited?: boolean } = {}
): BattleParticipant => {
    const base = participant('hero', { controlledBy: 'user-1' });

    return {
        ...base,
        battleData: {
            ...base.battleData,
            resolvedAbilities: over.limited === false ? [] : orcTrait,
        },
        spellcasting: {
            spellSlots: { '1': { max: 2, current: 2 } },
            knownSpells: ['cry', 'bolt'],
            slotSpells: ['cry', 'bolt'],
            ...(over.grants && { grants: over.grants }),
        },
    };
};

const cast = (
    row: Spell,
    who: BattleParticipant,
    body: Record<string, unknown> = {}
) =>
    serverSpellMutation({
        loadSpell: async () => row,
        loadPool: async () => ({ units: [], races: [] }),
    })(context({ participants: [who, goblin] }), {
        casterId: 'hero',
        spellId: row.id,
        targetIds: [],
        diceRolls: [],
        ...body,
    } as never);

describe('orc heroes cast only their own level-0 spells', () => {
    it('a warcry (own level-0 spell) goes through', async () => {
        await expect(cast(spell('cry', 0), caster())).resolves.toBeDefined();
    });

    it('an ordinary school spell is rejected', async () => {
        await expect(cast(spell('bolt', 1), caster())).rejects.toMatchObject({
            code: 'action_rejected',
        });
    });

    it('an artifact or scroll grant is rejected, even for a level-0 spell', async () => {
        const grant: SpellGrant = { spellId: 'scroll', via: 'grant', cost: 0 };

        await expect(
            cast(spell('scroll', 0), caster({ grants: [grant] }))
        ).rejects.toMatchObject({ code: 'action_rejected' });
        await expect(
            cast(spell('scroll', 3), caster({ grants: [grant] }), {
                grantKey: undefined,
            })
        ).rejects.toMatchObject({ code: 'action_rejected' });
    });

    it('an inline grant (a spell granting another spell) is rejected like a scroll, its definition being level 0', async () => {
        const inline: SpellGrant = {
            spellId: 'host',
            key: 'inline-1',
            castCost: 'bonusAction',
            cost: 0,
            inline: {
                targeting: { kind: 'enemy' },
                resolution: { kind: 'auto' },
                dice: 1,
                dieSides: 8,
                effects: [
                    {
                        kind: 'dealDamage',
                        amount: { spellRoll: 100 },
                        damageType: 'slashing',
                    },
                ],
            },
        };

        const body = {
            grantKey: 'inline-1',
            targetIds: [goblin.basicInfo.id],
            diceRolls: [5],
        };

        await expect(
            cast(spell('host', 1), caster({ grants: [inline] }), body)
        ).rejects.toMatchObject({ code: 'action_rejected' });
        await expect(
            cast(
                spell('host', 1),
                caster({ grants: [inline], limited: false }),
                body
            )
        ).resolves.toBeDefined();
    });

    it('other races are unaffected', async () => {
        await expect(
            cast(spell('bolt', 1), caster({ limited: false }))
        ).resolves.toBeDefined();
    });
});

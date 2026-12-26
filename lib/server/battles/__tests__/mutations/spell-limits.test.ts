import type { Spell } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { context, goblin, participant } from './fixtures';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import { castSpellSchema } from '@/lib/schemas/battle/battles';
import { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import {
    D20,
    hit,
    mk,
    shieldSpell,
    wizard,
} from '@/lib/utils/battle/reaction/__tests__/helpers';
import { reactionOffers } from '@/lib/utils/battle/reaction/offers';
import { spellUsageKey } from '@/lib/utils/battle/spell/source/limits';
import type { BattleParticipant } from '@/types/battle';

const row = {
    id: 'bolt',
    campaignId: 'c1',
    name: 'Bolt',
    level: 0,
    groupId: null,
    icon: null,
    dice: 1,
    dieSides: 6,
    cost: 'action',
    targeting: { kind: 'enemy' },
    resolution: { kind: 'auto' },
    casting: { limits: { recharge: 5 } },
    spellEffects: [
        { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'fire' },
    ],
    raceModifiers: [],
} as unknown as Spell;

const caster = participant(
    'hero',
    { controlledBy: 'user-1' },
    { spellcasting: { spellSlots: {}, knownSpells: ['bolt'] } }
);

const cast = (p: BattleParticipant = caster, extra = {}, isDM = false) =>
    createSpellMutation({
        loadSpell: vi.fn(async () => row),
        loadPool: async () => ({ units: [], races: [] }),
    })(
        context({ participants: [p, goblin], isDM }),
        castSpellSchema.parse({
            casterId: 'hero',
            spellId: 'bolt',
            targetIds: ['gob'],
            diceRolls: [4],
            ...extra,
        })
    );

const hero = (out: { participants: BattleParticipant[] }) =>
    out.participants.find((p) => p.basicInfo.id === 'hero') as BattleParticipant;

const key = spellUsageKey('bolt');

describe('spell limits gate', () => {
    it('records the use and rejects a repeat cast with 422 spellRecharging', async () => {
        const out = await cast();

        expect(hero(out).battleData.abilityUsage?.[key].battle).toBe(1);
        expect(hero(out).battleData.pools?.[key]).toMatchObject({
            max: 1,
            recharge: 5,
        });

        const again = {
            ...hero(out),
            actionFlags: { ...hero(out).actionFlags, hasUsedAction: false },
        };

        await expect(cast(again)).rejects.toMatchObject({
            code: 'ability_limit',
            message: API_ERRORS.SPELL_RECHARGING,
        });
    });

    it('DM free cast neither checks nor records', async () => {
        const out = await cast(caster, { free: true }, true);

        expect(hero(out).battleData.abilityUsage?.[key]).toBeUndefined();
    });

    it('preview does not record', async () => {
        const out = await cast(caster, { preview: true });

        expect(out.participants).toEqual(expect.any(Array));
        expect(
            out.participants
                .find((p) => p.basicInfo.id === 'hero')
                ?.battleData.abilityUsage?.[key]
        ).toBeUndefined();
    });

    it('a reaction spell with an exhausted perTurn is not offered', () => {
        const limited = {
            ...shieldSpell,
            definition: {
                ...shieldSpell.definition,
                casting: {
                    ...shieldSpell.definition.casting,
                    limits: { perTurn: 1 },
                },
            },
        };

        const w = wizard();

        const used: BattleParticipant = {
            ...w,
            battleData: {
                ...w.battleData,
                abilityUsage: {
                    [spellUsageKey('shield')]: { battle: 1, round: 1, turn: 1 },
                },
            },
        };

        const offers = (p: BattleParticipant) =>
            reactionOffers({
                info: hit(),
                participants: [mk('foe', ParticipantSide.ENEMY), p],
                spells: new Map([['shield', limited]]),
                rules: D20,
                map: null,
                round: 1,
                dmUserIds: null,
            });

        expect(offers(w)).toHaveLength(1);
        expect(offers(used)).toEqual([]);
    });
});

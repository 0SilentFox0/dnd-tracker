import type { Spell } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import {
    context,
    goblin,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import { RulesetSchema } from '@/lib/utils/battle/kit';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { hasMomentum } from '@/systems/wfrp/rules/combat/momentum';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { magicState, withMagicState } from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

const CANON = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const bolt = (cn: number) =>
    ({
        id: 's1',
        campaignId: 'c1',
        level: 1,
        groupId: null,
        icon: null,
        dice: 0,
        dieSides: null,
        upcastDice: null,
        upcastTargets: null,
        resolution: { kind: 'auto' },
        raceModifiers: [],
        name: 'Bolt',
        cost: 'action',
        casting: { magic: { cn, kind: 'arcane', overcast: null } },
        targeting: { kind: 'enemy' },
        spellEffects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
    }) as unknown as Spell;

const hero = (talent: boolean): BattleParticipant => {
    const p = participant('hero', { controlledBy: 'user-1' });

    const characteristics = {
        ...DEFAULT_CHARACTERISTICS,
        base: { ...DEFAULT_CHARACTERISTICS.base, int: 60, wp: 60 },
        skillAdvances: { 'language:magick': 10 },
    };

    return withWfrpState(
        {
            ...p,
            abilities: { ...p.abilities, ...wfrpAbilitiesOf(characteristics) },
            actionFlags: { ...p.actionFlags, hasUsedAction: true },
            spellcasting: {
                ...p.spellcasting,
                spellSlots: {},
                knownSpells: ['s1'],
            },
            battleData: {
                ...p.battleData,
                resolvedAbilities: talent
                    ? [
                          trait([{ kind: 'wfrpTalent', talent: 'warWizard' }], {
                              key: 'tal',
                          }),
                      ]
                    : [],
            },
        },
        { momentum: true }
    );
};

const run = (row: Spell, ps: BattleParticipant[]) => {
    const ctx = context({ participants: ps });

    return createSpellMutation(
        {
            loadSpell: vi.fn(async () => row),
            loadPool: async () => ({ units: [], races: [] as never }),
        },
        {}
    )({ ...ctx, meta: { ...ctx.meta, rules: CANON } }, {
        casterId: 'hero',
        spellId: 's1',
        targetIds: ['gob'],
        diceRolls: [],
        castRoll: 10,
    } as never);
};

const heroOf = (ps: BattleParticipant[]) =>
    ps.find((p) => p.basicInfo.id === 'hero') as BattleParticipant;

describe('War Wizard cast through the spell mutation', () => {
    it('casts a CN 4 spell with the Action spent, paying Momentum', async () => {
        const out = await run(bolt(4), [hero(true), goblin]);

        const after = heroOf(out.participants);

        expect(hasMomentum(after)).toBe(false);
        expect(magicState(after).noMagicThisTurn).toBe(true);
    });

    it('refuses a CN 6 spell with the Action spent', async () => {
        await expect(run(bolt(6), [hero(true), goblin])).rejects.toBeDefined();
    });

    it('refuses without the talent', async () => {
        await expect(run(bolt(4), [hero(false), goblin])).rejects.toBeDefined();
    });

    it('refuses a second cast once the War Wizard cast closed magic', async () => {
        const spent = withMagicState(hero(true), { noMagicThisTurn: true });

        await expect(
            run(bolt(2), [spent, goblin])
        ).rejects.toMatchObject({ message: 'wfrpErrors.warWizardNoMagic' });
    });
});

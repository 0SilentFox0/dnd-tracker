import type { Prisma, Spell } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import spells from '@/data/templates/grim-d100/spells.json';
import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    goblin,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { RulesetSchema } from '@/lib/utils/battle/kit';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { caster as wfrpCaster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const CANON = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

type Row = Record<string, unknown> & { slug: string };

const grim = (slug: string) =>
    (spells as unknown as Row[]).find((s) => s.slug === slug) as Row;

const base = {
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
};

const asSpell = (over: Record<string, unknown>) =>
    ({ ...base, name: 'Test', ...over }) as unknown as Spell;

const magic = { cn: 2, kind: 'arcane', overcast: null };

const fromGrim = (slug: string) => {
    const r = grim(slug);

    return asSpell({
        name: slug,
        cost: r.cost,
        casting: r.casting,
        targeting: r.targeting,
        spellEffects: r.spellEffects,
    });
};

const blast = (targeting: unknown) =>
    asSpell({
        name: 'Blast',
        cost: 'action',
        casting: { magic },
        targeting,
        spellEffects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
                byDistance: [
                    { maxFeet: 10, dice: '1d6' },
                    { maxFeet: 120, dice: '1d6' },
                ],
            },
        ],
    });

const hero = (): BattleParticipant => {
    const p = participant('hero', { controlledBy: 'user-1' });

    const characteristics = {
        ...DEFAULT_CHARACTERISTICS,
        base: { ...DEFAULT_CHARACTERISTICS.base, int: 40, wp: 40 },
        skillAdvances: { 'language:magick': 10 },
    };

    return {
        ...p,
        abilities: { ...p.abilities, ...wfrpAbilitiesOf(characteristics) },
        spellcasting: {
            ...p.spellcasting,
            spellSlots: {},
            knownSpells: ['s1'],
        },
    };
};

const run = (
    row: Spell,
    ps: BattleParticipant[],
    body: Record<string, unknown> = {},
    rng?: () => number
) => {
    const ctx = context({ participants: ps });

    return serverSpellMutation(
        {
            loadSpell: vi.fn(async () => row),
            loadPool: async () => ({
                units: [],
                races: [] as unknown as Prisma.RaceGetPayload<object>[],
            }),
        },
        {}
    )(
        {
            ...ctx,
            ...(rng && { rng }),
            meta: { ...ctx.meta, rules: WFRP_RULES },
        },
        {
            casterId: 'hero',
            spellId: 's1',
            targetIds: ['gob'],
            diceRolls: [],
            castRoll: 30,
            ...body,
        } as never
    );
};

const get = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

const grantedTo = (slug: string, target: BattleParticipant) => {
    const bearer: BattleParticipant = {
        ...target,
        basicInfo: { ...target.basicInfo, side: ParticipantSide.ALLY },
    };

    const c = wfrpCaster({ base: { int: 70, wp: 60 } });

    const castable: CastableSpell = {
        id: slug,
        name: slug,
        level: 1,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting: grim(slug).targeting,
            resolution: { kind: 'auto' },
            effects: grim(slug).spellEffects,
            raceModifiers: [],
            casting: grim(slug).casting,
        } as unknown as SpellDefinition,
    };

    const out = castSpell({
        rules: CANON,
        caster: c,
        spell: castable,
        targetIds: [bearer.basicInfo.id],
        allParticipants: [c, bearer],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0,
        map: null,
        castTest: { roll: 5 },
    }).allParticipantsUpdated;

    return {
        ...target,
        battleData: {
            ...target.battleData,
            activeEffects: get(out, bearer.basicInfo.id).battleData
                .activeEffects,
        },
    } as BattleParticipant;
};

describe('mercy-stroke through the spell mutation', () => {
    it('can pick and finish an unconscious foe at 0 Wounds', async () => {
        const down: BattleParticipant = {
            ...goblin,
            combatStats: {
                ...goblin.combatStats,
                currentHp: 0,
                status: CombatStatus.UNCONSCIOUS,
            },
        };

        const out = await run(fromGrim('mercy-stroke'), [hero(), down]);

        expect(get(out.participants, 'gob').combatStats.status).toBe(
            CombatStatus.DEAD
        );
    });

    it('still refuses an unconscious foe for a spell without the downed filter', async () => {
        const down: BattleParticipant = {
            ...goblin,
            combatStats: {
                ...goblin.combatStats,
                status: CombatStatus.UNCONSCIOUS,
            },
        };

        await expect(
            run(blast({ kind: 'enemy' }), [hero(), down])
        ).rejects.toBeDefined();
    });
});

describe('target gates in an area cast', () => {
    const invisible = () => grantedTo('cloak-of-nothing', goblin);

    it('an area spell still hits an invisible enemy', async () => {
        const out = await run(
            blast({ kind: 'area', side: 'enemy', maxTargets: 3 }),
            [hero(), invisible()]
        );

        expect(get(out.participants, 'gob').combatStats.currentHp).toBeLessThan(
            goblin.combatStats.currentHp
        );
    });

    it('a named pick of the invisible enemy is refused', async () => {
        await expect(
            run(blast({ kind: 'enemy' }), [hero(), invisible()])
        ).rejects.toMatchObject({ message: 'wfrpErrors.targetInvisible' });
    });
});

describe('Shame Ward gate (p221)', () => {
    const warded = () => grantedTo('shame-ward-boon', goblin);

    it('after a failed Cool test the same bearer cannot be picked again this turn, with no new roll', async () => {
        const bolt = blast({ kind: 'enemy' });

        const first = await run(bolt, [hero(), warded()], {}, () => 0.99);

        expect(get(first.participants, 'gob').combatStats.currentHp).toBe(
            goblin.combatStats.currentHp
        );
        expect(wfrpState(get(first.participants, 'hero')).gateFailed).toEqual([
            'gob',
        ]);

        await expect(
            run(bolt, first.participants, {}, () => 0)
        ).rejects.toMatchObject({ message: 'wfrpErrors.gateFailed' });
    });

    it('a passed test lets the spell through and leaves no mark', async () => {
        const out = await run(
            blast({ kind: 'enemy' }),
            [hero(), warded()],
            {},
            () => 0
        );

        expect(get(out.participants, 'gob').combatStats.currentHp).toBeLessThan(
            goblin.combatStats.currentHp
        );
        expect(
            wfrpState(get(out.participants, 'hero')).gateFailed
        ).toBeUndefined();
    });

    it('the mark is cleared at the end of the attacker turn', async () => {
        const { wfrpEndTurnState } = await import(
            '@/systems/wfrp/rules/state-parts'
        );

        const marked = withWfrpState(hero(), { gateFailed: ['gob'] });

        const res = wfrpEndTurnState({
            participants: [marked],
            id: 'hero',
            rules: CANON,
        } as never) as { participants: BattleParticipant[] };

        expect(
            wfrpState(get(res.participants, 'hero')).gateFailed
        ).toBeUndefined();
    });
});

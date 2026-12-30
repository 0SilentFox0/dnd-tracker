import type { Spell } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    CombatStatus,
    type CombatStatusType,
    ParticipantSide,
} from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const rules = parseRules(initialRules({ key: 'dnd5e' }));

const FULL_HP = 20;

const DAMAGE = 4;

const row = (over: Record<string, unknown> = {}) =>
    ({
        id: 's1',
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
        spellEffects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
        raceModifiers: [],
        ...over,
    }) as unknown as Spell;

const at = (p: BattleParticipant, position: GridPoint): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position },
});

const down = (
    p: BattleParticipant,
    status: CombatStatusType
): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, currentHp: 0, status },
});

const withEffect = (
    p: BattleParticipant,
    effect: ReturnType<typeof makeEffect>
): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, activeEffects: [effect] },
});

const hero = participant(
    'hero',
    { controlledBy: 'user-1' },
    { spellcasting: { spellSlots: {}, knownSpells: ['s1'] } }
);

const ally = (id: string) => participant(id, { controlledBy: 'user-1' });

const foe = (id: string) =>
    participant(id, { side: ParticipantSide.ENEMY, controlledBy: 'dm' });

const map = (over: Partial<BattleMapConfig> = {}): BattleMapConfig => ({
    cols: 20,
    rows: 10,
    background: null,
    opacity: 0.3,
    ...over,
});

function cast(
    spell: Spell,
    participants: BattleParticipant[],
    body: Record<string, unknown>,
    over: Partial<BattleMutationContext> & { map?: BattleMapConfig } = {}
) {
    const { map: battleMap = null, ...rest } = over;

    const ctx = context({ participants, rng: () => 0.5, ...rest });

    return serverSpellMutation({
        loadSpell: async () => spell,
        loadPool: async () => ({ units: [], races: [] }),
    })({ ...ctx, meta: { ...ctx.meta, rules, map: battleMap } }, {
        casterId: 'hero',
        spellId: 's1',
        targetIds: [],
        diceRolls: [DAMAGE],
        ...body,
    } as never);
}

type Outcome = { participants: BattleParticipant[] };

const lost = (out: Outcome) =>
    Object.fromEntries(
        out.participants
            .filter((p) => p.combatStats.currentHp < FULL_HP)
            .map((p) => [p.basicInfo.id, FULL_HP - p.combatStats.currentHp])
    );

const positionOf = (out: Outcome, id: string) =>
    out.participants.find((p) => p.basicInfo.id === id)?.battleData.position;

const target = (key: string) => `battleActions.spell.target.${key}`;

describe('spell targets picked by the client', () => {
    const area = row({
        targeting: { kind: 'area', side: 'enemy', maxTargets: 2 },
    });

    const heal = row({
        targeting: { kind: 'ally' },
        spellEffects: [{ kind: 'heal', amount: { spellRoll: 100 } }],
    });

    const party = [hero, ally('ally'), foe('a'), foe('b'), foe('c')];

    it.each([
        ['an ally', row(), party, ['ally'], 'mustBeEnemy'],
        ['the caster', row(), party, ['hero'], 'mustBeEnemy'],
        ['an enemy for a healing spell', heal, party, ['a'], 'mustBeAlly'],
        [
            'a dead enemy',
            row(),
            [hero, down(foe('a'), CombatStatus.DEAD), foe('b')],
            ['a'],
            'mustBeEnemy',
        ],
        [
            'a dead ally for a healing spell',
            heal,
            [hero, down(ally('ally'), CombatStatus.DEAD), foe('a')],
            ['ally'],
            'mustBeAlly',
        ],
        ['an unknown id', row(), party, ['ghost'], 'targetMissing'],
        [
            'one bad id among good ones',
            area,
            party,
            ['a', 'ghost'],
            'targetMissing',
        ],
        [
            'an ally among the enemies of an area',
            area,
            party,
            ['a', 'ally'],
            'mustBeEnemy',
        ],
        [
            'more targets than the spell allows',
            area,
            party,
            ['a', 'b', 'c'],
            'tooMany',
        ],
        ['nobody', row(), party, [], 'pickTarget'],
    ])('%s: refused', async (_name, spell, participants, targetIds, key) => {
        await expect(
            cast(spell, participants, { targetIds })
        ).rejects.toMatchObject({
            code: 'invalid_target',
            message: target(key),
        });
    });

    it('an enemy still waiting in the reserve is not a target', async () => {
        await expect(
            cast(
                row(),
                [hero, foe('a')],
                { targetIds: ['reserve'] },
                { pending: [foe('reserve')] }
            )
        ).rejects.toMatchObject({ message: target('targetMissing') });
    });

    it('the same enemy sent twice is hit once', async () => {
        const out = await cast(area, party, { targetIds: ['a', 'a'] });

        expect(lost(out)).toEqual({ a: DAMAGE });
    });

    it('a creature off the map cannot be picked', async () => {
        const gone = withEffect(
            foe('a'),
            makeEffect('blink', { offMap: { mode: 'ethereal' } } as never)
        );

        await expect(
            cast(row(), [hero, gone, foe('b')], { targetIds: ['a'] })
        ).rejects.toMatchObject({ message: REJECT.targetOffMap });
    });
});

describe('spell targets on the map', () => {
    const near = row({ targeting: { kind: 'enemy', range: 30 } });

    const duel = (x: number) => [
        at(hero, { x: 0, y: 0 }),
        at(foe('a'), { x, y: 0 }),
    ];

    it('the last cell of the range is legal, the next one is not', async () => {
        const out = await cast(
            near,
            duel(6),
            { targetIds: ['a'] },
            { map: map() }
        );

        expect(lost(out)).toEqual({ a: DAMAGE });

        await expect(
            cast(near, duel(7), { targetIds: ['a'] }, { map: map() })
        ).rejects.toMatchObject({ message: target('targetOutOfRange') });
    });

    it('an enemy behind a wall is refused', async () => {
        const walls = Array.from({ length: 10 }, (_, y) => `1:${y}:e`);

        await expect(
            cast(near, duel(3), { targetIds: ['a'] }, { map: map({ walls }) })
        ).rejects.toMatchObject({ message: REJECT.targetUnreachable });
    });

    describe('teleport passenger', () => {
        const door = (passenger: boolean) =>
            row({
                dice: 0,
                targeting: {
                    kind: 'template',
                    shape: 'circle',
                    size: 5,
                    side: 'all',
                    maxTargets: 20,
                    exact: true,
                    range: 150,
                },
                spellEffects: [
                    {
                        kind: 'teleportSelf',
                        feet: 30,
                        ...(passenger && { passenger: true }),
                    },
                ],
            });

        const pair = [
            at(hero, { x: 0, y: 0 }),
            at(ally('ally'), { x: 1, y: 0 }),
        ];

        const jump = (
            spell: Spell,
            passengerId: string | undefined,
            targetCell: GridPoint = { x: 6, y: 0 }
        ) =>
            cast(
                spell,
                pair,
                { diceRolls: [], targetCell, passengerId },
                { map: map() }
            );

        it.each([
            ['the caster', true, 'hero'],
            ['an unknown id', true, 'ghost'],
            ['anyone, when the spell carries nobody', false, 'ally'],
        ])('%s: refused', async (_name, passenger, passengerId) => {
            await expect(
                jump(door(passenger), passengerId)
            ).rejects.toMatchObject({
                code: 'invalid_target',
                message: API_ERRORS.BATTLE_PASSENGER_INVALID,
            });
        });

        it('without a passenger only the caster moves, up to the last cell of the distance', async () => {
            const out = await jump(door(true), undefined);

            expect(positionOf(out, 'hero')).toEqual({ x: 6, y: 0 });
            expect(positionOf(out, 'ally')).toEqual({ x: 1, y: 0 });

            await expect(
                jump(door(true), undefined, { x: 7, y: 0 })
            ).rejects.toMatchObject({
                message: API_ERRORS.BATTLE_TELEPORT_OUT_OF_RANGE,
            });
        });
    });
});

describe('a pacified caster', () => {
    const calm = withEffect(
        hero,
        makeEffect('calm', {
            effects: [{ type: 'no_hostile_spells', value: 1 }],
        })
    );

    const everyone = row({ targeting: { kind: 'everyone' } });

    it('is refused when a side-neutral spell would reach an enemy the client did not list', async () => {
        await expect(
            cast(everyone, [calm, foe('a')], { targetIds: [] })
        ).rejects.toMatchObject({
            code: 'action_rejected',
            message: API_ERRORS.BATTLE_CASTER_PACIFIED,
        });
    });

    it('may cast the same spell when only allies are reached', async () => {
        const out = await cast(everyone, [calm, ally('ally')], {
            targetIds: [],
        });

        expect(lost(out)).toEqual({ hero: DAMAGE, ally: DAMAGE });
    });
});

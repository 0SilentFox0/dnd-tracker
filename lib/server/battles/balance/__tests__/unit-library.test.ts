import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const db = {
    unitFindMany: vi.fn(),
    spellFindMany: vi.fn(),
    raceFindMany: vi.fn(async () => []),
};

fakeModule('@/lib/db', () => ({
    prisma: {
        unit: { findMany: db.unitFindMany },
        spell: { findMany: db.spellFindMany },
        race: { findMany: db.raceFindMany },
    },
}));

import '@/lib/server/systems/registry';
import { loadUnitLibraryStats } from '@/lib/server/battles/balance/unit-library';
import { withD20Model } from '@/lib/utils/battle/balance/__tests__/d20-model';
import { computeFairScaling } from '@/lib/utils/battle/balance/fair';
import type { PartyPower } from '@/lib/utils/battle/balance/party-power';
import * as fromUnit from '@/lib/utils/battle/participant/sources/from-unit';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const row = (
    id: string,
    level: number,
    maxHp: number,
    attacks: unknown,
    knownSpells: string[] = []
) => ({
    id,
    name: id,
    maxHp,
    level,
    raceId: null,
    strength: 10,
    dexterity: 10,
    maxTargets: 1,
    attacks,
    knownSpells,
});

type SpellQuery = {
    where: { id?: { in: string[] } };
    select: Record<string, boolean>;
};

const spellQueries = () =>
    db.spellFindMany.mock.calls.map((c) => c[0] as SpellQuery);

describe('loadUnitLibraryStats: заклинання юнітів', () => {
    beforeEach(() => {
        db.unitFindMany.mockReset();
        db.spellFindMany.mockReset();
    });

    it('один вузький запит заклинань; DPR мага береться із заклинання, множник шкоди не завищений', async () => {
        db.unitFindMany.mockResolvedValue([
            row(
                'mage',
                3,
                30,
                [{ damageDice: '1d4', type: 'melee' }],
                ['fireball']
            ),
            row('orc', 3, 30, [{ damageDice: '1d12+3', type: 'melee' }]),
        ]);
        db.spellFindMany.mockImplementation(
            async (args: { where: { id?: unknown } }) =>
                args.where.id
                    ? [
                          {
                              id: 'fireball',
                              dice: 7,
                              targeting: { kind: 'allEnemies' },
                              spellEffects: [
                                  {
                                      kind: 'dealDamage',
                                      amount: { spellRoll: 100 },
                                      damageType: 'fire',
                                  },
                              ],
                          },
                      ]
                    : []
        );

        const library = await loadUnitLibraryStats('camp', DEFAULT_RULES);

        const known = spellQueries().filter((c) => c.where.id);

        expect(known).toHaveLength(1);
        expect(known[0].select).toEqual(
            expect.objectContaining({
                dice: true,
                targeting: true,
                resolution: true,
                spellEffects: true,
            })
        );
        expect(known[0].where.id?.in).toEqual(['fireball']);

        const mage = library.find((u) => u.unitId === 'mage');

        expect(mage?.dpr).toBe(8 * 3.5 * 2);

        const party = withD20Model<PartyPower>({
            dpr: 4 * 12,
            hp: 4 * 40,
            heroCount: 4,
        });

        const scaling = computeFairScaling(
            party,
            [
                { unitId: 'mage', quantity: 1 },
                { unitId: 'orc', quantity: 1 },
            ],
            library
        );

        expect(scaling.units.mage.dmgMult).toBeLessThanOrEqual(1.1);
    });

    it('без заклинань запиту відомих заклинань немає — лише вузький запит прикликань', async () => {
        db.unitFindMany.mockResolvedValue([
            row('orc', 1, 10, [{ damageDice: '1d6', type: 'melee' }]),
        ]);
        db.spellFindMany.mockResolvedValue([]);

        await loadUnitLibraryStats('camp', DEFAULT_RULES);

        expect(spellQueries().filter((c) => c.where.id)).toHaveLength(0);
        expect(spellQueries()[0].select).toEqual({ spellEffects: true });
    });

    it('ціль прикликання позначена summon: заклинанням або вмінням юніта', async () => {
        db.unitFindMany.mockResolvedValue([
            {
                ...row('phoenix', 7, 40, [
                    { damageDice: '2d10', type: 'melee' },
                ]),
                abilities: [],
            },
            {
                ...row('imp', 1, 6, [{ damageDice: '1d4', type: 'melee' }]),
                abilities: [],
            },
            {
                ...row('lord', 5, 80, [{ damageDice: '2d8', type: 'melee' }]),
                abilities: [{ effects: [{ kind: 'summon', unitId: 'imp' }] }],
            },
        ]);
        db.spellFindMany.mockResolvedValue([
            { spellEffects: [{ kind: 'summon', unitId: 'phoenix' }] },
        ]);

        const library = await loadUnitLibraryStats('camp', DEFAULT_RULES);

        expect(
            library
                .filter((u) => u.summon)
                .map((u) => u.unitId)
                .sort()
        ).toEqual(['imp', 'phoenix']);
    });
});

describe('loadUnitLibraryStats: правила системи', () => {
    beforeEach(() => {
        db.unitFindMany.mockReset();
        db.spellFindMany.mockReset();
        db.spellFindMany.mockResolvedValue([]);
        db.unitFindMany.mockResolvedValue([
            row('orc', 1, 10, [{ damageDice: '1d6', type: 'melee' }]),
        ]);
    });

    it('правила кампанії доходять до побудови учасника', async () => {
        const spy = vi.spyOn(fromUnit, 'createBattleParticipantFromUnit');

        await loadUnitLibraryStats('camp', {
            ...DEFAULT_RULES,
            system: { key: 'wfrp' },
        });

        expect(spy.mock.calls[0][5]).toEqual(
            expect.objectContaining({ system: { key: 'wfrp' } })
        );

        spy.mockClear();

        await loadUnitLibraryStats('camp', DEFAULT_RULES);

        expect(spy.mock.calls[0][5]).toBe(DEFAULT_RULES);
        spy.mockRestore();
    });
});

describe('loadUnitLibraryStats: columns', () => {
    type Query = { select?: Record<string, boolean> };

    /** Answers like Prisma: only the selected columns; reading another one fails the test (the picture is copied, no stat uses it). */
    const onlySelected =
        (rows: Array<Record<string, unknown>>) =>
        async ({ select }: Query) =>
            rows.map((stored) =>
                select
                    ? new Proxy(
                          Object.fromEntries(
                              Object.entries(stored).filter(
                                  ([key]) => select[key]
                              )
                          ),
                          {
                              get(target, key) {
                                  if (
                                      typeof key === 'string' &&
                                      key in stored &&
                                      !(key in target) &&
                                      key !== 'avatar'
                                  )
                                      throw new Error(`not selected: ${key}`);

                                  return Reflect.get(target, key);
                              },
                          }
                      )
                    : stored
            );

    const passive = (id: string, damageType: string) => ({
        id,
        name: id,
        trigger: { event: 'passive' },
        effects: [
            {
                kind: 'flag',
                flag: 'resistance',
                damageType,
                percent: 50,
            },
        ],
    });

    const dragon = {
        ...row('dragon', 5, 90, [{ damageDice: '2d8', type: 'melee' }]),
        campaignId: 'camp',
        avatar: 'https://cdn.example.invalid/dragon.webp',
        createdAt: new Date(0),
        sourceId: 'base',
        sourceHash: 'hash',
        slug: 'dragon',
        levelScaling: { hpPerLevel: 3 },
        raceId: 'elf',
        constitution: 14,
        intelligence: 10,
        wisdom: 12,
        charisma: 8,
        armorClass: 17,
        initiative: 2,
        speed: 40,
        gridSize: 2,
        minTargets: 1,
        proficiencyBonus: 3,
        immunities: ['poison'],
        abilities: [passive('scales', 'fire')],
        cr: 5,
        xp: 1800,
        multiattack: 2,
        legendaryActions: 1,
        legendaryResistances: 1,
        saveProficiencies: ['wisdom'],
        statblock: { size: 'large', creatureType: 'dragon' },
        spellcasting: {},
        characteristics: {},
    };

    const elf = {
        id: 'elf',
        campaignId: 'camp',
        name: 'Elf',
        abilities: [passive('grace', 'cold')],
        profile: { lore: 'long' },
        choices: [],
        passiveAbility: { description: 'text' },
        availableSkills: [],
        disabledSkills: [],
        spellSlotProgression: [],
        createdAt: new Date(0),
        updatedAt: new Date(0),
    };

    it.each([
        ['5e', DEFAULT_RULES],
        ['wfrp', { ...DEFAULT_RULES, system: { key: 'wfrp' } }],
    ])('%s stats need no column outside the select', async (_name, rules) => {
        db.spellFindMany.mockResolvedValue([]);
        db.unitFindMany.mockResolvedValue([dragon]);
        db.raceFindMany.mockResolvedValue([elf] as never);

        const whole = await loadUnitLibraryStats('camp', rules);

        expect(whole[0].resist).toMatchObject({
            'melee:fire': 50,
            'melee:cold': 50,
        });

        db.unitFindMany.mockImplementation(onlySelected([dragon]));
        db.raceFindMany.mockImplementation(onlySelected([elf]) as never);

        expect(await loadUnitLibraryStats('camp', rules)).toEqual(whole);

        const [units] = db.unitFindMany.mock.lastCall as [Query];

        const [races] = db.raceFindMany.mock.lastCall as unknown as [Query];

        expect(units.select).not.toHaveProperty('sourceHash');
        expect(races.select).not.toHaveProperty('profile');
    });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    classes: [] as unknown[],
    cachedClasses: vi.fn(),
    backgrounds: [] as unknown[],
    feats: [] as unknown[],
    race: vi.fn(async () => null as unknown),
    inBattle: vi.fn(async () => null as unknown),
    create: vi.fn(async ({ data }: { data: object }) => ({
        id: 'new',
        ...data,
    })),
}));

vi.mock('@/lib/cache/reference-data', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    getCachedClasses: mocks.cachedClasses,
    getCachedBackgrounds: async () => mocks.backgrounds,
    getCachedFeats: async () => mocks.feats,
}));
vi.mock('@/lib/db', () => {
    const prisma: Record<string, unknown> = {
        race: { findFirst: mocks.race },
        spell: { findMany: async () => [] },
        battleParticipant: { findFirst: mocks.inBattle },
        character: { create: mocks.create },
        characterInventory: { create: vi.fn() },
    };

    prisma.$transaction = (fn: (tx: unknown) => unknown) => fn(prisma);

    return { prisma };
});
vi.mock('@/lib/server/characters/core/input/resolve-character-owner', () => ({
    resolveCharacterOwner: async () => ({ controlledBy: 'u1' }),
}));

import {
    HERO_LIBRARY,
    HERO_RACES,
    heroRow,
    SRD_RULES,
} from '../fixtures/heroes';

import '@/lib/server/systems/registry';
import { createCharacterSchema } from '@/lib/server/characters/core/input/create-character-schema';
import { updateCharacterSchema } from '@/lib/server/characters/core/input/update-character-schema';
import { createOperation } from '@/lib/server/characters/operations/create';
import { D20_HERO_SERVER } from '@/systems/d20/server/hero';

const campaign = { id: 'c1', maxLevel: 20, rules: SRD_RULES };

const createBody = (over: object) =>
    createCharacterSchema.parse({
        name: 'Hero',
        type: 'player',
        controlledBy: 'u1',
        race: 'Human',
        ...over,
    });

const patch = (current: object, data: object, db?: object) =>
    D20_HERO_SERVER.onPatch({
        campaign,
        db: db as never,
        isDM: true,
        current: heroRow({ ...current }) as never,
        data: updateCharacterSchema.parse(data),
        rng: () => 0,
    });

beforeEach(() => {
    vi.clearAllMocks();
    mocks.classes = Object.values(HERO_LIBRARY.classesById);
    mocks.cachedClasses.mockImplementation(async () => mocks.classes);
    mocks.backgrounds = Object.values(HERO_LIBRARY.backgroundsById);
    mocks.feats = Object.values(HERO_LIBRARY.featsById);
    mocks.race.mockResolvedValue(HERO_RACES.Knight);
});

describe('hero write: create', () => {
    it.each([
        [
            'flat hero, slots of the race',
            { class: 'Knight', race: 'Knight', level: 3 },
        ],
        [
            'flat hero, own slots',
            { class: 'Mage', spellSlots: { '1': { max: 1, current: 1 } } },
        ],
        [
            'classes and picks',
            {
                classes: [
                    {
                        classId: 'cls-fighter',
                        level: 1,
                        choices: { 'fighting-style': [{ id: 'f-archery' }] },
                    },
                ],
            },
        ],
        [
            'caster with a background',
            {
                spellcastingAbility: null,
                backgroundId: 'bg-sage',
                skills: { arcana: 1, history: 1 },
                classes: [{ classId: 'cls-warlock', level: 1 }],
            },
        ],
    ])('%s: the columns are the ones the operation stores', async (_, over) => {
        const data = createBody(over);

        await createOperation.run(
            {
                campaignId: campaign.id,
                access: { userId: 'dm', isDM: true, campaign },
            } as never,
            data
        );

        const stored = mocks.create.mock.calls[0][0].data as Record<
            string,
            unknown
        >;

        const { columns } = await D20_HERO_SERVER.onCreate({
            campaign,
            isDM: true,
            data,
        });

        expect(Object.keys(columns)).toContain('spellSlots');

        for (const [name, value] of Object.entries(columns))
            expect(stored[name], name).toEqual(value);
    });

    it('scores raised by the picks are the same in the columns and in characteristics', async () => {
        mocks.backgrounds = [
            {
                ...HERO_LIBRARY.backgroundsById['bg-sage'],
                choices: [
                    {
                        id: 'asi',
                        label: 'ASI',
                        level: 1,
                        kind: 'abilityScore',
                        points: 3,
                        count: 3,
                        abilities: ['constitution', 'intelligence', 'wisdom'],
                        max: 20,
                        maxPerAbility: 2,
                    },
                ],
            },
        ];

        await createOperation.run(
            {
                campaignId: campaign.id,
                access: { userId: 'dm', isDM: true, campaign },
            } as never,
            createBody({
                constitution: 13,
                intelligence: 10,
                armorClass: 12,
                skills: { arcana: 1, history: 1 },
                backgroundId: 'bg-sage',
                backgroundChoices: {
                    asi: ['constitution', 'constitution', 'intelligence'].map(
                        (id) => ({ id })
                    ),
                },
                classes: [{ classId: 'cls-warlock', level: 1 }],
            })
        );

        const raised = { constitution: 15, intelligence: 11, armorClass: 12 };

        expect(mocks.create.mock.calls[0][0].data).toMatchObject({
            ...raised,
            characteristics: raised,
        });
    });

    it('a subclass not picked from the class keeps the name written by hand', async () => {
        const { columns } = await D20_HERO_SERVER.onCreate({
            campaign,
            isDM: true,
            data: createBody({
                subclass: 'Champion of the North',
                classes: [{ classId: 'cls-fighter', level: 1 }],
            }),
        });

        expect(columns.subclass).toBe('Champion of the North');
    });

    it('a class outside the library is refused', async () => {
        await expect(
            D20_HERO_SERVER.onCreate({
                campaign,
                isDM: true,
                data: createBody({ classes: [{ classId: 'gone', level: 1 }] }),
            })
        ).rejects.toMatchObject({ status: 422 });
    });
});

describe('hero write: patch', () => {
    const asFighter = {
        level: 3,
        classes: [
            {
                classId: 'cls-fighter',
                level: 3,
                choices: { 'fighting-style': [{ id: 'f-archery' }] },
            },
        ],
    };

    it('a body without build fields changes nothing', async () => {
        expect(await patch(asFighter, { name: 'Other' })).toEqual({});
    });

    it('classes decide the level, labels and slots and keep the stored picks', async () => {
        const columns = await patch(asFighter, {
            level: 9,
            classes: [
                { classId: 'cls-fighter', level: 3 },
                { classId: 'cls-warlock', level: 1 },
            ],
        });

        expect(columns).toMatchObject({
            level: 4,
            class: 'Fighter 3 / Warlock 1',
            spellcastingAbility: 'charisma',
            spellSlots: { pact: { level: 1, max: 1, current: 1 } },
            classes: [
                asFighter.classes[0],
                { classId: 'cls-warlock', level: 1 },
            ],
        });
    });

    it('a class change keeps what was spent and the universal slots', async () => {
        const columns = await patch(
            {
                ...asFighter,
                spellSlots: {
                    pact: { level: 1, max: 1, current: 0 },
                    universal: { max: 2, current: 1 },
                },
            },
            {
                classes: [
                    { classId: 'cls-fighter', level: 3 },
                    { classId: 'cls-warlock', level: 2 },
                ],
            }
        );

        expect(columns.spellSlots).toEqual({
            pact: { level: 1, max: 2, current: 1 },
            universal: { max: 2, current: 1 },
        });
    });

    it('inside a transaction the classes are read through it, no second connection', async () => {
        const findMany = vi.fn(async () => mocks.classes);

        const columns = await patch(
            asFighter,
            { classes: [{ classId: 'cls-fighter', level: 4 }] },
            { gameClass: { findMany } }
        );

        expect(columns).toMatchObject({ level: 4, class: 'Fighter 4' });
        expect(findMany).toHaveBeenCalledTimes(1);
        expect(mocks.cachedClasses).not.toHaveBeenCalled();
    });

    it('a level change erases no subclass written by hand', async () => {
        const columns = await patch(
            { ...asFighter, subclass: 'Champion of the North' },
            { classes: [{ classId: 'cls-fighter', level: 4 }] }
        );

        expect(columns).not.toHaveProperty('subclass');
    });

    it('a replaced class takes the old subclass name with it', async () => {
        const columns = await patch(
            { ...asFighter, subclass: 'Champion of the North' },
            { classes: [{ classId: 'cls-warlock', level: 1 }] }
        );

        expect(columns.subclass).toBeNull();
    });

    it('leaving the classes brings back the slot table of the race', async () => {
        const columns = await patch(asFighter, { classes: [] });

        expect(columns).toEqual({
            classes: [],
            spellSlots: {
                '1': { max: 4, current: 4 },
                '2': { max: 2, current: 2 },
            },
        });
    });

    it('a flat level up raises scores and slots, the level itself stays with the core', async () => {
        const columns = await patch({ race: 'Knight', level: 1 }, { level: 2 });

        expect(columns).not.toHaveProperty('level');
        expect(columns).toHaveProperty('spellSlots');
        expect(columns).toHaveProperty('strength');
    });

    it('a background change is checked and stored with its picks', async () => {
        expect(
            await patch(asFighter, { backgroundId: 'bg-sage' })
        ).toMatchObject({ backgroundId: 'bg-sage', backgroundChoices: {} });
    });

    it('a hero in an active battle keeps the background', async () => {
        mocks.inBattle.mockResolvedValueOnce({ id: 'p1' });

        await expect(
            patch(asFighter, { backgroundId: 'bg-sage' })
        ).rejects.toMatchObject({ status: 409 });
    });

    it('slots and the ability of the body are stored as sent', async () => {
        const spellSlots = { '1': { max: 2, current: 1 } };

        expect(
            await patch(asFighter, { spellSlots, spellcastingAbility: null })
        ).toEqual({ spellSlots, spellcastingAbility: null });
    });
});

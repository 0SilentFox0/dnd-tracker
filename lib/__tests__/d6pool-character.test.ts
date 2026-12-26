import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { D6POOL_CONTRACT } from './fixtures/d6pool/contract';
import {
    D6POOL_SLOT,
    D6POOL_SYSTEM,
    EDGE_MAX,
} from './fixtures/d6pool/definition';
import { D6POOL_SERVER } from './fixtures/d6pool/server';
import { D6POOL_UI } from './fixtures/d6pool/ui';
import { d6poolCampaign } from './helpers/d6pool-campaign';
import {
    foreignKeys,
    KNOWN_5E_LEAKS,
    LEAK_SECTIONS,
    LEAKS_WAITING,
    leaksOf,
} from './helpers/known-5e-leaks';

import { attackBodyInputSchema } from '@/lib/schemas/battle/battles';
import type { CharacterSheet } from '@/types/characters/sheet';
import type { Unit } from '@/types/content/units';

vi.mock('@/lib/utils/rules/systems/meta', async (importOriginal) => {
    const { withD6poolMeta } = await import(
        '@/lib/__tests__/fixtures/d6pool/meta'
    );

    return withD6poolMeta(await importOriginal());
});
vi.mock('next/cache', () => ({
    unstable_cache: (load: () => unknown) => load,
    revalidateTag: vi.fn(),
}));

let campaign: Awaited<ReturnType<typeof d6poolCampaign>>;

let hero: Awaited<ReturnType<(typeof campaign)['createHero']>>;

beforeAll(async () => {
    campaign = await d6poolCampaign();
    hero = await campaign.createHero();
}, 60_000);

afterEach(() => vi.restoreAllMocks());

const sheetOf = async () =>
    (await campaign.run(
        'sheet',
        { characterId: hero.id },
        hero.id
    )) as CharacterSheet;

const rest = (kind: string) =>
    campaign.run('rest', { kind, characterIds: [hero.id] });

const NEUTRAL_HERO = [
    'id',
    'campaignId',
    'type',
    'controlledBy',
    'user',
    'name',
    'avatar',
    'race',
    'background',
    'notes',
    'notesAuthorId',
    'goals',
    'languages',
    'experience',
    'characteristics',
    'resources',
    'sheetEffects',
    'immunities',
    'minTargets',
    'maxTargets',
    'initiative',
    'speed',
    'status',
    'reviewNote',
    'createdAt',
    'updatedAt',
];

const NEUTRAL_PARTICIPANT = [
    'abilities.initiative',
    'abilities.baseInitiative',
    'abilities.race',
    'abilities.raceId',
    'abilities.creatureType',
    'abilities.system',
    'combatStats.maxHp',
    'combatStats.currentHp',
    'combatStats.tempHp',
    'combatStats.speed',
    'combatStats.status',
    'combatStats.minTargets',
    'combatStats.maxTargets',
];

const NEUTRAL_SHEET = [
    'system',
    'systemSlot',
    'viewer',
    'review',
    'identity',
    'identity.id',
    'identity.name',
    'identity.avatar',
    'identity.race',
    'identity.raceIcon',
    'identity.raceColor',
    'hp',
    'initiative',
    'speed',
    'targets',
    'immunities',
    'languages',
    'attacks',
    'items',
    'spells',
    'story',
    'rest',
    'rest.persist',
    'rest.hp',
    'rest.dead',
    'rest.charges',
    'rest.xp',
];

const NEUTRAL_UNIT = [
    'id',
    'campaignId',
    'name',
    'raceId',
    'avatar',
    'maxHp',
    'gridSize',
    'speed',
    'initiative',
    'attacks',
    'abilities',
    'immunities',
    'minTargets',
    'maxTargets',
    'characteristics',
    'characteristics.pool',
    'createdAt',
    'sourceId',
    'sourceHash',
    'slug',
];

const NEUTRAL_ATTACK = [
    'attackerId',
    'targetId',
    'targetIds',
    'targetSegmentId',
    'attackId',
    'attackRoll',
    'attackRolls',
    'serverRoll',
    'secondRoll',
    'damageRolls',
    'secondary',
    'rerollToken',
    'riders',
    'system',
    'endTurn',
];

describe('a d6pool hero through the real character services', () => {
    it('lives without a hero build, so everything below passes without one', () => {
        expect(D6POOL_SYSTEM.heroBuild).toBeUndefined();
        expect(D6POOL_SERVER.hero).toBeUndefined();
        expect(D6POOL_UI.hero).toBeUndefined();
    });

    it('is created from its own characteristics alone', async () => {
        expect(hero).toMatchObject({
            name: 'Ada',
            characteristics: { pool: 4 },
            resources: { edge: EDGE_MAX },
        });
        expect(await campaign.db.characterInventory.findMany()).toHaveLength(1);
        expect(foreignKeys(hero, NEUTRAL_HERO)).toEqual(leaksOf('heroRow'));
    });

    it('gets no values the body and the column defaults do not give', async () => {
        const bare: Record<string, unknown> =
            await campaign.db.character.create({
                data: {
                    ...{ campaignId: 'c1', type: hero.type, name: hero.name },
                    ...{ controlledBy: 'dm', class: '', race: '' },
                    characteristics: { pool: 4 },
                    resources: { edge: EDGE_MAX },
                },
            });

        const own = ['id', 'createdAt', 'updatedAt'];

        expect(
            Object.entries(hero)
                .filter(
                    ([key, value]) =>
                        key in bare &&
                        !own.includes(key) &&
                        !isDeepStrictEqual(value, bare[key])
                )
                .map(([key]) => key)
                .sort()
        ).toEqual(leaksOf('heroDefaults'));
    });

    it('refuses a hero without them', async () => {
        await expect(
            campaign.createHero({ characteristics: { pool: 0 } })
        ).rejects.toMatchObject({ status: 400 });
    });

    it('rolls its own sheet test and logs it', async () => {
        vi.spyOn(Math, 'random')
            .mockReturnValueOnce(0.99)
            .mockReturnValueOnce(0)
            .mockReturnValueOnce(0.6)
            .mockReturnValueOnce(0);

        const data = { dice: [6, 1, 4, 1], hits: 2 };

        expect(
            await campaign.run(
                'roll',
                { kind: 'test', characteristic: 'pool' },
                hero.id
            )
        ).toEqual({ kind: 'system', data });

        expect(await campaign.db.characterLog.findMany()).toEqual([
            expect.objectContaining({ kind: 'test', data }),
        ]);
    });

    it('refuses a d20 check', async () => {
        await expect(
            campaign.run('roll', { kind: 'check', ability: 'strength' }, hero.id)
        ).rejects.toMatchObject({ status: 400 });
    });

    it('restores its pool on its own rest', async () => {
        await campaign.db.character.update({
            where: { id: hero.id },
            data: { resources: { edge: 0 } },
        });

        expect(await rest('session')).toMatchObject({
            characters: [{ id: hero.id, resources: { edge: EDGE_MAX } }],
        });
    });

    it('accepts no rest but its own, except the known leaks', async () => {
        const accepted: string[] = [];

        for (const kind of ['short', 'close', 'long'])
            await rest(kind).then(
                () => accepted.push(kind),
                () => undefined
            );

        expect(accepted.sort()).toEqual(leaksOf('rest'));
    });

    it('builds a sheet and a battle participant with its own slot', async () => {
        const sheet = await sheetOf();

        expect(D6POOL_SLOT.read(sheet.systemSlot)).toEqual({ pool: 4 });
        expect(
            [
                ...foreignKeys(sheet, NEUTRAL_SHEET),
                ...foreignKeys(sheet.identity, NEUTRAL_SHEET, 'identity.'),
                ...foreignKeys(sheet.rest ?? {}, NEUTRAL_SHEET, 'rest.'),
                ...new Set(
                    sheet.attacks.flatMap(({ toHit }) =>
                        toHit.lines.map(({ source }) => `attack.${source}`)
                    )
                ),
            ].sort()
        ).toEqual(leaksOf('sheet'));

        const participant = await campaign.participantOf(hero.id);

        expect(D6POOL_SLOT.read(participant.abilities.system)).toEqual({
            pool: 4,
        });
        expect(
            [
                ...foreignKeys(
                    participant.abilities,
                    NEUTRAL_PARTICIPANT,
                    'abilities.'
                ),
                ...foreignKeys(
                    participant.combatStats,
                    NEUTRAL_PARTICIPANT,
                    'combatStats.'
                ),
                ...foreignKeys(participant.spellcasting, [], 'spellcasting.'),
            ].sort()
        ).toEqual(leaksOf('participant'));
    });
});

describe('d6pool content through the real registry and service', () => {
    it('creates, reads, updates, lists and removes a unit', async () => {
        const { content, resources, actor, db } = campaign;

        const { units } = resources;

        const { id } = (await content.createContent(units, actor, {
            name: 'Rat',
            maxHp: 3,
            characteristics: { pool: 2 },
        })) as Unit;

        const [row] = await db.unit.findMany();

        expect(
            [
                ...foreignKeys(row, NEUTRAL_UNIT),
                ...foreignKeys(
                    row.characteristics as object,
                    NEUTRAL_UNIT,
                    'characteristics.'
                ),
            ].sort()
        ).toEqual(leaksOf('unitRow'));

        await content.updateContent(units, actor, id, {
            characteristics: { pool: 5 },
        });
        expect(await content.getContent(units, actor, id)).toMatchObject({
            name: 'Rat',
            characteristics: { pool: 5 },
        });
        expect(
            await content.listContent(units, actor, new URLSearchParams())
        ).toHaveLength(1);

        await expect(
            content.updateContent(units, actor, id, {
                characteristics: { pool: 0 },
            })
        ).rejects.toMatchObject({ status: 400 });

        await content.removeContent(units, actor, id);
        expect(await db.unit.findMany()).toEqual([]);
    });
});

describe('KNOWN_5E_LEAKS', () => {
    it('lists the 5e fields of the attack body', () => {
        expect(foreignKeys(attackBodyInputSchema.shape, NEUTRAL_ATTACK)).toEqual(
            leaksOf('attackBody')
        );
    });

    it('lists the 5e slots the contract demands', () => {
        const contract: Record<string, Record<string, 'own' | 'stub'>> =
            D6POOL_CONTRACT;

        const stubs = Object.entries(contract).flatMap(([part, slots]) =>
            Object.entries(slots)
                .filter(([, kind]) => kind === 'stub')
                .map(([slot]) => `${part}.${slot}`)
        );

        expect(stubs.sort()).toEqual(leaksOf('contract'));
    });

    it('keeps stored shapes apart from behaviour', () => {
        const groups = (section: 'storage' | 'behaviour') =>
            Object.keys(LEAK_SECTIONS[section]).sort();

        expect(Object.keys(LEAK_SECTIONS).sort()).toEqual([
            'behaviour',
            'storage',
            'waiting',
        ]);
        expect(groups('storage')).toEqual([
            'heroDefaults',
            'heroRow',
            'participant',
            'unitRow',
        ]);
        expect(groups('behaviour')).toEqual([
            'attackBody',
            'contract',
            'rest',
            'sheet',
            'ui',
        ]);
    });

    it('dates the reason of every behaviour leak that is left', () => {
        const left = Object.entries(LEAK_SECTIONS.behaviour)
            .filter(([, group]) => Object.keys(group).length)
            .map(([name]) => name);

        expect(Object.keys(LEAKS_WAITING).sort()).toEqual(left.sort());

        for (const reason of Object.values(LEAKS_WAITING))
            expect(reason).toMatch(/^\d{4}-\d{2}-\d{2}: \S/);
    });

    it('points at code that exists', () => {
        const stale = Object.values(KNOWN_5E_LEAKS)
            .flatMap((group) => Object.values(group))
            .filter((place) => {
                const [file, text] = place.split('#');

                const full = path.join(process.cwd(), file);

                return (
                    !text ||
                    !fs.existsSync(full) ||
                    !fs.readFileSync(full, 'utf8').includes(text)
                );
            });

        expect(stale).toEqual([]);
    });
});

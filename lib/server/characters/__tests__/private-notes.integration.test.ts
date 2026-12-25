/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: vi.fn(async () => undefined) },
}));

import '@/lib/server/systems/registry';
import { prisma } from '@/lib/db';
import { CHARACTER_PROGRESSION_ACTIONS } from '@/lib/server/assistant/actions/character-progression';
import { CHARACTER_ACTIONS } from '@/lib/server/assistant/actions/characters';
import {
    PARTY_ACTION,
    READ_CHARACTER_ACTION,
} from '@/lib/server/assistant/reads/party';
import type {
    AssistantActionDef,
    AssistantCaller,
} from '@/lib/server/assistant/types';
import { runCharacterOperation as runOperation } from '@/lib/server/characters/action-service';
import {
    buildSheetFor,
    loadSheetCharacter,
} from '@/lib/server/characters/core/sheet-handler';
import { runCharacterProgression } from '@/lib/server/characters/progression-service';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { parseRules } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const tag = `hero-${randomUUID().slice(0, 8)}`;

const SECRET = 'PRIVATE_PLAYER_NOTES';

const OWN = 'NOTES_OF_THE_DM';

const dm = `${tag}-dm`;

const player = `${tag}-player`;

const SYSTEMS = {
    d20: { system: { key: 'homm' } },
    wfrp: WFRP_RULES,
} as const;

type System = keyof typeof SYSTEMS;

const campaignOf = (system: System) => `${tag}-${system}`;

const heroOf = (system: System, owner: 'player' | 'dm') =>
    `${tag}-${system}-${owner}`;

const caller = (system: System): AssistantCaller => ({
    actor: {
        campaignId: campaignOf(system),
        userId: dm,
        isDM: true,
        via: 'session',
        scopes: null,
    },
    channel: 'chat',
    threadId: null,
    tokenId: null,
    locale: 'uk',
});

const read = async (
    action: AssistantActionDef,
    system: System,
    input: unknown
) => {
    if (action.effect !== 'read') throw new Error('not a read');

    return JSON.stringify(await action.execute(caller(system), input));
};

const actionOf = (id: string) => {
    const action = [
        ...CHARACTER_ACTIONS,
        ...CHARACTER_PROGRESSION_ACTIONS,
    ].find((a) => a.id === id);

    if (!action || action.effect !== 'write') throw new Error(`no ${id}`);

    return action;
};

const cleanup = async () => {
    await prisma.campaign.deleteMany({ where: { id: { startsWith: tag } } });
    await prisma.user.deleteMany({ where: { id: { startsWith: tag } } });
};

describe.skipIf(!isLocalDevDatabaseEnv())('private notes of a hero', () => {
    beforeAll(async () => {
        await prisma.user.createMany({
            data: [dm, player].map((id) => ({
                id,
                email: `${id}@example.invalid`,
                displayName: id,
            })),
        });

        for (const system of Object.keys(SYSTEMS) as System[]) {
            await prisma.campaign.create({
                data: {
                    id: campaignOf(system),
                    name: tag,
                    inviteCode: randomUUID(),
                    dmUserId: dm,
                    rules: SYSTEMS[system],
                    members: {
                        create: [
                            { userId: dm, role: 'dm' },
                            { userId: player, role: 'player' },
                        ],
                    },
                },
            });

            await prisma.character.createMany({
                data: (['player', 'dm'] as const).map((owner) => ({
                    id: heroOf(system, owner),
                    campaignId: campaignOf(system),
                    name: owner,
                    type: 'player',
                    race: 'human',
                    class: 'knight',
                    controlledBy: owner === 'dm' ? dm : player,
                    notes: owner === 'dm' ? OWN : SECRET,
                })),
            });
        }
    });

    afterAll(async () => {
        await cleanup();
        await prisma.$disconnect();
    });

    it('no query returns them unless it names the column', async () => {
        const id = heroOf('d20', 'player');

        const rows = await Promise.all([
            prisma.character.findUnique({ where: { id } }),
            prisma.character.findMany({
                where: { id },
                include: { inventory: true },
            }),
            prisma.character.update({ where: { id }, data: { level: 1 } }),
            prisma.campaign.findUnique({
                where: { id: campaignOf('d20') },
                include: { characters: true },
            }),
            prisma.$transaction((tx) =>
                tx.character.findFirst({ where: { id } })
            ),
        ]);

        for (const row of rows) {
            expect(row).toBeTruthy();
            expect(JSON.stringify(row)).not.toMatch(/"notes"/);
        }
    });

    it.each(['d20', 'wfrp'] as const)(
        '%s: the assistant shows the DM only the notes of a hero of their own',
        async (system) => {
            const party = await read(PARTY_ACTION, system, {});

            expect(party).toContain(OWN);
            expect(party).not.toContain(SECRET);

            expect(
                await read(READ_CHARACTER_ACTION, system, {
                    id: heroOf(system, 'player'),
                })
            ).not.toMatch(/PRIVATE|"notes"/);
            expect(
                await read(READ_CHARACTER_ACTION, system, {
                    id: heroOf(system, 'dm'),
                })
            ).toContain(OWN);
        }
    );

    it('a preview carries neither the notes nor their hash', async () => {
        const characterId = heroOf('d20', 'player');

        for (const [id, input] of [
            ['characters.patch', { characterId, name: 'New name' }],
            ['characters.resources', { characterId, reset: true }],
        ] as const) {
            const preview = await actionOf(id).prepare(caller('d20'), input);

            expect(JSON.stringify(preview)).not.toMatch(/PRIVATE|"notes/);
        }
    });

    it('a level-up answers the DM without them', async () => {
        const result = await runCharacterProgression(
            caller('d20').actor,
            'level-up',
            { characterId: heroOf('d20', 'player') }
        );

        expect(result.data).toMatchObject({ level: 2 });
        expect(JSON.stringify(result)).not.toMatch(/PRIVATE|"notes"/);
    });

    it('the sheet and the hero read give them to the controller alone', async () => {
        const campaign = {
            maxLevel: 20,
            rules: parseRules(SYSTEMS.d20),
        };

        const row = await loadSheetCharacter(heroOf('d20', 'player'));

        if (!row) throw new Error('no hero');

        const sheetFor = async (isOwner: boolean) =>
            (await buildSheetFor(row, { isDM: !isOwner, isOwner }, campaign))
                .story.notes;

        expect(await sheetFor(false)).toBeNull();
        expect(await sheetFor(true)).toBe(SECRET);

        const get = (owner: 'player' | 'dm') =>
            runOperation(caller('d20').actor, 'get', {
                characterId: heroOf('d20', owner),
            });

        expect((await get('player')).data).not.toHaveProperty('notes');
        expect((await get('dm')).data).toMatchObject({ notes: OWN });
    });

    it('a hero given to somebody else leaves the notes behind', async () => {
        const characterId = heroOf('wfrp', 'player');

        const notesOf = async () =>
            (
                await prisma.character.findUniqueOrThrow({
                    where: { id: characterId },
                    select: { notes: true },
                })
            ).notes;

        const patch = (controlledBy: string) =>
            runOperation(caller('wfrp').actor, 'patch', {
                characterId,
                controlledBy,
            });

        await patch(player);
        expect(await notesOf()).toBe(SECRET);

        await patch(dm);
        expect(await notesOf()).toBeNull();
    });
});

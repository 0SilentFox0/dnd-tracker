/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: vi.fn(async () => undefined) },
}));

import '@/lib/server/systems/registry';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import type { RestInput } from '@/lib/schemas/out-of-combat';
import { awardExperience } from '@/lib/server/characters/core/experience-handler';
import { restParty } from '@/lib/server/characters/core/rest-handler';
import { withCharacterOperation } from '@/lib/server/characters/operation-context';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const tag = `partyrow-${randomUUID().slice(0, 8)}`;

const OTHER = `${tag}-other`;

const FIGHTER = `${tag}-fighter`;

const UNTOUCHED = `${tag}-untouched`;

const FOREIGN = `${tag}-foreign`;

const playable = (rules: Ruleset): Ruleset => ({
    ...rules,
    outOfCombat: { ...rules.outOfCombat, persistResources: true, xp: true },
});

const D20 = playable({ ...DEFAULT_RULES, classes: { enabled: true } });

const WFRP = playable(WFRP_RULES);

const effect = (id: string, flag?: string) => ({
    id,
    spellId: id,
    name: id,
    casterId: 'hag',
    casterName: 'Hag',
    expiresAt: 100_000,
    ...(flag && { modifiers: [{ kind: 'flag', flag }] }),
});

const wand = { used: 3, rest: 'long' };

const horn = { used: 1, rest: 'short' };

const relic = { used: 1, rest: null };

interface Case {
    experience: number;
    resources: object;
    short: object;
    long: object;
    characteristics: object;
    session: object;
    sheetEffects?: object[];
    keptEffects?: object[];
    level?: number;
}

/** What each hero has and, written out by hand, what each kind of rest leaves. */
const CASES: Record<string, Case> = {
    [`${tag}-1`]: {
        experience: 0,
        level: 4,
        resources: { hp: 3, hitDiceSpent: { [FIGHTER]: 4 }, exhaustion: 2 },
        short: {
            hp: 3,
            hitDiceSpent: { [FIGHTER]: 4 },
            exhaustion: 2,
            shortRestOpen: true,
        },
        long: { hitDiceSpent: { [FIGHTER]: 2 }, exhaustion: 1 },
        characteristics: { fate: 1 },
        session: {
            hp: 3,
            hitDiceSpent: { [FIGHTER]: 4 },
            exhaustion: 2,
            fortune: 1,
        },
    },
    [`${tag}-2`]: {
        experience: 100,
        resources: { hp: 7, slotsSpent: { '1': 2, pact: 1 } },
        short: { hp: 7, slotsSpent: { '1': 2 }, shortRestOpen: true },
        long: {},
        characteristics: { fate: 2 },
        session: { hp: 7, slotsSpent: { '1': 2, pact: 1 }, fortune: 2 },
    },
    [`${tag}-3`]: {
        experience: 2500,
        resources: { hp: 0, dead: true },
        short: { hp: 0, dead: true },
        long: { hp: 0, dead: true },
        characteristics: { fate: 3 },
        session: { hp: 0, dead: true, fortune: 3 },
    },
    [`${tag}-4`]: {
        experience: 6400,
        resources: { tempHp: 5, charges: { wand, horn, relic } },
        short: { tempHp: 5, charges: { wand, relic }, shortRestOpen: true },
        long: { charges: { relic } },
        characteristics: { fate: 4 },
        session: { tempHp: 5, charges: { wand, horn, relic }, fortune: 4 },
    },
    [`${tag}-5`]: {
        experience: 50,
        resources: { hp: 4, slotsSpent: { '3': 1 } },
        short: { hp: 4, slotsSpent: { '3': 1 } },
        long: { hp: 4, slotsSpent: { '3': 1 } },
        characteristics: { fate: 5 },
        session: { hp: 4, slotsSpent: { '3': 1 }, fortune: 5 },
        sheetEffects: [effect('curse', 'noRestBenefit'), effect('blessing')],
        keptEffects: [effect('blessing')],
    },
    [`${tag}-6`]: {
        experience: 7,
        resources: { hp: 9, exhaustion: 1, fortune: 2 },
        short: { hp: 9, exhaustion: 1, fortune: 2, shortRestOpen: true },
        long: {},
        characteristics: { fate: 6 },
        session: { hp: 9, exhaustion: 1, fortune: 6 },
        sheetEffects: [effect('light')],
    },
};

const PARTY = Object.keys(CASES);

const accessOf = (rules: Ruleset) =>
    ({
        userId: tag,
        isDM: true,
        campaign: { id: tag, maxLevel: 20, rules },
    }) as unknown as CampaignAccessResult;

const json = (value: unknown) => value as Prisma.InputJsonValue;

async function rows() {
    const all = await prisma.character.findMany({
        where: { campaignId: { in: [tag, OTHER] } },
    });

    return Object.fromEntries(all.map((row) => [row.id, row]));
}

type Rows = Awaited<ReturnType<typeof rows>>;

/** Every column of every hero: the listed ones changed as told, all others and all other heroes did not. */
function expectRows(
    before: Rows,
    after: Rows,
    changed: (id: string) => Partial<Rows[string]>
) {
    for (const id of PARTY) {
        const { updatedAt, ...row } = after[id];

        const { updatedAt: was, ...old } = before[id];

        expect(row).toEqual({ ...old, ...changed(id) });
        expect(updatedAt.getTime()).toBeGreaterThan(was.getTime());
        expect(Math.abs(Date.now() - updatedAt.getTime())).toBeLessThan(60_000);
    }

    expect(after[UNTOUCHED]).toEqual(before[UNTOUCHED]);
    expect(after[FOREIGN]).toEqual(before[FOREIGN]);
}

const rest = (rules: Ruleset, kind: RestInput['kind'], characterIds = PARTY) =>
    withCharacterOperation(tag, 'rest', { characterIds }, () =>
        restParty(accessOf(rules), { kind, characterIds })
    );

const award = (amount: number, split: boolean, characterIds = PARTY) =>
    withCharacterOperation(tag, 'experience', { characterIds }, () =>
        awardExperience(accessOf(D20), { characterIds, amount, split })
    );

const useRules = (rules: Ruleset) =>
    prisma.campaign.update({
        where: { id: tag },
        data: { gameMinutes: 0, rules: json(rules) },
    });

describe.skipIf(!isLocalDevDatabaseEnv())('party writes: every row', () => {
    beforeAll(async () => {
        await prisma.user.create({
            data: { id: tag, email: `${tag}@test.invalid`, displayName: tag },
        });

        for (const id of [tag, OTHER])
            await prisma.campaign.create({
                data: {
                    id,
                    name: id,
                    inviteCode: id,
                    dmUserId: tag,
                    rules: json(D20),
                },
            });

        await prisma.gameClass.create({
            data: { id: FIGHTER, campaignId: tag, name: 'Fighter', hitDie: 10 },
        });
    });

    beforeEach(async () => {
        await prisma.character.deleteMany({
            where: { campaignId: { in: [tag, OTHER] } },
        });
        await useRules(D20);

        const hero = (id: string, campaignId: string, from: Case) => ({
            id,
            campaignId,
            type: CharacterType.PLAYER,
            status: CharacterStatus.ACTIVE,
            controlledBy: tag,
            name: id,
            class: 'fighter',
            race: 'human',
            level: from.level ?? 1,
            classes: from.level ? [{ classId: FIGHTER, level: from.level }] : [],
            experience: from.experience,
            resources: json(from.resources),
            characteristics: json(from.characteristics),
            sheetEffects: json(from.sheetEffects ?? []),
            updatedAt: new Date(0),
        });

        const [first] = Object.values(CASES);

        await prisma.character.createMany({
            data: [
                ...PARTY.map((id) => hero(id, tag, CASES[id])),
                hero(UNTOUCHED, tag, first),
                hero(FOREIGN, OTHER, first),
            ],
        });
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({ where: { id: { in: [tag, OTHER] } } });
        await prisma.user.deleteMany({ where: { id: tag } });
        await prisma.$disconnect();
    });

    it.each(['short', 'long'] as const)('%s rest', async (kind) => {
        const before = await rows();

        await rest(D20, kind);

        expectRows(before, await rows(), (id) => ({
            resources: CASES[id][kind] as Prisma.JsonValue,
            sheetEffects: (CASES[id].keptEffects ??
                CASES[id].sheetEffects ??
                []) as Prisma.JsonValue,
        }));
    });

    it('a new session refills the pool of a module from the hero it belongs to', async () => {
        await useRules(WFRP);

        const before = await rows();

        await rest(WFRP, 'session');

        expectRows(before, await rows(), (id) => ({
            resources: CASES[id].session as Prisma.JsonValue,
        }));
    });

    it('an XP reward, then a penalty that stops some heroes at zero', async () => {
        const before = await rows();

        await award(1000, true);

        const up = [166, 266, 2666, 6566, 216, 173];

        const rewarded = await rows();

        expectRows(before, rewarded, (id) => ({
            experience: up[PARTY.indexOf(id)],
        }));

        await award(-200, false);

        const down = [0, 66, 2466, 6366, 16, 0];

        expectRows(before, await rows(), (id) => ({
            experience: down[PARTY.indexOf(id)],
        }));
    });

    it('a hero of another campaign in the list stops both, and nobody changes', async () => {
        const before = await rows();

        const mixed = [...PARTY, FOREIGN];

        await expect(rest(D20, 'long', mixed)).rejects.toMatchObject({
            status: 400,
        });
        await expect(award(100, false, mixed)).rejects.toMatchObject({
            status: 400,
        });

        expect(await rows()).toEqual(before);
    });
});

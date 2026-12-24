import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { LEGACY_CHARACTERS } from '../rules/legacy-fixtures';
import { expectGolden, inBoth } from './golden';
import { CAMPAIGN, grimRules } from './grim-pack';
import { HEROES, type HeroPlan, PENDING } from './hero-plans';
import {
    draftHero,
    heroParticipant,
    type HeroRow,
    operate,
    storedHero,
} from './heroes';
import { memoryDb } from './memory-db';

import { fakeModule } from '@/lib/test/fake-modules';
import { describeCharacterLog } from '@/lib/utils/characters/resources/describe-log';
import { unsafeCast } from '@/lib/utils/common/cast';
import { mulberry32 } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

// the career class of a pack row is known by its translated name
vi.unmock('@/lib/i18n/translator');
vi.mock('next/cache', () => ({
    unstable_cache: <T>(load: T) => load,
    revalidateTag: () => {},
}));

const db = memoryDb();

fakeModule('@/lib/db', () => ({ prisma: db }));

beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 1) });
    vi.spyOn(Math, 'random').mockImplementation(mulberry32(7));
});

const heroes = new Map<string, string>();

async function forge(plan: HeroPlan) {
    const rules = grimRules(plan.edition);

    const draft = await draftHero(rules, plan.draft);

    expect(draft, plan.draft.name).toMatchObject({ status: 200 });

    const id = String(draft.body.id);

    heroes.set(plan.draft.name, id);

    const drafted = structuredClone(await storedHero(db, id));

    await db.character.update({
        where: { id },
        data: {
            status: 'active',
            experience: plan.experience,
            knownSpells: plan.knownSpells ?? [],
            ...(plan.draft.name === 'Hex Caster' && { resources: PENDING }),
        },
    });
    await db.characterInventory.update({
        where: { characterId: id },
        data: { equipped: plan.equipped },
    });

    // one player may keep one draft only
    await db.character.update({ where: { id }, data: { type: 'npc_hero' } });

    const steps: unknown[] = [];

    for (const [name, body, who] of plan.steps)
        steps.push({ name, result: await operate(rules, name, id, body, who) });

    return { drafted, steps };
}

describe.each(HEROES)('$draft.name ($edition)', (plan) => {
    const name = plan.draft.name.toLowerCase().replace(' ', '-');

    it('is drafted and grows by the character operations', async () => {
        expectGolden(`hero-${name}-steps`, await forge(plan));
    });
});

describe('a downtime period', () => {
    it.each(['canon5e', 'legacy'] as const)(
        'passes for the heroes of %s and is undone',
        async (edition) => {
            const ids = HEROES.filter((h) => h.edition === edition).map(
                (h) => heroes.get(h.draft.name)!
            );

            const rules = grimRules(edition);

            await db.campaign.update({
                where: { id: CAMPAIGN },
                data: { rules: unsafeCast(rules), maxLevel: 20 },
            });

            const period = await operate(rules, 'downtime.period', '', {
                days: 14,
                characterIds: ids,
            });

            const { periodId } = period as { periodId: string };

            const undone = await operate(rules, 'downtime.period.undo', '', {
                periodId,
                characterIds: ids,
            });

            const again = await operate(rules, 'downtime.period', '', {
                days: 5,
                characterIds: ids,
            });

            expectGolden(`downtime-${edition}`, { period, undone, again });
        }
    );
});

async function sheetAndBattle(rules: Ruleset, row: HeroRow) {
    const participant = await heroParticipant(rules, row);

    const { characteristics } = row;

    return {
        sheet: ruleSystemOf(rules).characteristics.sheetBlock({
            characteristics,
            resources: unsafeCast(row.resources ?? {}),
            participant,
            rules,
        }),
        participant,
    };
}

describe.each(HEROES)('$draft.name ($edition) afterwards', (plan) => {
    const name = plan.draft.name.toLowerCase().replace(' ', '-');

    it('has the same sheet, attacks and battle participant', async () => {
        const row = await storedHero(db, heroes.get(plan.draft.name)!);

        const { characteristics, resources, inventory } = row;

        expectGolden(`hero-${name}`, {
            row: { characteristics, resources, inventory },
            ...(await sheetAndBattle(grimRules(plan.edition), row)),
        });
    });
});

it.each(['canon5e', 'legacy'] as const)(
    'reads the heroes saved before the split the same (%s)',
    async (edition) => {
        const rules = grimRules(edition);

        const out: Record<string, unknown> = {};

        for (const { name, characteristics } of LEGACY_CHARACTERS)
            out[name] = await sheetAndBattle(rules, {
                id: 'saved',
                name: 'Saved',
                race: 'Lowlander',
                characteristics: unsafeCast(characteristics),
            });

        expectGolden(`saved-heroes-${edition}`, out);
    }
);

describe('the character journal', () => {
    it('reads the same in both languages', () => {
        const rules = grimRules('canon5e');

        const lines = db.characterLog.rows.map((row) => {
            const { key, params, textParams } = describeCharacterLog(
                unsafeCast(row),
                rules
            );

            return {
                ...row,
                text: inBoth({
                    message: key,
                    params: { ...params, ...textParams },
                }),
            };
        });

        expect(lines.length).toBeGreaterThan(20);
        expectGolden('character-journal', {
            lines,
            inventory: db.inventoryLog.rows,
        });
    });
});

afterAll(() => vi.useRealTimers());

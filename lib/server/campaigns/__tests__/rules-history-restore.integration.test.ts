import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { updateCampaignRules } from '@/lib/server/campaigns/rules/rules';
import {
    listRulesVersions,
    readRulesVersion,
} from '@/lib/server/campaigns/rules-history/read';
import { restoreRulesVersion } from '@/lib/server/campaigns/rules-history/restore';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { fieldFingerprint } from '@/lib/utils/content/edit-patch';
import { editViewOf } from '@/lib/utils/rules/builder/edit-view';
import { parseRules, type RulesetPatch } from '@/lib/utils/rules/schema';
import { withModule } from '@/lib/utils/rules/systems/catalog';
import { diffRules } from '@/lib/utils/rules-history/diff';

const marker = `rules-restore-${randomUUID()}`;

const dm = `${marker}-dm`;

const START = { system: { key: 'dnd5e' } };

let campaignId = '';

const actor = () => sessionDmActor(campaignId, dm);

// each edit is its own version: the api source never merges
const edit = (patch: RulesetPatch) =>
    updateCampaignRules(actor(), patch, 'api');

const stored = async () =>
    (
        await prisma.campaign.findUniqueOrThrow({
            where: { id: campaignId },
            select: { rules: true },
        })
    ).rules;

const restore = async (number: number) => {
    const preview = await readRulesVersion(actor(), String(number));

    return restoreRulesVersion(actor(), String(number), {
        expected: preview.expected,
    });
};

const condition = {
    key: 'custom:curse' as const,
    name: 'Curse',
    description: '',
    markers: [],
};

const addBattle = (status: string) =>
    prisma.battleScene.create({
        data: {
            campaignId,
            name: marker,
            status,
            rules: { system: { key: 'dnd5e' } },
        },
    });

describe.skipIf(!isLocalDevDatabaseEnv())('rules rollback', () => {
    beforeAll(async () => {
        await prisma.user.create({
            data: {
                id: dm,
                email: `${dm}@example.invalid`,
                displayName: marker,
            },
        });
    });

    beforeEach(async () => {
        await prisma.campaign.deleteMany({ where: { name: marker } });
        campaignId = (
            await prisma.campaign.create({
                data: {
                    name: marker,
                    dmUserId: dm,
                    inviteCode: randomUUID(),
                    rules: START,
                },
            })
        ).id;
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({ where: { name: marker } });
        await prisma.user.deleteMany({ where: { id: dm } });
    });

    it('lists the versions with the current one marked', async () => {
        await edit({ criticals: { critOn: 19 } });

        const list = await listRulesVersions(actor());

        expect(list.map((v) => [v.number, v.source, v.isCurrent])).toEqual([
            [2, 'api', true],
            [1, 'initial', false],
        ]);
        expect(list[0].author).toMatchObject({ id: dm });
        expect(list[0].changed).toEqual(['criticals.critOn']);
    });

    it('previews what the rollback then does', async () => {
        await edit({ criticals: { critOn: 19 } });
        await edit({ criticals: { effects: false } });

        const made = await readRulesVersion(actor(), '2');

        expect(made.made?.map((c) => c.item)).toEqual(['critOn']);
        expect(made.restore.changes.map((c) => c.item)).toEqual(['effects']);
        expect((await readRulesVersion(actor(), '1')).made).toBeNull();

        const { restore: planned } = await readRulesVersion(actor(), '2');

        const before = parseRules(await stored());

        await restore(2);

        expect(diffRules(before, parseRules(await stored()))).toEqual(
            planned.changes
        );
    });

    it('adds a version and can itself be rolled back', async () => {
        await edit({ criticals: { critOn: 19 } });

        const view = await restore(1);

        expect(view.criticals.critOn).toBe(20);
        expect(await stored()).toEqual(START);

        const list = await listRulesVersions(actor());

        expect(list.map((v) => [v.number, v.source, v.restoredFrom])).toEqual([
            [3, 'rollback', 1],
            [2, 'api', null],
            [1, 'initial', null],
        ]);

        await restore(2);

        expect(await stored()).toMatchObject({ criticals: { critOn: 19 } });
    });

    it('refuses a preview that is out of date', async () => {
        await edit({ criticals: { critOn: 19 } });

        const { expected } = await readRulesVersion(actor(), '1');

        await edit({ criticals: { critOn: 18 } });

        const before = await stored();

        await expect(
            restoreRulesVersion(actor(), '1', { expected })
        ).rejects.toMatchObject({
            message: API_ERRORS.RULES_CHANGED,
            status: 409,
        });
        expect(await stored()).toEqual(before);
    });

    it('keeps a condition a spell uses', async () => {
        await edit({ conditions: { custom: [condition] } });
        await prisma.spell.create({
            data: {
                campaignId,
                name: marker,
                type: 'target',
                damageType: 'damage',
                spellEffects: [{ condition: condition.key }],
            },
        });

        const preview = await readRulesVersion(actor(), '1');

        expect(preview.restore.warnings).toEqual([
            { code: 'conditionsKept', names: ['Curse'] },
        ]);

        const view = await restore(1);

        expect(view.conditions.custom?.map((c) => c.key)).toEqual([
            condition.key,
        ]);
    });

    it('keeps the system of a campaign with a creature', async () => {
        await edit({ system: { key: 'homm' } });
        await prisma.unit.create({ data: { campaignId, name: marker } });

        await expect(restore(1)).rejects.toMatchObject({
            message: API_ERRORS.SYSTEM_LOCKED,
            status: 409,
        });
    });

    it('waits for the battle only when the modules change', async () => {
        await edit({ criticals: { critOn: 19 } });
        await edit({
            system: {
                modules: withModule(START.system, 'lair', false).modules as
                    string[],
            },
        });

        const battle = await addBattle('active');

        await expect(restore(2)).rejects.toMatchObject({
            message: API_ERRORS.SYSTEM_MODULES_IN_BATTLE,
            status: 409,
        });

        await edit({ criticals: { critOn: 18 } });
        await restore(3);

        expect(await stored()).toMatchObject({ criticals: { critOn: 19 } });
        expect(
            await prisma.battleScene.findUniqueOrThrow({
                where: { id: battle.id },
                select: { rules: true },
            })
        ).toEqual({ rules: { system: { key: 'dnd5e' } } });
    });

    it('keeps a mechanic of a module that is off without blocking later saves', async () => {
        const mechanics = {
            list: [
                {
                    id: 'm',
                    name: 'Rally',
                    enabled: true,
                    appliesTo: 'all',
                    ability: {
                        id: 'a',
                        name: 'Rally',
                        trigger: { event: 'turnStart' },
                        effects: [{ kind: 'stabilize' }],
                    },
                },
            ],
        };

        // the version's module list is unreadable, so this one stays: `stabilize` has no module
        await prisma.campaign.update({
            where: { id: campaignId },
            data: {
                rules: {
                    system: withModule(START.system, 'deathsaves', false),
                } as object,
            },
        });

        const old = {
            system: { key: 'dnd5e', modules: ['gone'] },
            customMechanics: mechanics,
        };

        await prisma.campaignRulesVersion.create({
            data: {
                campaignId,
                number: 1,
                rules: old,
                rulesHash: 'old',
                size: 1,
                source: 'initial',
            },
        });

        const preview = await readRulesVersion(actor(), '1');

        expect(preview.restore.warnings).toContainEqual({
            code: 'mechanicsOff',
            names: ['Rally'],
        });

        await restore(1);

        const view = await edit({ criticals: { critOn: 19 } });

        expect(view.customMechanics.list.map((m) => m.id)).toEqual(['m']);
        expect(view.criticals.critOn).toBe(19);
    });

    it('a draft opened before the rollback conflicts instead of overwriting', async () => {
        await edit({ criticals: { critOn: 19 } });

        const draft = editViewOf(parseRules(await stored()));

        await restore(1);

        await expect(
            edit({
                criticals: { critOn: 18 },
                _base: { criticals: fieldFingerprint(draft.criticals) },
            })
        ).rejects.toMatchObject({
            message: API_ERRORS.CONTENT_CHANGED,
            status: 409,
        });
        expect(await stored()).toEqual(START);
    });

    it('tells a version equal to the current rules', async () => {
        await edit({ criticals: { critOn: 19 } });
        await restore(1);

        expect((await readRulesVersion(actor(), '1')).same).toBe(true);
        expect((await readRulesVersion(actor(), '2')).same).toBe(false);
    });

    it.each(['0', 'abc', '99', '99999999999'])(
        'has no version %s',
        async (number) => {
            await expect(
                readRulesVersion(actor(), number)
            ).rejects.toMatchObject({
                message: API_ERRORS.RULES_VERSION_NOT_FOUND,
                status: 404,
            });
        }
    );
});

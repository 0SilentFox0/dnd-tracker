import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { contentLayer, invalidateCampaignLayer } from '@/lib/db/content-layer';
import { createScopedDatabase } from '@/lib/server/content/write-context';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const scoped = createScopedDatabase(raw.$extends(contentLayer()));

vi.mock('@/lib/db', () => ({
    get prisma() {
        return scoped;
    },
}));

import '@/lib/server/systems/registry';
import { loadCharacterContext } from '@/lib/server/battles/participant/load-character-context';
import type { CharacterFromPrisma } from '@/lib/utils/battle/types/participant';
import { parseRules } from '@/lib/utils/rules/schema';
import { branchLevelNodeId, buildTreeJson } from '@/systems/skilltrees/rules/tree';
import { resolveLearnedSpellsAndMastery } from '@/systems/skilltrees/server/participant/learned-spells';

const marker = `learned-${randomUUID()}`;

const RACE = 'Mages';

const template = `${marker}-tpl`;

const campaigns = {
    layered: `${marker}-layered`,
    own: `${marker}-own`,
};

const rules = parseRules({ system: { key: 'homm' } });

const spell = (prefix: string, name: string, group: string) => ({
    id: `${prefix}-${name}`,
    name,
    level: 1,
    type: 'damage',
    damageType: 'fire',
    groupId: `${prefix}-${group}`,
});

/** "chaos" is reached through the branch, "runes" only through the learned skill, "light" is not learned. */
const content = (prefix: string) => ({
    groups: ['chaos', 'runes', 'light'].map((name) => ({
        id: `${prefix}-${name}`,
        name,
    })),
    spells: [
        spell(prefix, 'bolt', 'chaos'),
        spell(prefix, 'glyph', 'runes'),
        spell(prefix, 'heal', 'light'),
    ],
    mainSkill: {
        id: `${prefix}-main`,
        name: 'Chaos',
        color: 'red',
        spellGroupId: `${prefix}-chaos`,
    },
    skill: {
        id: `${prefix}-skill`,
        name: 'Chaos, Basics',
        spellGroupId: `${prefix}-runes`,
    },
    tree: {
        id: `${prefix}-tree`,
        race: RACE,
        skills: buildTreeJson({
            race: RACE,
            branches: [
                {
                    id: `${prefix}-main`,
                    name: 'Chaos',
                    color: 'red',
                    levels: { basic: `${prefix}-skill` },
                },
            ],
        }) as object,
    },
});

const campaign = (id: string, extra: object = {}) =>
    raw.campaign.create({
        data: {
            id,
            name: id,
            dmUserId: marker,
            inviteCode: randomUUID(),
            ...extra,
        },
    });

async function heroWithSkill(campaignId: string, prefix: string) {
    const id = `${campaignId}-hero`;

    await raw.character.create({
        data: {
            id,
            campaignId,
            type: 'player',
            controlledBy: marker,
            name: 'Mira',
            class: 'Mage',
            race: RACE,
            level: 3,
        },
    });
    await raw.skillTreeProgress.create({
        data: {
            characterId: id,
            progress: {
                [`${prefix}-tree`]: {
                    unlockedSkills: [
                        branchLevelNodeId(`${prefix}-main`, 'basic'),
                    ],
                },
            },
        },
    });
}

async function learnedIn(campaignId: string) {
    const character = (await raw.character.findUniqueOrThrow({
        where: { id: `${campaignId}-hero` },
    })) as CharacterFromPrisma;

    const { context } = await loadCharacterContext(character, {
        maxLevel: 20,
        rules,
    });

    const { knownSpells } = await resolveLearnedSpellsAndMastery({
        character,
        knownSpells: [],
        context,
    });

    return {
        loaded: context.spells.map((s) => s.id).sort(),
        known: knownSpells.sort(),
    };
}

describe.skipIf(!isLocalDevDatabaseEnv())('spells of a learned skill', () => {
    beforeAll(async () => {
        await raw.user.create({
            data: {
                id: marker,
                email: `${marker}@example.invalid`,
                displayName: marker,
            },
        });
        await campaign(template);
        await campaign(campaigns.layered, {
            baseSourceId: template,
            baseVersion: 1,
        });
        await campaign(campaigns.own);

        const base = content(template);

        const version = { sourceCampaignId: template, validFrom: 1 };

        const dated = { ...version, updatedAt: new Date() };

        await raw.spellGroupBase.createMany({
            data: base.groups.map((g) => ({ ...g, ...version })),
        });
        await raw.spellBase.createMany({
            data: base.spells.map((s) => ({ ...s, ...version })),
        });
        await raw.mainSkillBase.create({
            data: { ...base.mainSkill, ...dated },
        });
        await raw.skillBase.create({ data: { ...base.skill, ...version } });
        await raw.skillTreeBase.create({ data: { ...base.tree, ...version } });
        await raw.spell.create({
            data: {
                ...spell(template, 'homebrew', 'chaos'),
                campaignId: campaigns.layered,
            },
        });
        await heroWithSkill(campaigns.layered, template);

        const own = content(campaigns.own);

        const campaignId = campaigns.own;

        await raw.spellGroup.createMany({
            data: own.groups.map((g) => ({ ...g, campaignId })),
        });
        await raw.spell.createMany({
            data: own.spells.map((s) => ({ ...s, campaignId })),
        });
        await raw.mainSkill.create({ data: { ...own.mainSkill, campaignId } });
        await raw.skill.create({ data: { ...own.skill, campaignId } });
        await raw.skillTree.create({ data: { ...own.tree, campaignId } });
        await heroWithSkill(campaigns.own, campaigns.own);

        invalidateCampaignLayer();
    });

    afterAll(async () => {
        const mine = { startsWith: marker };

        await raw.character.deleteMany({ where: { id: mine } });

        for (const table of [
            raw.spellBase,
            raw.spellGroupBase,
            raw.mainSkillBase,
            raw.skillBase,
            raw.skillTreeBase,
        ] as (typeof raw.spellBase)[])
            await table.deleteMany({ where: { sourceCampaignId: template } });

        for (const table of [
            raw.spell,
            raw.skill,
            raw.mainSkill,
            raw.spellGroup,
            raw.skillTree,
            raw.campaign,
        ] as (typeof raw.spell)[])
            await table.deleteMany({ where: { id: mine } });

        await raw.user.deleteMany({ where: { id: marker } });
        await raw.$disconnect();
    });

    it('come from the template base and from the rows the campaign added', async () => {
        const expected = ['bolt', 'glyph', 'homebrew'].map(
            (name) => `${template}-${name}`
        );

        expect(await learnedIn(campaigns.layered)).toEqual({
            loaded: expected,
            known: expected,
        });
    });

    it('come from the own rows of a campaign without a base', async () => {
        const expected = ['bolt', 'glyph'].map(
            (name) => `${campaigns.own}-${name}`
        );

        expect(await learnedIn(campaigns.own)).toEqual({
            loaded: expected,
            known: expected,
        });
    });
});

import type { Character } from '@prisma/client';
import { vi } from 'vitest';

import { memoryDb } from './memory-db';

import { D6POOL_SYSTEM } from '@/lib/__tests__/fixtures/d6pool/definition';
import { D6POOL_SERVER } from '@/lib/__tests__/fixtures/d6pool/server';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';

const CAMPAIGN = 'c1';

const DM = 'dm';

/** A campaign on the d6pool base over an in-memory database; every call goes through the real registries. The caller mocks the meta root with `withD6poolMeta`. */
export async function d6poolCampaign() {
    // the global setup loaded these modules before the mock of the meta root
    vi.resetModules();

    const { fakeModule } = await import('@/lib/test/fake-modules');

    const db = memoryDb();

    fakeModule('@/lib/db', () => ({ prisma: db }));

    const { installModules } = await import('@/lib/utils/rules/systems/lookup');

    const { installServerModules } = await import(
        '@/lib/server/systems/lookup'
    );

    // before the shipped roots: they resolve every known base as they load
    installModules({ d6pool: D6POOL_SYSTEM });
    installServerModules({ d6pool: D6POOL_SERVER });

    const { CHARACTER_OPERATIONS } = await import(
        '@/lib/server/characters/operations/registry'
    );

    const { CONTENT_RESOURCES } = await import(
        '@/lib/server/content/resources'
    );

    const content = await import('@/lib/server/content/service');

    const { runCharacterOperation } = await import(
        '@/lib/server/characters/operation-runner'
    );

    const { buildCharacterParticipant } = await import(
        '@/lib/server/characters/participant'
    );

    const { sessionDmActor } = await import('@/lib/utils/api/access/actor');

    const { parseRules } = await import('@/lib/utils/rules/schema');

    const rules = parseRules({
        system: { key: 'd6pool' },
        outOfCombat: { persistResources: true },
    });

    await db.user.create({ data: { id: DM, email: 'dm@example.com', displayName: 'DM' } as never });
    await db.campaign.create({
        data: {
            id: CAMPAIGN,
            name: 'Pool',
            inviteCode: 'pool',
            dmUserId: DM,
            rules,
        } as never,
    });

    await db.campaignMember.create({
        data: { campaignId: CAMPAIGN, userId: DM, role: 'dm' } as never,
    });

    const actor = sessionDmActor(CAMPAIGN, DM);

    const access = {
        userId: DM,
        isDM: true,
        campaign: {
            id: CAMPAIGN,
            kind: 'campaign',
            maxLevel: 20,
            rules,
            allowPlayerEdit: false,
        },
        role: 'dm',
    } satisfies CampaignAccessResult;

    const run = async (name: string, input: unknown, characterId = '') => {
        const op = CHARACTER_OPERATIONS[name];

        return runCharacterOperation(
            op,
            { campaignId: CAMPAIGN, characterId, actor, access },
            op.schema.parse(input)
        );
    };

    return {
        db,
        rules,
        actor,
        resources: CONTENT_RESOURCES,
        content,
        run,
        createHero: async (over: object = {}) =>
            (await run('create', {
                name: 'Ada',
                type: 'npc_hero',
                controlledBy: '',
                characteristics: { pool: 4 },
                ...over,
            })) as Character,
        async participantOf(id: string) {
            const row = await db.character.findUniqueOrThrow({
                where: { id },
                include: { inventory: true },
            });

            const { participant } = await buildCharacterParticipant(row, {
                maxLevel: access.campaign.maxLevel,
                rules,
            });

            return participant;
        },
    };
}

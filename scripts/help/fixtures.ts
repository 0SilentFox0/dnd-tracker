import { createHash } from 'node:crypto';

import '@/lib/server/systems/registry';
import '@/lib/utils/rules/systems/registry';
import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import {
    CampaignKind,
    CampaignRole,
    CampaignStatus,
    CampaignVisibility,
    DEMO_PROVISIONING_STATUS,
} from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { getTranslator } from '@/lib/i18n/translate/translator';
import type { ShotDef } from '@/lib/onboarding/help/shots';
import { createCampaignFromBundle } from '@/lib/server/campaigns/lifecycle/create-campaign';
import { deleteCampaignRows } from '@/lib/server/campaigns/lifecycle/delete-campaign-rows';
import { DEMO_RULES, demoPack } from '@/lib/server/demo/pack';
import { buildDemoCampaign } from '@/lib/server/demo/seed/build';
import { demoIds } from '@/lib/server/demo/seed/ids';
import { templateLocaleWhere } from '@/lib/server/templates/locale-filter';
import { prepareCampaignSource } from '@/lib/server/templates/publish/prepare-source';
import { localizedDefaultAttacks } from '@/lib/utils/rules/defaults';
import { templateKeyWhere } from '@/lib/utils/templates/registry';

export type FixtureKey = 'demo' | 'demo-player' | 'grim';

export type FixtureVars = Record<string, string>;

/** Stands in as the DM where the shots need the signed-in user as a player. A local row, not an account. */
const NARRATOR = {
    id: 'help-shots-narrator',
    email: 'narrator@help-shots.invalid',
    displayName: 'Narrator',
};

export function fixtureKeyOf({
    id,
    fixture,
    role,
}: Pick<ShotDef, 'id' | 'fixture' | 'role'>): FixtureKey {
    if (role === 'dm') return fixture;

    if (fixture === 'demo') return 'demo-player';

    throw new Error(`${id}: there is no player fixture for “${fixture}”`);
}

/** The id marks a campaign as the script's own: no other campaign is ever written */
const campaignIdOf = (userId: string, key: FixtureKey) =>
    `helpshots${createHash('sha1').update(userId).digest('hex').slice(0, 16)}${key.replace('-', '')}`;

async function isReady(campaignId: string) {
    const row = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { status: true },
    });

    if (row?.status !== DEMO_PROVISIONING_STATUS) return !!row;

    // a previous run stopped halfway
    await deleteCampaignRows(prisma, campaignId);

    return false;
}

async function buildDemo(
    campaignId: string,
    { dmId, name }: { dmId: string; name: string }
) {
    const { description, credits, maxLevel } = demoPack().campaign;

    await createCampaignFromBundle({
        userId: dmId,
        name,
        description,
        bundle: null,
        system: DEMO_RULES.system,
        contentLocale: 'en',
        defaultAttacks: localizedDefaultAttacks(
            await getTranslator('en', 'rules')
        ),
        settings: { maxLevel, allowPlayerEdit: false },
        fields: { id: campaignId, status: DEMO_PROVISIONING_STATUS, credits },
    });
    await buildDemoCampaign({ campaignId, userId: dmId });
}

const activate = (campaignId: string, name: string) =>
    prisma.campaign.update({
        where: { id: campaignId },
        data: { name, status: CampaignStatus.ACTIVE },
    });

async function ensureDm(campaignId: string, userId: string) {
    const name = 'Help screenshots (demo)';

    if (await isReady(campaignId)) return;

    await buildDemo(campaignId, { dmId: userId, name });
    await activate(campaignId, name);
}

async function ensurePlayer(campaignId: string, userId: string) {
    const name = 'Help screenshots (player)';

    if (await isReady(campaignId)) return;

    await prisma.user.upsert({
        where: { id: NARRATOR.id },
        create: NARRATOR,
        update: {},
    });
    await buildDemo(campaignId, { dmId: NARRATOR.id, name });
    await prisma.campaignMember.create({
        data: { campaignId, userId, role: CampaignRole.PLAYER },
    });
    await prisma.character.update({
        where: { id: demoIds(campaignId).characters.scout },
        data: { controlledBy: userId },
    });
    await activate(campaignId, name);
}

async function ensureGrim(campaignId: string, userId: string) {
    if (await isReady(campaignId)) return;

    const template = await prisma.campaign.findFirst({
        where: {
            kind: CampaignKind.TEMPLATE,
            visibility: CampaignVisibility.OFFICIAL,
            AND: [templateKeyWhere(['grim-d100']), templateLocaleWhere()],
        },
        select: { id: true },
    });

    if (!template)
        throw new Error('Official template “grim-d100” was not found.');

    const source = await prepareCampaignSource(prisma, template.id, {
        userId,
        contentLocale: 'en',
        mode: 'create',
    });

    await createCampaignFromBundle({
        userId,
        name: 'Help screenshots (Grim)',
        bundle: source.bundle,
        createdFromId: source.id,
        sourceVersion: source.contentVersion,
        layer: source.layer,
        contentLocale: source.contentLocale,
        fields: { id: campaignId },
    });
}

const ENSURE = {
    demo: ensureDm,
    'demo-player': ensurePlayer,
    grim: ensureGrim,
} satisfies Record<FixtureKey, unknown>;

export async function ensureFixture(
    userId: string,
    key: FixtureKey
): Promise<FixtureVars> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
    });

    if (!user)
        throw new Error(
            'The signed-in user is not in the local database: open the local app with this account once.'
        );

    const id = campaignIdOf(userId, key);

    await ENSURE[key](id, userId);
    await invalidateCampaignLists([userId]);

    if (key === 'grim') return { id };

    const ids = demoIds(id);

    return {
        id,
        battleId: ids.battles.grove,
        heroId: ids.characters.scout,
    };
}

export const disconnect = () => prisma.$disconnect();

import { createHash } from 'node:crypto';

import '@/lib/server/systems/registry';
import '@/lib/utils/rules/systems/registry';
import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import {
    CampaignKind,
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
import type { Redaction } from '@/scripts/help/capture';
import type { Claims } from '@/scripts/help/session';
import {
    asPlayer,
    ensureNarrator,
    NARRATOR,
    stageFixture,
} from '@/scripts/help/staging';

export type FixtureKey =
    | 'demo'
    | 'demo-player'
    | 'newcomer'
    | 'grim'
    | 'heroes'
    | 'blank';

export type FixtureVars = Record<string, string>;

export function fixtureKeyOf({
    id,
    fixture,
    role,
}: Pick<ShotDef, 'id' | 'fixture' | 'role'>): FixtureKey {
    if (fixture === 'newcomer' && role === 'player') return 'newcomer';

    if (role === 'dm' && fixture !== 'newcomer') return fixture;

    if (fixture === 'demo') return 'demo-player';

    throw new Error(`${id}: there is no ${role} fixture for “${fixture}”`);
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

async function buildForPlayer(
    campaignId: string,
    { userId, name, hero }: { userId: string; name: string; hero: boolean }
) {
    await ensureNarrator();
    await buildDemo(campaignId, { dmId: NARRATOR.id, name });
    await asPlayer(campaignId, userId);

    if (hero)
        await prisma.character.update({
            where: { id: demoIds(campaignId).characters.scout },
            data: { controlledBy: userId },
        });

    await activate(campaignId, name);
}

async function ensurePlayer(campaignId: string, userId: string) {
    if (!(await isReady(campaignId)))
        await buildForPlayer(campaignId, {
            userId,
            name: 'Help screenshots (player)',
            hero: true,
        });
}

async function ensureNewcomer(campaignId: string, userId: string) {
    if (!(await isReady(campaignId)))
        await buildForPlayer(campaignId, {
            userId,
            name: 'Help screenshots (new player)',
            hero: false,
        });
}

async function ensureFromTemplate(
    campaignId: string,
    { userId, key, name }: { userId: string; key: string; name: string }
) {
    if (await isReady(campaignId)) return;

    const template = await prisma.campaign.findFirst({
        where: {
            kind: CampaignKind.TEMPLATE,
            visibility: CampaignVisibility.OFFICIAL,
            AND: [templateKeyWhere([key]), templateLocaleWhere()],
        },
        select: { id: true },
    });

    if (!template) throw new Error(`Official template “${key}” was not found.`);

    const source = await prepareCampaignSource(prisma, template.id, {
        userId,
        contentLocale: 'en',
        mode: 'create',
    });

    await createCampaignFromBundle({
        userId,
        name,
        bundle: source.bundle,
        createdFromId: source.id,
        sourceVersion: source.contentVersion,
        layer: source.layer,
        contentLocale: source.contentLocale,
        fields: { id: campaignId },
    });
}

const ensureGrim = (campaignId: string, userId: string) =>
    ensureFromTemplate(campaignId, {
        userId,
        key: 'grim-d100',
        name: 'Help screenshots (Grim)',
    });

const ensureHeroes = (campaignId: string, userId: string) =>
    ensureFromTemplate(campaignId, {
        userId,
        key: 'heroes-homm',
        name: 'Help screenshots (Heroes)',
    });

async function ensureBlank(campaignId: string, userId: string) {
    if (await isReady(campaignId)) return;

    await createCampaignFromBundle({
        userId,
        name: 'Help screenshots (blank)',
        bundle: null,
        system: DEMO_RULES.system,
        contentLocale: 'en',
        fields: { id: campaignId },
    });
}

const ENSURE = {
    demo: ensureDm,
    'demo-player': ensurePlayer,
    newcomer: ensureNewcomer,
    grim: ensureGrim,
    heroes: ensureHeroes,
    blank: ensureBlank,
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

    const extras = await stageFixture(id, { key, userId });

    await invalidateCampaignLists([userId]);

    if (key === 'grim' || key === 'heroes' || key === 'blank')
        return { ...extras, id };

    const ids = demoIds(id);

    return {
        ...extras,
        id,
        battleId: ids.battles.grove,
        heroId: ids.characters.scout,
    };
}

/** What a capture must blank: the values of the signed-in account, from its token and its row */
export async function redactionOf(claims: Claims): Promise<Redaction> {
    const user = await prisma.user.findUnique({
        where: { id: claims.sub },
        select: { email: true, displayName: true, avatar: true },
    });

    const meta = claims.user_metadata ?? {};

    const strings = (...values: unknown[]) =>
        values.filter(
            (v): v is string => typeof v === 'string' && v.length > 2
        );

    const invites = await prisma.campaign.findMany({
        where: { members: { some: { userId: claims.sub } } },
        select: { inviteCode: true },
    });

    const emails = strings(user?.email, claims.email);

    const names = strings(user?.displayName, meta.full_name, meta.name).flatMap(
        (name) => [name, ...strings(...name.split(/\s+/))]
    );

    const bySize = (a: string, b: string) => b.length - a.length;

    return {
        replace: [
            ...invites
                .filter((row) => row.inviteCode)
                .map((row): [string, string] => [
                    row.inviteCode ?? '',
                    'ABC123',
                ]),
            ...emails.map((v): [string, string] => [v, 'dm@example.com']),
            ...[...new Set([...names, ...emails.map((v) => v.split('@')[0])])]
                .sort(bySize)
                .map((v): [string, string] => [v, 'Game Master']),
        ],
        avatars: strings(user?.avatar, meta.avatar_url, meta.picture),
    };
}

export const disconnect = () => prisma.$disconnect();

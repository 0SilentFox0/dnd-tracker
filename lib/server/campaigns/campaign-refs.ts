import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import type { ModuleVocabId } from '@/lib/utils/rules/systems/vocab';

type RefId = string | null | undefined;

export type CampaignRefKind =
    | 'spell'
    | 'spellGroup'
    | 'mainSkill'
    | 'skill'
    | ModuleVocabId<'abilitySources'>
    | 'race'
    | 'feat';

export type CampaignRefs = Partial<Record<CampaignRefKind, RefId | RefId[]>>;

type Counter = (campaignId: string, ids: string[]) => Promise<number>;

export type RefKindSpec = { count: Counter; message: string };

/** Ref kinds a system owns; each key is a name in the `refs` it passes next to the core kinds */
export type ExtraRefKinds = Record<string, RefKindSpec>;

const REF_KINDS: Record<CampaignRefKind, RefKindSpec> =
    {
        spell: {
            count: (campaignId, ids) =>
                prisma.spell.count({ where: { campaignId, id: { in: ids } } }),
            message: API_ERRORS.FOREIGN_SPELL,
        },
        spellGroup: {
            count: (campaignId, ids) =>
                prisma.spellGroup.count({
                    where: { campaignId, id: { in: ids } },
                }),
            message: API_ERRORS.FOREIGN_SPELL_GROUP,
        },
        mainSkill: {
            count: (campaignId, ids) =>
                prisma.mainSkill.count({
                    where: { campaignId, id: { in: ids } },
                }),
            message: API_ERRORS.FOREIGN_MAIN_SKILL,
        },
        skill: {
            count: (campaignId, ids) =>
                prisma.skill.count({ where: { campaignId, id: { in: ids } } }),
            message: API_ERRORS.FOREIGN_SKILL,
        },
        artifactSet: {
            count: (campaignId, ids) =>
                prisma.artifactSet.count({
                    where: { campaignId, id: { in: ids } },
                }),
            message: API_ERRORS.FOREIGN_ARTIFACT_SET,
        },
        race: {
            count: (campaignId, ids) =>
                prisma.race.count({ where: { campaignId, id: { in: ids } } }),
            message: API_ERRORS.FOREIGN_RACE,
        },
        feat: {
            count: (campaignId, ids) =>
                prisma.feat.count({ where: { campaignId, id: { in: ids } } }),
            message: API_ERRORS.FOREIGN_FEAT,
        },
    };

/** Ids of `next` not yet stored in `prev` (a JSON column value), so stale stored ids never block a save. */
export function addedIds(
    next: string[] | undefined,
    prev: unknown
): string[] | undefined {
    if (next === undefined) return undefined;

    const known = new Set(Array.isArray(prev) ? prev : []);

    return next.filter((id) => !known.has(id));
}

/** First foreign ref's message, or null. FK guarantees a referenced row exists, not that it belongs to this campaign. */
export async function foreignCampaignRef<E extends ExtraRefKinds = Record<never, never>>(
    campaignId: string,
    refs: CampaignRefs & Partial<Record<keyof E, RefId | RefId[]>>,
    extra?: E
): Promise<string | null> {
    const kinds: Record<string, RefKindSpec> = { ...REF_KINDS, ...extra };

    const checks = (Object.entries(refs) as Array<[string, RefId | RefId[]]>)
        .map(([kind, value]) => ({
            kind,
            ids: [
                ...new Set([value].flat().filter((id): id is string => !!id)),
            ],
        }))
        .filter(({ ids }) => ids.length > 0);

    const counts = await Promise.all(
        checks.map(({ kind, ids }) => kinds[kind].count(campaignId, ids))
    );

    const failed = checks.find(({ ids }, i) => counts[i] < ids.length);

    return failed ? kinds[failed.kind].message : null;
}

export async function assertCampaignRefs<E extends ExtraRefKinds = Record<never, never>>(
    campaignId: string,
    refs: CampaignRefs & Partial<Record<keyof E, RefId | RefId[]>>,
    extra?: E
): Promise<void> {
    const message = await foreignCampaignRef(campaignId, refs, extra);

    if (message) throw new ContentError(message, 400);
}

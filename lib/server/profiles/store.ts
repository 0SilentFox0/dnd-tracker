import type { Prisma } from '@prisma/client';

import { fromJson, jsonContentInput } from '@/lib/utils/common/records/json';
import type { PageFacts } from '@/types/campaign/rich-page';
import type { RichDoc } from '@/types/campaign/scenario';

const EMPTY_DOC: RichDoc = { type: 'doc', content: [] };

export interface ProfileValues {
    lore: RichDoc;
    facts: PageFacts;
    gallery: string[];
}

type JsonColumns = Record<keyof ProfileValues, Prisma.JsonValue>;

type VersionedRow = JsonColumns & { version: number };

type ProfileData = Partial<
    Record<keyof ProfileValues, ReturnType<typeof jsonContentInput>>
>;

/** The rows of one kind of profile: its own table and the released base one */
export interface ProfileTable<Id> {
    /** the field that names the entity: { unitId }, { spellId } */
    named: (id: string) => Id;
    find: (campaignId: string, id: string) => Promise<VersionedRow | null>;
    findVersion: (
        campaignId: string,
        id: string
    ) => Promise<{ version: number } | null>;
    findReleased: (
        sourceCampaignId: string,
        id: string,
        version: number
    ) => Promise<JsonColumns | null>;
    findBase: (campaignId: string) => Promise<{
        baseSourceId: string | null;
        baseVersion: number | null;
    } | null>;
    create: (
        campaignId: string,
        id: string,
        data: ProfileData
    ) => Promise<VersionedRow>;
    update: (
        campaignId: string,
        id: string,
        expectedVersion: number,
        data: ProfileData
    ) => Promise<VersionedRow>;
}

/** The released rows that hold at a version of the base */
export const releasedAt = (version: number) => ({
    validFrom: { lte: version },
    OR: [{ validTo: null }, { validTo: { gt: version } }],
});

const jsonField = <T>(v: T | undefined) =>
    v === undefined ? undefined : jsonContentInput(v);

const toData = (patch: Partial<ProfileValues>): ProfileData => ({
    lore: jsonField(patch.lore),
    facts: jsonField(patch.facts),
    gallery: jsonField(patch.gallery),
});

export function profileStore<Id>(table: ProfileTable<Id>) {
    type Profile = Id & ProfileValues & { version: number };

    const toProfile = (
        id: string,
        row: JsonColumns,
        version: number
    ): Profile => ({
        ...table.named(id),
        lore: fromJson<RichDoc>(row.lore),
        facts: fromJson<PageFacts>(row.facts),
        gallery: fromJson<string[]>(row.gallery),
        version,
    });

    const empty = (id: string): Profile => ({
        ...table.named(id),
        lore: EMPTY_DOC,
        facts: { tags: [], fields: [], text: EMPTY_DOC },
        gallery: [],
        version: 0,
    });

    async function readReleased(campaignId: string, id: string) {
        const campaign = await table.findBase(campaignId);

        if (!campaign?.baseSourceId || campaign.baseVersion == null)
            return null;

        return table.findReleased(
            campaign.baseSourceId,
            id,
            campaign.baseVersion
        );
    }

    /** Local row, else (layered campaign) the published base row at its baseVersion, else empty; version 0 = no local row */
    async function read(campaignId: string, id: string): Promise<Profile> {
        const row = await table.find(campaignId, id);

        if (row) return toProfile(id, row, row.version);

        const base = await readReleased(campaignId, id);

        return base ? toProfile(id, base, 0) : empty(id);
    }

    async function readVersion(campaignId: string, id: string) {
        const row = await table.findVersion(campaignId, id);

        return row?.version ?? 0;
    }

    /** Returns null on a version mismatch (stale write or a concurrent first save). */
    async function save(
        campaignId: string,
        id: string,
        expectedVersion: number,
        patch: Partial<ProfileValues>
    ): Promise<Profile | null> {
        const first = expectedVersion === 0;

        let data: ProfileData;

        if (first) {
            const { lore, facts, gallery } = await read(campaignId, id);

            data = toData({ lore, facts, gallery, ...patch });
        } else data = toData(patch);

        try {
            const row = first
                ? await table.create(campaignId, id, data)
                : await table.update(campaignId, id, expectedVersion, data);

            return toProfile(id, row, row.version);
        } catch (e) {
            if ((e as { code?: string }).code === (first ? 'P2002' : 'P2025'))
                return null;

            throw e;
        }
    }

    return { empty, read, readVersion, save };
}

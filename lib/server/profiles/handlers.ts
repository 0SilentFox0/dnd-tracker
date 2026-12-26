import { NextResponse } from 'next/server';
import type { z } from 'zod';

import type { ProfileValues } from './store';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { saveBumpingVersion } from '@/lib/server/profiles/save-bumping';
import { errorResponse } from '@/lib/utils/api/api-response';
import { withAccess, withDM } from '@/lib/utils/api/as-dm';
import { parseBody } from '@/lib/utils/api/parse-body';
import { richDocImageSrcs } from '@/lib/utils/scenario/rich-doc-images';

type Update = Partial<ProfileValues> & { expectedVersion: number };

interface ProfileKind<P extends ProfileValues> {
    noun: string;
    schema: z.ZodType<Update>;
    /** 404 or 403 for an entity that is not of the campaign */
    owned: (campaignId: string, id: string) => Promise<unknown>;
    store: {
        read: (campaignId: string, id: string) => Promise<P>;
        readVersion: (campaignId: string, id: string) => Promise<number>;
        save: (
            campaignId: string,
            id: string,
            expectedVersion: number,
            patch: Partial<ProfileValues>
        ) => Promise<P | null>;
    };
    ownedPath: (campaignId: string, url: string) => unknown;
    conflict: string;
    /** What a player is shown; without it the profile is the DM's alone */
    forPlayer?: (profile: P) => P;
}

export function profileHandlers<P extends ProfileValues>({
    noun,
    schema,
    owned,
    store,
    ownedPath,
    conflict,
    forPlayer,
}: ProfileKind<P>) {
    const read = async (campaignId: string, id: string, isDM: boolean) => {
        const found = await owned(campaignId, id);

        if (found instanceof NextResponse) return found;

        const profile = await store.read(campaignId, id);

        return NextResponse.json(
            isDM || !forPlayer
                ? { profile, canEdit: true }
                : { profile: forPlayer(profile), canEdit: false }
        );
    };

    const get = (campaignId: string, id: string) => {
        const action = `read ${noun} profile`;

        return forPlayer
            ? withAccess(campaignId, action, ({ isDM }) =>
                  read(campaignId, id, isDM)
              )
            : withDM(campaignId, action, () => read(campaignId, id, true));
    };

    const put = (req: Request, campaignId: string, id: string) =>
        withDM(campaignId, `save ${noun} profile`, async () => {
            const found = await owned(campaignId, id);

            if (found instanceof NextResponse) return found;

            const body = await parseBody(schema, req);

            if (body instanceof NextResponse) return body;

            const { expectedVersion, ...patch } = body;

            const submitted = [
                ...(patch.gallery ?? []),
                ...[patch.lore, patch.facts?.text].flatMap((doc) =>
                    doc ? richDocImageSrcs(doc) : []
                ),
            ];

            if (submitted.length) {
                const current = await store.read(campaignId, id);

                const known = new Set([
                    ...current.gallery,
                    ...richDocImageSrcs(current.lore),
                    ...richDocImageSrcs(current.facts.text),
                ]);

                if (
                    submitted.some(
                        (url) =>
                            !known.has(url) && !ownedPath(campaignId, url)
                    )
                )
                    return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);
            }

            const saved = await saveBumpingVersion(campaignId, () =>
                store.save(campaignId, id, expectedVersion, patch)
            );

            if (!saved)
                return errorResponse(conflict, 409, {
                    currentVersion: await store.readVersion(campaignId, id),
                });

            return NextResponse.json({ profile: saved, canEdit: true });
        });

    return { get, put };
}

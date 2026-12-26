import { withCampaignContentWrite } from './write';
import { afterContentCommit } from './write-context';

import 'server-only';
import { invalidateReference } from '@/lib/cache/tags';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { assertCan } from '@/lib/server/content/access';
import type {
    AnyContentResource,
    FindPurpose,
} from '@/lib/server/content/define-resource';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import {
    assertKindActive,
    isKindActive,
} from '@/lib/server/content/kind-active';
import { unreferencedGuard } from '@/lib/server/content/referenced';
import type { Actor } from '@/lib/utils/api/actor';
import { NEED } from '@/lib/utils/api/need';
import {
    EDIT_BASE_KEY,
    type EditBase,
    staleFields,
} from '@/lib/utils/content/edit-patch';

const write = <T>(
    _r: AnyContentResource,
    actor: Actor,
    callback: () => Promise<T>
) => withCampaignContentWrite(actor.campaignId, callback);

async function found(
    r: AnyContentResource,
    actor: Actor,
    id: string | undefined,
    purpose: FindPurpose
) {
    if (!id) throw new ContentError(r.notFound, 404);

    const row = await r.find(actor, id, purpose);

    if (!row) throw new ContentError(r.notFound, 404);

    return row;
}

const item = (r: AnyContentResource, row: unknown) =>
    r.toItem ? r.toItem(row) : row;

const invalidate = (r: AnyContentResource, actor: Actor) => {
    if (r.invalidates.length > 0)
        afterContentCommit(() =>
            invalidateReference(r.invalidates, actor.campaignId)
        );
};

export async function listContent(
    r: AnyContentResource,
    actor: Actor,
    query: URLSearchParams
) {
    assertCan(actor, NEED.read(r.access.list));

    if (!(await isKindActive(r.kind, actor))) return [];

    return r.list(actor, query);
}

export async function getContent(
    r: AnyContentResource,
    actor: Actor,
    id: string
) {
    assertCan(actor, NEED.read(r.access.item));

    await assertKindActive(r.kind, actor);

    const row = await found(r, actor, id, 'read');

    return item(r, row);
}

export async function createContent(
    r: AnyContentResource,
    actor: Actor,
    raw: unknown
) {
    assertCan(actor, NEED.write);

    await assertKindActive(r.kind, actor);

    let data = parseInput(r.schemas.create, raw);

    if (r.prepareCreate) data = await r.prepareCreate(actor, data);

    const created = await write(r, actor, () => r.create(actor, data));

    invalidate(r, actor);

    return item(r, created);
}

/** The base an editor sends beside its fields; API callers send none */
function splitBase(raw: unknown) {
    if (!raw || typeof raw !== 'object' || !(EDIT_BASE_KEY in raw))
        return { body: raw };

    const { [EDIT_BASE_KEY]: base, ...body } = raw as Record<string, unknown>;

    return { base: base as EditBase | null, body };
}

/** A field changed elsewhere since the editor was seeded is a conflict, not overwritten */
function assertUnchanged(
    r: AnyContentResource,
    existing: unknown,
    { base, body }: ReturnType<typeof splitBase>
) {
    if (!base || typeof base !== 'object') return;

    const current = (r.editView ? r.editView(existing) : item(r, existing)) as
        | Record<string, unknown>
        | undefined;

    const stale = Object.entries(
        staleFields(base, body as Record<string, unknown>, current ?? {})
    );

    if (stale.length > 0)
        throw new ContentError(
            API_ERRORS.CONTENT_CHANGED,
            409,
            stale.map(([field, now]) => ({
                path: [field],
                message: API_ERRORS.CONTENT_CHANGED,
                current: now,
            }))
        );
}

export async function updateContent(
    r: AnyContentResource,
    actor: Actor,
    id: string,
    raw: unknown
) {
    assertCan(actor, NEED.write);

    await assertKindActive(r.kind, actor);

    const sent = splitBase(raw);

    raw = sent.body;

    if (r.prepareUpdate) {
        const existing = await found(r, actor, id, 'write');

        raw = await r.prepareUpdate(
            actor,
            existing,
            parseInput(r.schemas.update, raw)
        );
    }

    const updated = await write(r, actor, async () => {
        const existing = await found(r, actor, id, 'write');

        assertUnchanged(r, existing, sent);

        return r.update(actor, existing, parseInput(r.schemas.update, raw));
    });

    invalidate(r, actor);

    return item(r, updated);
}

export async function removeContent(
    r: AnyContentResource,
    actor: Actor,
    id: string
): Promise<void> {
    assertCan(actor, NEED.write);

    await assertKindActive(r.kind, actor);

    await write(r, actor, async () => {
        await r.remove(
            actor,
            await found(r, actor, id, 'write'),
            unreferencedGuard(actor.campaignId, r.kind, id)
        );

        if (prisma.compendiumEntry)
            await prisma.compendiumEntry.deleteMany({
                where: {
                    campaignId: actor.campaignId,
                    kind: r.kind,
                    localId: id,
                },
            });
    });

    invalidate(r, actor);
}

export async function removeAllContent(
    r: AnyContentResource,
    actor: Actor
): Promise<number> {
    assertCan(actor, NEED.writeAll);

    await assertKindActive(r.kind, actor);

    if (!r.removeAll)
        throw new ContentError(API_ERRORS.METHOD_NOT_ALLOWED, 405);

    const deleted = await write(r, actor, async () => {
        const count = await r.removeAll!(actor);

        if (prisma.compendiumEntry)
            await prisma.compendiumEntry.deleteMany({
                where: { campaignId: actor.campaignId, kind: r.kind },
            });

        return count;
    });

    invalidate(r, actor);

    return deleted;
}

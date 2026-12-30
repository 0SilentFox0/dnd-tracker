import type { ZodType } from 'zod';

import 'server-only';
import type { ReferenceKindValue } from '@/lib/cache/tags';
import type { ContentKind } from '@/lib/constants/content/kinds';
import type { AccessLevel, Actor } from '@/lib/utils/api/access/actor';

export type { ContentKind } from '@/lib/constants/content/kinds';

export type ContentHttp = {
    collection: readonly ('GET' | 'POST' | 'DELETE')[];
    item: readonly ('GET' | 'PATCH' | 'DELETE')[];
};

export type FindPurpose = 'read' | 'write';

export interface ContentResource<
    Row = unknown,
    Create = unknown,
    Update = unknown,
> {
    kind: ContentKind;
    /** list item fields besides id and name/title, for content_list */
    listFields: readonly string[];
    /** dynamic segment name of the item route folder */
    idParam: string;
    label: string;
    description: string;
    /** path under /api/campaigns/{id} */
    path: string;
    schemas: {
        create: ZodType<Create>;
        update: ZodType<Update>;
        query?: ZodType;
        /** narrower create body for API docs (tracks: YouTube only) */
        apiCreate?: ZodType;
    };
    /** Create/update body limit when BODY_LIMITS.default is not enough */
    maxBodyBytes?: number;
    /** extra error statuses beyond 400/401/403/404, for API docs */
    errors?: readonly (409 | 422)[];
    access: { list: AccessLevel; item: AccessLevel };
    invalidates: readonly ReferenceKindValue[];
    notFound: string;
    list(actor: Actor, query: URLSearchParams): Promise<unknown>;
    /** scoped to actor.campaignId; null when missing or in another campaign */
    find(actor: Actor, id: string, purpose: FindPurpose): Promise<Row | null>;
    toItem?(row: Row): unknown;
    /** The shape an editor is seeded from, for the conflict check; absent means `toItem` */
    editView?(row: Row): object;
    /** Links the row stands for but does not store as text (tracks: a YouTube id) */
    linksOf?(row: Row): string[];
    /** External preparation (e.g. image storage) runs before taking the content-write lock. */
    prepareCreate?(actor: Actor, input: Create): Promise<Create>;
    prepareUpdate?(actor: Actor, existing: Row, input: Update): Promise<Update>;
    /** The effects of a body or of a stored row, for the dry run of an import; absent means its `abilities` */
    effectOwnersOf?(
        value: Create | Update | Row
    ): readonly { effects: readonly { kind: string }[] }[] | undefined;
    /** side-effect-free validation run for dry-run import rows */
    checkImport?(actor: Actor, input: Create | Update): Promise<void>;
    /** Ranges of the rule system outside abilities; `stored` values pass as they are */
    checkLimits?(
        actor: Actor,
        input: Create | Update,
        stored: Row | null
    ): Promise<void>;
    create(actor: Actor, input: Create): Promise<Row>;
    update(actor: Actor, existing: Row, input: Update): Promise<Row>;
    /** `assertUnreferenced` (from the service) throws 409 while module data still references the row */
    remove(
        actor: Actor,
        existing: Row,
        assertUnreferenced?: () => Promise<void>
    ): Promise<void>;
    /** Methods the module content dispatcher serves; absent = the kind has its own route files */
    http?: ContentHttp;
    /** absent → bulk delete is not offered (405) */
    removeAll?(actor: Actor): Promise<number>;
}

export const defineResource = <Row, Create, Update>(
    def: ContentResource<Row, Create, Update>
) => def;

/** A resource of any kind: its rows and inputs are opaque, only its own methods read them */
export type AnyContentResource = ContentResource;

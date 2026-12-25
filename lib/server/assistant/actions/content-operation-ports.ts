import { operationBasis } from './content-basis';
import { contentOperationState } from './content-preview';
import { importLinks } from './saved-links';
import { defaultSourcePreview, type SourceSelection } from './source-preview';

import 'server-only';
import type { Locale } from '@/lib/i18n/config';
import {
    type ContentOperationId,
    runContentOperation,
} from '@/lib/server/content/operation-service';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import type { Actor } from '@/lib/utils/api/actor';

export type Deps = {
    snapshot?: (actor: Actor) => Promise<unknown>;
    guard?: <T>(id: string, fn: () => Promise<T>) => Promise<T>;
    invoke?: (
        id: ContentOperationId,
        actor: Actor,
        input: unknown,
        locale: Locale | null
    ) => Promise<unknown>;
    sourcePreview?: (actor: Actor, input: unknown) => Promise<SourceSelection>;
    importLinks?: typeof importLinks;
};

export type Ports = {
    invoke: NonNullable<Deps['invoke']>;
    guard: NonNullable<Deps['guard']>;
    loadState: typeof contentOperationState;
    basis: typeof operationBasis;
    sourcePreview: NonNullable<Deps['sourcePreview']>;
    importLinks: NonNullable<Deps['importLinks']>;
};

type OperationState = Awaited<ReturnType<typeof contentOperationState>>;

export function resolvePorts(deps: Deps): Ports {
    const { snapshot } = deps;

    return {
        invoke: deps.invoke ?? runContentOperation,
        guard: deps.guard ?? ((id, fn) => withCampaignRuntimeWrite(id, fn)),
        loadState: snapshot
            ? async (actor) => (await snapshot(actor)) as OperationState
            : contentOperationState,
        basis: snapshot ?? operationBasis,
        sourcePreview: deps.sourcePreview ?? defaultSourcePreview,
        importLinks: deps.importLinks ?? importLinks,
    };
}

import { contentOperationState } from './content-preview';
import { contentSnapshot } from './content-snapshot';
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
    operationState?: (
        actor: Actor,
        state: unknown,
        operation: string,
        input: Record<string, unknown>
    ) => Promise<unknown>;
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
    snapshot: NonNullable<Deps['snapshot']>;
    loadState: NonNullable<Deps['operationState']>;
    sourcePreview: NonNullable<Deps['sourcePreview']>;
    importLinks: NonNullable<Deps['importLinks']>;
};

export function resolvePorts(deps: Deps): Ports {
    return {
        invoke: deps.invoke ?? runContentOperation,
        guard: deps.guard ?? ((id, fn) => withCampaignRuntimeWrite(id, fn)),
        snapshot: deps.snapshot ?? contentSnapshot,
        loadState:
            deps.operationState ??
            (deps.snapshot
                ? async (_actor, state) => state
                : (actor, _state, operation, input) =>
                      contentOperationState(actor, operation, input)),
        sourcePreview: deps.sourcePreview ?? defaultSourcePreview,
        importLinks: deps.importLinks ?? importLinks,
    };
}

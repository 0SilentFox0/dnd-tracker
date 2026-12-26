import type { SystemServer } from './types';

import 'server-only';
import {
    type Addon,
    composeParts,
    CompositionError,
} from '@/lib/utils/rules/systems/composition/compose';

const singleDraftsOwner = (addon: Addon<SystemServer>): Addon<SystemServer> => ({
    ...addon,
    build: (prev) => {
        const part = addon.build(prev);

        if (part.drafts !== undefined && prev.drafts !== undefined)
            throw new CompositionError(
                `${addon.id}: drafts already has an owner`
            );

        return part;
    },
});

const withHeroProgress = (server: SystemServer): SystemServer => {
    const readers = server.heroProgress ?? [];

    const { balance } = server;

    if (readers.length === 0 || !balance) return server;

    const { heroPower } = balance;

    return {
        ...server,
        balance: {
            ...balance,
            heroPower: (input) =>
                heroPower({
                    ...input,
                    progress: readers
                        .map((read) => read(input))
                        .find((p) => p !== undefined),
                }),
        },
    };
};

export const composeServer = (
    base: SystemServer,
    addons: readonly Addon<SystemServer>[]
): SystemServer =>
    withHeroProgress(
        composeParts(base, addons.map(singleDraftsOwner), {
            dictionaries: [
                'operations',
                'legacyInput',
                'battle',
                'contentKinds',
                'content.operations',
                'content.abilityOwners',
                'content.updateErrors',
                'content.embeds',
                'content.schemaTargets',
                'content.mediaKinds',
                'content.readActions',
                'content.aliases',
                'content.template.missingRef',
                'content.template.rowError',
                'content.template.deleteError',
                'content.template.resultError',
                'content.template.localize',
                'content.template.afterSyncUpdate',
                'content.template.usageSelect',
                'content.template.usageRows',
                'dmPages',
                'routes.campaign',
                'routes.character',
                'ai.heroSelect',
                'ai.toolNotes',
            ],
        })
    );

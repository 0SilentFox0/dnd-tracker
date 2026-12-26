import {
    COMPENDIUM_NEED,
    COMPENDIUM_READ_INPUTS,
    readCompendiumSummary,
} from './compendium-reads';
import { buildAssistantHandoff, HANDOFF_INPUTS } from './navigation';

import 'server-only';
import type { AssistantActionDef } from '@/lib/server/assistant/types';

export {
    COMPENDIUM_READ_INPUTS,
    type CompendiumRead,
    readCompendiumSummary,
} from './compendium-reads';
export { buildAssistantHandoff, HANDOFF_INPUTS } from './navigation';

/** They all open the compendium page */
const COMPENDIUM_HANDOFFS: ReadonlySet<string> = new Set([
    'compendium-read',
    'compendium-preview',
    'compendium-confirm',
    'source-notes',
]);

const handoffs: AssistantActionDef[] = Object.entries(HANDOFF_INPUTS).map(
    ([kind, input]) => ({
        id: `handoff.${kind}`,
        title: `Open in the app: ${kind}`,
        description: `Returns a link to open ${kind} in the app; the human finishes the step there.`,
        input,
        need: {
            access: 'dm',
            scope:
                kind === 'credentials' || kind === 'player-draft'
                    ? 'campaign:read'
                    : [
                            'content-import',
                            'content-copy',
                            'ai-map',
                            'compendium-preview',
                            'compendium-confirm',
                            'source-notes',
                        ].includes(kind)
                      ? 'content:write'
                      : kind === 'slide-upload'
                        ? 'show:write'
                        : kind === 'track-upload'
                          ? 'content:write'
                          : 'campaign:read',
            sessionOnly: true,
        },
        ...(COMPENDIUM_HANDOFFS.has(kind) && { compendium: true as const }),
        effect: 'handoff',
        execute: async (caller, raw) =>
            buildAssistantHandoff(caller.actor, kind, raw, caller.locale),
    })
);

/** Source-note text is intentionally absent from model-callable reads. Only the explicit UI selection invokes the session helper above. */
export const HANDOFF_ACTIONS: readonly AssistantActionDef[] = [
    ...handoffs,
    ...(['options', 'reports', 'entries'] as const).map(
        (operation): AssistantActionDef => ({
            id: `compendium.${operation}`,
            title: `Compendium: ${operation}`,
            description:
                'A permitted short summary; the human picks full materials and notes in the app.',
            input: COMPENDIUM_READ_INPUTS[operation],
            need: COMPENDIUM_NEED,
            compendium: true,
            effect: 'read',
            handoff: async (caller) =>
                caller.actor.via === 'token'
                    ? buildAssistantHandoff(
                          caller.actor,
                          'source-notes',
                          {},
                          caller.locale
                      )
                    : null,
            execute: (caller, raw) =>
                readCompendiumSummary(caller.actor, operation, raw),
        })
    ),
];

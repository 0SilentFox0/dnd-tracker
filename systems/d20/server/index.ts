import { z } from 'zod';

import type { CoreActionBody } from '../rules/actions/schema';
import { backgroundsResource } from './content/backgrounds';
import { classesResource } from './content/classes';
import { D20_CONTENT } from './content/content-contribution';
import { prepareBackgrounds } from './hero/load-backgrounds';
import { prepareClasses } from './hero/load-classes';
import { D20_BALANCE } from './balance';
import { backgroundsDmPage, classesDmPage } from './dm-pages';
import { D20_DRAFTS } from './draft';
import { D20_HERO_SERVER } from './hero';
import { D20_OPERATIONS } from './operations';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/server/systems/kit';
import type { SystemServer } from '@/lib/server/systems/types';
import { D20_ERRORS } from '@/systems/d20/constants/errors';
import { ClassColumnSchema } from '@/systems/d20/rules/classes/schema';
import type { LegacyLegendaryActionBody } from '@/systems/d20/rules/legendary/schema';

type CoreActionRouteBody = CoreActionBody | LegacyLegendaryActionBody;

export const D20_MODULE_SERVER: SystemServer = {
    schemas: {},
    balance: D20_BALANCE,
    operations: D20_OPERATIONS,
    hero: D20_HERO_SERVER,
    drafts: D20_DRAFTS,
    participant: { prepareContext: [prepareClasses, prepareBackgrounds] },
    compendium: async () => (await import('./compendium')).D20_COMPENDIUM,
    contentKinds: {
        classes: {
            resource: classesResource,
            sharedSchemas: [[ClassColumnSchema, 'ClassColumn']],
            exportRows: (query) => prisma.gameClass.findMany(query),
        },
        backgrounds: {
            resource: backgroundsResource,
            exportRows: (query) => prisma.background.findMany(query),
        },
    },
    content: D20_CONTENT,
    dmPages: { classes: classesDmPage, backgrounds: backgroundsDmPage },
    routes: {
        character: {
            'level-up': { POST: { operation: 'level-up' } },
            'hit-dice': { POST: { operation: 'hit-dice' } },
            'arcane-recovery': { POST: { operation: 'arcane-recovery' } },
            choices: { PUT: { operation: 'choices' } },
        },
    },
    battle: {
        'core-action': {
            settings: {
                access: 'member',
                blockedByMode: true,
                rateLimitScope: 'attack',
                missing: API_ERRORS.BATTLE_CORE_ACTIONS_DISABLED,
            },
            load: async (deps) => {
                const { coreActionSchema } = await import(
                    '../rules/actions/schema'
                );

                const { legacyLegendaryActionSchema } = await import(
                    '../rules/legendary/schema'
                );

                const { coreActionMutation } = await import(
                    './battle/core-action-mutation'
                );

                const { createLegendaryMutation } = await import(
                    './battle/legendary/mutation'
                );

                const legendary = createLegendaryMutation(deps);

                return {
                    schema: z.union([
                        coreActionSchema,
                        legacyLegendaryActionSchema,
                    ]),
                    mutate: (ctx, body: CoreActionRouteBody) =>
                        body.action === 'legendary'
                            ? legendary(ctx, body)
                            : coreActionMutation(ctx, body),
                };
            },
        },
        legendary: {
            settings: {
                access: 'member',
                blockedByMode: true,
                rateLimitScope: 'attack',
                missing: API_ERRORS.BATTLE_CORE_ACTIONS_DISABLED,
            },
            load: async (deps) => {
                const { legendaryActionSchema } = await import(
                    '../rules/legendary/schema'
                );

                const { createLegendaryMutation } = await import(
                    './battle/legendary/mutation'
                );

                return {
                    schema: legendaryActionSchema,
                    mutate: createLegendaryMutation(deps),
                };
            },
        },
        'initiative-swap': {
            settings: {
                access: 'member',
                blockedByMode: true,
                rateLimitScope: 'default',
                missing: D20_ERRORS.INITIATIVE_SWAP_UNAVAILABLE,
            },
            load: async () => {
                const { initiativeSwapRequestMutation, initiativeSwapSchema } =
                    await import('./battle/initiative-swap-mutation');

                return {
                    schema: initiativeSwapSchema,
                    mutate: initiativeSwapRequestMutation,
                };
            },
        },
        'initiative-swap-respond': {
            settings: {
                access: 'member',
                blockedByMode: true,
                rateLimitScope: 'default',
                missing: D20_ERRORS.INITIATIVE_SWAP_UNAVAILABLE,
            },
            load: async () => {
                const {
                    initiativeSwapRespondMutation,
                    initiativeSwapRespondSchema,
                } = await import('./battle/initiative-swap-mutation');

                return {
                    schema: initiativeSwapRespondSchema,
                    mutate: initiativeSwapRespondMutation,
                };
            },
        },
        'crit-choice': {
            settings: {
                access: 'member',
                allowWhileAwaitingDm: true,
                allowWhileCritPending: true,
                rateLimitScope: 'attack',
                missing: API_ERRORS.CRIT_CHOICE_NONE,
            },
            load: async (deps) => {
                const { critChoiceSchema } = await import(
                    '@/lib/utils/systems-kit/schemas'
                );

                const { createCritChoiceMutation } = await import(
                    './battle/crit-choice-mutation'
                );

                return {
                    schema: critChoiceSchema,
                    mutate: createCritChoiceMutation(deps),
                };
            },
        },
    },
};

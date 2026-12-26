import { prisma } from '@/lib/server/systems/kit';
import {
    asSystemOperation,
    characterIdSchema,
    withCharacterId,
} from '@/lib/server/systems/kit';
import type { SystemOperation, SystemServer } from '@/lib/server/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import { WFRP_SHARED_SCHEMAS } from '@/systems/wfrp/server/public';
import { careerAiPart } from '@/systems/wfrpcareers/server/ai';
import { careersResource } from '@/systems/wfrpcareers/server/content/careers';
import { careerToImportRecord } from '@/systems/wfrpcareers/server/content/import-record';
import { WFRP_CONTENT_REFS } from '@/systems/wfrpcareers/server/content/refs';
import { careerTierSchema } from '@/systems/wfrpcareers/server/content/schema';
import { wfrpHeroRoles } from '@/systems/wfrpcareers/server/hero-roles';
import { advanceOperation } from '@/systems/wfrpcareers/server/operations/advance';
import { advanceUndoOperation } from '@/systems/wfrpcareers/server/operations/advance-undo';
import {
    careerAdvanceOperation,
    careerRevertOperation,
    careerSetOperation,
    careerTrappingOperation,
} from '@/systems/wfrpcareers/server/operations/career';
import {
    advanceSchema,
    careerAdvanceSchema,
    careerSetSchema,
    careerTrappingSchema,
} from '@/systems/wfrpcareers/server/schemas';

const operations: Record<string, SystemOperation> = {
    advance: {
        operation: asSystemOperation(advanceOperation),
        input: withCharacterId(advanceSchema),
    },
    'advance.undo': {
        operation: asSystemOperation(advanceUndoOperation),
        input: characterIdSchema,
    },
    'career.set': {
        operation: asSystemOperation(careerSetOperation),
        input: withCharacterId(careerSetSchema),
    },
    'career.advance': {
        operation: asSystemOperation(careerAdvanceOperation),
        input: withCharacterId(careerAdvanceSchema),
    },
    'career.revert': {
        operation: asSystemOperation(careerRevertOperation),
        input: characterIdSchema,
    },
    'career.trapping': {
        operation: asSystemOperation(careerTrappingOperation),
        input: withCharacterId(careerTrappingSchema),
    },
};

export const WFRPCAREERS_MODULE_SERVER = defineAddon<SystemServer>(() => ({
    contentKinds: {
        careers: {
            resource: careersResource,
            exportRows: async (query) =>
                (await prisma.career.findMany(query)).map(careerToImportRecord),
            sharedSchemas: [
                [careerTierSchema, 'CareerTier'],
                ...WFRP_SHARED_SCHEMAS,
            ],
        },
    },
    contentRefs: WFRP_CONTENT_REFS,
    heroRoles: [wfrpHeroRoles],
    ext: { wfrp: { aiHeroParts: [careerAiPart] } },
    operations,
    routes: {
        character: {
            advance: {
                POST: { operation: 'advance' },
                DELETE: { operation: 'advance.undo' },
            },
            career: { POST: { operation: 'career.set' } },
            'career.advance': { POST: { operation: 'career.advance' } },
            'career.revert': { POST: { operation: 'career.revert' } },
            'career.trapping': { POST: { operation: 'career.trapping' } },
        },
    },
}));

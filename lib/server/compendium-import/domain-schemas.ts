import type { ZodType } from 'zod';

import type { TargetKind } from './types';

import '@/lib/server/systems/registry';
import {
    createScenarioPageSchema,
    scenarioContentSchema,
} from '@/lib/schemas/campaign/scenario';
import { createArtifactSchema } from '@/lib/schemas/content/artifacts';
import { createFeatSchema } from '@/lib/schemas/content/feats';
import { createRaceSchema } from '@/lib/schemas/content/races';
import {
    createSpellGroupSchema,
    createSpellSchema,
} from '@/lib/schemas/content/spells';
import { createUnitSchema } from '@/lib/schemas/content/units';
import { systemContentKinds } from '@/lib/server/systems/lookup';

const CORE_SCHEMAS: Partial<Record<TargetKind, ZodType>> = {
    spells: createSpellSchema,
    'spell-groups': createSpellGroupSchema,
    units: createUnitSchema,
    artifacts: createArtifactSchema,
    races: createRaceSchema,
    feats: createFeatSchema,
    scenarioPages: createScenarioPageSchema.extend({
        content: scenarioContentSchema,
    }),
};

export const domainSchemaOf = (kind: TargetKind): ZodType | undefined =>
    CORE_SCHEMAS[kind] ?? systemContentKinds()[kind]?.resource.schemas.create;

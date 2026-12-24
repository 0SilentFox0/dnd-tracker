import type { z } from 'zod';

// <systems:generated>
import { MORALE_TRIGGER_SCHEMAS } from '@/systems/morale/rules/ability-triggers';
// </systems:generated>

const SYSTEM_TRIGGER_SCHEMA_LISTS = [
    // <systems:generated>
    MORALE_TRIGGER_SCHEMAS,
    // </systems:generated>
] as const;

export const SYSTEM_TRIGGER_SCHEMAS = SYSTEM_TRIGGER_SCHEMA_LISTS.flat();

export type SystemTriggerEvent = z.infer<
    (typeof SYSTEM_TRIGGER_SCHEMAS)[number]
>['event'];

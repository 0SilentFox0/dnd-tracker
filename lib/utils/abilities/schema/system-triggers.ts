import type { z } from 'zod';

// <systems:generated>
// </systems:generated>

const SYSTEM_TRIGGER_SCHEMA_LISTS = [
    // <systems:generated>
    // </systems:generated>
] as const;

export const SYSTEM_TRIGGER_SCHEMAS = SYSTEM_TRIGGER_SCHEMA_LISTS.flat();

export type SystemTriggerEvent = z.infer<
    (typeof SYSTEM_TRIGGER_SCHEMAS)[number]
>['event'];

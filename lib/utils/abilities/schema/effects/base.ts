import {
    AbilityTargetSchema,
    DurationSchema,
} from '@/lib/utils/abilities/schema/common';

export const target = { target: AbilityTargetSchema.optional() };

export const timed = { ...target, duration: DurationSchema.optional() };

import { AbilityTargetSchema, DurationSchema } from './common';

export const target = { target: AbilityTargetSchema.optional() };

export const timed = { ...target, duration: DurationSchema.optional() };

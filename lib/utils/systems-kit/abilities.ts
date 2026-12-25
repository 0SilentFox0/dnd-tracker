// Core kit for systems, abilities: the build and apply engine.
export { applyBakedAuras, bakedStatSources } from '@/lib/utils/abilities/build/bake';
export type { ArtifactSetRowLike } from '@/lib/utils/abilities/build/collect';
export { abilityColumnRefs, AMOUNT_KEYS, columnRefIssues, FLAT_KEYS, isScaleRef } from '@/lib/utils/abilities/class-columns';
export type { TimedEffectInput } from '@/lib/utils/abilities/engine/effects/timed-effects';
export { liveActiveEffects } from '@/lib/utils/abilities/engine/effects/zone-effects';
export { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
export { applyEffect } from '@/lib/utils/abilities/registry/effects';
export { each, immuneTo } from '@/lib/utils/abilities/registry/effects/each';

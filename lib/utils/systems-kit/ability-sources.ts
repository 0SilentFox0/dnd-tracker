// Core kit for systems, ability sources: leaf modules only, the collector imports the sources themselves.
export { pickHighestPerLine, resolveAbilities } from '@/lib/utils/abilities/build/resolve';
export type { AbilitySourceHook, SkillEntry } from '@/lib/utils/abilities/build/source-types';
export { classFeatureAbilities, ownerAbilities, skillAbilities } from '@/lib/utils/abilities/read';

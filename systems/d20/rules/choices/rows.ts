import type { HeroBuildRefs } from '@/lib/utils/rules/systems/types';
import type { Choice, FeatData } from '@/systems/d20/types/choices';
import type { ClassFeature } from '@/systems/d20/types/classes';
import type { WalkRefs } from '@/systems/d20/types/owners';
import type { FeatEntry } from '@/types/content/feats';

/* The rows the core carries opaque were read by this base's own readers, so they are its shapes */

export const d20Feats = (rows: readonly FeatEntry[]) =>
    rows as readonly FeatData[];

export const d20BuildRefs = (refs: HeroBuildRefs) =>
    refs as Omit<WalkRefs, 'race'>;

export const featureChoices = (f: Pick<ClassFeature, 'choices'>): Choice[] =>
    (f.choices ?? []) as Choice[];

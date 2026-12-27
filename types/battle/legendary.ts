import type { ModuleVocabId } from '@/lib/utils/rules/systems/vocab';

export type LegendaryOption =
    | { kind: 'attack'; attackIndex: number; targetId: string }
    | {
          kind: 'ability' | ModuleVocabId<'legendaryKinds'>;
          abilityKey: string;
          targetIds?: string[];
      };

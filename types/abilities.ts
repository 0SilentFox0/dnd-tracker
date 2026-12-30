import type { AbilityKey } from '@/lib/constants/abilities';
import { AttackType } from '@/lib/constants/battle';
import type { OwnerKind } from '@/lib/utils/abilities/read';
import type { Ability, StaticEffect } from '@/lib/utils/abilities/schema';
import type { Degree } from '@/lib/utils/battle/common/degree';
import type { ModuleVocabId } from '@/lib/utils/rules/systems/vocab';
import type { GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export type {
    AbilityFlowSummary,
    Segment,
} from '@/lib/utils/abilities/segments';
export type { Ability, StaticEffect };

export type CoreAbilitySourceType =
    | 'skill'
    | 'race'
    | 'artifact'
    | 'unit'
    | 'character'
    | 'class'
    | 'feat'
    | 'effect'
    | 'mechanic'
    | 'scale';

export interface AbilitySource {
    type: CoreAbilitySourceType | ModuleVocabId<'abilitySources'>;
    id: string;
    name: string;
    /** Derived (non-authored) sources: `name` stays an id-like string, the label renders per locale. */
    label?: LogLine;
    icon?: string | null;
    line?: { mainSkillId: string; level: string; levelNode?: boolean };
    personal?: boolean;
}

/** Derived abilities keep `name` as a stable id-like string (hashes, comparisons) and carry a render-time `label`/`details`. */
export type DerivedAbility = Ability & { label?: LogLine; details?: LogLine };

export type ResolvedAbility = DerivedAbility & {
    key: string;
    source: AbilitySource;
    /** Set at read time for abilities granted by a carrier effect; never persisted */
    grantedBy?: { casterId: string; effectId: string; castId?: string };
};

/** 5e legendary/lair action link; schema validation is server-side. */
export type AbilityPerform =
    | { kind: 'attack'; attack: string }
    | { kind: 'spell'; spellId: string };

export type AbilityLimits5e = {
    [K in ModuleVocabId<'abilityLimitFlags'>]?: true;
};

export interface AbilityUsageCounter {
    battle: number;
    round: number;
    turn: number;
    lastRound?: number;
}

export type AbilityEvent =
    | { type: 'battleStart'; newcomerIds?: string[] }
    | { type: 'roundStart' }
    | { type: 'roundEnd' }
    | { type: 'turnStart'; actorId: string }
    | { type: 'turnEnd'; actorId: string }
    | {
          type: 'attack';
          phase: 'before' | 'after';
          actorId: string;
          targetId: string;
          attackKind: AttackType;
          attackSourceId?: string;
          rollMode?: 'advantage' | 'disadvantage';
      }
    | {
          type: 'hit';
          actorId: string;
          targetId: string;
          attackKind: AttackType;
          attackSourceId?: string;
          damage: number;
          rollMode?: 'advantage' | 'disadvantage';
          cunningDice?: number;
          crit?: boolean;
          damageType?: string;
          attackTraits?: string[];
          spellId?: string;
          targetHpBefore?: number;
      }
    | {
          type: 'miss';
          actorId: string;
          targetId: string;
          attackKind: AttackType;
          spellId?: string;
      }
    | {
          type: 'damageTaken';
          actorId: string | null;
          targetId: string;
          amount: number;
          damageType?: string;
          /** Every type of a mixed hit; `damageType` is the first of them */
          damageTypes?: readonly string[];
      }
    | {
          type: 'healed';
          actorId: string | null;
          targetId: string;
          amount: number;
          fromSpell?: true;
      }
    | {
          type: 'saveResolved';
          actorId: string | null;
          targetId: string;
          ability: AbilityKey;
          success: boolean;
          degree?: Degree;
      }
    | {
          type: 'moved';
          actorId: string | null;
          targetId: string;
          forced: boolean;
      }
    | { type: 'rest'; kind: 'short' | 'long'; actorId: string }
    | { type: 'kill'; actorId: string | null; targetId: string }
    | { type: 'lethalDamage'; actorId: string | null; targetId: string }
    | { type: 'effectExpired'; actorId: string; effectId: string }
    | {
          type: 'opportunity';
          on: 'leaveReach' | 'critical';
          /** Who gets the opportunity */
          actorId: string;
          targetId: string;
      }
    | {
          type: 'spellCast';
          phase: 'before' | 'after';
          actorId: string;
          targetIds: string[];
          spellId?: string;
          school?: string | null;
          level?: number;
          castLevel?: number;
          slotLevel?: number;
          slotKey?: string;
          roll?: number;
          damage?: number;
      }
    | {
          type: 'reaction';
          on: 'hitAgainst' | 'damageTaken';
          reactorId: string;
          actorId: string;
          targetId: string;
          attackKind?: AttackType;
          damage?: number;
      }
    | {
          type: 'checkResolved';
          actorId: string;
          scale: string;
          result: 'success' | 'fail';
      }
    | {
          type: 'bonusAction';
          actorId: string;
          abilityKey: string;
          targetIds?: string[];
          targetCell?: GridPoint;
      }
    | {
          type: 'action';
          actorId: string;
          abilityKey: string;
          targetIds?: string[];
          targetCell?: GridPoint;
      };

export interface AbilitySourceRef {
    kind: OwnerKind;
    id: string;
    name: string;
}

export interface AbilityGroup {
    source: AbilitySource;
    abilities: DerivedAbility[];
}

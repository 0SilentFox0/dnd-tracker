import { textRef } from '@/lib/i18n/translate/text-ref';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CastExtension } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellTemplate,
} from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface SpellRef {
    id: string;
    groupId: string | null;
    level: number;
    /** The spell only heals: dying allies are among its targets */
    heals?: boolean;
}

export interface SkillSpellTargeting {
    mode: 'single' | 'area' | 'all';
    maxTargets: number;
}

export interface SkillRadius {
    side: 'ally' | 'enemy';
    maxTargets: number;
}

export interface AimScene {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    caster: BattleParticipant;
    rules: Ruleset;
}

export interface SpellChain {
    side: 'ally' | 'enemy';
    maxTargets: number;
}

export type SpellTargetResolution =
    | { ok: true; targetIds: string[]; cells?: string[]; centre?: GridPoint }
    | { ok: false; error: LogLine };

export interface SpellMapContext {
    map: BattleMapConfig | null;
    rules: Ruleset;
    targetCell?: GridPoint;
    castLevel?: number;
    upcastTargets?: number;
    /** Declared overcast extension: wider range, area and target count */
    extension?: CastExtension;
    /** Targets the player cannot see: picked by id they are answered like unknown ones */
    unseen?: ReadonlySet<string>;
}

export type { SpellTemplate };

/** The answer for a picked target that is not in the battle or is not seen */
export const TARGET_MISSING = textRef(
    'battleActions.spell.target.targetMissing'
);

export const fail = (error: LogLine): SpellTargetResolution => ({
    ok: false,
    error,
});


import type { BattleParticipant } from '@/types/battle';
import { FEAR_REF, resolveModeSources, type TestMode, wfrpTestBonus } from '@/systems/wfrp/rules/public';

/** Talent modifiers of a fear or terror roll; SL counts only under the extended model */
export function fearRollMods(
    tester: BattleParticipant | undefined,
    field: BattleParticipant[],
    extended: boolean
): { slModifier: number; mode: TestMode } {
    const bonus = wfrpTestBonus(field, tester?.basicInfo.id, FEAR_REF);

    const modeOf = resolveModeSources(bonus.modes);

    return {
        slModifier: extended ? bonus.sl + modeOf.slMod : 0,
        mode: modeOf.mode,
    };
}

import { buildSpellPick, spellDefinition } from '@/lib/utils/battle/flows';
import { layerRollDue } from '@/lib/utils/battle/spell/pay/roll';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleScene } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';

export interface PickBuildOptions {
    castLevel?: number;
    /** `false` when a grant pays for the spell: it has no casting test */
    test?: boolean;
    /** The system input of the cast: what it declares widens the aim */
    system?: SystemSlot;
}

export type SpellPickBuilder = (
    s: BookSpell,
    opts?: PickBuildOptions
) => ReturnType<typeof buildSpellPick>;

export const spellPickBuilder =
    (
        caster: BattleParticipant | null,
        { initiativeOrder, rules, map }: BattleScene,
        { tested, costFree }: { tested: boolean; costFree?: boolean }
    ): SpellPickBuilder =>
    (s, { castLevel, test = true, system } = {}) => {
        const castTest = tested && test;

        const magic = s.casting?.magic;

        const extension =
            castTest && magic && system
                ? ruleSystemOf(rules).magic.tested?.declaredExtension?.({
                      system,
                      magic,
                      rules,
                      targeting: resolveTargeting(
                          spellDefinition(s).targeting,
                          caster
                      ),
                  })
                : undefined;

        const layerRoll =
            test &&
            !costFree &&
            !!caster &&
            layerRollDue(rules, caster, Math.max(castLevel ?? 0, s.level))
                ?.rolls === 'player';

        return buildSpellPick(initiativeOrder, caster, s, rules, map ?? null, {
            castLevel,
            castTest,
            layerRoll,
            extension,
        });
    };

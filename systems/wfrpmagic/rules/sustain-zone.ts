import { type Ruleset, textRef } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import {
    bonusSlOf,
    editionOf,
    resolveModeSources,
    resolvePercentileTest,
    selfSlMod,
    WFRP_TEST_GROUPS,
    wfrpTestBonus,
} from '@/systems/wfrp/rules/public';
import { channelTargetOf } from '@/systems/wfrpmagic/rules/channel/channel';
import type { BattleParticipant } from '@/types/battle';
import type { SpellZoneRuntime } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

/** Channelling +0 that keeps a zone alive for one more round; it never touches the banked pool. */
export function wfrpSustainTest(
    p: BattleParticipant,
    spell: string,
    ctx: { rules: Ruleset; rng: Rng; presetRoll?: number }
): { success: boolean; line: LogLine } {
    const edition = editionOf(ctx.rules);

    const bonus = wfrpTestBonus([p], p.basicInfo.id, {
        skill: 'channelling',
        characteristic: 'wp',
        groups: [WFRP_TEST_GROUPS.magick],
    });

    const modeOf = resolveModeSources(bonus.modes);

    const test = resolvePercentileTest({
        target: channelTargetOf(p, ctx.rules),
        slModifier: selfSlMod(p, edition) + bonusSlOf(bonus) + modeOf.slMod,
        unitsSl: bonus.unitsSl,
        mode: modeOf.mode,
        slModel: edition.slModel,
        doubles: edition.magicModel === 'canon5e',
        rng: ctx.rng,
        presetRoll: ctx.presetRoll,
    });

    const success = test.outcome === 'success' || test.outcome === 'critical';

    return {
        success,
        line: textRef(
            success
                ? 'wfrpMagic.log.sustainSuccess'
                : 'wfrpMagic.log.sustainFail',
            {
                name: p.basicInfo.name,
                spell,
                roll: test.roll,
                target: test.target,
                sl: test.sl,
            }
        ),
    };
}

export interface SustainableZone {
    zoneId: string;
    spellName: string;
}

export function sustainableZonesOf(
    map: { spellZones?: Record<string, SpellZoneRuntime> } | null | undefined,
    casterId: string
): SustainableZone[] {
    return Object.entries(map?.spellZones ?? {}).flatMap(([zoneId, z]) =>
        z.sustainable && z.casterId === casterId
            ? [{ zoneId, spellName: z.spellName }]
            : []
    );
}

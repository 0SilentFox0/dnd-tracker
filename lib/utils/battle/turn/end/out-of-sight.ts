import { textRef } from '@/lib/i18n/translate/text-ref';
import { findParticipant, withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { effectName } from '@/lib/utils/battle/common/terms';
import { seesFrightSource } from '@/lib/utils/battle/conditions/frightened';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { feetBetween } from '@/lib/utils/battle/reaction/offers';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

/** Ends `outOfSight` states whose bearer is far enough from, and cannot see, the source. */
export function endOutOfSight(
    p: BattleParticipant,
    participants: BattleParticipant[],
    rules: Ruleset,
    map: BattleMapConfig | null | undefined
): { participant: BattleParticipant; messages: LogLine[] } {
    const world = withSelf(participants, p);

    const { participant, removed } = removeEffects(p, (e) => {
        if (!e.endsOn?.includes('outOfSight')) return false;

        const source = e.source && findParticipant(world, e.source.participantId);

        if (!source) return true;

        const feet = feetBetween(p, source, map, rules);

        return (
            feet !== null &&
            feet >= (e.endsMinFeet ?? 0) &&
            !seesFrightSource(map, p, source, world, {
                cellFeet: cellFeetOf(rules),
            })
        );
    });

    return {
        participant,
        messages: removed
            .filter((e) => e.endsOn?.includes('outOfSight'))
            .map((e) =>
                textRef('battleLog.saves.sightFreed', {
                    name: p.basicInfo.name,
                    effect: effectName(e),
                })
            ),
    };
}

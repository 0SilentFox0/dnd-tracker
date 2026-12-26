import {
    PERMANENT_ROUNDS,
    textRef,
    upsertLabeled,
} from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export const DISARM_CONDITION = 'disarmed';

/** Main-hand disarm until the item is picked up or the marker is removed by hand */
export function applyDisarmMarker(
    target: BattleParticipant,
    round: number,
    messages: LogLine[]
): BattleParticipant {
    messages.push(
        textRef('battleWfrp.log.disarmedBySpell', { target: target.basicInfo.name })
    );

    return upsertLabeled(
        target,
        {
            timedKey: 'wfrp:spell:disarmed',
            name: 'spell.wfrp.disarmed',
            label: textRef('battleWfrp.log.disarmedBySpell', {
                target: target.basicInfo.name,
            }),
            type: 'debuff',
            rounds: PERMANENT_ROUNDS,
            permanent: true,
            stackable: false,
            effects: [{ type: 'disarmed', value: 1 }],
        },
        round
    );
}

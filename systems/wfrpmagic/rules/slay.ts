import { CombatStatus } from '@/lib/constants/battle';
import {
    replaceParticipant,
    type Ruleset,
    settleStatusChange,
    textRef,
} from '@/lib/utils/battle/kit';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import { WfrpSlaySchema } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

/** Slay ignores Wards and soak: the target is set dead, `ifZeroWounds` leaves a target above 0 untouched */
export function applyWfrpSlay(
    ps: BattleParticipant[],
    effects: readonly { kind: string }[],
    targetIds: readonly string[],
    rules?: Ruleset
): SystemConditionResult {
    const messages: LogLine[] = [];

    let participants = ps;

    for (const e of effects) {
        const parsed = WfrpSlaySchema.safeParse(e);

        if (!parsed.success) continue;

        for (const id of new Set(targetIds)) {
            const target = participants.find((p) => p.basicInfo.id === id);

            if (!target || target.combatStats.status === CombatStatus.DEAD)
                continue;

            const target$ = { target: target.basicInfo.name };

            if (parsed.data.ifZeroWounds && target.combatStats.currentHp > 0) {
                messages.push(textRef('battleWfrp.log.slayNotZero', target$));

                continue;
            }

            const dead = {
                ...target,
                combatStats: {
                    ...target.combatStats,
                    currentHp: 0,
                    tempHp: 0,
                    status: CombatStatus.DEAD,
                },
            };

            participants = replaceParticipant(participants, dead);

            messages.push(textRef('battleWfrp.log.slain', target$));

            if (!rules) continue;

            const settled = settleStatusChange(
                target,
                dead,
                participants,
                rules
            );

            participants = settled.participants;
            messages.push(...settled.messages);
        }
    }

    return { participants, messages };
}

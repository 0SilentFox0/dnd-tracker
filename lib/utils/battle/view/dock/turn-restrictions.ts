import { EffectMarker } from '@/lib/constants/battle';
import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import { restrictedActionBlock } from '@/lib/utils/battle/participant/restricted-actions';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function turnRestrictionLines(
    p: BattleParticipant,
    participants: BattleParticipant[],
    rules: Ruleset
): LogLine[] {
    const lines: LogLine[] = [];

    const forced = p.battleData.forcedAction;

    if (forced && forced.action !== 'normal') {
        const source = participants.find(
            (o) => o.basicInfo.id === forced.sourceId
        )?.basicInfo.name;

        lines.push(
            dynamicTextRef(`battle.turn.forced.${forced.action}`, {
                hasSource: source ? 'yes' : 'no',
                source: source ?? '',
                direction: forced.direction
                    ? dynamicTextRef(`battle.turn.direction.${forced.direction}`)
                    : '',
            })
        );
    }

    const restricted = restrictedActionBlock(p, 'other', rules);

    if (restricted) lines.push(restricted);

    if (hasEffectMarker(p, EffectMarker.ACTION_OR_BONUS))
        lines.push(textRef('battle.turn.actionOrBonus'));

    if (hasEffectMarker(p, EffectMarker.ONE_ATTACK))
        lines.push(textRef('battle.turn.oneAttack'));

    return lines;
}

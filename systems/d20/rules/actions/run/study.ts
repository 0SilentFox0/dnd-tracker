import type { Handler } from './handler-context';

import {
    applyRollUses,
    findParticipant,
    removeEffects,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import {
    studiableZones,
    studyDcOf,
    studyEffects,
} from '@/systems/d20/rules/actions/study';
import { rollCheck } from '@/systems/d20/rules/checks/roll-check';
import type { LogLine } from '@/types/text';

export const study: Handler<'study'> = ({
    actor,
    spent,
    participants,
    rules,
    rng,
    round,
    map,
    done,
}) => {
    let seen = map;

    let ps = replaceParticipant(participants, spent);

    const lines: LogLine[] = [];

    for (const [zoneId, zone] of studiableZones(map, actor, rules)) {
        const dc = studyDcOf(zone);

        const check = rollCheck({
            actor,
            subject: { skill: 'investigation' },
            participants,
            rules,
            rng,
            round,
            needed: dc,
            map,
        });

        const found = check.total >= dc;

        const live = seen?.spellZones?.[zoneId];

        if (found && seen && live)
            seen = {
                ...seen,
                spellZones: {
                    ...seen.spellZones,
                    [zoneId]: {
                        ...live,
                        seenThroughBy: [
                            ...(live.seenThroughBy ?? []),
                            actor.basicInfo.id,
                        ],
                    },
                },
            };

        if (check.uses) ps = applyRollUses(ps, check.uses, round);

        lines.push(
            textRef(
                found
                    ? 'battleActions.core.studySeen'
                    : 'battleActions.core.studyFooled',
                { spell: zone.spellName, total: check.total, dc }
            ),
            ...(check.rollModLines ?? [])
        );
    }

    for (const effect of studyEffects(actor)) {
        const dc = effect.dotDamage?.studyDc ?? 10;

        const check = rollCheck({
            actor,
            subject: { skill: 'investigation' },
            participants,
            rules,
            rng,
            round,
            needed: dc,
            map,
        });

        const found = check.total >= dc;

        if (check.uses) ps = applyRollUses(ps, check.uses, round);

        const self = findParticipant(ps, actor.basicInfo.id);

        if (found && self)
            ps = replaceParticipant(
                ps,
                removeEffects(self, (e) => e.id === effect.id).participant
            );

        lines.push(
            textRef(
                found
                    ? 'battleActions.core.studySeen'
                    : 'battleActions.core.studyFooled',
                { spell: effect.name, total: check.total, dc }
            ),
            ...(check.rollModLines ?? [])
        );
    }

    const result = done('🔍', spent);

    return {
        participants: ps,
        messages: [...result.messages, ...lines],
        ...(seen && seen !== map && { map: seen }),
    };
};

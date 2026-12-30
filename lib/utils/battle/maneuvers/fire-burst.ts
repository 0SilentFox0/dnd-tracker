import {
    attackShare,
    isEnemyOf,
    maneuverResult,
    pickedEnemies,
    strikeAll,
} from './strike';
import type { ManeuverInput, ManeuverResult } from './types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { isAdjacentOnMap, isOnMap } from '@/lib/utils/battle/grid';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { effectCover } from '@/lib/utils/battle/saves/cover';
import { saveVerdict } from '@/lib/utils/battle/saves/verdict';
import { spellSaveDc } from '@/lib/utils/battle/spell/numbers/save-dc';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const fireNote = ({
    total,
    dc,
    dcOf,
    success,
    evasive,
}: {
    total: number;
    dc?: number;
    dcOf: string;
    success: boolean;
    evasive: boolean;
}) => {
    const evaded = success
        ? 'battleLog.maneuver.evaded'
        : 'battleLog.maneuver.evadedHalf';

    const passed = success ? textRef('battleLog.maneuver.half') : '';

    return textRef('battleLog.maneuver.fireNote', {
        total,
        dc: dc ?? '—',
        dcOf,
        detail: evasive ? textRef(evaded) : passed,
    });
};

export function fireBurst(
    ps: BattleParticipant[],
    input: ManeuverInput
): ManeuverResult {
    const actor = findParticipant(ps, input.actorId);

    if (!actor) return maneuverResult(ps);

    const saves = savesOf(input.rules);

    if (saves.absent)
        return {
            ...maneuverResult(ps),
            messages: [
                textRef('battleLog.maneuver.noSaves', {
                    ability: input.name,
                    name: actor.basicInfo.name,
                }),
            ],
        };

    const targets =
        input.map && isOnMap(actor)
            ? ps.filter(
                  (p) =>
                      isEnemyOf(actor, input.map)(p) &&
                      isOnMap(p) &&
                      isAdjacentOnMap(input.map, actor, p)
              )
            : pickedEnemies(
                  ps,
                  actor,
                  input.targetIds,
                  input.maxTargets ?? input.targetIds.length,
                  input.map
              );

    if (!targets.length)
        return {
            ...maneuverResult(ps),
            messages: [
                textRef('battleLog.maneuver.fireNobody', {
                    ability: input.name,
                    name: actor.basicInfo.name,
                }),
            ],
        };

    const full = attackShare(
        actor,
        ps,
        input.percentOfAttack,
        input.rng,
        input.rules
    );

    const dc = spellSaveDc(input.rules, actor);

    const notes = new Map<string, LogLine>();

    let next = ps;

    const resisted: LogLine[] = [];

    const hits = targets.map((t) => {
        const rolled = saves.roll({
            target: t,
            ability: saves.threat.burst,
            dc,
            cover: effectCover(input, actor, t),
            participants: ps,
            rules: input.rules,
            rng: input.rng,
            vsSpell: false,
            source: {
                creatureType: actor.abilities.creatureType,
                conditions: [],
            },
        });

        const { result, participant, message } = saves.resolve(t, rolled);

        if (message) {
            next = replaceParticipant(next, participant);
            resisted.push(message);
        }

        const evasive = saves.evasion.has(ps, t);

        const { success, damageFactor } = saveVerdict(
            {
                result,
                dc,
                onSuccess: 'half',
                evasive,
                turned: !rolled.success && result.success,
                target: participant,
                rules: input.rules,
            },
            evasive ? saves.evasion.factor(result.success, true) : undefined
        );

        const dcOf = actor.basicInfo.id;

        notes.set(
            t.basicInfo.id,
            fireNote({ total: rolled.total, dc, dcOf, success, evasive })
        );

        return {
            targetId: t.basicInfo.id,
            amount: Math.floor(full * damageFactor),
        };
    });

    return strikeAll(maneuverResult(next, resisted), hits, {
        actorId: actor.basicInfo.id,
        damageType: 'fire',
        name: input.name,
        rules: input.rules,
        rng: input.rng,
        round: input.round,
        map: input.map,
        note: (id) => notes.get(id) ?? '',
    });
}

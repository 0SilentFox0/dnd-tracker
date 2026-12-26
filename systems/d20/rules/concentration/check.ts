import { CombatStatus } from '@/lib/constants/battle';
import {
    findParticipant,
    replaceParticipant,
    type RiderPicker,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
import {
    concentrationOn,
    dropConcentration,
    stripConcentration,
} from '@/systems/d20/rules/concentration/sustain';
import { resolveSave } from '@/systems/d20/rules/saves/legendary';
import { rollSave } from '@/systems/d20/rules/saves/roll-save';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function concentrationCheck(input: {
    caster: BattleParticipant;
    damage: number;
    participants: BattleParticipant[];
    rules: Ruleset;
    rng: () => number;
    rider?: RiderPicker;
}): { participants: BattleParticipant[]; messages: LogLine[] } {
    const { caster, damage, participants, rules, rng, rider } = input;

    const id = caster.basicInfo.id;

    const marker = concentrationOn(caster);

    const ps = findParticipant(participants, id)
        ? replaceParticipant(participants, caster)
        : [caster, ...participants];

    if (!marker?.concentration || damage <= 0)
        return { participants: ps, messages: [] };

    if (
        caster.combatStats.currentHp <= 0 ||
        caster.combatStats.status === CombatStatus.DEAD
    )
        return dropConcentration(ps, id, '');

    const dc = clamp(
        Math.floor(damage / 2),
        10,
        rules.concentration.dcCap ?? Infinity
    );

    const rolled = rollSave({
        target: caster,
        ability: 'constitution',
        dc,
        participants: ps,
        rules,
        rng,
        rider,
        vsSpell: false,
        source: {
            tags: ['concentration'],
            creatureType: undefined,
            conditions: [],
        },
    });

    const {
        result: save,
        participant: resisted,
        message,
    } = resolveSave(caster, rolled);

    const head = textRef('battleLog.concentration.check', {
        name: caster.basicInfo.name,
        total: rolled.total,
        dc,
    });

    if (save.success)
        return {
            participants: message ? replaceParticipant(ps, resisted) : ps,
            messages: [
                textRef('battleLog.concentration.holds', { head }),
                ...(message ? [message] : []),
            ],
        };

    return {
        participants: stripConcentration(ps, id)?.participants ?? ps,
        messages: [
            textRef('battleLog.concentration.broke', {
                head,
                spell: marker.concentration.spellName,
            }),
        ],
    };
}

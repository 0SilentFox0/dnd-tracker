import type {
    RuleSystemProficiency,
    RuleSystemSaves,
    SaveEndsResult,
    SaveRollResult,
} from './types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { effectName } from '@/lib/utils/battle/common/terms';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const PASSED: SaveRollResult = {
    roll: 0,
    rolls: [],
    mod: 0,
    bonus: 0,
    total: 0,
    success: true,
    mode: 'normal',
    autoFail: false,
};

export const absentSaveLine = (
    target: BattleParticipant,
    name: LogLine
): LogLine =>
    textRef('battleLog.saves.absent', { target: target.basicInfo.name, name });

function endHeld(participant: BattleParticipant): SaveEndsResult {
    const freed = removeEffects(participant, (e) => !!e.saveEnds);

    return {
        participant: freed.participant,
        messages: freed.removed
            .filter((e) => e.saveEnds)
            .map((e) =>
                textRef('battleLog.saves.absentFreed', {
                    target: participant.basicInfo.name,
                    effect: effectName(e),
                })
            ),
    };
}

/** A system without saving throws: nobody could pass one, so a stored save counts as passed */
export const noSaves: RuleSystemSaves = {
    threat: { burst: 'dexterity', regurgitate: 'constitution' },
    absent: true,
    roll: () => PASSED,
    modifiers: () => ({
        strength: 0,
        dexterity: 0,
        constitution: 0,
        intelligence: 0,
        wisdom: 0,
        charisma: 0,
    }),
    resolve: (participant, result) => ({ result, participant, message: null }),
    bestAbility: (_target, [first]) => first,
    evasion: { has: () => false, factor: (success) => (success ? 0.5 : 1) },
    rollEnds: endHeld,
};

export const noProficiency: RuleSystemProficiency = {
    fromClasses: () => undefined,
    withGranted: (p) => p,
    bonus: () => 0,
};

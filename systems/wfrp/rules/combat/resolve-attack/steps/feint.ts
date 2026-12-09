import { skillTarget, value } from '../../../characteristics/derive';
import { selfTestMod } from '../../../conditions/test-mod';
import { participantChars } from '../../participant';
import { canFeint } from '../../talent-flags';
import type { AttackSetup } from '../setup';

/** A Feint makes the target defend with Intuition instead of a parry or dodge */
export function feintDefence(
    s: AttackSetup
): { kind: 'intuition'; target: number } | undefined {
    const { attacker, target } = s.ctx;

    if (!s.fortuneInput?.mods?.feint || !canFeint(attacker, target))
        return undefined;

    const chars = participantChars(target);

    return {
        kind: 'intuition',
        target:
            (skillTarget(chars, 'intuition')?.target ?? value(chars, 'i')) +
            selfTestMod(target, 'test', s.edition),
    };
}

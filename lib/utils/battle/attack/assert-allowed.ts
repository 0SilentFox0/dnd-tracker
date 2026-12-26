import { AttackType } from '@/lib/constants/battle';
import { getDisabledAttackKinds } from '@/lib/utils/battle/attack/disabled-attacks';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { indifferentTowardIds } from '@/lib/utils/battle/conditions/indifferent';
import { conditionSourceIds } from '@/lib/utils/battle/conditions/query';
import { canInteract } from '@/lib/utils/battle/participant/presence/off-map';
import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export function assertAttackAllowed(
    attacker: BattleParticipant,
    attack: BattleAttack,
    targets: BattleParticipant[],
    participants?: readonly BattleParticipant[]
): void {
    if (targets.some((t) => !canInteract(attacker, t)))
        throw new BattleRuleError('invalid_target', REJECT.targetOffMap);

    const attackKind = attackKindOf(attack.type);

    if (getDisabledAttackKinds(attacker)[attackKind]) {
        throw new BattleRuleError(
            'action_rejected',
            attackKind === AttackType.RANGED
                ? REJECT.cannotAttackRanged
                : REJECT.cannotAttackMelee
        );
    }

    const charmers = conditionSourceIds(attacker, 'charmed', targets);

    const calm = participants ? indifferentTowardIds(attacker, participants) : [];

    if (targets.some((t) => calm.includes(t.basicInfo.id)))
        throw new BattleRuleError('invalid_target', REJECT.indifferentTarget, {
            name: attacker.basicInfo.name,
        });

    if (targets.some((t) => charmers.includes(t.basicInfo.id))) {
        throw new BattleRuleError('invalid_target', REJECT.charmedTarget, {
            name: attacker.basicInfo.name,
        });
    }
}

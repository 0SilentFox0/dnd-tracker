import { textRef } from '@/lib/i18n/translate/text-ref';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { canPay } from '@/lib/utils/battle/economy/access';
import { canStand } from '@/lib/utils/battle/grid/occupancy';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export type ReturnToStart =
    | { ok: true; to: GridPoint }
    | { ok: false; error: LogLine };

const refuse = (error: LogLine): ReturnToStart => ({ ok: false, error });

export function checkReturnToStart(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    rules: Ruleset
): ReturnToStart {
    const { turnStartPosition, returnedThisTurn } = mover.battleData;

    if (
        !map ||
        findFlags(participants, mover.basicInfo.id, 'strikeAndReturn')
            .length === 0 ||
        returnedThisTurn ||
        !turnStartPosition
    )
        return refuse(textRef(REJECT.returnImpossible));

    if (canPay(mover, { kind: 'main' }, rules))
        return refuse(textRef(REJECT.returnAfterAttack));

    if (!canStand(map, participants, mover, turnStartPosition))
        return refuse(textRef(REJECT.returnOccupied));

    return { ok: true, to: turnStartPosition };
}

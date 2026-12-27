'use client';

import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
    useUnseenPlace,
} from '@/lib/hooks/systems-kit';
import { canPay, isActive } from '@/lib/utils/battle/kit';
import { editionOf } from '@/systems/wfrp/rules/public';
import { dispelOp } from '@/systems/wfrpmagic/api/battle';
import { canDispel } from '@/systems/wfrpmagic/rules/dispel/dispel';
import { heldSpellsOf } from '@/systems/wfrpmagic/rules/dispel/held-spells';
import {
    dispelSpotsOf,
    isDispelRange,
} from '@/systems/wfrpmagic/rules/dispel/range';
import type { BattleParticipant } from '@/types/battle';

export interface DispelTarget {
    key: string;
    targetId: string;
    castId: string;
    mode: 'persistent';
    spell: string;
    caster: string;
}

export interface DispelPanel {
    targets: DispelTarget[];
    dispel(target: DispelTarget): void;
    isPending: boolean;
}

/** Persistent Dispel only; a reactive one is an offer in the counter window. Null when nothing can be unravelled right now. */
export function useDispelPanel(hero: BattleParticipant): DispelPanel | null {
    const { battle, turn } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const unseenPlace = useUnseenPlace(hero);

    if (
        editionOf(battle.rules).magicModel !== 'canon5e' ||
        !isActive(hero) ||
        !canDispel(hero) ||
        turn.current?.basicInfo.id !== hero.basicInfo.id ||
        !canPay(hero, { kind: 'main', use: 'action:dispel' }, battle.rules)
    )
        return null;

    const targets = battle.initiativeOrder
        .filter(
            (p) =>
                !unseenPlace(p) &&
                isDispelRange(hero, dispelSpotsOf(p), battle.map, battle.rules)
        )
        .flatMap((p) =>
            heldSpellsOf(p).map(
                (held): DispelTarget => ({
                    key: held.castId,
                    targetId: p.basicInfo.id,
                    castId: held.castId,
                    mode: 'persistent',
                    spell: held.spellName,
                    caster: p.basicInfo.name,
                })
            )
        );

    if (targets.length === 0) return null;

    return {
        targets,
        dispel: ({ targetId, castId, mode }) =>
            actions.system.mutate(
                dispelOp({
                    participantId: hero.basicInfo.id,
                    targetId,
                    castId,
                    mode,
                    serverRoll: true,
                })
            ),
        isPending: isSystemActionPending(status, 'dispel'),
    };
}

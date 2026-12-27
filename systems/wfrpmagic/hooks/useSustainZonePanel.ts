'use client';

import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/systems-kit';
import { canPay, isActive } from '@/lib/utils/battle/kit';
import { editionOf } from '@/systems/wfrp/rules/public';
import { sustainZoneOp } from '@/systems/wfrpmagic/api/battle';
import {
    type SustainableZone,
    sustainableZonesOf,
} from '@/systems/wfrpmagic/rules/sustain-zone';
import type { BattleParticipant } from '@/types/battle';

export interface SustainZonePanel {
    zones: SustainableZone[];
    sustain(zone: SustainableZone): void;
    isPending: boolean;
}

/** Null unless it is the caster's own turn with an action left and a sustainable zone on the map. */
export function useSustainZonePanel(
    hero: BattleParticipant
): SustainZonePanel | null {
    const { battle, turn } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const ownTurn = turn.current?.basicInfo.id === hero.basicInfo.id;

    if (
        editionOf(battle.rules).magicModel !== 'canon5e' ||
        !isActive(hero) ||
        !ownTurn ||
        !canPay(hero, { kind: 'main', use: 'action:sustainZone' }, battle.rules)
    )
        return null;

    const zones = sustainableZonesOf(battle.map, hero.basicInfo.id);

    if (zones.length === 0) return null;

    return {
        zones,
        sustain: ({ zoneId }) =>
            actions.system.mutate(
                sustainZoneOp({
                    participantId: hero.basicInfo.id,
                    zoneId,
                    serverRoll: true,
                })
            ),
        isPending: isSystemActionPending(status, 'sustain-zone'),
    };
}

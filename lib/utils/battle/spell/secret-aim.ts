import { cellKey } from '@/lib/utils/battle/grid/geometry';
import {
    controlledByDm,
    type DmIds,
} from '@/lib/utils/battle/participant/control/control-ownership';
import type { ZoneViewer } from '@/lib/utils/battle/spell/zones/hidden-zones';
import { battleMapEffectsOf } from '@/lib/utils/spells/model/execution';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleMapConfig } from '@/types/battle/grid';

/** The cast lays at its aim what `mapForPlayer` leaves out: a hidden zone or a sensor of the DM's caster */
export function laysSecret(
    definition: Pick<SpellDefinition, 'targeting' | 'effects'>,
    caster: BattleParticipant,
    {
        optionIndex,
        dmUserIds = null,
    }: { optionIndex?: number; dmUserIds?: DmIds }
): boolean {
    const { targeting } = definition;

    if (targeting.kind === 'template' && targeting.zone?.hidden) return true;

    return (
        controlledByDm(caster, dmUserIds) &&
        battleMapEffectsOf(definition, optionIndex).some(
            (e) =>
                e.kind !== 'setWeather' &&
                e.kind !== 'disperseZones' &&
                e.at === 'aim'
        )
    );
}

const inHiddenZone = (
    map: BattleMapConfig | null | undefined,
    casterId: string,
    cell: string
): boolean =>
    Object.entries(map?.spellZones ?? {}).some(
        ([id, z]) =>
            z.hidden &&
            z.casterId === casterId &&
            ((z.centre && cellKey(z.centre) === cell) ||
                map?.terrain?.[cell]?.zoneId === id)
    );

/** Tells the casts whose aim `viewer` must not learn. The mark of the cast decides, not what stands there now; a line without it is closed for the DM's casters, for others by the hidden zones on the map. */
export function secretAimsOf(
    map: BattleMapConfig | null | undefined,
    { userId, dmUserIds = null }: ZoneViewer,
    participants: BattleParticipant[]
): (action: BattleAction) => boolean {
    return ({ actorId, actionDetails: { aimCell, secretAim } }) => {
        if (!aimCell || secretAim === false) return false;

        const caster = participants.find((p) => p.basicInfo.id === actorId);

        if (userId && caster?.basicInfo.controlledBy === userId) return false;

        return (
            !!secretAim ||
            !caster ||
            controlledByDm(caster, dmUserIds) ||
            inHiddenZone(map, actorId, cellKey(aimCell))
        );
    };
}

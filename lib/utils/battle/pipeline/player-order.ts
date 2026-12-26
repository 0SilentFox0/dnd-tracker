import { type DeltaFog, fogRedacted } from './fog-filter';

import type { PartySight } from '@/lib/utils/battle/fog/party-sight';
import { modeGuise } from '@/lib/utils/battle/modes/engine';
import type { ModeGuise } from '@/lib/utils/battle/modes/types';
import {
    type DmIds,
    withoutDmIds,
} from '@/lib/utils/battle/participant/control/control-ownership';
import { redactParticipantsForViewer } from '@/lib/utils/battle/view/redaction/redact-participants';
import type { Viewer } from '@/lib/utils/battle/view/redaction/visibility';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipantPatch, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const guisedAs = (guise: ModeGuise | null, p: BattleParticipant) =>
    guise ? guise.participant(p) : p;

/** The participants as a GET tells them to the viewer */
export function orderForPlayer(
    participants: BattleParticipant[],
    viewer: Viewer,
    args: {
        map: BattleMapConfig | null | undefined;
        rules: Ruleset;
        dmUserIds: DmIds;
        sight: PartySight;
    }
): BattleParticipant[] {
    const guise = modeGuise(args.map, participants, viewer.userId);

    return fogRedacted(
        withoutDmIds(
            redactParticipantsForViewer(
                viewer,
                guise ? participants.map(guise.participant) : participants,
                args.rules
            ),
            args.dmUserIds
        ),
        args.sight
    );
}

function guisedPatch(
    patch: BattleParticipantPatch,
    guise: ModeGuise
): BattleParticipantPatch {
    const { battleData } = patch;

    const effects = battleData?.activeEffects;

    const known: BattleParticipantPatch = effects
        ? {
              ...patch,
              battleData: {
                  ...battleData,
                  activeEffects: guise.effects(effects),
              },
          }
        : patch;

    if (!guise.ids.has(patch.id)) return known;

    const { basicInfo: _info, abilities: _abilities, ...rest } = known;

    const {
        attacks: _attacks,
        resolvedAbilities: _resolved,
        ...open
    } = rest.battleData ?? {};

    return { ...rest, ...(rest.battleData && { battleData: open }) };
}

/** The change as it goes to a player some of whose allies pass for enemies; one who puts a disguise on or off is sent whole */
export function guisedDelta(
    delta: ClientBattleDelta,
    fog: DeltaFog,
    participants: BattleParticipant[],
    userId: string | null
): {
    delta: ClientBattleDelta;
    participants: BattleParticipant[];
    guise: ModeGuise | null;
} {
    const was = modeGuise(fog.before.map, fog.beforeParticipants, userId);

    const guise = modeGuise(fog.after.map, participants, userId);

    if (!was && !guise) return { delta, participants, guise };

    const sent = new Set(delta.upserted.map((p) => p.basicInfo.id));

    const turned = participants.filter(
        (p) =>
            !sent.has(p.basicInfo.id) &&
            !jsonEqual(guisedAs(was, p), guisedAs(guise, p))
    );

    const whole = new Set(turned.map((p) => p.basicInfo.id));

    const patched = delta.patched?.filter((patch) => !whole.has(patch.id));

    return {
        delta: {
            ...delta,
            upserted: [...delta.upserted, ...turned].map((p) =>
                guisedAs(guise, p)
            ),
            ...(patched && {
                patched: guise
                    ? patched.map((patch) => guisedPatch(patch, guise))
                    : patched,
            }),
        },
        participants: participants.map((p) => guisedAs(guise, p)),
        guise,
    };
}

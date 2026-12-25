import { redactPatchesForViewer } from './redact-participants';
import {
    nameTokens,
    renameAction,
    renameEffects,
    type RenameOf,
    renamesOf,
} from './rename';
import { playerViewerOf } from './visibility';

import type { BattleScene, ClientBattleDelta } from '@/types/api';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

// a disguise may have fewer words than the name it stands for
const MAX_NAME_PARTS = 8;

const placeAt = (index: number) => `{#${index}}`;

const partAt = (index: number, part: number) => `{#${index}.${part}}`;

const idOf = (p: BattleParticipant) => p.basicInfo.id;

function renamed(
    delta: ClientBattleDelta,
    renameOf: RenameOf,
    names: ReadonlyMap<string, string>
): ClientBattleDelta {
    const withEffects = <
        T extends { battleData?: { activeEffects?: ActiveEffect[] | null } },
    >(
        p: T
    ): T => {
        const own = p.battleData?.activeEffects;

        const effects = own && renameEffects(own, renameOf, names);

        return effects === own
            ? p
            : { ...p, battleData: { ...p.battleData, activeEffects: effects } };
    };

    return {
        ...delta,
        upserted: delta.upserted.map(withEffects),
        ...(delta.patched && { patched: delta.patched.map(withEffects) }),
        log: delta.log.map((e) => renameAction(e, renameOf, names)),
    };
}

/** While somebody takes an ally for an enemy one frame cannot name him for everybody: a place in the order stands for a name */
export function withoutNames(
    delta: ClientBattleDelta,
    participants: BattleParticipant[]
): ClientBattleDelta {
    const places = new Map(
        participants.map((p, i) => [idOf(p), { name: placeAt(i) }])
    );

    const placeOf: RenameOf = (id) => places.get(id);

    const names = new Map(renamesOf(participants, placeOf));

    participants.forEach(({ basicInfo: { name } }, i) =>
        nameTokens(name).slice(0, MAX_NAME_PARTS).forEach((part, k) => {
            if (part !== name && names.get(part) === placeAt(i))
                names.set(part, partAt(i, k));
        })
    );

    return { ...renamed(delta, placeOf, names), nameless: true };
}

/** The frame of all players in the words of one: names from the scene the player already has, stats no closer than that scene shows them */
export function readFrame(
    frame: ClientBattleDelta,
    cached: Pick<BattleScene, 'initiativeOrder' | 'rules'>,
    userId: string
): ClientBattleDelta {
    const { nameless, ...delta } = frame;

    if (!nameless) return frame;

    const { initiativeOrder, rules } = cached;

    const known = new Map(
        [...initiativeOrder, ...delta.upserted].map((p) => [
            idOf(p),
            p.basicInfo,
        ])
    );

    const names = new Map<string, string>();

    (delta.order ?? initiativeOrder.map(idOf)).forEach((id, i) => {
        const name = known.get(id)?.name;

        if (name === undefined) return;

        const parts = nameTokens(name);

        names.set(placeAt(i), name);

        for (let k = 0; k < MAX_NAME_PARTS; k++)
            names.set(partAt(i, k), parts[k] ?? name);
    });

    const named = renamed(delta, (id) => known.get(id), names);

    return {
        ...named,
        ...(named.patched && {
            patched: redactPatchesForViewer(
                playerViewerOf(userId, initiativeOrder),
                named.patched,
                initiativeOrder,
                rules
            ),
        }),
    };
}

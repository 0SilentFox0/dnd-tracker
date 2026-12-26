import { hideScales } from './scales';

import type { Ruleset } from '@/lib/utils/rules/schema';

type LogData = Record<string, unknown>;

export interface LoggedPlace {
    mapId: string;
    name: string;
}

const travelOf = (data: LogData) => data.travel as LogData | undefined;

/** The place of a row written before teleports were marked with `secret`. */
export function unmarkedPlace(data: LogData): LoggedPlace | null {
    const travel = travelOf(data);

    return travel && travel.secret === undefined && travel.markerName
        ? { mapId: String(travel.mapId), name: String(travel.markerName) }
        : null;
}

/** The resources before and after an edit, without the DM's scales */
function hiddenEdit(data: LogData, rules: Ruleset): LogData {
    const cut = (value: unknown) =>
        hideScales({ resources: value }, rules).resources;

    const before = cut(data.before);

    const after = cut(data.after);

    return before === data.before && after === data.after
        ? data
        : { ...data, before, after };
}

/** `secret`: the DM sent the hero to a place on a layer their player does not see. */
export function logDataForPlayer(
    data: LogData,
    seesPlace: (place: LoggedPlace) => boolean,
    rules?: Ruleset
): LogData {
    if (rules && data.before !== undefined) return hiddenEdit(data, rules);

    const travel = travelOf(data);

    if (!travel) return data;

    const { markerName, secret, ...known } = travel;

    const place = unmarkedPlace(data);

    const named = place ? seesPlace(place) : !secret;

    return { ...data, travel: named ? { ...known, markerName } : known };
}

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

/** `secret`: the DM sent the hero to a place on a layer their player does not see. */
export function logDataForPlayer(
    data: LogData,
    seesPlace: (place: LoggedPlace) => boolean
): LogData {
    const travel = travelOf(data);

    if (!travel) return data;

    const { markerName, secret, ...known } = travel;

    const place = unmarkedPlace(data);

    const named = place ? seesPlace(place) : !secret;

    return { ...data, travel: named ? { ...known, markerName } : known };
}

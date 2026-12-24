type LogData = Record<string, unknown>;

/** `secret` marks a teleport by the DM to a place on a layer the hero's player does not see. */
export function logDataForPlayer(data: LogData): LogData {
    const travel = data.travel as LogData | undefined;

    if (!travel?.secret) return data;

    const { markerName: _name, secret: _secret, ...known } = travel;

    return { ...data, travel: known };
}

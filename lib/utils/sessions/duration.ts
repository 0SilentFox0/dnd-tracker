export const sessionMinutes = (startedAt: string, endedAt: string): number =>
    Math.max(
        0,
        Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60_000)
    );

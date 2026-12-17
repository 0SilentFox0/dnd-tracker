export const sessionMinutes = (startedAt: string, endedAt: string): number =>
    Math.max(
        0,
        Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60_000)
    );

export const splitDuration = (
    minutes: number
): { hours: number; minutes: number } => ({
    hours: Math.floor(minutes / 60),
    minutes: minutes % 60,
});

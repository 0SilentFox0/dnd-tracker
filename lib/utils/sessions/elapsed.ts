export const formatElapsed = (startedAt: string, now: number): string => {
    const minutes = Math.max(
        0,
        Math.floor((now - Date.parse(startedAt)) / 60_000)
    );

    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
};

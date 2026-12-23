export const formatElapsed = (startedAt: string, now: number): string => {
    const minutes = Math.max(
        0,
        Math.floor((now - Date.parse(startedAt)) / 60_000)
    );

    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
};

export const formatClock = (startedAt: string, now: number): string => {
    const seconds = Math.max(
        0,
        Math.floor((now - Date.parse(startedAt)) / 1000)
    );

    return [seconds / 3600, (seconds / 60) % 60, seconds % 60]
        .map((part) => String(Math.floor(part)).padStart(2, '0'))
        .join(':');
};

import { isRecord } from '@/lib/utils/common/records/is-record';

export function hasExpiredSheetEffects(
    cached: unknown,
    gameMinutes: number
): boolean {
    if (Array.isArray(cached))
        return cached.some((c) => hasExpiredSheetEffects(c, gameMinutes));

    if (!isRecord(cached)) return false;

    const { sheetEffects } = cached;

    return (
        Array.isArray(sheetEffects) &&
        sheetEffects.some(
            (e) =>
                isRecord(e) &&
                typeof e.expiresAt === 'number' &&
                e.expiresAt <= gameMinutes
        )
    );
}

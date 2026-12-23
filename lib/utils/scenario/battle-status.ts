import type { BattleStatus } from '@/lib/constants/battle';

// separate from play.ts: world pages import it and must not need the dashboard namespace
export const battleStatusLabel = (
    t: { (key: string): string; has(key: string): boolean },
    status: BattleStatus
): string =>
    t.has(`dashboard.battleStatus.${status}`)
        ? t(`dashboard.battleStatus.${status}`)
        : status;

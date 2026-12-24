import type { Characteristics } from '@/systems/wfrp/rules/public';

export function availableXp(
    experience: number,
    characteristics: Characteristics
): number {
    return Math.max(
        0,
        experience -
            characteristics.spentArchived -
            characteristics.ledger.reduce((sum, e) => sum + e.cost, 0)
    );
}

import type { Choice } from '@/systems/d20/types/choices';
import type { Race } from '@/types/content/races';

export function subraceOptions(race?: Race): string[] {
    const lineage = (race?.choices as Choice[] | undefined)?.find(
        (c) => c.lineage
    );

    return lineage?.options?.map((o) => o.name) ?? [];
}

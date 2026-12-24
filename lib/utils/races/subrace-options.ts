import type { Race } from '@/types/races';

export function subraceOptions(race?: Race): string[] {
    const lineage = race?.choices?.find((c) => c.lineage);

    return lineage?.options?.map((o) => o.name) ?? [];
}

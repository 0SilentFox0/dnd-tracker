import { type SheetEffectEntry,SheetEffectEntrySchema } from './schema';

import { upgradeLegacyScales } from '@/lib/utils/rules/scales/ready/upgrade-names';

export function readSheetEffects(
    raw: unknown,
    gameMinutes: number
): SheetEffectEntry[] {
    if (!Array.isArray(raw)) return [];

    return raw.flatMap((item) => {
        const parsed = SheetEffectEntrySchema.safeParse(
            upgradeLegacyScales(item)
        );

        return parsed.success && parsed.data.expiresAt > gameMinutes
            ? [parsed.data]
            : [];
    });
}

export function upsertSheetEffect(
    list: SheetEffectEntry[],
    entry: SheetEffectEntry,
    gameMinutes: number
): SheetEffectEntry[] {
    return [
        ...list.filter(
            (e) => e.expiresAt > gameMinutes && e.spellId !== entry.spellId
        ),
        entry,
    ];
}

export function withoutConcentrationOf(
    list: SheetEffectEntry[],
    casterId: string
): SheetEffectEntry[] {
    return list.filter((e) => !(e.concentration && e.casterId === casterId));
}

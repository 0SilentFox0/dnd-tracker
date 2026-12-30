import { spellLevelRoman } from '@/lib/constants/spells/spells';
import { clamp } from '@/lib/utils/common/clamp';
import { namedPools } from '@/lib/utils/spells/slot-keys';
import type { BattleParticipant } from '@/types/battle';

export type SpellTier =
    | 'iron'
    | 'bronze'
    | 'silver'
    | 'gold'
    | 'mithril'
    | 'platinum'
    | 'adamant'
    | 'orichalcum'
    | 'starmetal'
    | 'void';

const TIERS: SpellTier[] = [
    'iron',
    'bronze',
    'silver',
    'gold',
    'mithril',
    'platinum',
    'adamant',
    'orichalcum',
    'starmetal',
    'void',
];

export function spellTier(level: number): SpellTier {
    return TIERS[clamp(level, 0, 9)];
}

export type SlotLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

const SLOT_LEVELS: SlotLevel[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function slotLevels(
    p: BattleParticipant
): { level: SlotLevel; max: number; current: number }[] {
    return SLOT_LEVELS.flatMap((level) => {
        const s = p.spellcasting?.spellSlots?.[String(level)];

        if (level > 5 && !(s && s.max > 0)) return [];

        return [{ level, max: s?.max ?? 0, current: s?.current ?? 0 }];
    });
}

export type SlotView = {
    level: number;
    roman: string;
    current: number;
    max: number;
    /** A named pool beside the numbered ones */
    own?: boolean;
};

export function heroSlotViews(p: BattleParticipant): SlotView[] {
    const views: SlotView[] = slotLevels(p)
        .filter((s) => s.max > 0)
        .map(({ level, current, max }) => ({
            level,
            roman: spellLevelRoman(level),
            current,
            max,
        }));

    const named = namedPools(p.spellcasting?.spellSlots).map(
        ({ level = 1, current, max }) => ({
            level,
            roman: spellLevelRoman(level),
            current,
            max,
            own: true,
        })
    );

    return [...views, ...named];
}

export function defaultSlotLevel(slots: SlotView[]): number | null {
    const usable = slots.find((s) => s.current > 0);

    return (usable ?? slots.find((s) => s.max > 0))?.level ?? null;
}

/** null = the hero has no slot levels (cantrips, slotless systems). */
export const slotLevelOpen = (
    slots: SlotView[],
    level: number | null
): boolean =>
    level === null || (slots.find((s) => s.level === level)?.current ?? 0) > 0;

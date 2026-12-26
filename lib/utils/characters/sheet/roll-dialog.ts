import { signed } from '@/lib/utils/common/format/format';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import type { DieSides } from '@/types/battle/actions';
import type {
    SheetRollBody,
    SheetRollResult,
} from '@/types/characters/sheet-rolls';

export interface SheetRollFlash {
    label: string;
    total: string;
    detail: string;
    tone?: 'crit' | 'fumble';
}

export interface SheetRollInput {
    difficulty: string;
    useInspiration: boolean;
    extra: SystemData;
}

export interface SheetDie {
    sides: DieSides;
    value: number;
}

const DIE_SIDES: number[] = [4, 6, 8, 10, 12, 20];

export const isStageDie = (die: {
    sides: number;
    value: number;
}): die is SheetDie =>
    DIE_SIDES.includes(die.sides);

export function sheetRollBody(
    subject: SheetRollBody,
    { difficulty, useInspiration, extra }: SheetRollInput
): SheetRollBody {
    if (subject.kind === 'test')
        return {
            ...subject,
            difficulty,
            ...(Object.keys(extra).length > 0 && { extra }),
        };

    if (subject.kind === 'damage')
        return { ...subject, ...(extra.critical === true && { crit: true }) };

    return { ...subject, ...(useInspiration && { useInspiration: true }) };
}

/** The dice to throw on the stage; a system roll shows its own result */
export function sheetRollDice(r: SheetRollResult): SheetDie[] {
    if (r.kind === 'check')
        return r.rolls
            .map((value) => ({ sides: r.sides, value }))
            .filter(isStageDie);

    if (r.kind === 'damage') return r.dice.filter(isStageDie);

    return [];
}

export function sheetRollFlash(
    r: SheetRollResult,
    autoFail: string
): SheetRollFlash | null {
    if (r.kind === 'check') {
        const tone =
            r.autoFail || r.roll !== 20 ? undefined : ('crit' as const);

        return {
            label: r.label,
            total: r.autoFail ? '✕' : String(r.total),
            detail: r.autoFail
                ? autoFail
                : `${r.rolls.join(' / ')} ${signed(r.mod + r.bonus)}`,
            tone: tone ?? (!r.autoFail && r.roll === 1 ? 'fumble' : undefined),
        };
    }

    if (r.kind === 'damage')
        return {
            label: r.label,
            total: String(r.total),
            detail: `${r.dice.map((d) => d.value).join(' + ')} ${signed(r.flat)}`,
            tone: r.crit ? 'crit' : undefined,
        };

    return null;
}

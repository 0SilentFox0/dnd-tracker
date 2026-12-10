import { diceStyleSchema } from '@/lib/schemas/dice-style';
import type { DiceStyle } from '@/types/dice-style';

export function parseStoredDiceStyle(raw: unknown): DiceStyle | null {
    const parsed = diceStyleSchema.safeParse(raw);

    return parsed.success ? parsed.data : null;
}

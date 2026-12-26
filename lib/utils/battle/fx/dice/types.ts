import type { DieSides } from '@/types/battle/actions';
import type { DiceStyle } from '@/types/media/dice-style';

export interface DieFx {
    sides: DieSides;
    value: number;
    chosen?: boolean;
    dropped?: boolean;
    tens?: boolean;
    units?: boolean;
    rollerId?: string;
    style?: DiceStyle;
}

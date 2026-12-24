import { columnValueOf } from '@/lib/utils/rules/systems/participant-columns';
import { STORED_COLUMN } from '@/lib/utils/rules/systems/stored-columns';
import type { SheetBlock } from '@/lib/utils/rules/systems/types';

export const moraleSheetBlock: SheetBlock = ({ participant }) => ({
    morale: columnValueOf(participant, STORED_COLUMN.morale),
});

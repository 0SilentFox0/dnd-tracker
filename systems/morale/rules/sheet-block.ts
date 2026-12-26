import { columnValueOf } from '@/lib/utils/rules/systems/columns/participant-columns';
import { STORED_COLUMN } from '@/lib/utils/rules/systems/columns/stored-columns';
import type { SheetBlock } from '@/lib/utils/rules/systems/types';

export const moraleSheetBlock: SheetBlock = ({ participant }) => ({
    morale: columnValueOf(participant, STORED_COLUMN.morale),
});

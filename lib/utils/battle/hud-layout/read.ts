import { battleHud } from './instance';

import { logger } from '@/lib/utils/common/logger';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { UiLayout } from '@/types/battle/interface';

/** Never throws: a broken layout must not keep a battle from opening */
export function readUiLayout(raw: unknown): UiLayout | null {
    if (raw === null || raw === undefined) return null;

    if (!isRecord(raw) || raw.v !== 1) {
        logger.warn('Unreadable battle interface layout');

        return null;
    }

    if (!isRecord(raw.battle)) return { v: 1 };

    const { blocks, actions } = raw.battle;

    const battle: NonNullable<UiLayout['battle']> = {};

    if (isRecord(blocks)) battle.blocks = battleHud.readBlocks(blocks);

    if (Array.isArray(actions))
        battle.actions = actions.filter(
            (id): id is string => typeof id === 'string'
        );

    return battle.blocks || battle.actions?.length
        ? { v: 1, battle }
        : { v: 1 };
}

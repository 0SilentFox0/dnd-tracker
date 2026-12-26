import { battleHud } from './instance';

import { logger } from '@/lib/utils/common/logger';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { worldHud } from '@/lib/utils/world/hud-layout';
import type { UiLayout } from '@/types/battle/interface';

function readBattle(raw: unknown): UiLayout['battle'] {
    if (!isRecord(raw)) return undefined;

    const { blocks, actions } = raw;

    const battle: NonNullable<UiLayout['battle']> = {};

    if (isRecord(blocks)) battle.blocks = battleHud.readBlocks(blocks);

    if (Array.isArray(actions))
        battle.actions = actions.filter(
            (id): id is string => typeof id === 'string'
        );

    return battle.blocks || battle.actions?.length ? battle : undefined;
}

const readWorld = (raw: unknown): UiLayout['world'] =>
    isRecord(raw) && isRecord(raw.blocks)
        ? { blocks: worldHud.readBlocks(raw.blocks) }
        : undefined;

/** Never throws: a broken layout must not keep a screen from opening */
export function readUiLayout(raw: unknown): UiLayout | null {
    if (raw === null || raw === undefined) return null;

    if (!isRecord(raw) || raw.v !== 1) {
        logger.warn('Unreadable interface layout');

        return null;
    }

    const battle = readBattle(raw.battle);

    const world = readWorld(raw.world);

    return { v: 1, ...(battle && { battle }), ...(world && { world }) };
}

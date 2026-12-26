import { battleHud } from './instance';
import { orderTiles } from './validate';

import { ORDERABLE_ACTIONS } from '@/lib/constants/battle/hud';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { HudBlocks, UiLayout } from '@/types/battle/interface';

export type { ZoneState } from '@/lib/utils/common/hud-layout';

export const { zoneStates } = battleHud;

export interface LayoutDraft {
    /** null = the standard screen, nothing about the blocks is stored */
    blocks: HudBlocks | null;
    actions: readonly string[];
}

export const orderedActions = (order?: readonly string[]) =>
    orderTiles(
        ORDERABLE_ACTIONS.map((id) => ({ id })),
        order
    ).map(({ id }) => id);

export const draftOf = (layout: UiLayout | null): LayoutDraft => ({
    blocks: layout?.battle?.blocks ?? null,
    actions: orderedActions(layout?.battle?.actions),
});

/** The battle part of the stored layout, null = «standard» */
export function layoutOf({
    blocks,
    actions,
}: LayoutDraft): NonNullable<UiLayout['battle']> | null {
    const reordered = !jsonEqual(actions, ORDERABLE_ACTIONS);

    if (!blocks && !reordered) return null;

    return {
        ...(blocks && { blocks }),
        ...(reordered && { actions: [...actions] }),
    };
}

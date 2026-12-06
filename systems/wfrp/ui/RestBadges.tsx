'use client';

import { RestPills } from '@/components/character-profile/rest/RestPills';
import type { RestBadgesProps } from '@/components/systems/types';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';

export function RestBadges({ sheet }: RestBadgesProps) {
    const block = SHEET_SLOT.read(sheet.systemSlot);

    if (!block) return null;

    const pending = sheet.viewer.isDM || sheet.viewer.isOwner ? block.pending : undefined;

    const ailments = pending?.ailments?.length ?? 0;

    return (
        <RestPills
            items={[
                {
                    id: 'fortune',
                    tone: 'accent',
                    values: { current: block.fortune, max: block.fortuneMax },
                },
                {
                    id: 'fate',
                    tone: 'accent',
                    values: { current: block.fateLeft ?? block.fate },
                },
                ...(pending?.corruption
                    ? [
                          {
                              id: 'pendingCorruption' as const,
                              tone: 'npc' as const,
                              values: { delta: pending.corruption },
                          },
                      ]
                    : []),
                ...(ailments
                    ? [
                          {
                              id: 'pendingAilments' as const,
                              tone: 'npc' as const,
                              values: { count: ailments },
                          },
                      ]
                    : []),
            ]}
        />
    );
}

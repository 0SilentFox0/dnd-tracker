'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { useCharacterSheet } from '@/lib/hooks/characters';
import { characterKeys } from '@/lib/hooks/characters';
import { markLevelSeen } from '@/systems/skilltrees/api/character-progression';
import type { CharacterSheet } from '@/types/characters';

export function useLevelUpCelebration(campaignId: string, characterId: string) {
    const queryClient = useQueryClient();

    const { data: sheet } = useCharacterSheet(campaignId, characterId);

    const [dismissedFor, setDismissedFor] = useState<number | null>(null);

    const markedFor = useRef<number | null>(null);

    const progression = sheet?.progression;

    const seenLevel = progression?.seenLevel ?? null;

    const level = progression?.level ?? 0;

    const pending =
        !!sheet?.viewer.isOwner &&
        !sheet.viewer.isDM &&
        seenLevel !== null &&
        level > seenLevel;

    useEffect(() => {
        if (!pending || markedFor.current === level) return;

        markedFor.current = level;
        void markLevelSeen(campaignId, characterId).catch(() => {});
    }, [pending, level, campaignId, characterId]);

    const [opened, setOpened] = useState<{ from: number; to: number } | null>(
        null
    );

    // after markLevelSeen the next payload arrives with seenLevel = level: the open overlay stays until closed
    if (
        pending &&
        seenLevel !== null &&
        opened?.to !== level &&
        dismissedFor !== level
    )
        setOpened({ from: seenLevel, to: level });

    const celebration =
        opened && dismissedFor !== opened.to
            ? { ...opened, free: progression?.freePoints ?? 0 }
            : null;

    const dismiss = () => {
        setDismissedFor(opened?.to ?? level);
        [
            characterKeys.sheet(campaignId, characterId),
            characterKeys.sheetSummary(campaignId, characterId),
        ].forEach((key) =>
            queryClient.setQueryData<CharacterSheet>(key, (old) =>
                old?.progression
                    ? {
                          ...old,
                          progression: {
                              ...old.progression,
                              seenLevel: old.progression.level,
                          },
                      }
                    : old
            )
        );
    };

    return { celebration, dismiss };
}

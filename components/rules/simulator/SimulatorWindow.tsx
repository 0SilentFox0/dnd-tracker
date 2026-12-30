'use client';

import { SimulatorDialog } from './SimulatorDialog';

import { useCharacters } from '@/lib/hooks/characters';
import type { RulesetPatch } from '@/lib/utils/rules';

/** Mounted on the first press: the heroes are asked for only then */
export function SimulatorWindow({
    campaignId,
    patch,
    onClose,
}: {
    campaignId: string;
    patch: RulesetPatch;
    onClose: () => void;
}) {
    const heroes = useCharacters(campaignId, { compact: true });

    if (heroes.isLoading) return null;

    return (
        <SimulatorDialog
            campaignId={campaignId}
            patch={patch}
            // unknown after a failed read: the server answers for itself
            hasHeroes={heroes.data ? heroes.data.length > 0 : true}
            open
            onOpenChange={(open) => !open && onClose()}
        />
    );
}

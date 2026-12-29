'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useRulesBuilder } from './builder-context';

import { LazySimulatorDialog } from '@/components/rules/simulator/LazySimulatorDialog';
import { Button } from '@/components/ui/button';
import { useCharacters } from '@/lib/hooks/characters';
import type { RulesetPatch } from '@/lib/utils/rules';

/** Mounted on the first press: the heroes are asked for only then */
function SimulatorWindow({
    patch,
    onClose,
}: {
    patch: RulesetPatch;
    onClose: () => void;
}) {
    const { campaignId } = useRulesBuilder();

    const heroes = useCharacters(campaignId, { compact: true });

    if (heroes.isLoading) return null;

    return (
        <LazySimulatorDialog
            campaignId={campaignId}
            patch={patch}
            // unknown after a failed read: the server answers for itself
            hasHeroes={heroes.data ? heroes.data.length > 0 : true}
            open
            onOpenChange={(open) => !open && onClose()}
        />
    );
}

export function SimulatorButton() {
    const t = useTranslations('rulesBuilder');

    const { rules } = useRulesBuilder();

    const [patch, setPatch] = useState<RulesetPatch | null>(null);

    return (
        <>
            <Button
                type="button"
                variant="outline"
                disabled={rules.isInvalid}
                onClick={() => void rules.draftPatch().then(setPatch)}
            >
                {t('builder.simulator')}
            </Button>
            {patch && (
                <SimulatorWindow patch={patch} onClose={() => setPatch(null)} />
            )}
        </>
    );
}

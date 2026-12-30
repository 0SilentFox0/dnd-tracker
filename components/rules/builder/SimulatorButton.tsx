'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useRulesBuilder } from './builder-context';

import { LazySimulatorWindow } from '@/components/rules/simulator/LazySimulatorWindow';
import { Button } from '@/components/ui/button';
import type { RulesetPatch } from '@/lib/utils/rules';

export function SimulatorButton() {
    const t = useTranslations('rulesBuilder');

    const { campaignId, rules, enemyChoice } = useRulesBuilder();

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
                <LazySimulatorWindow
                    campaignId={campaignId}
                    patch={patch}
                    choice={enemyChoice}
                    onClose={() => setPatch(null)}
                />
            )}
        </>
    );
}

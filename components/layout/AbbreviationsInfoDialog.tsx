'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Info } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { CORE_ABILITY_SCORES } from '@/lib/constants/abilities';

const SHORT_STATS = ['hitPoints', 'armorClass', 'spellSaveDC'] as const;

export function AbbreviationsInfoDialog() {
    const t = useTranslations('gameTerms.abbreviations');

    const tAbility = useTranslations('gameTerms.abilities');

    const tStat = useTranslations('gameTerms.stats');

    const tShort = useTranslations('gameTerms.statShorts');

    const [open, setOpen] = useState(false);

    const mainAbilities = CORE_ABILITY_SCORES;

    return (
        <>
            <Button
                onClick={() => setOpen(true)}
                variant="ghost"
                size="icon"
                className="w-8 text-hud-muted hover:bg-transparent hover:text-hud-ink"
                title={t('title')}
            >
                <Info className="h-4 w-4" />
                <span className="sr-only">{t('srOnly')}</span>
            </Button>
            <ResponsiveDialog
                open={open}
                onOpenChange={setOpen}
                title={t('title')}
                description={t('description')}
                size="sm"
                hud
            >
                <div className="space-y-4 py-4">
                    <div>
                        <h3 className="mb-2 text-sm font-semibold">
                            {t('main')}
                        </h3>
                        <div className="space-y-2">
                            {mainAbilities.map((ability) => (
                                <div
                                    key={ability.key}
                                    className="flex items-center justify-between text-sm"
                                >
                                    <span className="font-medium">
                                        {tAbility(`${ability.key}.short`)}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {tAbility(`${ability.key}.label`)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="border-t pt-2">
                        <h3 className="mb-2 text-sm font-semibold">
                            {t('other')}
                        </h3>
                        <div className="space-y-2">
                            {SHORT_STATS.map((key) => (
                                <div
                                    key={key}
                                    className="flex items-center justify-between text-sm"
                                >
                                    <span className="font-medium">
                                        {tShort(key)}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {tStat(key)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </ResponsiveDialog>
        </>
    );
}

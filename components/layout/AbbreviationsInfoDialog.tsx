'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Info } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { CORE_ABILITY_SCORES } from '@/lib/constants/abilities';
import {
    type Abbreviations,
    useCampaignAbbreviations,
} from '@/lib/hooks/abbreviations';

const ALL: Abbreviations = {
    abilities: CORE_ABILITY_SCORES.map(({ key }) => key),
    stats: ['hitPoints', 'armorClass', 'spellSaveDC'],
};

export function AbbreviationsInfoDialog() {
    const t = useTranslations('gameTerms.abbreviations');

    const [open, setOpen] = useState(false);

    const campaignId = useParams<{ id?: string }>()?.id;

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
                {campaignId ? (
                    <CampaignAbbreviations campaignId={campaignId} />
                ) : (
                    <AbbreviationRows shown={ALL} />
                )}
            </ResponsiveDialog>
        </>
    );
}

function CampaignAbbreviations({ campaignId }: { campaignId: string }) {
    const shown = useCampaignAbbreviations(campaignId);

    return <AbbreviationRows shown={shown ?? ALL} />;
}

function AbbreviationRows({ shown }: { shown: Abbreviations }) {
    const t = useTranslations('gameTerms.abbreviations');

    const tAbility = useTranslations('gameTerms.abilities');

    const tStat = useTranslations('gameTerms.stats');

    const tShort = useTranslations('gameTerms.statShorts');

    if (shown.abilities.length === 0 && shown.stats.length === 0)
        return null;

    return (
        <div className="space-y-4 py-4">
            {shown.abilities.length > 0 && (
                <div>
                    <h3 className="mb-2 text-sm font-semibold">{t('main')}</h3>
                    <div className="space-y-2">
                        {shown.abilities.map((key) => (
                            <div
                                key={key}
                                className="flex items-center justify-between text-sm"
                            >
                                <span className="font-medium">
                                    {tAbility(`${key}.short`)}
                                </span>
                                <span className="text-muted-foreground">
                                    {tAbility(`${key}.label`)}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
            <div className="border-t pt-2">
                <h3 className="mb-2 text-sm font-semibold">{t('other')}</h3>
                <div className="space-y-2">
                    {shown.stats.map((key) => (
                        <div
                            key={key}
                            className="flex items-center justify-between text-sm"
                        >
                            <span className="font-medium">{tShort(key)}</span>
                            <span className="text-muted-foreground">
                                {tStat(key)}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

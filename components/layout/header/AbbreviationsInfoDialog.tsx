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
import { cn } from '@/lib/utils';

const ALL: Abbreviations = {
    abilities: CORE_ABILITY_SCORES.map(({ key }) => key),
    stats: ['hitPoints', 'armorClass', 'spellSaveDC'],
};

/** `row` = an entry of the «More» sheet, with its name beside the icon */
export function AbbreviationsInfoDialog({ row }: { row?: boolean }) {
    const campaignId = useParams<{ id?: string }>()?.id;

    return campaignId ? (
        <CampaignAbbreviations campaignId={campaignId} row={row} />
    ) : (
        <AbbreviationsButton shown={ALL} row={row} />
    );
}

function CampaignAbbreviations({
    campaignId,
    row,
}: {
    campaignId: string;
    row?: boolean;
}) {
    const shown = useCampaignAbbreviations(campaignId) ?? ALL;

    // the rules of a base without these short names leave nothing to open
    return shown.abilities.length || shown.stats.length ? (
        <AbbreviationsButton shown={shown} row={row} />
    ) : null;
}

function AbbreviationsButton({
    shown,
    row,
}: {
    shown: Abbreviations;
    row?: boolean;
}) {
    const t = useTranslations('gameTerms.abbreviations');

    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                onClick={() => setOpen(true)}
                variant="ghost"
                size={row ? 'default' : 'icon'}
                className={cn(
                    'hover:bg-transparent hover:text-hud-ink',
                    row
                        ? 'pointer-coarse:min-h-11 w-full justify-start gap-2 px-2 has-[>svg]:px-2 text-base font-normal text-hud-ink'
                        : 'w-8 text-hud-muted'
                )}
                title={t('title')}
            >
                <Info className="size-4 shrink-0" />
                <span className={row ? 'truncate' : 'sr-only'}>
                    {t(row ? 'short' : 'srOnly')}
                </span>
            </Button>
            <ResponsiveDialog
                open={open}
                onOpenChange={setOpen}
                title={t('title')}
                description={t('description')}
                size="sm"
                hud
            >
                <AbbreviationRows shown={shown} />
            </ResponsiveDialog>
        </>
    );
}

function AbbreviationRows({ shown }: { shown: Abbreviations }) {
    const t = useTranslations('gameTerms.abbreviations');

    const tAbility = useTranslations('gameTerms.abilities');

    const tStat = useTranslations('gameTerms.stats');

    const tShort = useTranslations('gameTerms.statShorts');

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
            {shown.stats.length > 0 && (
                <div className="border-t pt-2">
                    <h3 className="mb-2 text-sm font-semibold">{t('other')}</h3>
                    <div className="space-y-2">
                        {shown.stats.map((key) => (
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
            )}
        </div>
    );
}

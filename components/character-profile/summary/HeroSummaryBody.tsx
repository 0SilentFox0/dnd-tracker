'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowUp } from 'lucide-react';

import { useProfile } from '../ProfileContext';
import { SheetXpBar } from '../sheet/SheetLevelCell';
import { useSheetRoll } from '../sheet/SheetRollProvider';
import { HeroHp } from './HeroHp';
import { HeroResources } from './HeroResources';

import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { useText } from '@/lib/i18n/react/use-text';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

export function HeroSummaryBody({ inBattle }: { inBattle: boolean }) {
    const { campaignId, sheet } = useProfile();

    const t = useTranslations('characterProfile.levelUp');

    const text = useText();

    const { system } = useCampaignSystem(campaignId, sheet.system);

    const Ui = systemUiOf(system.key, system.modules);

    const roll = useSheetRoll();

    const { xp, hp } = sheet.rest ?? { xp: null, hp: null };

    const free = sheet.progression?.freePoints ?? 0;

    return (
        <div className="flex flex-col gap-4">
            {ruleSystemOf({ system }).progression.levels && (
                <div className="flex flex-col gap-3">
                    {xp && <SheetXpBar xp={xp} />}
                    {free > 0 && (
                        <div className="flex items-center justify-between gap-3 rounded-lg border border-hud-accent/40 bg-hud-page/35 px-3 py-2">
                            <span className="text-sm text-hud-ink">
                                {t('freePoints', { free })}
                            </span>
                            <Button asChild size="sm">
                                <Link href={`/campaigns/${campaignId}/character`}>
                                    <ArrowUp aria-hidden />
                                    {t('distribute')}
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>
            )}
            {!inBattle && hp && (
                <HeroHp
                    hp={hp}
                    label={text(
                        ruleSystemOf({ system }).progression.hpLabel.chip
                    )}
                />
            )}
            <div className="empty:hidden">
                <Ui.StatsTab section="top" {...roll} />
            </div>
            <div className="grid gap-4 empty:hidden md:grid-cols-2">
                {Ui.QuickChecks && <Ui.QuickChecks {...roll} />}
                <HeroResources system={system} />
            </div>
        </div>
    );
}

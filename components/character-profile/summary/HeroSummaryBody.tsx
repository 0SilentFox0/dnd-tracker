'use client';

import { useRouter } from 'next/navigation';

import { LevelUpBadge } from '../level-up/LevelUpBadge';
import { useProfile } from '../ProfileContext';
import { SheetXpBar } from '../sheet/SheetLevelCell';
import { useSheetRoll } from '../sheet/SheetRollProvider';
import { HeroHp } from './HeroHp';
import { HeroResources } from './HeroResources';

import { systemUiOf } from '@/components/systems';
import { useCampaignSystem } from '@/lib/hooks/systems';

export function HeroSummaryBody({ inBattle }: { inBattle: boolean }) {
    const { campaignId, sheet } = useProfile();

    const router = useRouter();

    const { system } = useCampaignSystem(campaignId, sheet.system);

    const Ui = systemUiOf(system.key, system.modules);

    const roll = useSheetRoll();

    const { xp, hp } = sheet.rest ?? { xp: null, hp: null };

    const level = sheet.identity.level;

    return (
        <div className="flex flex-col gap-4">
            {!Ui.hideProgression && (
                <div className="flex flex-col gap-3">
                    {xp && (
                        <SheetXpBar
                            level={level}
                            xp={xp.value}
                            ready={xp.levelUp}
                        />
                    )}
                    <LevelUpBadge
                        free={sheet.progression.freePoints}
                        onOpen={() =>
                            router.push(`/campaigns/${campaignId}/character`)
                        }
                    />
                </div>
            )}
            {!inBattle && hp && <HeroHp hp={hp} />}
            <div className="empty:hidden">
                <Ui.StatsTab section="top" {...roll} />
            </div>
            <div className="grid gap-4 empty:hidden md:grid-cols-2">
                {Ui.QuickChecks && <Ui.QuickChecks {...roll} />}
                <HeroResources />
            </div>
        </div>
    );
}

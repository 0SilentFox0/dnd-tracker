'use client';

import { useIdentityDraft } from '../IdentityDraft';
import { useProfile } from '../ProfileContext';
import { SheetLevelCell } from './SheetLevelCell';

import { HudPanel } from '@/components/hud/page';
import { systemUiOf } from '@/components/systems';
import { useCampaignSystem } from '@/lib/hooks/systems';

export function SheetHud() {
    const { campaignId, sheet } = useProfile();

    const { system, def } = useCampaignSystem(campaignId, sheet.system);

    const Ui = systemUiOf(system.key, system.modules);

    const level = useIdentityDraft()?.level ?? sheet.identity.level;

    const xp = sheet.rest?.xp;

    return (
        <HudPanel className="grid grid-cols-3 gap-0 overflow-hidden rounded-sm p-0 shadow-[0_1px_0_color-mix(in_srgb,var(--hud-ink)_8%,transparent)_inset,0_10px_24px_-16px_rgba(0,0,0,.7)] sm:p-0 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,.55fr))]">
            {def.progression.levels && level !== undefined && (
                <SheetLevelCell
                    level={level}
                    xp={
                        xp && {
                            ...xp,
                            next: def.progression.xpFor?.(level + 1) ?? null,
                        }
                    }
                />
            )}
            <Ui.HeroStats />
        </HudPanel>
    );
}

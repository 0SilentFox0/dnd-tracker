'use client';

import { useTranslations } from 'next-intl';

import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { OrnateCorners } from '@/components/common/entity/OrnateCorners';
import { LoadingState, QueryState } from '@/components/common/states';
import { HudPage } from '@/components/hud/page';
import { UnitMagicBlock } from '@/components/units/list/card/UnitMagicBlock';
import { LegendaryPanel } from '@/components/units/page/LegendaryPanel';
import { UnitProfileSection } from '@/components/units/page/profile/UnitProfileSection';
import { UnitActionsPanel } from '@/components/units/page/UnitActionsPanel';
import { UnitFactsPanel } from '@/components/units/page/UnitFactsPanel';
import { UnitPageHero } from '@/components/units/page/UnitPageHero';
import { UnitPagePortrait } from '@/components/units/page/UnitPagePortrait';
import { UnitPageTop } from '@/components/units/page/UnitPageTop';
import { UnitTraitsPanel } from '@/components/units/page/UnitTraitsPanel';
import { useUnitPage } from '@/lib/hooks/units';
import { profileLead } from '@/lib/utils/units/profile-lead';

export function UnitPageClient({
    campaignId,
    unitId,
}: {
    campaignId: string;
    unitId: string;
}) {
    const t = useTranslations('units.view');

    const { query, model, lookup, hrefs, profile } = useUnitPage(campaignId, unitId);

    const lead = profile.data ? profileLead(profile.data.profile.lore) : null;

    return (
        <HudPage width="list">
            <QueryState
                query={query}
                loading={<LoadingState variant="form" label={t('loading')} />}
            >
                {(unit) =>
                    model && (
                        <article className={ORNATE_CARD_CLASS}>
                            <OrnateCorners />
                            <div className="relative grid gap-6 p-5 sm:p-7 md:grid-cols-[14rem_minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)]">
                                <UnitPagePortrait card={model.card} />
                                <div className="min-w-0 space-y-5">
                                    <UnitPageTop model={model} hrefs={hrefs} />
                                    <UnitPageHero
                                        model={model}
                                        lead={lead}
                                    />
                                    <UnitFactsPanel
                                        facts={model.facts}
                                        cr={{
                                            label: model.card.stats.cr,
                                            xp: model.card.stats.xp,
                                        }}
                                    />
                                    <UnitTraitsPanel traits={model.traits} />
                                    <UnitActionsPanel card={model.card} />
                                    {model.legendary && (
                                        <LegendaryPanel
                                            legendary={model.legendary}
                                        />
                                    )}
                                    {model.magic && (
                                        <UnitMagicBlock
                                            unit={unit}
                                            lookup={lookup}
                                        />
                                    )}
                                </div>
                            </div>
                            <div className="relative border-t border-hud-rule p-5 sm:p-7">
                                <UnitProfileSection
                                    campaignId={campaignId}
                                    unitId={unitId}
                                    query={profile}
                                />
                            </div>
                        </article>
                    )
                }
            </QueryState>
        </HudPage>
    );
}

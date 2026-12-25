'use client';

import { useTranslations } from 'next-intl';

import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { OrnateCorners } from '@/components/common/entity/OrnateCorners';
import { LoadingState, QueryState } from '@/components/common/states';
import { HudPage } from '@/components/hud/page';
import { systemUiOf } from '@/components/systems';
import { useNoUnitFacts } from '@/components/systems/compose';
import { UnitMagicBlock } from '@/components/units/list/card/UnitMagicBlock';
import { UnitProfileSection } from '@/components/units/page/profile/UnitProfileSection';
import { UnitActionsPanel } from '@/components/units/page/UnitActionsPanel';
import { UnitFactsPanel } from '@/components/units/page/UnitFactsPanel';
import { UnitPageHero } from '@/components/units/page/UnitPageHero';
import { UnitPagePortrait } from '@/components/units/page/UnitPagePortrait';
import { UnitPageTop } from '@/components/units/page/UnitPageTop';
import { UnitTraitsPanel } from '@/components/units/page/UnitTraitsPanel';
// deep import: the barrel would pull the ability schema and zod into the battle entry chunk
import { useUnitPage } from '@/lib/hooks/units/useUnitPage';
import { cn } from '@/lib/utils';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

export function UnitPageClient({
    campaignId,
    unitId,
    system,
}: {
    campaignId: string;
    unitId: string;
    system: SystemSelection;
}) {
    const t = useTranslations('units.view');

    const { unitPanels, useUnitFacts = useNoUnitFacts } = systemUiOf(
        system.key,
        system.modules
    );

    const { query, model, lookup, hrefs, profile } = useUnitPage(
        campaignId,
        unitId,
        system
    );

    const extraFacts = useUnitFacts(model ?? undefined);

    return (
        <HudPage width="list">
            <QueryState
                query={query}
                loading={<LoadingState variant="form" label={t('loading')} />}
            >
                {(unit) =>
                    model && (
                        <article className={cn(ORNATE_CARD_CLASS, "min-[1900px]:[zoom:1.2] min-[2500px]:[zoom:1.4]")}>
                            <OrnateCorners />
                            <div className="relative grid gap-6 p-5 sm:p-7 md:grid-cols-[14rem_minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)]">
                                <UnitPagePortrait card={model.card} />
                                <div className="min-w-0 space-y-5">
                                    <UnitPageTop model={model} hrefs={hrefs} />
                                    <UnitPageHero model={model} />
                                    <UnitFactsPanel
                                        facts={model.facts}
                                        extra={extraFacts}
                                    />
                                    <UnitTraitsPanel traits={model.traits} />
                                    <UnitActionsPanel card={model.card} />
                                    {unitPanels?.map((Panel, i) => (
                                        <Panel key={i} model={model} />
                                    ))}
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

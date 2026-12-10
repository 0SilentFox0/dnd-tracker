'use client';

import { Database } from 'lucide-react';

import { HudTile } from '@/components/hud/page';
import { DM_DASHBOARD_SECTIONS } from '@/lib/constants/campaign-dashboard';
import { useTranslator } from '@/lib/i18n/use-translator';

export function DmNextSteps({
    campaignId,
    sectionKeys,
}: {
    campaignId: string;
    sectionKeys: string[];
}) {
    const t = useTranslator('dashboard');

    const sections = sectionKeys.flatMap((key) =>
        DM_DASHBOARD_SECTIONS.filter((section) => section.key === key)
    );

    return (
        <section
            className="flex flex-col border-b border-hud-rule pb-4"
            data-tour="dashboard.dm-next-steps"
        >
            <h2 className="hud-sc mb-3 text-sm tracking-[.06em] text-hud-ink">
                {t('nextSteps.title')}
            </h2>
            <div className="grid flex-1 auto-rows-fr grid-cols-1 gap-2">
                {sections.map(({ key, href, icon: Icon }) => (
                    <HudTile
                        className="hud-frame"
                        key={key}
                        href={href(campaignId)}
                        icon={<Icon className="size-5" />}
                        title={t(`sections.${key}.title`)}
                        subtitle={t(`sections.${key}.subtitle`)}
                    />
                ))}
                <HudTile
                    className="hud-frame"
                    href={`/campaigns/${campaignId}/dm/compendium`}
                    icon={<Database className="size-5" />}
                    title={t('page.compendium.action')}
                    subtitle={t('page.compendium.link')}
                />
            </div>
        </section>
    );
}

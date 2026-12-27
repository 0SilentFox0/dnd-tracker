'use client';

import { useTranslations } from 'next-intl';

import { HelpLink } from '@/components/help/HelpLink';
import { HelpRowMeta } from '@/components/help/HelpRowMeta';
import { HelpResultBody } from '@/components/help/search/HelpResultBody';
import { HudPill } from '@/components/hud/page';
import {
    HELP_AREAS,
    type HelpArea,
    type OnboardingAudience,
} from '@/lib/onboarding/types';
import type { HelpHit } from '@/lib/utils/help';

export interface HelpRow {
    slug: string;
    area: HelpArea;
    audience: OnboardingAudience;
    title: string;
    summary: string;
    /** Name of the rule system the article belongs to */
    system?: string;
}

export function HelpRowLink({
    row,
    snippet,
    showArea,
}: {
    row: HelpRow;
    snippet?: HelpHit['snippet'];
    showArea?: boolean;
}) {
    return (
        <li>
            <HelpLink
                href={`/help/${row.slug}`}
                className="ds-interactive block rounded-lg px-3 py-2 hover:bg-hud-panel-2"
            >
                <HelpResultBody
                    item={{ title: row.title, summary: row.summary, snippet }}
                    aside={
                        <HelpRowMeta
                            area={showArea ? row.area : undefined}
                            audience={row.audience}
                        />
                    }
                />
                {row.system && <HudPill tone="meta">{row.system}</HudPill>}
            </HelpLink>
        </li>
    );
}

export function HelpAreaList({ rows }: { rows: HelpRow[] }) {
    const t = useTranslations('common.helpSearch');

    return HELP_AREAS.map((area) => {
        const own = rows.filter((row) => row.area === area);

        if (!own.length) return null;

        return (
            <section key={area} className="ds-inset mb-3 break-inside-avoid rounded-xl p-2">
                <h2 className="hud-sc px-3 py-1 text-base text-hud-ink">
                    {t(`areas.${area}`)}
                </h2>
                <ul>
                    {own.map((row) => (
                        <HelpRowLink key={row.slug} row={row} />
                    ))}
                </ul>
            </section>
        );
    });
}

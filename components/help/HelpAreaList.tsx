'use client';

import { useTranslations } from 'next-intl';

import { HelpLink } from '@/components/help/HelpLink';
import { HelpRowMeta } from '@/components/help/HelpRowMeta';
import { HelpResultBody } from '@/components/help/search/HelpResultBody';
import { HudPill } from '@/components/hud/page';
import type { HelpArea, OnboardingAudience } from '@/lib/onboarding/types';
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

export function HelpBlank({ children }: { children: string }) {
    return (
        <p className="ds-inset rounded-xl px-3 py-6 text-center text-sm text-hud-muted">
            {children}
        </p>
    );
}

/** Articles of one area; `blank` when it has none for any role */
export function HelpAreaList({
    rows,
    blank,
}: {
    rows: HelpRow[];
    blank: boolean;
}) {
    const t = useTranslations('common.helpSearch');

    if (!rows.length)
        return <HelpBlank>{t(blank ? 'areaBlank' : 'areaEmpty')}</HelpBlank>;

    return (
        <ul className="ds-inset space-y-1 rounded-xl p-2">
            {rows.map((row) => (
                <HelpRowLink key={row.slug} row={row} />
            ))}
        </ul>
    );
}

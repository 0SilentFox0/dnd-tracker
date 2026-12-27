import type { HelpRow } from '@/components/help/HelpAreaList';
import { HelpBrowser } from '@/components/help/HelpBrowser';
import { HudSection } from '@/components/hud/form';
import { HudPage, HudPageHeader } from '@/components/hud/page';
import { HelpSettings } from '@/components/onboarding/HelpSettings';
import { getSessionUserId } from '@/lib/auth';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { HELP_ARTICLES } from '@/lib/onboarding/help';
import { readAudiences } from '@/lib/server/onboarding/flags';
import { helpSystemName } from '@/lib/utils/help/system-name';

export async function HelpHomeView({
    searchParams,
}: {
    searchParams: Promise<{ q?: string | string[] }>;
}) {
    const [locale, userId, { q }] = await Promise.all([
        getRequestLocale(),
        getSessionUserId(),
        searchParams,
    ]);

    const [t, ui, terms, audiences] = await Promise.all([
        getTranslator(locale, 'help'),
        getTranslator(locale, 'onboarding'),
        getTranslator(locale, 'gameTerms'),
        userId ? readAudiences(userId) : Promise.resolve([]),
    ]);

    const rows: HelpRow[] = HELP_ARTICLES.map(({ slug, area, audience }) => ({
        slug,
        area,
        audience,
        title: t(`${slug}.title`),
        summary: t(`${slug}.summary`),
        system: helpSystemName(slug, terms),
    }));

    return (
        <HudPage>
            <HudPageHeader
                title={ui('ui.helpTitle')}
                subtitle={ui('ui.helpSubtitle')}
            />
            <HelpBrowser
                rows={rows}
                initialQuery={typeof q === 'string' ? q : ''}
                initialRole={audiences.length === 1 ? audiences[0] : 'all'}
            />
            <HudSection title={ui('ui.hintsHeading')}>
                <HelpSettings />
            </HudSection>
        </HudPage>
    );
}

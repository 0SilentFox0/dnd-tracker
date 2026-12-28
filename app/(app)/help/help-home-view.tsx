import type { HelpRow } from '@/components/help/HelpAreaList';
import { HelpAreaView } from '@/components/help/HelpAreaView';
import { HelpBrowser } from '@/components/help/HelpBrowser';
import { HudSection } from '@/components/hud/form';
import { HudPage, HudPageHeader } from '@/components/hud/page';
import { HelpSettings } from '@/components/onboarding/HelpSettings';
import { getSessionUserId } from '@/lib/auth';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { HELP_ARTICLES } from '@/lib/onboarding/help';
import { HELP_AREAS, type HelpArea } from '@/lib/onboarding/types';
import { readAudiences } from '@/lib/server/onboarding/flags';
import { parseHelpArea } from '@/lib/utils/help/href';
import { helpSystemName } from '@/lib/utils/help/system-name';

export async function HelpHomeView({
    searchParams,
}: {
    searchParams: Promise<{ q?: string | string[]; area?: string | string[] }>;
}) {
    const [locale, userId, params] = await Promise.all([
        getRequestLocale(),
        getSessionUserId(),
        searchParams,
    ]);

    const [t, ui, terms, common, page, audiences] = await Promise.all([
        getTranslator(locale, 'help'),
        getTranslator(locale, 'onboarding'),
        getTranslator(locale, 'gameTerms'),
        getTranslator(locale, 'common'),
        getTranslator(locale, 'helpPage'),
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

    const { q } = params;

    const area = parseHelpArea(params.area);

    const areaHints = Object.fromEntries(
        HELP_AREAS.map((id) => [id, page(`areaHints.${id}`)])
    ) as Record<HelpArea, string>;

    return (
        <HudPage>
            {area ? (
                <HelpAreaView
                    area={area}
                    texts={{
                        title: common(`helpSearch.areas.${area}`),
                        hint: page(`areaHints.${area}`),
                        back: ui('ui.allHelp'),
                    }}
                />
            ) : (
                <HudPageHeader
                    title={ui('ui.helpTitle')}
                    subtitle={ui('ui.helpSubtitle')}
                />
            )}
            <HelpBrowser
                rows={rows}
                initialQuery={typeof q === 'string' ? q : ''}
                initialRole={audiences.length === 1 ? audiences[0] : 'all'}
                area={area}
                areaHints={areaHints}
            />
            {!area && (
                <HudSection title={ui('ui.hintsHeading')}>
                    <HelpSettings />
                </HudSection>
            )}
        </HudPage>
    );
}

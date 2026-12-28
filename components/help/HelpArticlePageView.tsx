import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';

import { HelpArticleFooter } from '@/components/help/HelpArticleFooter';
import { HelpLink } from '@/components/help/HelpLink';
import { HudSection } from '@/components/hud/form';
import { HudPage, HudPageHeader, HudPill } from '@/components/hud/page';
import { HelpArticleView } from '@/components/onboarding/HelpArticleView';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { getHelpArticle } from '@/lib/onboarding/help';
import { helpPath } from '@/lib/utils/help/href';
import { helpSystemName } from '@/lib/utils/help/system-name';

export async function HelpArticlePageView({ slug }: { slug: string }) {
    const article = getHelpArticle(slug);

    if (!article) notFound();

    const locale = await getRequestLocale();

    const [t, common, terms] = await Promise.all([
        getTranslator(locale, 'help'),
        getTranslator(locale, 'common'),
        getTranslator(locale, 'gameTerms'),
    ]);

    const system = helpSystemName(article.slug, terms);

    const related = (article.related ?? []).flatMap((id) =>
        getHelpArticle(id) ? [{ slug: id, title: t(`${id}.title`) }] : []
    );

    return (
        <HudPage>
            <HudPageHeader
                title={t(`${article.slug}.title`)}
                actions={
                    <HelpLink
                        href={helpPath(undefined, undefined, article.area)}
                        className="ds-interactive flex items-center gap-1 rounded-lg text-sm text-hud-accent-fg hover:underline"
                    >
                        <ChevronLeft aria-hidden className="size-4" />
                        {common(`helpSearch.areas.${article.area}`)}
                    </HelpLink>
                }
            />
            <HudSection panel>
                {system && <HudPill tone="meta">{system}</HudPill>}
                <div className="@container">
                    <p className="mb-4 max-w-[70ch] text-base text-hud-muted @4xl:text-lg">
                        {t(`${article.slug}.summary`)}
                    </p>
                    <HelpArticleView article={article} t={t} />
                    <HelpArticleFooter article={article} related={related} />
                </div>
            </HudSection>
        </HudPage>
    );
}

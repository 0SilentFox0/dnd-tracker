import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';

import { HelpArticleFooter } from '@/components/help/HelpArticleFooter';
import { HelpLink } from '@/components/help/HelpLink';
import { HelpCanvas } from '@/components/help/ornament/HelpCanvas';
import { HelpIcon } from '@/components/help/ornament/HelpMedallion';
import { HudPage, HudPill } from '@/components/hud/page';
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

    // drawn here, so the icon map stays out of the client bundle
    const related = (article.related ?? []).flatMap((id) => {
        const other = getHelpArticle(id);

        return other
            ? [
                  {
                      slug: id,
                      title: t(`${id}.title`),
                      icon: (
                          <HelpIcon
                              name={other.icon}
                              className="size-7 shrink-0"
                          />
                      ),
                  },
              ]
            : [];
    });

    return (
        <HudPage className="max-w-[83rem] min-[1800px]:max-w-[90rem]">
            <HelpCanvas area={article.area}>
                <header className="mb-8 space-y-2 @4xl:w-[44%]">
                    <HelpLink
                        href={helpPath(undefined, undefined, article.area)}
                        className="ds-interactive inline-flex items-center gap-1 rounded-lg text-base text-hud-accent-fg hover:underline"
                    >
                        <ChevronLeft aria-hidden className="size-4" />
                        {common(`helpSearch.areas.${article.area}`)}
                    </HelpLink>
                    <h1 className="help-title hud-sc text-2xl leading-tight sm:text-3xl">
                        {t(`${article.slug}.title`)}
                    </h1>
                    {system && <HudPill tone="meta">{system}</HudPill>}
                    <p className="text-base text-hud-text sm:text-lg">
                        {t(`${article.slug}.summary`)}
                    </p>
                </header>
                <HelpArticleView article={article} t={t} />
                <HelpArticleFooter article={article} related={related} />
            </HelpCanvas>
        </HudPage>
    );
}

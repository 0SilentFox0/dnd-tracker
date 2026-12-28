'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { HelpLink } from '@/components/help/HelpLink';
import { buttonVariants } from '@/components/ui/button';
import { useHelpOpen } from '@/lib/hooks/help';
import type { HelpArticleDef } from '@/lib/onboarding/types';

export function HelpArticleFooter({
    article,
    related,
}: {
    article: HelpArticleDef;
    related: { slug: string; title: string }[];
}) {
    const t = useTranslations('common.helpSearch');

    const tUi = useTranslations('onboarding.ui');

    const href = useHelpOpen(article);

    if (!href && !related.length) return null;

    return (
        <footer className="mt-6 space-y-4 border-t border-hud-rule pt-4">
            {href && (
                <Link href={href} className={buttonVariants()}>
                    {t('openScreen')}
                </Link>
            )}
            {related.length > 0 && (
                <div>
                    <h2 className="hud-label mb-1">{tUi('relatedArticles')}</h2>
                    <ul>
                        {related.map(({ slug, title }) => (
                            <li key={slug}>
                                <HelpLink
                                    href={`/help/${slug}`}
                                    className="ds-interactive inline-block py-1 text-base text-hud-accent-fg hover:underline @4xl:text-lg"
                                >
                                    {title}
                                </HelpLink>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </footer>
    );
}

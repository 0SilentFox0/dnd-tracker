import { HelpArticlePageView } from '@/components/help/HelpArticlePageView';
import { HELP_ARTICLES } from '@/lib/onboarding/help';

export function generateStaticParams() {
    return HELP_ARTICLES.map((a) => ({ slug: a.slug }));
}

export default async function HelpArticlePage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;

    return <HelpArticlePageView slug={slug} />;
}

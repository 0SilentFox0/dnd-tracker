import { HelpArticlePageView } from '@/components/help/HelpArticlePageView';

export default async function CampaignHelpArticlePage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;

    return <HelpArticlePageView slug={slug} />;
}

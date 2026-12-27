import { HelpHomeView } from '@/components/help/HelpHomeView';

export default function CampaignHelpPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string | string[] }>;
}) {
    return <HelpHomeView searchParams={searchParams} />;
}

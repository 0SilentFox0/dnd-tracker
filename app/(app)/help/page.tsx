import { HelpHomeView } from '@/app/(app)/help/help-home-view';

export default function HelpPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string | string[]; area?: string | string[] }>;
}) {
    return <HelpHomeView searchParams={searchParams} />;
}

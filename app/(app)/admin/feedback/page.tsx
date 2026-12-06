import { FeedbackBoard } from '@/components/admin/FeedbackBoard';
import { assertAdmin } from '@/lib/server/admin/page-guard';

export default async function AdminFeedbackPage() {
    await assertAdmin();

    return <FeedbackBoard />;
}

import { redirect } from 'next/navigation';

import { FeedbackClient } from './feedback-client';

import { HudPage } from '@/components/hud/page';
import { getSessionUserId } from '@/lib/auth';

export default async function FeedbackPage() {
    if (!(await getSessionUserId())) redirect('/sign-in?next=/feedback');

    return (
        <HudPage className="space-y-4">
            <FeedbackClient />
        </HudPage>
    );
}

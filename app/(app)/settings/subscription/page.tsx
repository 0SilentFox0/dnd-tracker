import { redirect } from 'next/navigation';

import { SubscriptionClient } from './page-client';

import { getSessionUserId } from '@/lib/auth';
import { billingKeys } from '@/lib/hooks/billing';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { getBillingState } from '@/lib/server/billing/state';

export default async function SubscriptionPage() {
    const userId = await getSessionUserId();

    if (!userId) redirect('/sign-in?next=/settings/subscription');

    const billing = await getBillingState(userId);

    return (
        <PrefetchedQuery queryKey={billingKeys.me()} data={billing}>
            <SubscriptionClient />
        </PrefetchedQuery>
    );
}

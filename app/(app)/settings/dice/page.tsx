import { redirect } from 'next/navigation';

import { DiceStyleClient } from './page-client';

import { getSessionUserId } from '@/lib/auth';
import { accountKeys } from '@/lib/hooks/account';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { getUserDiceStyle } from '@/lib/server/users/dice-style';

export default async function DiceSettingsPage() {
    const userId = await getSessionUserId();

    if (!userId) redirect('/sign-in?next=/settings/dice');

    const style = await getUserDiceStyle(userId);

    return (
        <PrefetchedQuery queryKey={accountKeys.diceStyle} data={style}>
            <DiceStyleClient />
        </PrefetchedQuery>
    );
}

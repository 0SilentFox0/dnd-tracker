import Link from 'next/link';
import { Lock } from 'lucide-react';

import { EmptyState } from '@/components/common/states';
import { HudPage } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { SUBSCRIPTION_HREF } from '@/lib/utils/billing/upsell';

export function CampaignLimitNotice({
    title,
    message,
    backLabel,
    seePlansLabel,
}: {
    title: string;
    message: string;
    backLabel: string;
    seePlansLabel?: string;
}) {
    return (
        <HudPage>
            <EmptyState
                icon={Lock}
                title={title}
                description={message}
                action={
                    <div className="flex flex-wrap justify-center gap-2">
                        {seePlansLabel && (
                            <Button asChild>
                                <Link href={SUBSCRIPTION_HREF}>
                                    {seePlansLabel}
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <Link href="/campaigns">{backLabel}</Link>
                        </Button>
                    </div>
                }
            />
        </HudPage>
    );
}

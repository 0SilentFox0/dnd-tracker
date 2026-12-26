'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { usageCategories } from './condition-usage-categories';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { dmPathOf } from '@/lib/constants/campaign/campaigns';
import type { ConditionUsage } from '@/types/campaign/campaigns';

export function ConditionUsageDialog({
    usage,
    target,
    base,
    onClose: closeUsage,
}: {
    usage: ConditionUsage | null;
    target: string;
    base: string;
    onClose: () => void;
}) {
    const tc = useTranslations('rules.customConditions');

    return (
        <ResponsiveDialog
            hud
            open={!!usage}
            onOpenChange={(open) => !open && closeUsage()}
            title={tc('usageTitle', { name: target })}
            description={tc('usageHint')}
            footer={
                <Button type="button" onClick={closeUsage}>
                    {tc('close')}
                </Button>
            }
        >
            {usage && (
                <div
                    className="space-y-3 text-sm"
                    data-testid="condition-usage"
                >
                    {usage.battles.length > 0 && (
                        <section>
                            <h4 className="font-semibold">
                                {tc('usageBattles')}
                            </h4>
                            <ul className="list-disc pl-5">
                                {usage.battles.map((b) => (
                                    <li key={b.id}>
                                        <Link
                                            className="underline"
                                            href={`${base}/battles/${b.id}`}
                                        >
                                            {b.name}
                                        </Link>{' '}
                                        (
                                        {b.status === 'active'
                                            ? tc('statusActive')
                                            : tc('statusPrepared')}
                                        ): {b.participants.join(', ')}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                    {usageCategories(usage).map(({ key, label, path }) =>
                        usage[key].length > 0 ? (
                            <section key={key}>
                                <h4 className="font-semibold">
                                    {tc(label)}
                                </h4>
                                <ul className="list-disc pl-5">
                                    {usage[key].map((item) => (
                                        <li key={item.id}>
                                            {path ? (
                                                <Link
                                                    className="underline"
                                                    href={`${base}/dm/${dmPathOf(path)}/${item.id}`}
                                                >
                                                    {item.name}
                                                </Link>
                                            ) : (
                                                item.name
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ) : null
                    )}
                </div>
            )}
        </ResponsiveDialog>
    );
}

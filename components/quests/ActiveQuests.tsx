import Link from 'next/link';

import { HudPanel, HudTileArt } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { getRequestLocale } from '@/lib/i18n/request-locale';
import { getTranslator } from '@/lib/i18n/translator';
import { readActiveQuestSummary } from '@/lib/server/quests/store';
import { cn } from '@/lib/utils';

const MAX_MARKS = 8;

function ObjectiveMarks({
    done,
    total,
    label,
}: {
    done: number;
    total: number;
    label: string;
}) {
    return (
        <div className="flex items-center gap-2" role="img" aria-label={label}>
            {total <= MAX_MARKS && (
                <span aria-hidden className="flex items-center gap-1.5">
                    {Array.from({ length: total }, (_, i) => (
                        <span
                            key={i}
                            className={cn(
                                'size-2.5 rotate-45 border border-hud-accent/70',
                                i < done && 'bg-hud-accent'
                            )}
                        />
                    ))}
                </span>
            )}
            <span
                aria-hidden
                className="font-[family-name:var(--font-num)] text-sm text-hud-muted tabular-nums"
            >
                {`${done}/${total}`}
            </span>
        </div>
    );
}

export async function ActiveQuests({
    campaignId,
    isDM,
}: {
    campaignId: string;
    isDM: boolean;
}) {
    const [t, { count, items }] = await Promise.all([
        getTranslator(await getRequestLocale(), 'quests'),
        readActiveQuestSummary(campaignId, isDM),
    ]);

    const [featured, ...rest] = items;

    const journal = `/campaigns/${campaignId}/journal`;

    const questHref = (id: string) =>
        `${journal}?quest=${encodeURIComponent(id)}`;

    return (
        <HudPanel
            className="hud-frame flex flex-col gap-3 overflow-hidden"
            data-tour="dashboard.quests"
        >
            <HudTileArt src="/dashboard/quest.webp" position="78% 45%" />
            <h2 className="hud-sc text-sm tracking-widest text-hud-ink">
                {t('activeTitle')}{' '}
                <span className="text-hud-muted">({count})</span>
            </h2>
            {featured ? (
                <div className="max-w-[68%] space-y-2">
                    <h3 className="hud-book text-lg leading-snug font-medium text-hud-ink">
                        <Link
                            href={questHref(featured.id)}
                            className="underline-offset-4 hover:underline"
                        >
                            {featured.title}
                        </Link>
                    </h3>
                    {featured.description && (
                        <p className="line-clamp-2 text-sm text-hud-bone">
                            {featured.description}
                        </p>
                    )}
                    {featured.total > 0 && (
                        <ObjectiveMarks
                            done={featured.done}
                            total={featured.total}
                            label={t('progress', {
                                done: featured.done,
                                total: featured.total,
                            })}
                        />
                    )}
                </div>
            ) : (
                <p className="max-w-[68%] text-sm text-hud-muted">
                    {t(isDM ? 'empty' : 'emptyPlayer')}
                </p>
            )}
            {rest.length > 0 && (
                <ul className="max-w-[68%] divide-y divide-hud-faint-deco/40 border-t border-hud-faint-deco/40 text-sm">
                    {rest.map((q) => (
                        <li key={q.id}>
                            <Link
                                href={questHref(q.id)}
                                className="ds-interactive flex items-center justify-between gap-3 rounded-lg px-1 py-2"
                            >
                                <span className="hud-book truncate text-base text-hud-ink">
                                    {q.title}
                                </span>
                                {q.total > 0 && (
                                    <ObjectiveMarks
                                        done={q.done}
                                        total={q.total}
                                        label={t('progress', {
                                            done: q.done,
                                            total: q.total,
                                        })}
                                    />
                                )}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            <Button
                asChild
                variant="outline"
                size="sm"
                className="mt-auto self-start"
            >
                <Link href={`${journal}${isDM && !count ? '?create=1' : ''}`}>
                    {t(isDM && !count ? 'new' : 'open')}
                </Link>
            </Button>
        </HudPanel>
    );
}

'use client';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';

import { MechanicProposal } from '../proposals/MechanicProposal';
import { ScenarioOpList } from '../proposals/ScenarioOpList';

import { PagerNav } from '@/components/common/shell/PagerNav';
import { Button } from '@/components/ui/button';
import { ASSISTANT_PAGE_SIZES } from '@/lib/constants/platform/ai';
import { useExpiry, usePager } from '@/lib/hooks/common';
import { mechanicViewOf } from '@/lib/utils/ai/mechanic-view';
import { isScenarioAiOps } from '@/lib/utils/scenario/ai/ai-refs';
import type { AssistantReviewReceipt, IntentDetail } from '@/types/assistant';

interface IntentCardProps {
    intent: IntentDetail;
    onConfirm: () => void;
    onReject: () => void;
    onRefine: () => void;
    busy?: boolean;
    receipt?: AssistantReviewReceipt;
    campaignId: string;
}

const json = (value: unknown) => JSON.stringify(value, null, 2);

type Change = IntentDetail['preview']['changes'][number];

const scenarioOpsOf =
    (actionId: string) =>
    ({ path, after }: Change) =>
        actionId === 'scenario.propose-edit' &&
        path === 'ops' &&
        isScenarioAiOps(after)
            ? [after]
            : [];

const mechanicOf = ({ path, after }: Change) =>
    path === '$mechanic' ? mechanicViewOf(after) : null;

function ChangeDiff({ change }: { change: Change }) {
    const t = useTranslations('ai');

    return (
        <div className="min-w-0 space-y-1 border-t pt-2">
            <p className="break-words">
                {change.target.name} · {change.path}
            </p>
            <div className="grid min-w-0 grid-cols-1 gap-2 lg:grid-cols-2">
                <div>
                    <p>{t('intent.before')}</p>
                    <pre className="text-xs break-all whitespace-pre-wrap">
                        {json(change.before)}
                    </pre>
                </div>
                <div>
                    <p>{t('intent.after')}</p>
                    <pre className="text-xs break-all whitespace-pre-wrap">
                        {json(change.after)}
                    </pre>
                </div>
            </div>
        </div>
    );
}

function WhyConfirm({
    notice: { reasons, links, linkCount },
}: {
    notice: NonNullable<IntentDetail['preview']['confirmation']>;
}) {
    const t = useTranslations('ai');

    return (
        <div role="note" className="rounded-sm border p-2">
            <p className="font-medium">{t('intent.why.title')}</p>
            <ul className="list-disc pl-5">
                {reasons.map((reason) => (
                    <li key={reason}>
                        {t(`intent.why.${reason}`, { count: linkCount })}
                    </li>
                ))}
            </ul>
            {links.map((link) => (
                <p key={link} className="text-xs break-all">
                    {link}
                </p>
            ))}
            {linkCount > links.length && (
                <p className="text-xs">+{linkCount - links.length}</p>
            )}
        </div>
    );
}

function ReceiptView({ receipt }: { receipt: AssistantReviewReceipt }) {
    const t = useTranslations('ai');

    if ('deleted' in receipt)
        return (
            <p role="status">
                {t('review.campaignDeleted', { id: receipt.id })}
            </p>
        );

    return (
        <div role="status">
            <p>
                {t('intent.receiptLine', {
                    status: t(`intentStatus.${receipt.status}`),
                    effects: t(`effectsStatus.${receipt.effectsStatus}`),
                })}
            </p>
            <pre className="text-xs break-all whitespace-pre-wrap">
                {json(receipt.result)}
            </pre>
        </div>
    );
}

function EffectList({
    effects,
}: {
    effects: IntentDetail['preview']['effects'];
}) {
    const t = useTranslations('ai');

    return effects.map((effect, i) => (
        <div className="rounded-sm border p-2 break-words" key={i}>
            <p>
                {t('intent.effectLine', {
                    label:
                        effect.kind === 'paid'
                            ? t('intent.paid')
                            : t('intent.effects'),
                    description: effect.description,
                })}
            </p>
            <ul>
                {effect.targets.map((target, j) => (
                    <li key={j}>
                        {target.name} · {target.domain} · {target.id}
                    </li>
                ))}
            </ul>
        </div>
    ));
}

export function AssistantIntentCard({
    intent,
    onConfirm,
    onReject,
    onRefine,
    busy = false,
    receipt,
    campaignId,
}: IntentCardProps) {
    const t = useTranslations('ai');

    const format = useFormatter();

    const expired = useExpiry(intent.expiresAt);

    const pending = intent.status === 'pending' && !expired;

    const changes = intent.preview.changes;

    const opsOf = scenarioOpsOf(intent.actionId);

    const generic = changes.filter(
        (c) => opsOf(c).length === 0 && !mechanicOf(c)
    );

    const applied = intent.status === 'applied' || receipt?.status === 'applied';

    const pager = usePager(generic, ASSISTANT_PAGE_SIZES.changes);

    return (
        <section
            role="region"
            aria-label={intent.summary}
            className="min-w-0 space-y-3 rounded-lg border bg-card p-3 text-card-foreground"
        >
            <h3 className="font-medium">{intent.summary}</h3>
            <p className="text-xs break-words">
                {intent.actionId} ·{' '}
                {intent.channel === 'mcp' ? 'MCP' : t('intent.channelChat')} ·{' '}
                {intent.id}
            </p>
            <p role="status">
                {t(
                    `intentStatus.${expired && intent.status === 'pending' ? 'expired' : intent.status}`
                )}
            </p>
            <p className="text-xs">
                {t('intent.validUntil', {
                    date: format.dateTime(new Date(intent.expiresAt), {
                        dateStyle: 'short',
                        timeStyle: 'medium',
                    }),
                })}
            </p>
            {intent.preview.confirmation && (
                <WhyConfirm notice={intent.preview.confirmation} />
            )}
            <ul>
                {intent.targets.map((target, i) => (
                    <li className="break-words" key={i}>
                        {target.name} · {target.domain} · {target.id}
                    </li>
                ))}
            </ul>
            {intent.preview.warnings.map((w, i) => (
                <p role="note" key={i}>
                    {w}
                </p>
            ))}
            <EffectList effects={intent.preview.effects} />
            {changes.flatMap(opsOf).map((ops, i) => (
                <ScenarioOpList
                    key={i}
                    ops={ops}
                    campaignId={campaignId}
                />
            ))}
            {changes.map((change, i) => {
                const view = mechanicOf(change);

                return view && <MechanicProposal key={i} view={view} />;
            })}
            {generic.length > 0 && (
                <p>
                    {t('intent.fullPreview', {
                        count: generic.length,
                        page: pager.page + 1,
                        pages: pager.pageCount,
                    })}
                </p>
            )}
            {pager.pageItems.map((change, i) => (
                <ChangeDiff key={i} change={change} />
            ))}
            {pager.pageCount > 1 && (
                <PagerNav
                    ariaLabel={t('intent.pagesAria')}
                    pager={pager}
                    labels={{
                        prev: t('intent.prevChanges'),
                        next: t('intent.nextChanges'),
                    }}
                />
            )}
            {receipt && <ReceiptView receipt={receipt} />}
            {applied && intent.actionId === 'rules.propose-mechanic' && (
                <Button asChild variant="outline">
                    <Link
                        href={`/campaigns/${campaignId}/dm/rules/mechanics?section=customMechanics`}
                    >
                        {t('proposal.openMechanics')}
                    </Link>
                </Button>
            )}
            <div className="flex flex-wrap gap-2">
                {pending && (
                    <Button disabled={busy} onClick={onConfirm}>
                        {t('intent.confirm')}
                    </Button>
                )}
                {pending && (
                    <Button
                        disabled={busy}
                        variant="outline"
                        onClick={onReject}
                    >
                        {t('intent.reject')}
                    </Button>
                )}
                <Button disabled={busy} variant="outline" onClick={onRefine}>
                    {t('intent.refine')}
                </Button>
            </div>
        </section>
    );
}

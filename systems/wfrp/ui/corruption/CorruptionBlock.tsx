'use client';

import { useTranslations } from 'next-intl';

import { GrantCorruptionDialog } from './GrantCorruptionDialog';
import { MutationEffects } from './MutationEffects';
import { PendingQueue } from '../PendingQueue';

import { useProfile } from '@/components/character-profile/ProfileContext';
import { HudSection } from '@/components/hud/form';
import { useText } from '@/lib/i18n/use-text';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';

export function CorruptionBlock() {
    const { sheet, campaignId, characterId } = useProfile();

    const t = useTranslations('wfrpCorruption');

    const text = useText();

    const block = SHEET_SLOT.read(sheet.systemSlot);

    const c = block?.corruption;

    const pending = block?.pending;

    if (!c) return null;

    return (
        <HudSection
            title={t('title')}
            action={
                sheet.viewer.isDM && !sheet.review.pending ? (
                    <GrantCorruptionDialog
                        campaignId={campaignId}
                        characterId={characterId}
                        name={sheet.identity.name}
                    />
                ) : undefined
            }
        >
            <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm text-hud-ink">
                    <span
                        role="progressbar"
                        aria-label={t('points', {
                            points: c.points,
                            threshold: c.threshold,
                        })}
                        aria-valuemin={0}
                        aria-valuemax={c.threshold}
                        aria-valuenow={c.points}
                        className="h-2 w-full max-w-sm overflow-hidden rounded-full bg-hud-field shadow-[0_0_0_1px_var(--color-hud-line)]"
                    >
                        <span
                            className="block h-full bg-hud-danger"
                            style={{
                                width: `${Math.min(100, (c.points / Math.max(1, c.threshold)) * 100)}%`,
                            }}
                        />
                    </span>
                    <span className="text-hud-muted tabular-nums">
                        {t('points', {
                            points: c.points,
                            threshold: c.threshold,
                        })}
                    </span>
                    {c.points > c.threshold && (
                        <span className="rounded-sm border border-hud-danger px-1.5 text-xs text-hud-danger">
                            {t('overThreshold')}
                        </span>
                    )}
                </div>
                {c.soulLost && (
                    <p
                        role="status"
                        className="rounded-sm border border-hud-danger px-2 py-1 text-sm text-hud-danger"
                    >
                        {t('soulLost', {
                            name: sheet.identity.name,
                            kind: c.soulLost,
                        })}
                    </p>
                )}
                {c.mutations.length === 0 ? (
                    <p className="text-sm text-hud-muted">{t('noMutations')}</p>
                ) : (
                    <ul className="space-y-2">
                        {c.mutations.map((m) => (
                            <li
                                key={m.id}
                                className="space-y-1 text-sm text-hud-bone"
                            >
                                <p>
                                    <span className="border-hud-border mr-2 rounded-sm border px-1.5 text-xs text-hud-ink">
                                        {t(`kinds.${m.kind}`)}
                                    </span>
                                    {text(m.text)}
                                </p>
                                <MutationEffects effects={m.effects} />
                            </li>
                        ))}
                    </ul>
                )}
                {pending && (sheet.viewer.isDM || sheet.viewer.isOwner) && (
                    <PendingQueue
                        campaignId={campaignId}
                        characterId={characterId}
                        pending={pending}
                    />
                )}
            </div>
        </HudSection>
    );
}

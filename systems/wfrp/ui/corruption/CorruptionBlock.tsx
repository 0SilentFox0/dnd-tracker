'use client';

import { useTranslations } from 'next-intl';

import { GrantCorruptionDialog } from './GrantCorruptionDialog';
import { MutationEffects } from './MutationEffects';
import { PendingQueue } from './PendingQueue';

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
        <HudSection title={t('title')}>
            <div className="space-y-3">
                <p className="flex flex-wrap items-center gap-2 text-sm text-hud-ink">
                    {t('points', { points: c.points, threshold: c.threshold })}
                    {c.points > c.threshold && (
                        <span className="rounded-sm border border-hud-danger px-1.5 text-xs text-hud-danger">
                            {t('overThreshold')}
                        </span>
                    )}
                </p>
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
                {sheet.viewer.isDM && !sheet.review.pending && (
                    <GrantCorruptionDialog
                        campaignId={campaignId}
                        characterId={characterId}
                        name={sheet.identity.name}
                    />
                )}
            </div>
        </HudSection>
    );
}

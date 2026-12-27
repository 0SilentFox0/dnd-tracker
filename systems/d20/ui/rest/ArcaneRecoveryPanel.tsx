'use client';

import { useTranslations } from 'next-intl';

import { useProfile } from '@/components/character-profile/ProfileContext';
import { Button } from '@/components/ui/button';
import { useArcaneRecovery } from '@/systems/d20/hooks/rest/useArcaneRecovery';
import type { ArcaneRecoveryView } from '@/systems/d20/rules/rest/arcane-recovery';

function Picker({ offer }: { offer: ArcaneRecoveryView }) {
    const { campaignId, characterId } = useProfile();

    const t = useTranslations('rest.arcane');

    const {
        rows,
        picks,
        total,
        canStep,
        step,
        canSubmit,
        submit,
        restoreMana,
        isPending,
    } = useArcaneRecovery(campaignId, characterId, offer);

    if (offer.mana !== undefined)
        return (
            <Button
                type="button"
                size="sm"
                className="mt-2"
                disabled={offer.mana <= 0 || isPending}
                onClick={() => void restoreMana()}
            >
                {t('mana', { amount: offer.mana })}
            </Button>
        );

    return (
        <div aria-label={t('aria')} className="mt-2 space-y-1 text-sm">
            <p className="text-hud-muted">
                {t(offer.copies ? 'copies' : 'budget', {
                    total,
                    budget: offer.budget,
                })}
            </p>
            {rows.length === 0 && (
                <p className="text-hud-muted">
                    {t('noSlots', { level: offer.maxSlotLevel })}
                </p>
            )}
            {rows.map(({ key, level, spell, spent }) => (
                <div
                    key={key}
                    className="flex min-h-9 items-center justify-between gap-2"
                >
                    <span className="text-hud-muted">
                        {offer.copies
                            ? t('copy', { spell, level, spent })
                            : t('slot', { level, spent })}
                    </span>
                    <span className="flex items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={t('less', { level })}
                            disabled={!canStep(key, -1)}
                            onClick={() => step(key, -1)}
                        >
                            −
                        </Button>
                        <span aria-live="polite">{picks[key] ?? 0}</span>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={t('more', { level })}
                            disabled={!canStep(key, 1)}
                            onClick={() => step(key, 1)}
                        >
                            +
                        </Button>
                    </span>
                </div>
            ))}
            <Button
                type="button"
                size="sm"
                disabled={!canSubmit}
                onClick={() => void submit()}
            >
                {t('restore')}
            </Button>
        </div>
    );
}

export function ArcaneRecoveryPanel() {
    const t = useTranslations('rest.arcane');

    const { sheet } = useProfile();

    const rest = sheet.rest;

    const offer: ArcaneRecoveryView | null | undefined = rest?.arcaneRecovery;

    if (
        !rest?.persist ||
        !offer ||
        !rest.shortRestOpen ||
        rest.dead ||
        !(sheet.viewer.isOwner || sheet.viewer.isDM)
    )
        return null;

    if (offer.used)
        return <p className="mt-2 text-sm text-hud-muted">{t('used')}</p>;

    return <Picker offer={offer} />;
}

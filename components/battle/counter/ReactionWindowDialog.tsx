'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { OfferCard, WindowDialog } from './WindowDialog';

import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { type ReactionOfferView, useReactionWindow } from '@/lib/hooks/battle';

type View = ReturnType<typeof useReactionWindow>;

export function ReactionWindowDialog() {
    const view = useReactionWindow();

    return view.offers.length > 0 ? <ReactionForm view={view} /> : null;
}

function OfferRow({ row, view }: { row: ReactionOfferView; view: View }) {
    const t = useTranslations('battle.reactionWindow');

    const { offer, name, canReact, passForPlayer } = row;

    const [optionId, setOptionId] = useState(offer.options[0]?.id ?? '');

    const option = offer.options.find((o) => o.id === optionId);

    const levels = option?.slotLevels ?? [];

    const [level, setLevel] = useState('');

    const slot = levels.includes(Number(level))
        ? level
        : String(levels[0] ?? '');

    return (
        <OfferCard
            name={name}
            passLabel={passForPlayer ? t('passForPlayer') : t('pass')}
            isPending={view.isPending}
            onPass={() => view.pass(offer)}
            actions={
                canReact &&
                option && (
                    <Button
                        disabled={view.isPending}
                        onClick={() =>
                            view.react(
                                offer,
                                option.id,
                                levels.length > 0 && slot !== ''
                                    ? Number(slot)
                                    : undefined
                            )
                        }
                    >
                        {t('react')}
                    </Button>
                )
            }
        >
            {canReact && offer.options.length > 1 && (
                <SelectField
                    aria-label={t('option')}
                    value={optionId}
                    onValueChange={setOptionId}
                    options={offer.options.map((o) => ({
                        value: o.id,
                        label: o.label,
                    }))}
                />
            )}
            {canReact && offer.options.length === 1 && (
                <div className="text-sm text-[var(--hud-muted)]">
                    {offer.options[0].label}
                </div>
            )}
            {canReact && levels.length > 1 && (
                <SelectField
                    aria-label={t('slot')}
                    value={slot}
                    onValueChange={setLevel}
                    options={levels.map((l) => ({
                        value: String(l),
                        label: t('slotLevel', { level: l }),
                    }))}
                />
            )}
        </OfferCard>
    );
}

function ReactionForm({ view }: { view: View }) {
    const t = useTranslations('battle.reactionWindow');

    const { window, attacker, target, secondsLeft, offers } = view;

    if (!window) return null;

    const { trigger } = window;

    const names = { attacker, target };

    const description =
        trigger.on === 'hitAgainst'
            ? trigger.total !== undefined && trigger.defense !== undefined
                ? t('describeHit', {
                      ...names,
                      total: trigger.total,
                      defense: trigger.defense,
                  })
                : t('describeHitPlain', names)
            : trigger.damage !== undefined
              ? t('describeDamage', { ...names, damage: trigger.damage })
              : t('describeDamagePlain', names);

    return (
        <WindowDialog
            title={t('title')}
            description={description}
            secondsLeft={secondsLeft}
            closeAll={
                view.isDM
                    ? {
                          label: t('closeAll'),
                          isPending: view.isPending,
                          onClick: view.closeAll,
                      }
                    : undefined
            }
        >
            {offers.map((row) => (
                <OfferRow
                    key={`${window.windowId}:${row.offer.reactorId}`}
                    row={row}
                    view={view}
                />
            ))}
        </WindowDialog>
    );
}

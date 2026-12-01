'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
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
        <li className="space-y-2 rounded-sm border border-white/15 p-2">
            <div className="font-semibold">{name}</div>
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
            <div className="flex flex-wrap justify-end gap-2">
                <Button
                    variant="ghost"
                    disabled={view.isPending}
                    onClick={() => view.pass(offer)}
                >
                    {passForPlayer ? t('passForPlayer') : t('pass')}
                </Button>
                {canReact && option && (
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
                )}
            </div>
        </li>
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
        <ResponsiveDialog
            open
            onOpenChange={() => undefined}
            dismissible={false}
            hud
            title={t('title')}
            description={description}
            footer={
                view.isDM && (
                    <Button
                        variant="outline"
                        disabled={view.isPending}
                        onClick={view.closeAll}
                    >
                        {t('closeAll')}
                    </Button>
                )
            }
        >
            <div className="space-y-3 py-2">
                <div className="text-center text-2xl font-bold tabular-nums">
                    {secondsLeft}
                </div>
                <ul className="space-y-2">
                    {offers.map((row) => (
                        <OfferRow
                            key={row.offer.reactorId}
                            row={row}
                            view={view}
                        />
                    ))}
                </ul>
            </div>
        </ResponsiveDialog>
    );
}

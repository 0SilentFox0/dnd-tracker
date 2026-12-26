'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { OfferCard, WindowDialog } from './WindowDialog';

import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { type CounterOfferView, useCounterWindow } from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { textRef } from '@/lib/i18n/translate/text-ref';

type View = ReturnType<typeof useCounterWindow>;

export function CounterWindowDialog() {
    const view = useCounterWindow();

    return view.offers.length > 0 ? <CounterForm view={view} /> : null;
}

function OfferRow({ row, view }: { row: CounterOfferView; view: View }) {
    const t = useTranslations('battle.counterWindow');

    const text = useText();

    const { offer, name, canCounter, passForPlayer } = row;

    const { system } = offer;

    const [level, setLevel] = useState(String(offer.slotLevels[0] ?? ''));

    return (
        <OfferCard
            name={name}
            passLabel={passForPlayer ? t('passForPlayer') : t('pass')}
            isPending={view.isPending}
            onPass={() => view.pass(offer)}
            actions={
                <>
                    {canCounter && system && (
                        <Button
                            disabled={view.isPending}
                            onClick={() => view.react(offer)}
                        >
                            {text(textRef(system.label))}
                        </Button>
                    )}
                    {canCounter && !system && (
                        <Button
                            disabled={view.isPending}
                            onClick={() =>
                                view.counter(
                                    offer,
                                    level === '' ? undefined : Number(level)
                                )
                            }
                        >
                            {t('counter')}
                        </Button>
                    )}
                </>
            }
        >
            {canCounter && offer.slotLevels.length > 0 && (
                <SelectField
                    aria-label={t('slot')}
                    value={level}
                    onValueChange={setLevel}
                    options={offer.slotLevels.map((l) => ({
                        value: String(l),
                        label: t('slotLevel', { level: l }),
                    }))}
                />
            )}
            {canCounter && !system && offer.slotLevels.length === 0 && (
                <div className="text-sm text-[var(--hud-muted)]">
                    {t('grant')}
                </div>
            )}
        </OfferCard>
    );
}

function CounterForm({ view }: { view: View }) {
    const t = useTranslations('battle.counterWindow');

    const { window, caster, secondsLeft, offers } = view;

    if (!window) return null;

    return (
        <WindowDialog
            title={t('title')}
            description={
                window.spell
                    ? t('descriptionSpell', {
                          caster,
                          spell: window.spell.name,
                      })
                    : t('description', { caster })
            }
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

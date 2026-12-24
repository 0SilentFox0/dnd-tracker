'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { type SpellOption, useKnownSpells } from '@/systems/wfrp/hooks/magic';

interface KnownSpellsEditorProps {
    campaignId: string;
    characterId: string;
    isDM: boolean;
}

interface ChipsProps {
    ids: string[];
    nameOf: (id: string) => string;
    disabled: boolean;
    onRemove: (id: string) => void;
}

function SpellChips({ ids, nameOf, disabled, onRemove }: ChipsProps) {
    const t = useTranslations('wfrpMagic.ui.sheet.known');

    return (
        <ul className="flex flex-wrap gap-2">
            {ids.map((id) => (
                <li
                    key={id}
                    className="flex items-center gap-1 rounded-lg bg-hud-field px-3 py-1 text-sm"
                >
                    {nameOf(id)}
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t('remove')}
                        disabled={disabled}
                        onClick={() => onRemove(id)}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </li>
            ))}
        </ul>
    );
}

function SpellSelect({
    options,
    placeholder,
    disabled,
    onPick,
}: {
    options: SpellOption[];
    placeholder: string;
    disabled: boolean;
    onPick: (id: string) => void;
}) {
    return (
        <SelectField
            value=""
            disabled={disabled}
            onValueChange={onPick}
            placeholder={placeholder}
            options={options}
            triggerClassName="w-[200px]"
        />
    );
}

export function KnownSpellsEditor({
    campaignId,
    characterId,
    isDM,
}: KnownSpellsEditorProps) {
    const t = useTranslations('wfrpMagic.ui.sheet.known');

    const model = useKnownSpells(campaignId, characterId);

    if (!model) return null;

    const { picks, outside, nameOf, isPending } = model;

    const open = picks.some((p) => !p.full && p.options.length > 0);

    if (!isDM && picks.length === 0) return null;

    return (
        <HudSection
            title={t('title')}
            action={
                isDM &&
                model.dmOptions.length > 0 && (
                    <SpellSelect
                        options={model.dmOptions}
                        placeholder={t('add')}
                        disabled={isPending}
                        onPick={model.add}
                    />
                )
            }
        >
            {picks.map((p) => (
                <div key={p.source} className="mb-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <b className="text-sm">
                            {t('pick', {
                                name: p.name,
                                chosen: p.chosen.length,
                                count: p.count,
                            })}
                        </b>
                        {!p.full && p.options.length > 0 && (
                            <SpellSelect
                                options={p.options}
                                placeholder={t('choose')}
                                disabled={isPending}
                                onPick={model.add}
                            />
                        )}
                        {p.buyOptions.length > 0 && (
                            <SpellSelect
                                options={p.buyOptions}
                                placeholder={t('learn')}
                                disabled={isPending}
                                onPick={model.buy}
                            />
                        )}
                    </div>
                    {p.chosen.length > 0 && (
                        <SpellChips
                            ids={p.chosen}
                            nameOf={nameOf}
                            disabled={isPending}
                            onRemove={model.remove}
                        />
                    )}
                </div>
            ))}
            {model.error && (
                <p role="alert" className="text-sm text-destructive">
                    {model.error}
                </p>
            )}
            {model.known.length === 0 && !open ? (
                <p className="text-sm text-hud-muted">{t('empty')}</p>
            ) : (
                outside.length > 0 && (
                    <div className="space-y-2">
                        {picks.length > 0 && (
                            <b className="text-sm">{t('outside')}</b>
                        )}
                        <SpellChips
                            ids={outside}
                            nameOf={nameOf}
                            disabled={isPending}
                            onRemove={model.remove}
                        />
                    </div>
                )
            )}
        </HudSection>
    );
}

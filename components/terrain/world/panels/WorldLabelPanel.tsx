'use client';

import { type CSSProperties, useId } from 'react';
import { useTranslations } from 'next-intl';

import type { PanelProps } from './WorldPanelParts';

import { HudButton } from '@/components/hud';
import { SwatchGrid } from '@/components/terrain/editor/panel/SwatchTile';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { LABEL_SIZE_STEPS, type LabelKind } from '@/lib/utils/terrain/labels';

const KINDS: readonly LabelKind[] = ['region', 'area', 'city', 'sea'];

const SIZE_TEXT: Record<string, string> = { S: 'text-xs', M: 'text-base', L: 'text-2xl' };

const CORMORANT: CSSProperties = { fontFamily: '"Cormorant SC", serif', fontWeight: 700 };

const ALEGREYA: CSSProperties = { fontFamily: 'Alegreya, serif', fontStyle: 'italic', fontWeight: 600 };

const KIND_FONT: Record<LabelKind, CSSProperties> = { region: CORMORANT, sea: CORMORANT, city: ALEGREYA, area: ALEGREYA };

function TextTile({
    label,
    active,
    className,
    font,
    onSelect,
}: {
    label: string;
    active: boolean;
    className?: string;
    font?: CSSProperties;
    onSelect(): void;
}) {
    return (
        <HudButton
            aria-pressed={active}
            title={label}
            onClick={onSelect}
            className={cn(
                'ds-interactive flex h-12 min-w-0 items-center justify-center rounded-lg border bg-hud-field px-2',
                active ? 'hud-frame-lit border-hud-accent text-hud-accent-fg ring-1 ring-hud-accent' : 'border-hud-line text-hud-ink'
            )}
        >
            <span className={cn('truncate', className)} style={font}>{label}</span>
        </HudButton>
    );
}

export function WorldLabelPanel({ state, onChange }: PanelProps) {
    const t = useTranslations('terrain.world.label');

    const kind = state.labelKind ?? 'region';

    const size = state.labelSize ?? 'M';

    const id = useId();

    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
                <Label htmlFor={id} className="hud-label">
                    {t('text.label')}
                </Label>
                <Input
                    id={id}
                    value={state.labelText ?? ''}
                    maxLength={200}
                    placeholder={t('text.placeholder')}
                    onChange={(e) => onChange({ labelText: e.target.value })}
                />
            </div>
            <SwatchGrid label={t('kind.label')} cols={2}>
                {KINDS.map((key) => (
                    <TextTile
                        key={key}
                        label={t(`kind.${key}`)}
                        active={kind === key}
                        font={KIND_FONT[key]}
                        onSelect={() => onChange({ labelKind: key })}
                    />
                ))}
            </SwatchGrid>
            <SwatchGrid label={t('size.label')} cols={3}>
                {LABEL_SIZE_STEPS.map((key) => (
                    <TextTile
                        key={key}
                        label={key}
                        active={size === key}
                        className={SIZE_TEXT[key]}
                        font={CORMORANT}
                        onSelect={() => onChange({ labelSize: key })}
                    />
                ))}
            </SwatchGrid>
        </div>
    );
}

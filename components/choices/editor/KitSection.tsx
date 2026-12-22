'use client';

import { useTranslations } from 'next-intl';

import { ChoicePicker, type PickerContext } from '../picker/ChoicePicker';

import { HudButton } from '@/components/hud';
import { HudSection } from '@/components/hud/form';
import type { Choice, Picks } from '@/types/choices';

interface KitSectionProps {
    choice: Choice;
    picks: Picks;
    ctx: PickerContext;
    error?: string;
    onPicks: (next: Picks) => void;
}

export function KitSection({
    choice,
    picks,
    ctx,
    error,
    onPicks,
}: KitSectionProps) {
    const t = useTranslations('choices');

    return (
        <HudSection title={t('kit.title')}>
            <div className="space-y-3">
                <p className="text-xs text-hud-muted">{t('kit.optional')}</p>
                <ChoicePicker
                    choice={choice}
                    value={picks[choice.id] ?? []}
                    onChange={(picked) =>
                        onPicks({ ...picks, [choice.id]: picked })
                    }
                    ctx={ctx}
                    error={error}
                />
                <HudButton
                    type="button"
                    className="underline"
                    disabled={!picks[choice.id]?.length}
                    onClick={() => onPicks({ ...picks, [choice.id]: [] })}
                >
                    {t('kit.none')}
                </HudButton>
            </div>
        </HudSection>
    );
}

'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { CoreActionList } from './CoreActionList';

import { TargetRadioList } from '@/components/battle/hud/TargetRadioList';
import { OptionButton } from '@/components/hud/OptionButton';
import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useCoreActions } from '@/lib/hooks/battle';
import type { BattleParticipant } from '@/types/battle';

const SHOVE_MODES = ['prone', 'push'] as const;

interface CoreActionsDialogProps {
    participant: BattleParticipant;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onDone?: () => void;
}

export function CoreActionsDialog({ open, ...rest }: CoreActionsDialogProps) {
    return (
        <Presence show={open}>
            {(o) => <CoreActionsBody open={o} {...rest} />}
        </Presence>
    );
}

function CoreActionsBody({
    open,
    participant,
    onOpenChange,
    onDone,
}: CoreActionsDialogProps) {
    const t = useTranslations('battle.coreActions');

    const tCommon = useTranslations('common.ui');

    const { items, targetsFor, run, isPending } = useCoreActions(
        participant,
        onDone
    );

    const [key, setKey] = useState<string | null>(null);

    const [targetId, setTargetId] = useState<string | null>(null);

    const [mode, setMode] = useState<'prone' | 'push'>('prone');

    const current = items.find((i) => i.key === key);

    const needsTarget = !!current && current.def.target !== 'none';

    const targets = key && needsTarget ? targetsFor(key) : [];

    // a delta may take the action or the chosen target away
    const ready =
        !!current?.ok &&
        !isPending &&
        (!needsTarget || targets.some((p) => p.basicInfo.id === targetId));

    const choose = (k: string) => {
        setKey(k);
        setTargetId(null);
    };

    const submit = async () => {
        if (!key) return;

        if (await run({ key, targetId: targetId ?? undefined, mode }))
            onOpenChange(false);
    };

    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={onOpenChange}
            size="md"
            hud
            title={t('title')}
            description={t('description')}
            footer={
                <>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                    >
                        {tCommon('close')}
                    </Button>
                    <Button
                        type="button"
                        disabled={!ready}
                        onClick={() => void submit()}
                    >
                        {t('run')}
                    </Button>
                </>
            }
        >
            <div className="space-y-3">
                <CoreActionList
                    items={items}
                    selected={key}
                    onChoose={choose}
                />
                {key === 'shove' && (
                    <div
                        className="grid grid-cols-2 gap-1"
                        role="radiogroup"
                        aria-label={t('shoveMode')}
                    >
                        {SHOVE_MODES.map((m) => (
                            <OptionButton
                                key={m}
                                role="radio"
                                checked={mode === m}
                                onClick={() => setMode(m)}
                                text={{ title: t(`shove.${m}`) }}
                            />
                        ))}
                    </div>
                )}
                {needsTarget && (
                    <TargetRadioList
                        targets={targets}
                        value={targetId}
                        onChange={setTargetId}
                    />
                )}
            </div>
        </ResponsiveDialog>
    );
}

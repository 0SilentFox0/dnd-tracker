'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCampaignSystemSelection } from '@/lib/hooks/campaigns';
import { useEditResources } from '@/lib/hooks/characters';
import { useConfirm } from '@/lib/hooks/common';
import { useText } from '@/lib/i18n/use-text';
import { changedFields } from '@/lib/utils/common/changed-fields';
import { GRANT_POOL_PREFIX, ITEM_POOL_PREFIX } from '@/lib/utils/items/pools';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ResourcesEditBody } from '@/types/character-operations';
import type { SheetRest } from '@/types/character-sheet';

const FORM_ID = 'resources-edit-form';

export function ResourcesDialog({
    rest,
    open,
    onOpenChange,
}: {
    rest: SheetRest;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('rest.resources');

    const tc = useTranslations('common.actions');

    const edit = useEditResources(campaignId, characterId);

    const confirm = useConfirm();

    const Ui = systemUiOf(sheet.system);

    const itemCharges = rest.charges.filter(
        (c) =>
            c.key.startsWith(ITEM_POOL_PREFIX) ||
            c.key.startsWith(GRANT_POOL_PREFIX)
    );

    // only what differs from the opening values is sent: play goes on behind the dialog
    const [opened] = useState(() => ({
        hp: String(rest.hp?.current ?? ''),
        extra: Ui.resourceDefaults?.(sheet) ?? {},
        spent: Object.fromEntries(
            itemCharges.map((c) => [c.key, String(c.used)])
        ),
    }));

    const [hp, setHp] = useState(opened.hp);

    const [extra, setExtra] = useState(opened.extra);

    const [spent, setSpent] = useState<Record<string, string>>(opened.spent);

    const changedCharges = Object.fromEntries(
        Object.entries(changedFields(opened.spent, spent)).flatMap(
            ([key, value]) =>
                value?.trim() ? [[key, Number(value)]] : []
        )
    );

    const send = (body: ResourcesEditBody) =>
        void edit.mutateOk(body).then((ok) => ok && onOpenChange(false));

    const filled = [hp, ...Object.values(extra)].every((v) => v.trim() !== '');

    const poolKeys = new Set(Ui.resourcePoolKeys);

    const changed = changedFields(opened.extra, extra);

    const extraBy = (isPool: boolean) =>
        Object.fromEntries(
            Object.entries(changed)
                .filter(([key]) => poolKeys.has(key) === isPool)
                .map(([key, value]) => [key, Number(value)])
        );

    const save = () => {
        if (!filled) return;

        const pools = extraBy(true);

        const body: ResourcesEditBody = {
            ...(hp !== opened.hp && { hp: Number(hp) }),
            ...extraBy(false),
            ...(Object.keys(pools).length > 0 && { pools }),
            ...(Object.keys(changedCharges).length > 0 && {
                charges: changedCharges,
            }),
        };

        if (Object.keys(body).length === 0) return onOpenChange(false);

        send(body);
    };

    const toggleDead = async () => {
        if (
            rest.dead ||
            (await confirm({
                title: t('deadConfirmTitle'),
                confirmLabel: t('deadConfirm'),
                destructive: true,
            }))
        )
            send({ dead: !rest.dead });
    };

    return (
        <FormDialog
            dialog={{ open, onOpenChange, title: t('title') }}
            submit={{
                label: tc('save'),
                canSubmit: filled,
                pending: edit.isPending,
            }}
            form={{ id: FORM_ID, className: 'grid grid-cols-3 gap-3' }}
            onSubmit={save}
            slots={{
                footer: (
                    <>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={edit.isPending}
                            onClick={() => send({ reset: true })}
                        >
                            {t('restore')}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={edit.isPending}
                            onClick={() => void toggleDead()}
                        >
                            {rest.dead ? t('revive') : t('markDead')}
                        </Button>
                    </>
                ),
            }}
        >
            <HpField
                system={sheet.system}
                max={rest.hp?.max}
                value={hp}
                onChange={setHp}
            />
            {Ui.ResourceFields && (
                <Ui.ResourceFields
                    sheet={sheet}
                    values={extra}
                    onChange={(key, value) =>
                        setExtra((prev) => ({ ...prev, [key]: value }))
                    }
                />
            )}
            {itemCharges.map((c) => (
                <div
                    key={c.key}
                    className="col-span-3 grid grid-cols-[1fr_6rem] items-center gap-2"
                >
                    <Label htmlFor={`res-charge-${c.key}`}>
                        {t('charge', { name: c.name, uses: c.uses })}
                    </Label>
                    <Input
                        id={`res-charge-${c.key}`}
                        aria-label={t('chargeSpent', { name: c.name })}
                        type="number"
                        min={0}
                        max={c.uses}
                        value={spent[c.key] ?? ''}
                        onChange={(e) =>
                            setSpent((s) => ({
                                ...s,
                                [c.key]: e.target.value,
                            }))
                        }
                    />
                </div>
            ))}
        </FormDialog>
    );
}

function HpField({
    system,
    max = '—',
    value,
    onChange,
}: {
    system: string;
    max?: number | string;
    value: string;
    onChange: (value: string) => void;
}) {
    const t = useTranslations('rest.resources');

    const { campaignId } = useProfile();

    const selection = useCampaignSystemSelection(campaignId);

    const { hpLabel } = ruleSystemOf({
        system: selection ?? { key: system },
    }).progression;

    const label = useText()(hpLabel.chip);

    return (
        <div>
            <Label htmlFor="res-hp">{t('hp', { label, max })}</Label>
            <Input
                id="res-hp"
                type="number"
                min={0}
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />
        </div>
    );
}

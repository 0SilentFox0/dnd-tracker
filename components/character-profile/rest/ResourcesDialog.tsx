'use client';

import { type Dispatch, type SetStateAction, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import { ItemChargeRows } from './ItemChargeRows';
import { resourcesEditBody } from './resources-edit-body';
import { ScaleFields, useKeptScales } from './ScaleFields';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCampaignSystemSelection } from '@/lib/hooks/campaigns';
import { useEditResources } from '@/lib/hooks/characters';
import { useConfirm } from '@/lib/hooks/common';
import { useText } from '@/lib/i18n/react/use-text';
import { GRANT_POOL_PREFIX, ITEM_POOL_PREFIX } from '@/lib/utils/items/pools';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ResourcesEditBody } from '@/types/characters/operations';
import type { CharacterSheet, SheetRest } from '@/types/characters/sheet';

const FORM_ID = 'resources-edit-form';

/** The charges the dialog edits as rows; mana is a pool too */
function editedRows(
    rest: SheetRest,
    sheet: CharacterSheet
): SheetRest['charges'] {
    const itemCharges = rest.charges.filter(
        (c) =>
            c.key.startsWith(ITEM_POOL_PREFIX) ||
            c.key.startsWith(GRANT_POOL_PREFIX)
    );

    const pool = sheet.magicLayer?.pool;

    if (!pool || pool.fixed) return itemCharges;

    return [
        ...itemCharges,
        {
            key: pool.key,
            name: pool.name,
            uses: pool.max,
            used: pool.max - pool.current,
            rest: null,
        },
    ];
}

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

    const scales = useKeptScales();

    const rows = editedRows(rest, sheet);

    // only what differs from the opening values is sent: play goes on behind the dialog
    const [opened] = useState(() => ({
        hp: String(rest.hp?.current ?? ''),
        extra: Ui.resourceDefaults?.(sheet) ?? {},
        spent: Object.fromEntries(
            rows.map((c) => [c.key, String(c.used)])
        ),
        scales: Object.fromEntries(
            Object.entries(sheet.scales ?? {}).map(([id, s]) => [
                id,
                String(s.value),
            ])
        ),
    }));

    const [hp, setHp] = useState(opened.hp);

    const [extra, setExtra] = useState(opened.extra);

    const [spent, setSpent] = useState<Record<string, string>>(opened.spent);

    const [marks, setMarks] = useState<Record<string, string>>(opened.scales);

    const send = (body: ResourcesEditBody) =>
        void edit.mutateOk(body).then((ok) => ok && onOpenChange(false));

    const filled = [hp, ...Object.values(extra)].every((v) => v.trim() !== '');

    const save = () => {
        if (!filled) return;

        const body = resourcesEditBody(
            opened,
            { hp, extra, spent, scales: marks },
            new Set(Ui.resourcePoolKeys)
        );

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
                footer: rest.persist && (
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
            {rest.persist && (
                <PersistedFields
                    rest={rest}
                    hp={{ value: hp, onChange: setHp }}
                    extra={{ value: extra, onChange: setExtra }}
                    spent={{ value: spent, onChange: setSpent }}
                    itemCharges={rows}
                />
            )}
            <ScaleFields scales={scales} values={marks} onChange={setMarks} />
        </FormDialog>
    );
}

type Field<T> = { value: T; onChange: Dispatch<SetStateAction<T>> };

function PersistedFields({
    rest,
    hp,
    extra,
    spent,
    itemCharges,
}: {
    rest: SheetRest;
    hp: Field<string>;
    extra: Field<Record<string, string>>;
    spent: Field<Record<string, string>>;
    itemCharges: SheetRest['charges'];
}) {
    const { sheet } = useProfile();

    const Ui = systemUiOf(sheet.system);

    return (
        <>
            <HpField
                system={sheet.system}
                max={rest.hp?.max}
                value={hp.value}
                onChange={hp.onChange}
            />
            {Ui.ResourceFields && (
                <Ui.ResourceFields
                    sheet={sheet}
                    values={extra.value}
                    onChange={(key, value) =>
                        extra.onChange((prev) => ({ ...prev, [key]: value }))
                    }
                />
            )}
            <ItemChargeRows
                charges={itemCharges}
                spent={spent.value}
                onChange={spent.onChange}
            />
        </>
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

'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormField } from '@/components/ui/labeled-input';
import { Textarea } from '@/components/ui/textarea';
import { INGREDIENT_SLUG_RE } from '@/lib/constants/spell-ingredients';
import { useStashAction } from '@/lib/hooks/characters';
import { useDialogSession,useGuardedClose, useNotify } from '@/lib/hooks/common';
import { changedFields } from '@/lib/utils/common/changed-fields';
import { ingredientKey as ingredientSlug } from '@/lib/utils/spells/ingredients';
import type { SpecialItem } from '@/types/inventory';

interface ItemDialogProps {
    item: SpecialItem | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function ItemDialog({ item, open, onOpenChange }: ItemDialogProps) {
    const { campaignId, characterId } = useProfile();

    const t = useTranslations('inventory');

    const tc = useTranslations('common.actions');

    const tf = useTranslations('common.form');

    const uid = useId();

    const action = useStashAction(campaignId, characterId);

    const notify = useNotify();

    const begin = useDialogSession(open);

    // only what differs from the opening values is sent: the item may be used behind the dialog
    const [opened] = useState(() => ({
        name: item?.name ?? '',
        description: item?.description ?? '',
        quantity: String(item?.quantity ?? 1),
        consumable: item?.consumable ?? false,
        worthGp: item?.worthGp === undefined ? '' : String(item.worthGp),
        ingredient: item?.ingredient ?? '',
    }));

    const [form, setForm] = useState(opened);

    const { name, description, quantity, consumable, worthGp, ingredient } =
        form;

    const set = (patch: Partial<typeof opened>) =>
        setForm((f) => ({ ...f, ...patch }));

    const qty = Math.floor(Number(quantity));

    const worth = worthGp.trim() === '' ? undefined : Number(worthGp);

    const ingredientKey = ingredient.trim()
        ? ingredientSlug(ingredient)
        : undefined;

    const hint = !name.trim()
        ? tf('nameRequired')
        : !(qty >= 1)
          ? tf('minOne')
          : (worth !== undefined && !(worth >= 0)) ||
              (ingredientKey !== undefined &&
                  !INGREDIENT_SLUG_RE.test(ingredientKey))
            ? tf('checkValues')
            : undefined;

    const invalid = hint !== undefined;

    const close = useGuardedClose(
        Object.keys(changedFields(opened, form)).length > 0,
        () => onOpenChange(false)
    );

    const submit = async () => {
        const fields = {
            name: name.trim(),
            description: description.trim() || undefined,
            quantity: qty,
            consumable,
            worthGp: worth,
            ingredient: ingredientKey,
        };

        const changed = changedFields(opened, form);

        if (item && Object.keys(changed).length === 0)
            return onOpenChange(false);

        const isCurrent = begin();

        try {
            await action.mutateAsync(
                item
                    ? {
                          action: 'editItem',
                          itemId: item.id,
                          ...('name' in changed && { name: fields.name }),
                          ...('description' in changed && {
                              description: description.trim(),
                          }),
                          ...('quantity' in changed && {
                              quantityChange: qty - Number(opened.quantity),
                          }),
                          ...('consumable' in changed && { consumable }),
                          ...('worthGp' in changed && {
                              worthGp: worth ?? null,
                          }),
                          ...('ingredient' in changed && {
                              ingredient: ingredientKey ?? null,
                          }),
                      }
                    : { action: 'addItem', ...fields }
            );

            if (isCurrent()) onOpenChange(false);
        } catch (err) {
            notify((err as Error).message || t('errors.itemSaveFailed'));
        }
    };

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange: (o) => (o ? onOpenChange(o) : void close()),
                title: item
                    ? t('itemDialog.editTitle')
                    : t('itemDialog.addTitle'),
            }}
            submit={{
                label: tc('save'),
                canSubmit: !invalid,
                hint,
                pending: action.isPending,
            }}
            form={{ id: `${uid}-form` }}
            onSubmit={submit}
        >
            <FormField label={t('itemDialog.name')} htmlFor={`${uid}-name`}>
                <Input
                    id={`${uid}-name`}
                    maxLength={80}
                    value={name}
                    onChange={(e) => set({ name: e.target.value })}
                    className="h-11"
                    autoFocus
                />
            </FormField>
            <FormField
                label={t('itemDialog.description')}
                htmlFor={`${uid}-description`}
            >
                <Textarea
                    id={`${uid}-description`}
                    maxLength={500}
                    value={description}
                    onChange={(e) => set({ description: e.target.value })}
                    rows={3}
                />
            </FormField>
            <FormField
                label={t('itemDialog.quantity')}
                htmlFor={`${uid}-quantity`}
            >
                <Input
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    id={`${uid}-quantity`}
                    value={quantity}
                    onChange={(e) => set({ quantity: e.target.value })}
                    className="h-11"
                />
            </FormField>
            <FormField
                label={t('itemDialog.worthGp')}
                htmlFor={`${uid}-worthGp`}
            >
                <Input
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    id={`${uid}-worthGp`}
                    value={worthGp}
                    onChange={(e) => set({ worthGp: e.target.value })}
                    className="h-11"
                />
            </FormField>
            <FormField
                label={t('itemDialog.ingredient')}
                htmlFor={`${uid}-ingredient`}
            >
                <Input
                    id={`${uid}-ingredient`}
                    maxLength={40}
                    value={ingredient}
                    onChange={(e) => set({ ingredient: e.target.value })}
                    className="h-11"
                />
            </FormField>
            <Label
                variant="plain"
                className="flex min-h-11 items-center gap-2 text-sm text-hud-ink"
            >
                <Checkbox
                    checked={consumable}
                    onCheckedChange={(v) => set({ consumable: v === true })}
                    className="size-4"
                />
                {t('itemDialog.consumable')}
            </Label>
        </FormDialog>
    );
}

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
import { useNotify } from '@/lib/hooks/common';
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

    const [name, setName] = useState(item?.name ?? '');

    const [description, setDescription] = useState(item?.description ?? '');

    const [quantity, setQuantity] = useState(String(item?.quantity ?? 1));

    const [consumable, setConsumable] = useState(item?.consumable ?? false);

    const [worthGp, setWorthGp] = useState(
        item?.worthGp === undefined ? '' : String(item.worthGp)
    );

    const [ingredient, setIngredient] = useState(item?.ingredient ?? '');

    const qty = Math.floor(Number(quantity));

    const worth = worthGp.trim() === '' ? undefined : Number(worthGp);

    const ingredientKey = ingredient.trim()
        ? ingredientSlug(ingredient)
        : undefined;

    const hint = !name.trim()
        ? tf('nameRequired')
        : !(qty >= 1)
          ? tf('quantityMin')
          : (worth !== undefined && !(worth >= 0)) ||
              (ingredientKey !== undefined &&
                  !INGREDIENT_SLUG_RE.test(ingredientKey))
            ? tf('checkValues')
            : undefined;

    const invalid = hint !== undefined;

    const submit = async () => {
        const fields = {
            name: name.trim(),
            description: description.trim() || undefined,
            quantity: qty,
            consumable,
            worthGp: worth,
            ingredient: ingredientKey,
        };

        try {
            await action.mutateAsync(
                item
                    ? { action: 'editItem', itemId: item.id, ...fields }
                    : { action: 'addItem', ...fields }
            );
            onOpenChange(false);
        } catch (err) {
            notify((err as Error).message || t('errors.itemSaveFailed'));
        }
    };

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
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
                    onChange={(e) => setName(e.target.value)}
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
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                />
            </FormField>
            <FormField label={t('itemDialog.quantity')} htmlFor={`${uid}-quantity`}>
                <Input
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    id={`${uid}-quantity`}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="h-11"
                />
            </FormField>
            <FormField label={t('itemDialog.worthGp')} htmlFor={`${uid}-worthGp`}>
                <Input
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    id={`${uid}-worthGp`}
                    value={worthGp}
                    onChange={(e) => setWorthGp(e.target.value)}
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
                    onChange={(e) => setIngredient(e.target.value)}
                    className="h-11"
                />
            </FormField>
            <Label
                variant="plain"
                className="flex min-h-11 items-center gap-2 text-sm text-hud-ink"
            >
                <Checkbox
                    checked={consumable}
                    onCheckedChange={(v) => setConsumable(v === true)}
                    className="size-4"
                />
                {t('itemDialog.consumable')}
            </Label>
        </FormDialog>
    );
}

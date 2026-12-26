'use client';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { EmptyState } from '@/components/common/states';
import { HudButton } from '@/components/hud';
import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { ITEM_LIMITS } from '@/lib/constants/content/artifacts';
import type { useGrantArtifactForm } from '@/lib/hooks/characters';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { composedName } from '@/lib/utils/items/compose';
import type { FreeArtifact } from '@/types/characters/inventory';

const [MIN_QTY, MAX_QTY] = ITEM_LIMITS.grantQuantity;

const SELECT_CLASS = `${HUD_SELECT_TRIGGER_CLASS} w-full`;

const ROW =
    'flex min-h-11 w-full items-center gap-3 border-b border-hud-raised py-2 text-left disabled:opacity-50';

type GrantForm = ReturnType<typeof useGrantArtifactForm>;

export function ArtifactRow({
    a,
    subtitle,
    disabled,
    onClick,
}: {
    a: FreeArtifact;
    subtitle: string;
    disabled: boolean;
    onClick: () => void;
}) {
    return (
        <li>
            <HudButton
                type="button"
                disabled={disabled}
                onClick={onClick}
                className={ROW}
            >
                <span aria-hidden="true">
                    <EntityIcon
                        src={a.icon}
                        name={a.name}
                        size={36}
                        className="hud-sc size-9 rounded-lg border border-hud-line bg-transparent text-inherit"
                    />
                </span>
                <span className="min-w-0">
                    <span className="block truncate text-sm text-hud-ink">
                        {a.name}
                    </span>
                    <span className="block text-xs text-hud-muted">
                        {subtitle}
                    </span>
                </span>
            </HudButton>
        </li>
    );
}

function GrantBases({
    form: { bases, fields, actions, isPending },
    picked,
    nameTemplate,
}: {
    form: GrantForm;
    picked: FreeArtifact;
    nameTemplate?: string;
}) {
    const t = useTranslator();

    return (
        <>
            <Label htmlFor="grant-base-search" className="sr-only">
                {t('inventory.grant.baseSearch')}
            </Label>
            <Input
                id="grant-base-search"
                placeholder={t('inventory.grant.baseSearch')}
                value={fields.query}
                onChange={(e) => actions.setQuery(e.target.value)}
            />
            {bases.length === 0 ? (
                <EmptyState title={t('inventory.grant.noBases')} />
            ) : (
                <ul>
                    {bases.map((b) => (
                        <ArtifactRow
                            key={b.id}
                            a={b}
                            subtitle={`${composedName(b, picked, nameTemplate)} · ${picked.rarity ? t(`artifacts.rarity.${picked.rarity}`) : ''}`}
                            disabled={isPending}
                            onClick={() => actions.setBaseId(b.id)}
                        />
                    ))}
                </ul>
            )}
        </>
    );
}

function GrantConsumable({
    form: { spellOptions, fields, actions },
}: {
    form: GrantForm;
}) {
    const t = useTranslator();

    return (
        <>
            {spellOptions.length > 0 && (
                <>
                    <Label htmlFor="grant-spell">
                        {t('inventory.grant.spell')}
                    </Label>
                    <SelectField
                        id="grant-spell"
                        triggerClassName={SELECT_CLASS}
                        value={fields.spellId}
                        onValueChange={actions.setSpellId}
                        allowNone
                        noneLabel={t('inventory.grant.chooseSpell')}
                        options={spellOptions.map((spell) => ({
                            value: spell.spellId,
                            label:
                                spell.castLevel !== undefined
                                    ? t('inventory.grant.spellOption', {
                                          label: spell.label,
                                          level: spell.castLevel,
                                      })
                                    : spell.label,
                        }))}
                    />
                    <p className="text-xs text-hud-muted">
                        {t('inventory.grant.spellNote')}
                    </p>
                </>
            )}
            <Label htmlFor="grant-quantity">
                {t('inventory.grant.quantity')}
            </Label>
            <Input
                id="grant-quantity"
                type="number"
                min={MIN_QTY}
                max={MAX_QTY}
                value={fields.quantity}
                onChange={(e) => actions.setQuantity(e.target.value)}
            />
        </>
    );
}

/** The second step of a grant: the base of a property, its parameter, the spell and the quantity */
export function GrantDetails({
    form,
    picked,
}: {
    form: GrantForm;
    picked: FreeArtifact;
}) {
    const t = useTranslator();

    const { selectedBase, fields, actions } = form;

    const { property } = picked;

    return (
        <div className="space-y-2">
            {property && (
                <GrantBases
                    form={form}
                    picked={picked}
                    nameTemplate={property.nameTemplate}
                />
            )}
            <p className="text-sm text-hud-ink">
                {property && selectedBase
                    ? composedName(selectedBase, picked, property.nameTemplate)
                    : picked.name}
            </p>
            {form.parameterRequired && (
                <>
                    <Label htmlFor="grant-parameter">
                        {t('inventory.grant.parameter')}
                    </Label>
                    <SelectField
                        id="grant-parameter"
                        triggerClassName={SELECT_CLASS}
                        value={fields.parameter}
                        onValueChange={actions.setParameter}
                        allowNone
                        noneLabel={t('inventory.grant.chooseParameter')}
                        options={form.parameterOptions.map((option) => ({
                            value: option.key,
                            label: option.label,
                        }))}
                    />
                </>
            )}
            {picked.consumable && <GrantConsumable form={form} />}
        </div>
    );
}

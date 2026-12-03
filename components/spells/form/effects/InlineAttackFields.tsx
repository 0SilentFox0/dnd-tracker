'use client';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslator } from '@/lib/i18n/use-translator';

export interface InlineAttackValue {
    name: string;
    attackBonus: number;
    damageDice: string;
    damageType: string;
    range?: string;
}

interface InlineAttackFieldsProps<A extends InlineAttackValue> {
    attack: A;
    path: string;
    onPatch: (patch: Partial<A>) => void;
    onRemove?: () => void;
    children?: ReactNode;
}

export function InlineAttackFields<A extends InlineAttackValue>({
    attack,
    path,
    onPatch,
    onRemove,
    children,
}: InlineAttackFieldsProps<A>) {
    const t = useTranslator('editors');

    const label = (key: string) =>
        t(`spellEffects.fields.summonInline.attack.${key}`);

    return (
        <div
            className="grid grid-cols-6 items-end gap-2 [&>*]:min-w-0"
            data-testid={path}
        >
            <div className="col-span-2">
                <Label
                    htmlFor={`${path}.name`}
                    className="text-xs text-muted-foreground"
                >
                    {label('name')}
                </Label>
                <Input
                    id={`${path}.name`}
                    value={attack.name}
                    onChange={(e) =>
                        onPatch({ name: e.target.value } as Partial<A>)
                    }
                />
            </div>
            <div>
                <Label
                    htmlFor={`${path}.attackBonus`}
                    className="text-xs text-muted-foreground"
                >
                    {label('attackBonus')}
                </Label>
                <Input
                    id={`${path}.attackBonus`}
                    type="number"
                    value={attack.attackBonus}
                    onChange={(e) =>
                        onPatch({
                            attackBonus:
                                e.target.value === ''
                                    ? 0
                                    : Number(e.target.value),
                        } as Partial<A>)
                    }
                />
            </div>
            <div>
                <Label
                    htmlFor={`${path}.damageDice`}
                    className="text-xs text-muted-foreground"
                >
                    {label('damageDice')}
                </Label>
                <Input
                    id={`${path}.damageDice`}
                    value={attack.damageDice}
                    onChange={(e) =>
                        onPatch({ damageDice: e.target.value } as Partial<A>)
                    }
                />
            </div>
            <div>
                <Label
                    htmlFor={`${path}.damageType`}
                    className="text-xs text-muted-foreground"
                >
                    {label('damageType')}
                </Label>
                <Input
                    id={`${path}.damageType`}
                    value={attack.damageType}
                    onChange={(e) =>
                        onPatch({ damageType: e.target.value } as Partial<A>)
                    }
                />
            </div>
            <div className="flex items-end gap-1">
                <div className="min-w-0 flex-1">
                    <Label
                        htmlFor={`${path}.range`}
                        className="text-xs text-muted-foreground"
                    >
                        {label('range')}
                    </Label>
                    <Input
                        id={`${path}.range`}
                        value={attack.range ?? ''}
                        onChange={(e) =>
                            onPatch({
                                range: e.target.value || undefined,
                            } as Partial<A>)
                        }
                    />
                </div>
                {onRemove && (
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={t(
                            'spellEffects.fields.summonInline.removeAttack'
                        )}
                        onClick={onRemove}
                    >
                        ×
                    </Button>
                )}
            </div>
            {children}
        </div>
    );
}

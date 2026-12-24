'use client';

import type { SelectOption } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { AttributeEntry } from '@/lib/utils/spells/model/schema';
import { DIFFICULTY_KEYS } from '@/systems/wfrp/rules/public';
import { AttributeSelect } from '@/systems/wfrpmagic/ui/spells/AttributeSelect';

type RoundTest = NonNullable<AttributeEntry['roundTest']>;

const AT = ['roundStart', 'roundEnd'] as const;

const LOSE_TURN = 'loseTurn';

const failValue = (onFail: RoundTest['onFail']): string => {
    if (onFail === undefined) return '';

    if (onFail === LOSE_TURN) return LOSE_TURN;

    return 'condition' in onFail ? onFail.condition : '';
};

/** A test repeated every round and what a failure costs */
export function RoundTestFields({
    id,
    value,
    onChange,
    options: { tests, conditions },
    te,
}: {
    id(name: string): string;
    value: AttributeEntry['roundTest'];
    onChange(value: AttributeEntry['roundTest']): void;
    options: { tests: SelectOption[]; conditions: SelectOption[] };
    te(key: string): string;
}) {
    const t = useTranslator();

    const set = (change: Partial<RoundTest>) =>
        onChange({
            test: 'endurance',
            at: 'roundStart',
            onFail: LOSE_TURN,
            ...value,
            ...change,
        });

    return (
        <>
            <AttributeSelect
                id={id('round-test')}
                label={te('attributeRoundTest')}
                value={value?.test ?? ''}
                options={tests}
                none={te('attributeNone')}
                onChange={(test) =>
                    test ? set({ test }) : onChange(undefined)
                }
            />
            {value && (
                <>
                    <AttributeSelect
                        id={id('round-at')}
                        label={te('attributeRoundAt')}
                        value={value.at}
                        options={AT.map((k) => ({
                            value: k,
                            label: te(`attributeAt_${k}`),
                        }))}
                        onChange={(at) =>
                            set({ at: at as (typeof AT)[number] })
                        }
                    />
                    <AttributeSelect
                        id={id('round-difficulty')}
                        label={te('resistDifficulty')}
                        value={value.difficulty ?? 'average'}
                        options={DIFFICULTY_KEYS.map((k) => ({
                            value: k,
                            label: t(`gameTerms.difficulty.${k}`),
                        }))}
                        onChange={(difficulty) => set({ difficulty })}
                    />
                    <AttributeSelect
                        id={id('round-fail')}
                        label={te('attributeOnFail')}
                        value={failValue(value.onFail)}
                        options={[
                            {
                                value: LOSE_TURN,
                                label: te('attributeLoseTurn'),
                            },
                            ...conditions,
                        ]}
                        onChange={(v) =>
                            set({
                                onFail:
                                    v === LOSE_TURN || !v
                                        ? LOSE_TURN
                                        : { condition: v },
                            })
                        }
                    />
                </>
            )}
        </>
    );
}

import * as React from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput, type NumberInputProps } from '@/components/ui/number-input';
import { cn } from '@/lib/utils';

interface FormFieldProps {
    label: string;
    htmlFor?: string;
    required?: boolean;
    description?: string;
    error?: string;
    labelExtra?: React.ReactNode;
    labelClassName?: string;
    className?: string;
    children: React.ReactNode;
}

export function FormField({
    label,
    htmlFor,
    required = false,
    description,
    error,
    labelExtra,
    labelClassName,
    className,
    children,
}: FormFieldProps) {
    return (
        <div
            data-slot="form-field"
            className={cn('flex flex-col gap-1.5', className)}
        >
            <Label htmlFor={htmlFor} className={cn('mb-0', labelClassName)}>
                {label}
                {labelExtra}
                {required && (
                    <span className="ml-1 text-hud-crimson-fg">*</span>
                )}
            </Label>
            {children}
            {description && (
                <p className="text-sm text-hud-muted">{description}</p>
            )}
            {error && (
                <p role="alert" className="text-sm text-hud-crimson-fg">
                    {error}
                </p>
            )}
        </div>
    );
}

type LabeledFieldProps = Pick<
    FormFieldProps,
    'label' | 'labelExtra' | 'description' | 'error' | 'labelClassName'
> & {
    required?: boolean;
    containerClassName?: string;
};

function splitFieldProps<P extends LabeledFieldProps & { id?: string }>({
    label,
    labelExtra,
    description,
    error,
    required = false,
    containerClassName,
    labelClassName,
    id,
    ...input
}: P) {
    const inputId = id || `input-${label.toLowerCase().replace(/\s+/g, '-')}`;

    return {
        field: {
            label,
            labelExtra,
            description,
            error,
            required,
            labelClassName,
            htmlFor: inputId,
            className: containerClassName,
        },
        input: {
            id: inputId,
            required,
            'aria-invalid': error ? true : undefined,
            ...input,
        },
    };
}

export function LabeledInput(
    props: LabeledFieldProps & React.ComponentProps<typeof Input>
) {
    const { field, input } = splitFieldProps(props);

    return (
        <FormField {...field}>
            <Input {...input} />
        </FormField>
    );
}

export function LabeledNumberInput(
    props: LabeledFieldProps & NumberInputProps
) {
    const { field, input } = splitFieldProps(props);

    return (
        <FormField {...field}>
            <NumberInput {...(input as NumberInputProps)} />
        </FormField>
    );
}

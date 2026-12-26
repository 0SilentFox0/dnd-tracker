import type { ReactNode } from 'react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { SelectField } from '@/components/ui/select-field';

interface SelectQuestionProps {
    options: { id: string; label: string; image?: string }[];
    value: string;
    onChange(id: string): void;
    description?: string;
    placeholder: string;
    noneLabel?: string;
    /** a button next to the list */
    action?: ReactNode;
}

export function SelectQuestion({
    options,
    value,
    onChange,
    description,
    placeholder,
    noneLabel,
    action,
}: SelectQuestionProps) {
    const image = options.find((o) => o.id === value)?.image;

    return (
        <div className="quiz-select-row">
            <div>
                {image && (
                    <OptimizedImage
                        src={image}
                        alt=""
                        width={96}
                        height={96}
                        className="quiz-select-thumb"
                    />
                )}
                <SelectField
                    aria-label={placeholder}
                    value={value}
                    onValueChange={onChange}
                    placeholder={placeholder}
                    allowNone={!!noneLabel && !!value}
                    noneLabel={noneLabel}
                    options={options.map((o) => ({
                        value: o.id,
                        label: o.label,
                    }))}
                    className="min-w-0 flex-1"
                />
                {action}
            </div>
            {description && <p className="quiz-select-desc">{description}</p>}
        </div>
    );
}

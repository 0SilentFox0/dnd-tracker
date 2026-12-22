import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { SelectField } from '@/components/ui/select-field';

interface SelectQuestionProps {
    options: { id: string; label: string; image?: string }[];
    value: string;
    onChange(id: string): void;
    description?: string;
    placeholder: string;
}

export function SelectQuestion({
    options,
    value,
    onChange,
    description,
    placeholder,
}: SelectQuestionProps) {
    const image = options.find((o) => o.id === value)?.image;

    return (
        <div className="quiz-select-row">
            <div>
                {image && (
                    <OptimizedImage
                        src={image}
                        alt=""
                        width={48}
                        height={48}
                        className="quiz-select-thumb"
                    />
                )}
                <SelectField
                    aria-label={placeholder}
                    value={value}
                    onValueChange={onChange}
                    placeholder={placeholder}
                    options={options.map((o) => ({
                        value: o.id,
                        label: o.label,
                    }))}
                    className="min-w-0 flex-1"
                />
            </div>
            {description && <p className="quiz-select-desc">{description}</p>}
        </div>
    );
}

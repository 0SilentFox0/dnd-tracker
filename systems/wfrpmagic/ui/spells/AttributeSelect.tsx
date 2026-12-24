import { Label } from '@/components/ui/label';
import { SelectField, type SelectOption } from '@/components/ui/select-field';

/** A labelled select of an attribute row; with `none` it may also be empty */
export function AttributeSelect({
    id,
    label,
    value,
    options,
    none,
    onChange,
}: {
    id: string;
    label: string;
    value: string;
    options: SelectOption[];
    none?: string;
    onChange(value: string): void;
}) {
    return (
        <div>
            <Label htmlFor={id}>{label}</Label>
            <SelectField
                id={id}
                value={value}
                onValueChange={onChange}
                allowNone={none !== undefined}
                noneLabel={none}
                options={options}
            />
        </div>
    );
}

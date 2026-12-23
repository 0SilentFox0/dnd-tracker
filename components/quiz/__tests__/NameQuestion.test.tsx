// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NameQuestion } from '@/components/quiz/NameQuestion';

afterEach(cleanup);

const labels = { placeholder: 'Enter name', generate: 'Generate' };

describe('NameQuestion', () => {
    it('hides generate without a handler', () => {
        render(<NameQuestion value="" onChange={vi.fn()} labels={labels} />);
        expect(screen.queryByRole('button', { name: /Generate/ })).toBeNull();
    });

    it('generates and edits', () => {
        const onGenerate = vi.fn();

        const onChange = vi.fn();

        render(
            <NameQuestion
                value=""
                onChange={onChange}
                onGenerate={onGenerate}
                labels={labels}
            />
        );
        fireEvent.click(screen.getByRole('button', { name: /Generate/ }));
        fireEvent.change(screen.getByPlaceholderText('Enter name'), {
            target: { value: 'Aldric' },
        });
        expect(onGenerate).toHaveBeenCalled();
        expect(onChange).toHaveBeenCalledWith('Aldric');
    });
});

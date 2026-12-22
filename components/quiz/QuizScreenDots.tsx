interface QuizScreenDotsProps {
    count: number;
    index: number;
    label: string;
}

export function QuizScreenDots({ count, index, label }: QuizScreenDotsProps) {
    if (count < 2) return null;

    return (
        <div
            className="quiz-dots"
            role="img"
            aria-label={label}
            data-testid="quiz-screen-dots"
        >
            {Array.from({ length: count }, (_, i) => (
                <span
                    key={i}
                    className="quiz-dot"
                    data-active={i === index ? 'true' : undefined}
                />
            ))}
        </div>
    );
}

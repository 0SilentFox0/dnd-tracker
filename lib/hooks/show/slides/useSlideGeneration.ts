'use client';

import { useEffect, useRef, useState } from 'react';

import { useGenerateSlide } from './useGenerateSlide';

import type { AiImageAspect, AiProvider } from '@/lib/constants/platform/ai';

export function useSlideGeneration(
    campaignId: string,
    { onOpenChange, onAdd }: {
        onOpenChange(open: boolean): void;
        onAdd(url: string): void;
    }
) {
    const { providers, hasInstructions, pending, error, ...gen } =
        useGenerateSlide(campaignId);

    const [prompt, setPrompt] = useState('');

    const [style, setStyle] = useState<boolean | null>(null);

    const [aspect, setAspect] = useState<AiImageAspect>('16:9');

    const [chosen, setChosen] = useState<{
        provider?: AiProvider;
        model?: string;
    }>({});

    const [result, setResult] = useState<string | null>(null);

    const option =
        providers.find((p) => p.provider === chosen.provider) ?? providers[0];

    const model =
        option?.models.find((m) => m.id === chosen.model) ?? option?.models[0];

    const useCampaignStyle = style ?? hasInstructions;

    const gone = useRef(false);

    useEffect(() => {
        gone.current = false;

        return () => {
            gone.current = true;
        };
    }, []);

    const run = async () => {
        if (!option || !model) return;

        if (result) gen.discard(result);

        setResult(null);

        const url = await gen.generate({
            prompt: prompt.trim(),
            provider: option.provider,
            model: model.id,
            aspect,
            useCampaignStyle,
        });

        // nobody would ever add or drop a picture that lands after unmount
        if (gone.current && url) gen.discard(url);
        else setResult(url);
    };

    const close = (next: boolean, added = false) => {
        if (!next) {
            if (result && !added) gen.discard(result);

            setResult(null);
            gen.reset();
        }

        onOpenChange(next);
    };

    const add = () => {
        if (!result) return;

        onAdd(result);
        setPrompt('');
        close(false, true);
    };

    return {
        form: {
            prompt,
            setPrompt,
            style: useCampaignStyle,
            setStyle,
            aspect,
            setAspect,
            providers,
            option,
            model,
            setProvider: (provider: AiProvider) => setChosen({ provider }),
            setModel: (id: string) =>
                setChosen({ provider: option?.provider, model: id }),
        },
        result,
        pending,
        error,
        canRun: !!prompt.trim() && !!option,
        run,
        add,
        close,
    };
}

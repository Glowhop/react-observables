import type { Observable } from "@glowhop/observables";
import { startTransition, useEffect, useMemo, useState } from "react";
import { createProjection, type Projection } from "./projection";

interface UseLazy {
    <T>(observable: Observable<T>): T;
    <T, W = T>(
        observable: Observable<T>,
        accessor?: (value: T) => W,
        deps?: React.DependencyList,
    ): W;
}

type Result<W> = { value: W } | { error: unknown };

function readResult<W>(projection: Projection<W>): Result<W> {
    try {
        return { value: projection.getSnapshot() };
    } catch (error) {
        return { error };
    }
}

function isSameResult<W>(a: Result<W>, b: Result<W>) {
    return "value" in a && "value" in b && Object.is(a.value, b.value);
}

const useLazy: UseLazy = <T, W = T>(
    observable: Observable<T>,
    accessor?: (value: T) => W,
    deps?: React.DependencyList,
) => {
    // biome-ignore lint/correctness/useExhaustiveDependencies: accessor stability is delegated to deps
    const projection = useMemo(
        () =>
            createProjection<T, W>(
                () => observable.get(),
                (listener) => observable.subscribe(listener),
                accessor,
            ),
        [observable, ...(deps ?? [])],
    );
    const initial = useMemo<Result<W>>(
        () => ({ value: projection.getSnapshot() }),
        [projection],
    );

    const [state, setState] = useState({ projection, result: initial });

    useEffect(() => {
        const update = () => {
            // Accessor errors are kept for the render, so they reach error boundaries
            // instead of the code that emitted, and only if we are still mounted.
            const result = readResult(projection);

            startTransition(() => {
                setState((prev) => {
                    const current = prev.projection === projection ? prev.result : initial;
                    return isSameResult(current, result) ? prev : { projection, result };
                });
            });
        };

        const unsubscribe = projection.subscribe(update);
        // Catch up with anything emitted between the render and this subscription.
        update();

        return unsubscribe;
    }, [projection, initial]);

    // The state still belongs to the previous observable or deps right after a change.
    const result = state.projection === projection ? state.result : initial;
    if ("error" in result) throw result.error;
    return result.value;
};

export default useLazy;

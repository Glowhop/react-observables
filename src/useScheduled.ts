import { startTransition, useEffect, useMemo, useState } from "react";
import type { Projection } from "./projection";

/** Decides when, and with which priority, a state update is applied. */
export type Schedule = (update: () => void) => void;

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

/**
 * Mirrors a projection into a React state whose updates go through `schedule`.
 *
 * `useSyncExternalStore` cannot do this: React always applies its updates
 * synchronously, even inside `startTransition`.
 *
 * Without `schedule` it stays idle and returns `undefined`, so that callers can
 * run it unconditionally. A projection must not outlive a switch between modes.
 */
export function useScheduled<W>(
	projection: Projection<W>,
	schedule: Schedule | undefined,
): W | undefined {
	// biome-ignore lint/correctness/useExhaustiveDependencies: the projection changes along with the mode
	const initial = useMemo<Result<W | undefined>>(
		() => ({ value: schedule ? projection.getSnapshot() : undefined }),
		[projection],
	);
	const [state, setState] = useState({ projection, result: initial });

	// `schedule` is captured when subscribing: an inline function must neither
	// re-subscribe on every render nor lose the timer of a debounce.
	// biome-ignore lint/correctness/useExhaustiveDependencies: see above
	useEffect(() => {
		if (!schedule) return;

		let active = true;
		const update = () => {
			// A delayed update may run once we have moved on to another projection.
			if (!active) return;
			// Accessor errors are kept for the render, so they reach error boundaries
			// instead of the code that emitted, and only if we are still mounted.
			const result = readResult(projection);
			setState((prev) => {
				const current = prev.projection === projection ? prev.result : initial;
				return isSameResult(current, result) ? prev : { projection, result };
			});
		};

		const unsubscribe = projection.subscribe(() => schedule(update));
		// Catch up with anything emitted between the render and this subscription.
		// This is not an emission: going through `schedule` would, for instance, turn
		// the `isPending` of a `useTransition` on at mount.
		startTransition(update);

		return () => {
			active = false;
			unsubscribe();
		};
	}, [projection, initial]);

	// The state still belongs to the previous observable or deps right after a change.
	const result = state.projection === projection ? state.result : initial;
	if ("error" in result) throw result.error;
	return result.value;
}

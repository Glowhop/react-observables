import type { Observable } from "@glowhop/observables";
import { useMemo, useSyncExternalStore } from "react";
import { createProjection } from "./projection";
import { type Schedule, useScheduled } from "./useScheduled";

interface UseValue {
	<T>(observable: Observable<T>): T;
	<T, W = T>(
		observable: Observable<T>,
		accessor?: (value: T) => W,
		deps?: React.DependencyList,
		schedule?: Schedule,
	): W;
}

const subscribeToNothing = () => () => {};
const readNothing = () => undefined;

const useValue: UseValue = <T, W = T>(
	observable: Observable<T>,
	accessor?: (value: T) => W,
	deps?: React.DependencyList,
	schedule?: Schedule,
) => {
	const isScheduled = schedule !== undefined;

	// biome-ignore lint/correctness/useExhaustiveDependencies: accessor stability is delegated to deps
	const projection = useMemo(
		() =>
			createProjection<T, W>(
				() => observable.get(),
				(listener) => observable.subscribe(listener),
				accessor,
			),
		[observable, isScheduled, ...(deps ?? [])],
	);

	// Both hooks always run, as hooks cannot be conditional, but only one listens.
	const getSnapshot = isScheduled ? readNothing : projection.getSnapshot;
	const live = useSyncExternalStore(
		isScheduled ? subscribeToNothing : projection.subscribe,
		getSnapshot,
		getSnapshot,
	);
	const scheduled = useScheduled(projection, schedule);

	return (isScheduled ? scheduled : live) as W;
};

export default useValue;

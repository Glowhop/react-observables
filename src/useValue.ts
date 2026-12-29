import type { Observable } from "@glowhop/observables";
import { useMemo, useSyncExternalStore } from "react";
import { createProjection } from "./projection";

interface UseValue {
	<T>(observable: Observable<T>): T;
	<T, W = T>(
		observable: Observable<T>,
		accessor?: (value: T) => W,
		deps?: React.DependencyList,
	): W;
}

const useValue: UseValue = <T, W = T>(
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

	return useSyncExternalStore(
		projection.subscribe,
		projection.getSnapshot,
		projection.getSnapshot,
	);
};

export default useValue;

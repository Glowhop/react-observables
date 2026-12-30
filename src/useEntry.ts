import type { ObservableList, ObservableMap } from "@glowhop/observables";
import { type DependencyList, useMemo, useSyncExternalStore } from "react";
import { createProjection } from "./projection";

const OBSERVABLE_MAP_TAG = "[object ObservableMap]";

function isObservableMap<K extends string | number | bigint, T>(
	observable: ObservableList<T> | ObservableMap<K, T>,
): observable is ObservableMap<K, T> {
	// ObservableList and ObservableMap share the same surface API; Symbol.toStringTag is the safest runtime discriminator.
	return Object.prototype.toString.call(observable) === OBSERVABLE_MAP_TAG;
}

interface UseEntry {
	<T>(observable: ObservableList<T>, index: number): T | undefined;
	<K extends string | number | bigint, T>(observable: ObservableMap<K, T>, key: K): T | undefined;
	<T, W = T | undefined>(
		observable: ObservableList<T>,
		index: number,
		accessor: (value: T | undefined) => W,
		deps?: DependencyList,
	): W;
	<K extends string | number | bigint, T, W = T | undefined>(
		observable: ObservableMap<K, T>,
		key: K,
		accessor: (value: T | undefined) => W,
		deps?: DependencyList,
	): W;
}

const useEntry: UseEntry = <T, K extends string | number | bigint = number, W = T | undefined>(
	observable: ObservableList<T> | ObservableMap<K, T>,
	index: K | number,
	accessor?: (value: T | undefined) => W,
	deps?: DependencyList,
) => {
	// biome-ignore lint/correctness/useExhaustiveDependencies: accessor stability is delegated to deps
	const projection = useMemo(() => {
		if (isObservableMap(observable)) {
			const key = index as K;

			return createProjection<T | undefined, W>(
				() => observable.getEntry(key),
				(listener) => observable.subscribeEntry(key, listener),
				accessor,
			);
		}

		const idx = index as number;

		return createProjection<T | undefined, W>(
			() => observable.getEntry(idx),
			(listener) => observable.subscribeEntry(idx, listener),
			accessor,
		);
	}, [observable, index, ...(deps ?? [])]);

	return useSyncExternalStore(
		projection.subscribe,
		projection.getSnapshot,
		projection.getSnapshot,
	);
};

export default useEntry;

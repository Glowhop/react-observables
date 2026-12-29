export interface Projection<W> {
	getSnapshot: () => W;
	subscribe: (onChange: () => void) => () => void;
}

/**
 * Exposes a source through an accessor, as a store React can read from.
 *
 * React requires `getSnapshot` to return the same reference until something
 * changes, so the projected value is cached. Comparing the source is not enough
 * to invalidate it: collections are mutated in place and keep their reference,
 * hence the explicit invalidation on every emission.
 */
export function createProjection<T, W = T>(
	read: () => T,
	subscribe: (listener: () => void) => () => void,
	accessor?: (value: T) => W,
): Projection<W> {
	let cache: { source: T; value: W } | undefined;

	return {
		getSnapshot: () => {
			const source = read();
			if (!cache || !Object.is(cache.source, source)) {
				cache = {
					source,
					value: accessor ? accessor(source) : (source as unknown as W),
				};
			}
			return cache.value;
		},
		subscribe: (onChange) => {
			const unsubscribe = subscribe(() => {
				cache = undefined;
				onChange();
			});
			// The source may have been mutated between the render and this subscription.
			cache = undefined;
			return unsubscribe;
		},
	};
}

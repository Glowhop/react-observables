import type { Observable } from "@glowhop/observables";
import { useLayoutEffect } from "react";

export default function useChange<T, W>(
	observable: Observable<T>,
	accessor: (value: T) => W,
	deps: React.DependencyList,
) {
	// const onEffect = useEffectEvent((value: T) => {
	//   accessor(value);
	// });

	const onEffect = (value: T) => {
		accessor(value);
	};

	// A layout effect, so that what the accessor writes to the DOM is there before the browser paints.
	// biome-ignore lint/correctness/useExhaustiveDependencies: we want to control deps manually
	useLayoutEffect(() => {
		const sub = () => {
			onEffect(observable.get());
		};

		sub();

		const unsubscribe = observable.subscribe(sub);

		return () => {
			unsubscribe();
		};
	}, [observable, ...deps]);
}

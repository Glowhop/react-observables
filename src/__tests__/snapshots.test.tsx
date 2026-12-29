import "./setup";
import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import { Observable, ObservableList, ObservableMap } from "@glowhop/observables";
import {
	Component,
	type DependencyList,
	type ReactNode,
	StrictMode,
	startTransition,
	useLayoutEffect,
} from "react";
import useEntry from "../useEntry";
import useValue from "../useValue";

afterEach(cleanup);

class Boundary extends Component<{ children: ReactNode }, { message?: string }> {
	state: { message?: string } = {};
	static getDerivedStateFromError(error: Error) {
		return { message: error.message };
	}
	render() {
		return this.state.message ?? this.props.children;
	}
}

const useTransitionValue = (<T, W = T>(
	observable: Observable<T>,
	accessor?: (value: T) => W,
	deps?: DependencyList,
) => useValue(observable, accessor, deps, startTransition)) as typeof useValue;

// Behaviours that must hold whether updates are immediate or scheduled.
for (const [name, useHook] of [
	["useValue", useValue],
	["useValue with startTransition", useTransitionValue],
] as const) {
	describe(`${name} snapshots`, () => {
		it("returns selected functions without calling them", () => {
			const first = () => "first";
			const second = () => "second";
			const observable = new Observable({ run: first });
			const { result } = renderHook(() => useHook(observable, (value) => value.run));

			expect(result.current).toBe(first);
			act(() => observable.set({ run: second }));
			expect(result.current).toBe(second);
		});

		it("never commits the value of a previous observable or dependency", () => {
			const a = new Observable("a");
			const b = new Observable("b");
			const commits: string[] = [];
			const Probe = ({ source, dep }: { source: Observable<string>; dep: number }) => {
				const value = useHook(source, (current) => `${current}${dep}`, [dep]);
				useLayoutEffect(() => {
					commits.push(value);
				});
				return null;
			};

			const { rerender } = render(<Probe source={a} dep={1} />);
			rerender(<Probe source={b} dep={1} />);
			rerender(<Probe source={b} dep={2} />);
			expect(commits).toEqual(["a1", "b1", "b2"]);

			// The previous observable is no longer listened to, the new one is.
			act(() => a.set("ignored"));
			act(() => b.set("c"));
			expect(commits).toEqual(["a1", "b1", "b2", "c2"]);
		});

		it("does not throw from set() when the reader is being removed", () => {
			const store = new Observable<Record<string, { name: string }>>({
				x: { name: "X" },
				y: { name: "Y" },
			});
			const Child = ({ id }: { id: string }) =>
				useHook(store, (items) => items[id].name, [id]);
			const Parent = () =>
				useHook(store, (items) => Object.keys(items)).map((id) => (
					<Child key={id} id={id} />
				));

			const { container } = render(<Parent />);
			expect(container.textContent).toBe("XY");
			act(() => {
				expect(() => store.set({ y: { name: "Y" } })).not.toThrow();
			});
			expect(container.textContent).toBe("Y");
		});

		it("sends accessor errors to the error boundary", () => {
			const silenced = spyOn(console, "error").mockImplementation(() => {});
			try {
				const store = new Observable<{ name: string } | null>({ name: "X" });
				const Reader = () =>
					useHook(store, (value) => {
						if (!value) throw new Error("no value");
						return value.name;
					});

				const { container } = render(
					<Boundary>
						<Reader />
					</Boundary>,
				);
				act(() => {
					expect(() => store.set(null)).not.toThrow();
				});
				expect(container.textContent).toBe("no value");
			} finally {
				silenced.mockRestore();
			}
		});

		it("supports accessors returning a new reference, even on in-place mutations", () => {
			const list = new ObservableList([1, 2, 3]);
			const { result } = renderHook(
				() => useHook(list, (values) => values.filter((value) => value > 1)),
				{ wrapper: StrictMode },
			);

			expect(result.current).toEqual([2, 3]);
			act(() => list.addEntry(4));
			expect(result.current).toEqual([2, 3, 4]);
		});

		it("does not re-render when the reference is unchanged", () => {
			const list = new ObservableList(["a"]);
			let renders = 0;
			renderHook(() => {
				renders++;
				return useHook(list);
			});

			const before = renders;
			act(() => list.setEntry(0, "b"));
			expect(renders).toBe(before);
		});

		it("does not loop when deps change on every render", () => {
			const observable = new Observable(1);
			const { result } = renderHook(() => useHook(observable, (value) => value * 2, [{}]));

			act(() => observable.set(2));
			expect(result.current).toBe(4);
		});

		it("catches up with mutations made before the subscription", () => {
			const list = new ObservableList(["a"]);
			const { result } = renderHook(() => {
				const length = useHook(list, (values) => values.length);
				useLayoutEffect(() => {
					list.addEntry("b");
				}, []);
				return length;
			});

			expect(result.current).toBe(2);
		});
	});
}

describe("useEntry snapshots", () => {
	it("returns function entries without calling them", () => {
		const first = () => "first";
		const map = new ObservableMap([["run", first]]);
		const { result } = renderHook(() => useEntry(map, "run"));

		expect(result.current).toBe(first);
	});

	it("never commits the entry of a previous key", () => {
		const map = new ObservableMap([
			["a", "A"],
			["b", "B"],
		]);
		const commits: string[] = [];
		const Probe = ({ id }: { id: string }) => {
			const value = useEntry(map, id);
			useLayoutEffect(() => {
				commits.push(`${id}${value}`);
			});
			return null;
		};

		const { rerender } = render(<Probe id="a" />);
		rerender(<Probe id="b" />);
		expect(commits).toEqual(["aA", "bB"]);
	});

	it("does not throw from removeEntry() when the reader is being removed", () => {
		const map = new ObservableMap([["x", { name: "X" }]]);
		const Child = () => useEntry(map, "x", (entry) => (entry as { name: string }).name);
		const Parent = () => (useValue(map, (items) => items.has("x")) ? <Child /> : "empty");

		const { container } = render(<Parent />);
		act(() => {
			expect(() => map.removeEntry("x")).not.toThrow();
		});
		expect(container.textContent).toBe("empty");
	});
});

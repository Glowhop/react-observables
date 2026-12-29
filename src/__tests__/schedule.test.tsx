import "./setup";
import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import { Observable, ObservableList } from "@glowhop/observables";
import { startTransition, Suspense, use, useTransition } from "react";
import type { Schedule } from "../index";
import useValue from "../useValue";

afterEach(cleanup);

// Keeps only the last update, like a debounce whose timer is fired by hand.
function createDebounce() {
	let pending: (() => void) | undefined;
	const schedule: Schedule = (update) => {
		pending = update;
	};
	const flush = () => {
		const update = pending;
		pending = undefined;
		update?.();
	};
	return { schedule, flush };
}

describe("useValue schedule", () => {
	it("works with startTransition, with or without an accessor", () => {
		const observable = new Observable(1);
		const { result } = renderHook(() => [
			useValue(observable, undefined, undefined, startTransition),
			useValue(observable, (value) => value * 2, [], startTransition),
		]);

		expect(result.current).toEqual([1, 2]);
		act(() => observable.set(2));
		expect(result.current).toEqual([2, 4]);
	});

	it("keeps the current UI while a transition suspends", async () => {
		let resolve = (_value: string) => {};
		const next = new Promise<string>((done) => {
			resolve = done;
		});
		const source = new Observable<Promise<string> | string>("first");

		const Reader = ({ schedule }: { schedule?: Schedule }) => {
			const value = useValue(source, undefined, undefined, schedule);
			return typeof value === "string" ? value : use(value);
		};
		const Page = () => {
			const [isPending, start] = useTransition();
			return (
				<>
					{isPending ? "pending " : ""}
					<Suspense fallback="fallback">
						<Reader schedule={start} />
					</Suspense>
				</>
			);
		};

		const { container } = render(<Page />);
		expect(container.textContent).toBe("first");

		await act(async () => source.set(next));
		expect(container.textContent).toBe("pending first");

		await act(async () => resolve("second"));
		expect(container.textContent).toBe("second");
	});

	it("only schedules emissions, not the initial value", () => {
		const list = new ObservableList([1, 2]);
		const pending: boolean[] = [];
		renderHook(() => {
			const [isPending, start] = useTransition();
			pending.push(isPending);
			return useValue(list, (values) => [...values], [], start);
		});

		expect(pending).not.toContain(true);
		act(() => list.addEntry(3));
		expect(pending).toContain(true);
		expect(pending.at(-1)).toBe(false);
	});

	it("runs the accessor once per applied update, with the latest value", () => {
		const { schedule, flush } = createDebounce();
		const observable = new Observable(0);
		const calls: number[] = [];
		const { result } = renderHook(() => {
			return useValue(
				observable,
				(value) => {
					calls.push(value);
					return value;
				},
				[],
				schedule,
			);
		});
		calls.length = 0;

		act(() => {
			for (const value of [1, 2, 3]) observable.set(value);
		});
		expect(calls).toEqual([]);
		expect(result.current).toBe(0);

		act(flush);
		expect(calls).toEqual([3]);
		expect(result.current).toBe(3);
	});

	it("ignores an update delayed past a change of observable", () => {
		const updates: Array<() => void> = [];
		const schedule: Schedule = (update) => updates.push(update);
		const a = new Observable("a1");
		const b = new Observable("b1");
		const { result, rerender } = renderHook(
			({ source }) => useValue(source, undefined, undefined, schedule),
			{ initialProps: { source: a } },
		);
		const flush = (pending: Array<() => void>) =>
			act(() => {
				for (const update of pending) update();
			});

		a.set("a2");
		const late = updates.splice(0);
		rerender({ source: b });
		b.set("b2");
		flush(updates.splice(0));
		expect(result.current).toBe("b2");

		flush(late);
		expect(result.current).toBe("b2");
	});

	it("ignores an update delayed past the unmount", () => {
		const { schedule, flush } = createDebounce();
		const observable = new Observable(1);
		let calls = 0;
		const { unmount } = renderHook(() =>
			useValue(observable, () => ++calls, [], schedule),
		);
		observable.set(2);
		unmount();

		const before = calls;
		flush();
		expect(calls).toBe(before);
	});

	it("does not re-subscribe when schedule is an inline function", () => {
		const list = new ObservableList([1, 2]);
		let subscriptions = 0;
		const subscribe = list.subscribe.bind(list);
		list.subscribe = (listener) => {
			subscriptions++;
			return subscribe(listener);
		};
		const { result, rerender } = renderHook(() =>
			useValue(
				list,
				(values) => values.length,
				[],
				(update) => update(),
			),
		);

		rerender();
		act(() => list.addEntry(3));

		expect(result.current).toBe(3);
		expect(subscriptions).toBe(1);
	});

	it("can switch between immediate and scheduled updates", () => {
		const { schedule, flush } = createDebounce();
		const observable = new Observable(1);
		const { result, rerender } = renderHook(
			({ delayed }) =>
				useValue(observable, undefined, undefined, delayed ? schedule : undefined),
			{ initialProps: { delayed: false } },
		);
		act(() => observable.set(2));
		expect(result.current).toBe(2);

		rerender({ delayed: true });
		expect(result.current).toBe(2);
		act(() => observable.set(3));
		expect(result.current).toBe(2);

		rerender({ delayed: false });
		expect(result.current).toBe(3);
		act(flush);
		act(() => observable.set(4));
		expect(result.current).toBe(4);
	});
});

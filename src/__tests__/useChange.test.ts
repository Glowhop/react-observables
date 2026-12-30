import "./setup";
import { describe, expect, it } from "bun:test";
import { act, render, renderHook, waitFor } from "@testing-library/react";
import { Observable } from "@glowhop/observables";
import { createElement, useLayoutEffect, useRef } from "react";
import useChange from "../useChange";

describe("useChange", () => {
	it("invokes the accessor immediately and on each change", async () => {
		const observable = new Observable(0);
		const calls: number[] = [];

		renderHook(() => useChange(observable, (value) => calls.push(value), []));

		await waitFor(() => {
			expect(calls).toEqual([0]);
		});

		act(() => {
			observable.set(1);
		});

		await waitFor(() => {
			expect(calls).toEqual([0, 1]);
		});
	});

	it("re-subscribes when dependencies change", async () => {
		const observable = new Observable(1);
		const records: Array<{ dep: number; value: number }> = [];

		const { rerender } = renderHook(
			({ dep }) =>
				useChange(
					observable,
					(value) => {
						records.push({ dep, value });
					},
					[dep],
				),
			{ initialProps: { dep: 1 } },
		);

		await waitFor(() => {
			expect(records).toEqual([{ dep: 1, value: 1 }]);
		});

		rerender({ dep: 2 });

		await waitFor(() => {
			expect(records[records.length - 1]).toEqual({ dep: 2, value: 1 });
		});

		act(() => {
			observable.set(3);
		});

		await waitFor(() => {
			expect(records[records.length - 1]).toEqual({ dep: 2, value: 3 });
		});
	});

	it("writes to the DOM before the browser paints", () => {
		const title = new Observable("first");
		const beforePaint: Array<string | null> = [];

		const Title = ({ source, dep }: { source: Observable<string>; dep: number }) => {
			const ref = useRef<HTMLHeadingElement>(null);
			useChange(
				source,
				(value) => {
					if (ref.current) ref.current.textContent = `${value} ${dep}`;
				},
				[dep],
			);
			// Layout effects run before the paint, in order: this one sees what will be painted.
			useLayoutEffect(() => {
				beforePaint.push(ref.current?.textContent ?? null);
			});
			return createElement("h1", { ref });
		};

		const { rerender } = render(createElement(Title, { source: title, dep: 1 }));
		rerender(createElement(Title, { source: title, dep: 2 }));
		rerender(createElement(Title, { source: new Observable("second"), dep: 2 }));

		expect(beforePaint).toEqual(["first 1", "first 2", "second 2"]);
	});
});

# @glowhop/react-observables

Lightweight React adapters for the `Observable` primitives provided by `@glowhop/observables`. Wire your reactive pipelines into React without duplicating business logic.

## Features

- Concise hooks to project `Observable`, `ObservableList`, and `ObservableMap` data into components.
- Memoizable selection through an `accessor` and an explicit dependency list.
- Optional scheduling of updates, through `startTransition`, a debounce, or any function of yours.
- Complete TypeScript typings with ESM and CommonJS builds under `dist/`.
- Zero extra runtime: hooks operate on the `@glowhop/observables` instances you already own.

## Installation

React 19 is a peer dependency. `@glowhop/observables` is installed along with this package; also add it to your own dependencies if you import it directly.

```bash
npm install @glowhop/react-observables
# or
yarn add @glowhop/react-observables
# or
pnpm add @glowhop/react-observables
# or
bun add @glowhop/react-observables
```

## Getting started

```tsx
import { Observable } from "@glowhop/observables";
import { useValue } from "@glowhop/react-observables";

const counter = new Observable(0);

export function CounterButton() {
	const clicks = useValue(counter);

	return (
		<button onClick={() => counter.set((prev) => prev + 1)}>
			Clicks: {clicks}
		</button>
	);
}
```

Hooks never create or manage observable instances; declare them in services, stores, or contexts and keep the reference stable (memoized, context value, singleton, etc.). React will resubscribe automatically.

## Available hooks

### `useValue(observable, accessor?, deps?, schedule?)`

- Returns the current snapshot exposed by the `Observable` and updates synchronously on new emissions, unless `schedule` is provided.
- `accessor` lets you derive a slice of the data (selector).
- `deps` controls when the accessor is recomputed if it captures other React values.

```tsx
const identity = useValue(user$); // entire object
const displayName = useValue(
	user$,
	(user) => `${user.firstName} ${user.lastName}`,
	[], // optional deps if the accessor references other values
);
```

#### Scheduling updates

`schedule` receives a function that applies the update, and decides when to call it.

```tsx
// Let React prioritize urgent interactions over this re-render.
const [isPending, startTransition] = useTransition();
const preview = useValue(results$, (results) => results.slice(0, 5), [], startTransition);

// Update at most once the emissions settle.
const debounced = useMemo(() => debounce((update: () => void) => update(), 200), []);
const total = useValue(cart$, computeTotal, [], debounced);
```

- The accessor runs when the update is applied, on the latest value. A debounce therefore skips the intermediate computations, whereas `startTransition` only makes the re-render non-urgent: the accessor still runs immediately.
- Only emissions are scheduled. Changing `observable` or `deps` returns the new value right away.
- Do not share a debounce between several `useValue` calls, as they would cancel each other's updates.
- `schedule` is read when the hook subscribes. If it depends on other React values, add them to `deps`.

#### Migrating from `useLazy`

`useLazy` was removed in 2.0. Pass `startTransition` from `react` instead:

```diff
- useLazy(results$, accessor, deps);
+ useValue(results$, accessor, deps, startTransition);
```

#### Upgrading `@glowhop/observables`

Version 2.0 of this package requires `@glowhop/observables` 2. If you also depend on it directly, upgrade it at the same time, otherwise TypeScript rejects your observables. On collections, `map` and `mapAsync` became `iter` and `iterAsync`, and `clear()` was removed: use `set([])`.

### `useChange(observable, accessor, deps)`

- Executes `accessor` immediately and on every emission.
- The first call happens in a layout effect, before the browser paints: DOM writes do not flash, but keep `accessor` fast. Anything it needs must be ready by then, so initialize it in a `useLayoutEffect` declared before `useChange` rather than in a `useEffect`.
- Perfect for mirroring observable state into refs, services, or other non-React integrations.

```tsx
const titleRef = useRef<HTMLTitleElement | null>(null);

useChange(
	documentTitle$,
	(value) => {
		const node = titleRef.current;
		if (node) {
			node.textContent = value;
		}
	},
	[titleRef],
);
```

### `useEntry(observableList, index, accessor?, deps?)` / `useEntry(observableMap, key, accessor?, deps?)`

- Projects a single entry from an `ObservableList` (by index) or an `ObservableMap` (by key).
- Optional `accessor` lets you derive a value from the entry, even when it is `undefined`.
- Automatically resubscribes when `index`/`key` changes.
- This is the way to follow an entry: `setEntry`, `addEntry` and `removeEntry` mutate the collection in place, so `useValue(list)` receives the same reference and does not re-render. An accessor deriving a new value (`(items) => items.length`) or `list.set([...])` does trigger a re-render.

```tsx
const secondTodo = useEntry(todos$, 1);
const theme = useEntry(settings$, "theme", (entry) => entry ?? "light");
```

## Architecture tips

- Stabilize observables with `useMemo`, contexts, or singletons to avoid needless resubscriptions.
- Compose observables in your domain layer, then expose only the streams components require.
- Lean on TypeScript generics provided by the package for end-to-end type safety.
- If the accessor of a hook that returns a value throws, the error is raised while rendering, not by the code calling `set()`. Add an error boundary if that can happen, otherwise React unmounts the tree.

## Development scripts

```bash
bun install       # install dependencies
bun test          # run the test suite
bun run build     # emit ESM/CJS bundles and .d.ts types
```

Releases are automated through `semantic-release` (see `package.json`'s `bun run release` script).

## License

Distributed under the ISC license.

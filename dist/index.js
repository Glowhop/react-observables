// src/useChange.ts
import { useLayoutEffect } from "react";
function useChange(observable, accessor, deps) {
  const onEffect = (value) => {
    accessor(value);
  };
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

// src/useEntry.ts
import { useMemo, useSyncExternalStore } from "react";

// src/projection.ts
function createProjection(read, subscribe, accessor) {
  let cache;
  return {
    getSnapshot: () => {
      const source = read();
      if (!cache || !Object.is(cache.source, source)) {
        cache = {
          source,
          value: accessor ? accessor(source) : source
        };
      }
      return cache.value;
    },
    subscribe: (onChange) => {
      const unsubscribe = subscribe(() => {
        cache = void 0;
        onChange();
      });
      cache = void 0;
      return unsubscribe;
    }
  };
}

// src/useEntry.ts
var OBSERVABLE_MAP_TAG = "[object ObservableMap]";
function isObservableMap(observable) {
  return Object.prototype.toString.call(observable) === OBSERVABLE_MAP_TAG;
}
var useEntry = (observable, index, accessor, deps) => {
  const projection = useMemo(() => {
    if (isObservableMap(observable)) {
      const key = index;
      return createProjection(
        () => observable.getEntry(key),
        (listener) => observable.subscribeEntry(key, listener),
        accessor
      );
    }
    const idx = index;
    return createProjection(
      () => observable.getEntry(idx),
      (listener) => observable.subscribeEntry(idx, listener),
      accessor
    );
  }, [observable, index, ...deps ?? []]);
  return useSyncExternalStore(
    projection.subscribe,
    projection.getSnapshot,
    projection.getSnapshot
  );
};
var useEntry_default = useEntry;

// src/useValue.ts
import { useMemo as useMemo3, useSyncExternalStore as useSyncExternalStore2 } from "react";

// src/useScheduled.ts
import { startTransition, useEffect, useMemo as useMemo2, useState } from "react";
function readResult(projection) {
  try {
    return { value: projection.getSnapshot() };
  } catch (error) {
    return { error };
  }
}
function isSameResult(a, b) {
  return "value" in a && "value" in b && Object.is(a.value, b.value);
}
function useScheduled(projection, schedule) {
  const initial = useMemo2(
    () => ({ value: schedule ? projection.getSnapshot() : void 0 }),
    [projection]
  );
  const [state, setState] = useState({ projection, result: initial });
  useEffect(() => {
    if (!schedule) return;
    let active = true;
    const update = () => {
      if (!active) return;
      const result2 = readResult(projection);
      setState((prev) => {
        const current = prev.projection === projection ? prev.result : initial;
        return isSameResult(current, result2) ? prev : { projection, result: result2 };
      });
    };
    const unsubscribe = projection.subscribe(() => schedule(update));
    startTransition(update);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [projection, initial]);
  const result = state.projection === projection ? state.result : initial;
  if ("error" in result) throw result.error;
  return result.value;
}

// src/useValue.ts
var subscribeToNothing = () => () => {
};
var readNothing = () => void 0;
var useValue = (observable, accessor, deps, schedule) => {
  const isScheduled = schedule !== void 0;
  const projection = useMemo3(
    () => createProjection(
      () => observable.get(),
      (listener) => observable.subscribe(listener),
      accessor
    ),
    [observable, isScheduled, ...deps ?? []]
  );
  const getSnapshot = isScheduled ? readNothing : projection.getSnapshot;
  const live = useSyncExternalStore2(
    isScheduled ? subscribeToNothing : projection.subscribe,
    getSnapshot,
    getSnapshot
  );
  const scheduled = useScheduled(projection, schedule);
  return isScheduled ? scheduled : live;
};
var useValue_default = useValue;
export {
  useChange,
  useEntry_default as useEntry,
  useValue_default as useValue
};
//# sourceMappingURL=index.js.map
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var src_exports = {};
__export(src_exports, {
  useChange: () => useChange,
  useEntry: () => useEntry_default,
  useValue: () => useValue_default
});
module.exports = __toCommonJS(src_exports);

// src/useChange.ts
var import_react = require("react");
function useChange(observable, accessor, deps) {
  const onEffect = (value) => {
    accessor(value);
  };
  (0, import_react.useLayoutEffect)(() => {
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
var import_react2 = require("react");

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
  const projection = (0, import_react2.useMemo)(() => {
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
  return (0, import_react2.useSyncExternalStore)(
    projection.subscribe,
    projection.getSnapshot,
    projection.getSnapshot
  );
};
var useEntry_default = useEntry;

// src/useValue.ts
var import_react4 = require("react");

// src/useScheduled.ts
var import_react3 = require("react");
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
  const initial = (0, import_react3.useMemo)(
    () => ({ value: schedule ? projection.getSnapshot() : void 0 }),
    [projection]
  );
  const [state, setState] = (0, import_react3.useState)({ projection, result: initial });
  (0, import_react3.useEffect)(() => {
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
    (0, import_react3.startTransition)(update);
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
  const projection = (0, import_react4.useMemo)(
    () => createProjection(
      () => observable.get(),
      (listener) => observable.subscribe(listener),
      accessor
    ),
    [observable, isScheduled, ...deps ?? []]
  );
  const getSnapshot = isScheduled ? readNothing : projection.getSnapshot;
  const live = (0, import_react4.useSyncExternalStore)(
    isScheduled ? subscribeToNothing : projection.subscribe,
    getSnapshot,
    getSnapshot
  );
  const scheduled = useScheduled(projection, schedule);
  return isScheduled ? scheduled : live;
};
var useValue_default = useValue;
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  useChange,
  useEntry,
  useValue
});
//# sourceMappingURL=index.cjs.map
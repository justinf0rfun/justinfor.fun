import { registerHooks } from "node:module";

const animationStub = Symbol("article animation stub");
const scopes = new WeakMap();

export function animate(...args) {
  return globalThis[animationStub](...args);
}

export async function importWithMotionStub(controller) {
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "motion" && context.parentURL === controller.href) {
        return { url: import.meta.url, shortCircuit: true };
      }
      return nextResolve(specifier, context);
    },
  });
  try {
    return await import(controller.href);
  } finally {
    hook.deregister();
  }
}

export function mockBrowserGlobals(t, bindings, stubAnimate) {
  let original = scopes.get(t);
  if (!original) {
    original = new Map();
    scopes.set(t, original);
    t.after(() => {
      for (const [key, descriptor] of original) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else Reflect.deleteProperty(globalThis, key);
      }
    });
  }

  const overrides = stubAnimate ? { ...bindings, [animationStub]: stubAnimate } : bindings;
  for (const key of Reflect.ownKeys(overrides)) {
    if (!original.has(key)) original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value: overrides[key], configurable: true, writable: true });
  }
}

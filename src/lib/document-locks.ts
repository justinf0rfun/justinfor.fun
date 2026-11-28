type Release = () => void;
type Lock = { owners: number; restore: Release };

const scrollLocks = new WeakMap<HTMLElement, Lock>();
const inertLocks = new WeakMap<HTMLElement, Lock>();

function acquire(target: HTMLElement, locks: WeakMap<HTMLElement, Lock>, apply: () => Release): Release {
  const lock = locks.get(target) ?? { owners: 0, restore: apply() };
  locks.set(target, lock);
  lock.owners++;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--lock.owners > 0) return;
    locks.delete(target);
    lock.restore();
  };
}

export function lockDocumentScroll(): Release {
  const root = document.documentElement;
  return acquire(root, scrollLocks, () => {
    const { style } = root;
    const previous = ["overflow-x", "overflow-y"].map((property) => [
      property, style.getPropertyValue(property), style.getPropertyPriority(property),
    ] as const);
    style.overflow = "hidden";
    return () => {
      for (const [property, value, priority] of previous) style.setProperty(property, value, priority);
    };
  });
}

export function lockInert(target: HTMLElement | null): Release {
  if (!target) return () => {};
  return acquire(target, inertLocks, () => {
    const previous = target.inert;
    target.inert = true;
    return () => { target.inert = previous; };
  });
}

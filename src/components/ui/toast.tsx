import { useEffect, useState } from "react";
import { Icon } from "./Icon";

type T = { id: number; msg: string };
let items: T[] = [];
const subs = new Set<() => void>();
let n = 0;

export function toast(msg: string) {
  const id = ++n;
  items = [...items, { id, msg }];
  subs.forEach((s) => s());
  window.setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    subs.forEach((s) => s());
  }, 2600);
}

export function ToastHost() {
  const [list, setList] = useState<T[]>(items);
  useEffect(() => {
    const s = () => setList(items);
    subs.add(s);
    return () => {
      subs.delete(s);
    };
  }, []);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.8rem+env(safe-area-inset-bottom))] z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-6"
    >
      {list.map((t) => (
        <div
          key={t.id}
          className="animate-pop pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-full bg-[#641919] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_14px_30px_-8px_rgba(100,25,25,0.55)]"
        >
          <span className="grid size-5 place-items-center rounded-full bg-[#F5B82E] text-[#241A16]">
            <Icon name="check" size={12} stroke={3} />
          </span>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

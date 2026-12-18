import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type MouseEvent,
} from "react";
import type { OrderSummary } from "@naptime/shared";

export type Drop = {
  stage: string;
  anchorId?: string;
  placement: "before" | "after";
};
type Point = { x: number; y: number };
type Pointer = Point & {
  id: number;
  order: OrderSummary;
  active: boolean;
  start: Point;
};

function target(pointer: Pointer, scroll = false): Drop | undefined {
  const { x, y, order } = pointer;
  const lane = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-lane]");
  if (!lane) return;
  const speed = (p: number, start: number, end: number) =>
    p < start + 34 ? -8 : p > end - 34 ? 8 : 0;
  const list = lane.querySelector<HTMLElement>(".lane-cards")!;
  if (scroll) {
    const box = list.getBoundingClientRect();
    const top =
      document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const delta = speed(
      y,
      Math.max(top, box.top),
      Math.min(innerHeight, box.bottom),
    );
    if (
      (delta < 0 && box.top < top) ||
      (delta > 0 && box.bottom > innerHeight)
    ) {
      window.scrollBy(0, delta);
    } else {
      list.scrollTop += delta;
    }
  }
  const stage = lane.dataset.lane!;
  let last: string | undefined;
  for (const card of list.querySelectorAll<HTMLElement>("[data-card]")) {
    const id = card.dataset.card!;
    if (id === order.id) continue;
    const rect = card.getBoundingClientRect();
    if (y < rect.top + rect.height / 2)
      return { stage, anchorId: id, placement: "before" };
    last = id;
  }
  return { stage, anchorId: last, placement: "after" };
}

export function useBoardDrag(
  drop: (order: OrderSummary, destination: Drop) => void,
) {
  const pointer = useRef<Pointer | null>(null);
  const skipClick = useRef(false);
  const [dragging, setDragging] = useState<OrderSummary | null>(null);
  const [over, setOver] = useState<Drop>();
  const ghost = useRef<HTMLDivElement>(null);

  function cancel() {
    pointer.current = null;
    setDragging(null);
    setOver(undefined);
  }

  useEffect(() => {
    if (!dragging) return;
    let frame: number;
    function tick() {
      const p = pointer.current;
      if (!p?.active) return;
      if (ghost.current)
        ghost.current.style.transform = `translate3d(${p.x + 12}px, ${p.y + 8}px, 0) rotate(2deg)`;
      const next = target(p, true);
      setOver((old) =>
        old?.stage === next?.stage &&
        old?.anchorId === next?.anchorId &&
        old?.placement === next?.placement
          ? old
          : next,
      );
      frame = requestAnimationFrame(tick);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") cancel();
    }
    tick();
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", cancel);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", cancel);
    };
  }, [dragging]);

  function handlers(order: OrderSummary, disabled: boolean) {
    return {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (!e.isPrimary || e.button !== 0) return;
        skipClick.current = false;
        if (disabled) return;
        // A touch drag starts on the grip so the rest of the card can scroll.
        const el = e.target as Element;
        if (e.pointerType !== "mouse" && !el.closest(".board-grip")) return;
        el.setPointerCapture(e.pointerId);
        const start = { x: e.clientX, y: e.clientY };
        pointer.current = {
          ...start,
          start,
          order,
          id: e.pointerId,
          active: false,
        };
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const p = pointer.current;
        if (!p || p.id !== e.pointerId) return;
        p.x = e.clientX;
        p.y = e.clientY;
        if (!p.active && Math.hypot(p.x - p.start.x, p.y - p.start.y) > 5) {
          p.active = true;
          skipClick.current = true;
          setDragging(order);
        }
      },
      onPointerUp(e: PointerEvent<HTMLElement>) {
        const p = pointer.current;
        if (p?.id !== e.pointerId) return;
        const dest = p.active && target({ ...p, x: e.clientX, y: e.clientY });
        cancel();
        if (dest) drop(order, dest);
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onClickCapture(e: MouseEvent) {
        if (skipClick.current && e.detail) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
    };
  }
  return { handlers, over, dragging, ghost };
}

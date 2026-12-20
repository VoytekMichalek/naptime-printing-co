import { useRef, type TouchEvent } from "react";
import { queryClient } from "../lib/api";

type Start = {
  id: number;
  x: number;
  y: number;
  distance: number;
  path: string;
};

function blocked(screen: HTMLElement) {
  return (
    screen.inert ||
    queryClient.isMutating() > 0 ||
    screen.querySelector(".order-entry, [data-swipe-blocked=true]") ||
    document.querySelector('[role="dialog"], [role="menu"]') ||
    (window.visualViewport && window.visualViewport.scale > 1) ||
    document.activeElement?.matches(
      "input, textarea, select, [contenteditable=true]",
    )
  );
}

export function useSwipeBack(enabled: boolean, back: () => void) {
  const start = useRef<Start | null>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  function cancel() {
    start.current = null;
    indicator.current?.removeAttribute("data-swipe");
  }
  function begin(event: TouchEvent<HTMLElement>) {
    cancel();
    const touch = event.touches[0];
    if (
      !enabled ||
      !touch ||
      event.touches.length !== 1 ||
      window.matchMedia("(min-width: 64rem)").matches ||
      touch.clientX > Math.min(160, window.innerWidth * 0.4) ||
      blocked(event.currentTarget)
    )
      return;
    // Chrome can target a nearby button even when a finger starts in the margin.
    const target = document.elementFromPoint(touch.clientX, touch.clientY);
    if (
      !target ||
      !event.currentTarget.contains(target) ||
      target.closest(
        "button, a, input, textarea, select, label, [contenteditable], .overflow-x-auto",
      )
    )
      return;
    start.current = {
      id: touch.identifier,
      x: touch.clientX,
      y: touch.clientY,
      distance: Math.min(110, window.innerWidth * 0.24),
      path: location.pathname,
    };
  }
  function progress(touch: React.Touch | undefined) {
    const origin = start.current;
    if (!origin || !touch || touch.identifier !== origin.id) {
      cancel();
      return false;
    }
    const dx = touch.clientX - origin.x;
    const dy = Math.abs(touch.clientY - origin.y);
    if (dx < -10 || (dy > 12 && dy * 2 > dx)) {
      cancel();
      return false;
    }
    const ready = dx >= origin.distance;
    if (indicator.current) {
      if (dx < 16) indicator.current.removeAttribute("data-swipe");
      else indicator.current.dataset.swipe = ready ? "ready" : "moving";
    }
    return ready;
  }
  function move(event: TouchEvent<HTMLElement>) {
    if (start.current)
      progress(event.touches.length === 1 ? event.touches[0] : undefined);
  }
  function finish(event: TouchEvent<HTMLElement>) {
    const go =
      enabled &&
      !event.touches.length &&
      start.current?.path === location.pathname &&
      progress(event.changedTouches[0]) &&
      !blocked(event.currentTarget);
    cancel();
    if (go) back();
  }
  return {
    indicator,
    events: {
      onTouchStart: begin,
      onTouchMove: move,
      onTouchEnd: finish,
      onTouchCancel: cancel,
    },
  };
}

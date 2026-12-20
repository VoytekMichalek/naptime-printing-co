import { dateLabel } from "../../lib/dates";
import { useState, useRef, type AriaAttributes } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { today } from "../../lib/api";
import { Button } from "./button";

type Props = AriaAttributes & {
  id?: string;
  value?: string | null;
  onPick: (date: string) => void;
  required?: boolean;
};
const asDate = (s: string) => new Date(s + "T00:00:00Z");
const iso = (d: Date) => d.toISOString().slice(0, 10);
const format = (s: string, monthOnly = false) =>
  asDate(s).toLocaleDateString("en-AU", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: monthOnly ? undefined : "numeric",
  });
const weeks = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
export function Calendar({ value, onPick, required, ...props }: Props) {
  const now = today();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(value || now);
  const focus = useRef<HTMLButtonElement>(null);
  const date = asDate(cursor);
  const year = date.getUTCFullYear(),
    month = date.getUTCMonth();
  const offset = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  function shift(n: number) {
    const last = new Date(Date.UTC(year, month + n + 1, 0)).getUTCDate();
    return iso(
      new Date(Date.UTC(year, month + n, Math.min(last, date.getUTCDate()))),
    );
  }
  function pick(s: string) {
    onPick(s);
    setOpen(false);
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setCursor(value || now);
        setOpen(next);
      }}
    >
      <Dialog.Trigger type="button" {...props} className="control picker">
        <span className={value ? "" : "text-[#82798f]"}>
          {value ? dateLabel(value) : "Choose date"}
        </span>
        <CalendarDays
          size={18}
          aria-hidden
          className="shrink-0 text-[#7957b5]"
        />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="studio-overlay fixed inset-0 z-[80] bg-[#302341]/30 backdrop-blur-[3px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="calendar"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            focus.current?.focus();
          }}
        >
          <div className="flex items-center justify-between gap-2 pl-2">
            <Dialog.Title className="display text-xl" aria-live="polite">
              {format(cursor, true)}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label="Close calendar"
                className="size-11 px-0"
              >
                <X size={19} />
              </Button>
            </Dialog.Close>
          </div>
          <div className="my-2 flex items-center justify-between rounded-2xl bg-[#f4eefc]">
            <Button
              type="button"
              variant="ghost"
              aria-label="Previous month"
              onClick={() => setCursor(shift(-1))}
            >
              <ChevronLeft size={19} />
            </Button>
            <button
              type="button"
              className="min-h-11 px-3 text-sm font-bold text-[#6848a4]"
              onClick={() => pick(now)}
            >
              Today
            </button>
            <Button
              type="button"
              variant="ghost"
              aria-label="Next month"
              onClick={() => setCursor(shift(1))}
            >
              <ChevronRight size={19} />
            </Button>
          </div>
          <div className="grid grid-cols-7 text-center text-sm">
            {weeks.map((d) => (
              <span className="py-2 text-xs font-bold text-[#887d99]" key={d}>
                {d}
              </span>
            ))}
            {Array.from({ length: days }, (_, i) => {
              const key = iso(new Date(Date.UTC(year, month, i + 1)));
              return (
                <button
                  type="button"
                  key={key}
                  aria-label={format(key)}
                  className="day"
                  style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                  aria-current={key === now ? "date" : undefined}
                  aria-pressed={key === value}
                  tabIndex={key === cursor ? 0 : -1}
                  ref={key === cursor ? focus : null}
                  onClick={() => pick(key)}
                  onKeyDown={(e) => {
                    const delta: Record<string, number> = {
                      ArrowLeft: -1,
                      ArrowRight: 1,
                      ArrowUp: -7,
                      ArrowDown: 7,
                    };
                    const move = delta[e.key];
                    if (!move && !["PageUp", "PageDown"].includes(e.key))
                      return;
                    e.preventDefault();
                    setCursor(
                      move
                        ? iso(new Date(Date.UTC(year, month, i + 1 + move)))
                        : shift(e.key === "PageUp" ? -1 : 1),
                    );
                    requestAnimationFrame(() => focus.current?.focus());
                  }}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex justify-between border-t border-[#e9e3f1] pt-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            {!required && (
              <Button type="button" variant="outline" onClick={() => pick("")}>
                Clear date
              </Button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

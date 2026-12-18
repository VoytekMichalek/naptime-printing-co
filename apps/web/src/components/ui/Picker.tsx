import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, Search } from "lucide-react";
import { useState, type AriaAttributes } from "react";
import { Modal, Input } from "./primitives";

type Choice = string | readonly [string, string];
type Props = AriaAttributes & {
  id?: string;
  value: string;
  onPick: (value: string) => void;
  choices: readonly Choice[];
  placeholder?: string;
  className?: string;
  searchable?: boolean;
  disabled?: boolean;
};

export function Picker({
  value,
  choices,
  placeholder = "Choose…",
  onPick,
  className = "",
  searchable,
  ...props
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const list = choices.map((choice) =>
    typeof choice === "string" ? [choice, choice] : choice,
  );
  const label = list.find(([key]) => key === value)?.[1];
  const trigger = (
    <button type="button" className={"control picker " + className} {...props}>
      <span className={"min-w-0 truncate " + (!label ? "text-[#83798f]" : "")}>
        {label || placeholder}
      </span>
      <ChevronDown aria-hidden size={17} className="shrink-0 text-[#766297]" />
    </button>
  );
  if (searchable && list.length > 6) {
    const matches = list.filter(([, label]) =>
      label.toLowerCase().includes(search.toLowerCase().trim()),
    );
    return (
      <>
        <button
          type="button"
          {...trigger.props}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            setSearch("");
            setOpen(true);
          }}
        />
        <Modal
          title="Choose customer"
          description="Search by name or contact details."
          open={open}
          onOpenChange={setOpen}
        >
          <div className="relative">
            <Search
              className="absolute left-3 top-3.5 text-[#7c7090]"
              size={17}
            />
            <Input
              className="pl-10!"
              aria-label="Find a customer"
              type="search"
              placeholder="Find a customer"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (matches.length === 1) {
                    onPick(matches[0]![0]);
                    setOpen(false);
                  }
                }
              }}
            />
          </div>
          <div className="mt-3 max-h-[47dvh] overflow-auto">
            {matches.map(([id, name]) => (
              <button
                key={id}
                type="button"
                className="picker-option w-full"
                aria-pressed={id === value}
                onClick={() => {
                  onPick(id);
                  setOpen(false);
                }}
              >
                {name}
                {id === value && <Check size={17} />}
              </button>
            ))}
            {!matches.length && (
              <p className="p-3 text-sm">No matching customers.</p>
            )}
          </div>
        </Modal>
      </>
    );
  }
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          sideOffset={6}
          collisionPadding={10}
          align="start"
          className="picker-menu"
        >
          <Menu.RadioGroup value={value} onValueChange={onPick}>
            {list.map(([key, label]) => (
              <Menu.RadioItem
                key={key}
                textValue={label}
                className="picker-option"
                value={key}
              >
                {label}
                <Menu.ItemIndicator>
                  <Check size={17} strokeWidth={2.5} />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

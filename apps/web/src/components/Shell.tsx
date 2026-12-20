import { useState, useLayoutEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import {
  ShoppingBag,
  PackageCheck,
  Package,
  Wallet,
  ChartNoAxesCombined,
  Users,
  BookOpen,
  Settings,
  KeyRound,
  Menu,
  X,
  LogOut,
  ChevronsUpDown,
  UserRoundCog,
  type LucideIcon,
} from "lucide-react";
import type { Person } from "@naptime/shared";
import { Button } from "./ui/button";
import { Attribution } from "./ui/primitives";
import { authClient } from "../lib/auth";
import { queryClient } from "../lib/api";
import { Brand } from "./Brand";
import { InstallApp } from "./InstallApp";

function AccountMenu({ user, close }: { user: Person; close: () => void }) {
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
  const item =
    "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm outline-none data-highlighted:bg-[#f6f2ff]";
  return (
    <Dropdown.Root>
      <Dropdown.Trigger
        aria-label="Account menu"
        className="flex w-full items-center gap-2.5 rounded-xl px-1.5 py-2 text-left hover:bg-[#f6f4fa]"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#ffdfd4] text-sm font-semibold text-[#884837]">
          {initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">
            {user.name}
          </span>
          <span className="block text-xs text-[#716a7c]">
            {user.role === "admin" ? "Administrator" : "Member"}
          </span>
        </span>
        <ChevronsUpDown size={16} />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          side="top"
          align="start"
          sideOffset={6}
          className="z-50 w-60 rounded-xl border border-[#e9e6ee] bg-white p-1.5 shadow-lg"
        >
          <Dropdown.Label className="truncate border-b border-[#e9e6ee] p-3 text-xs text-stone-500">
            {user.email}
          </Dropdown.Label>
          <Dropdown.Item asChild className={item}>
            <Link to="/account" onClick={close}>
              <KeyRound size={16} /> My account & passkeys
            </Link>
          </Dropdown.Item>
          <Dropdown.Item
            className={item}
            onSelect={async () => {
              await authClient.signOut();
              queryClient.clear();
              location.replace("/admin/");
            }}
          >
            <LogOut size={16} />
            Sign out
          </Dropdown.Item>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
export function Shell({ user }: { user: Person }) {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    setOpen(false);
  }, [pathname]);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  useLayoutEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const resize = () => {
      if (window.innerWidth >= 1024) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  const nav = (path: string, label: string, Icon: LucideIcon) => (
    <NavLink
      to={"/" + path}
      onClick={close}
      className={({ isActive }) =>
        "flex items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] font-medium transition-colors " +
        (isActive
          ? "bg-[#eee9fb] text-[#6349a7] font-semibold!"
          : "text-[#655f71] hover:bg-[#f7f5fa]")
      }
    >
      <Icon size={19} strokeWidth={1.85} />
      {label}
    </NavLink>
  );
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[212px_minmax(0,1fr)] 2xl:grid-cols-[238px_minmax(0,1fr)]">
      <header className="sticky top-0 z-30 flex h-17 items-center justify-between border-b border-[#ebe7ef] bg-white px-4 lg:hidden">
        <Link to="/orders" onClick={close}>
          <Brand />
        </Link>
        <Button
          variant="ghost"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label="Toggle menu"
        >
          {open ? <X size={21} /> : <Menu size={21} />}
        </Button>
      </header>
      <aside
        className={`studio-sidebar ${open ? "flex" : "hidden"} fixed inset-x-0 top-17 bottom-0 z-20 flex-col overflow-y-auto border-r border-[#ebe7ef] bg-white p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh 2xl:p-5`}
      >
        <Link to="/orders" className="mb-11 hidden self-center pt-3 lg:block">
          <Brand />
        </Link>
        <nav className="space-y-1" aria-label="Studio">
          {nav("orders", "Orders", ShoppingBag)}
          {nav("completed", "Completed", PackageCheck)}
          {nav("customers", "Customers", Users)}
          {nav("products", "Products", Package)}
          {nav("finances", "Finances", Wallet)}
          {nav("reports", "Reports", ChartNoAxesCombined)}

          <h2 className="mt-8 mb-2 px-3.5 text-[11px] font-bold uppercase tracking-[.13em] text-[#898291]">
            Settings
          </h2>
          {user.role === "admin" && nav("users", "Users", UserRoundCog)}
          {nav("system", "System", Settings)}
          {nav("guides", "Documentation", BookOpen)}
          <InstallApp />
        </nav>
        <div className="mt-auto pt-12">
          <div className="mb-3 border-t border-[#ebe7ef] pt-3">
            <AccountMenu user={user} close={close} />
          </div>
          <Attribution />
        </div>
      </aside>
      <main
        inert={open}
        className="min-w-0 p-4 pt-6 md:p-8 lg:px-7 xl:px-10 xl:py-10 2xl:p-12"
      >
        <div className="studio-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function Brand() {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-[#423856]"
      aria-label="Naptime Printing Co"
    >
      <img src="/admin/branding/moon.svg" width={48} height={48} alt="" />
      <span className="leading-none">
        <span className="display block text-[29px] leading-none tracking-tight">
          naptime
        </span>
        <span className="mt-1 block pl-1 text-[9px] font-bold uppercase tracking-[.255em]">
          Printing Co
        </span>
      </span>
    </span>
  );
}

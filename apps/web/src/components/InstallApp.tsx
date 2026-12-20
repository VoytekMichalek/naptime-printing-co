import { useEffect, useRef, useState } from "react";
import { Smartphone } from "lucide-react";
import { Modal } from "./ui/primitives";

type InstallPrompt = Event & {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallApp() {
  const prompt = useRef<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(
    () => window.matchMedia("(display-mode: standalone)").matches,
  );
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if (installed) return;
    function remember(event: Event) {
      if (!window.matchMedia("(width < 64rem)").matches) return;
      event.preventDefault();
      prompt.current = event as InstallPrompt;
    }
    function complete() {
      setInstalled(true);
    }
    window.addEventListener("beforeinstallprompt", remember);
    window.addEventListener("appinstalled", complete);
    return () => {
      window.removeEventListener("beforeinstallprompt", remember);
      window.removeEventListener("appinstalled", complete);
    };
  }, [installed]);

  async function install() {
    const request = prompt.current;
    if (!request) return setHelp(true);
    prompt.current = null;
    try {
      const choice = await request.prompt();
      if (choice.outcome === "accepted") setInstalled(true);
    } catch {
      setHelp(true);
    }
  }

  if (installed) return null;
  return (
    <>
      <button
        className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] font-medium text-[#655f71] hover:bg-[#f7f5fa] lg:hidden"
        onClick={install}
      >
        <Smartphone size={19} /> Add to Home Screen
      </button>
      <Modal
        title="Add to Home Screen"
        description="Open Naptime straight from your home screen. You’ll need an internet connection."
        open={help}
        onOpenChange={setHelp}
      >
        <div className="space-y-4 text-sm leading-6">
          <div>
            <h3 className="font-semibold">iPhone or iPad</h3>
            In Safari, tap Share, then Add to Home Screen. Turn on Open as Web
            App if shown and tap Add.
          </div>
          <div>
            <h3 className="font-semibold">Android</h3>
            In Chrome, tap the three dots, then Install and create shortcut or
            Add to Home screen. Choose Install.
          </div>
        </div>
      </Modal>
    </>
  );
}

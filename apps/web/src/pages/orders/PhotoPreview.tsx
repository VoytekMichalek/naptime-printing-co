import { useEffect, useState } from "react";
import { ZoomIn } from "lucide-react";
import { Modal } from "../../components/ui/primitives";
export function Preview({ file, compact }: { file: File; compact: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  if (!src) return null;
  if (!compact)
    return (
      <img
        src={src}
        alt={file.name}
        className="h-[min(24dvh,220px)] w-full rounded-xl bg-[#f6f3fc] object-contain"
      />
    );
  return (
    <>
      <button
        type="button"
        aria-label={"Preview " + file.name}
        className="relative row-span-2 w-full self-center overflow-hidden rounded-xl bg-[#f6f3fc]"
        onClick={() => setExpanded(true)}
      >
        <img
          src={src}
          alt={file.name}
          className="aspect-square size-full object-contain"
        />
        <span className="absolute bottom-0 right-0 rounded-tl-lg bg-[#392a54]/80 p-1 text-white">
          <ZoomIn size={15} />
        </span>
      </button>
      <Modal
        title="Photo preview"
        description={file.name}
        open={expanded}
        onOpenChange={setExpanded}
      >
        <img
          src={src}
          alt={file.name}
          className="max-h-[66dvh] w-full rounded-xl object-contain"
        />
      </Modal>
    </>
  );
}

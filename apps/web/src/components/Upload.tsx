import { CloudUpload } from "lucide-react";
import { useState } from "react";
import { queryClient } from "../lib/api";
import { Button } from "./ui/button";
import { ErrorState } from "./ui/primitives";
export function Upload({
  url,
  accept,
  label = "Choose file",
  done,
}: {
  url: string;
  accept: string;
  label?: string;
  done?: () => void;
}) {
  const [file, setFile] = useState<File | null>(null),
    [progress, setProgress] = useState<number | null>(null),
    [error, setError] = useState("");
  function upload() {
    if (!file) return;
    setProgress(0);
    setError("");
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin" + url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable)
        setProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => {
      setError("Upload was interrupted. Check your connection and retry.");
      setProgress(null);
    };
    xhr.onload = () => {
      setProgress(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        setFile(null);
        void queryClient.invalidateQueries();
        done?.();
      } else {
        let message = "Upload failed. Please retry.";
        try {
          message = JSON.parse(xhr.responseText).error ?? message;
        } catch {}
        setError(message);
      }
    };
    const body = new FormData();
    body.append("file", file);
    xhr.send(body);
  }
  return (
    <div className="space-y-3 rounded-xl border border-dashed border-[#d8c9dc] bg-[#fcf9fd] p-4">
      <label className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl text-center text-sm font-semibold text-[#6c4ca6] focus-within:ring-2 focus-within:ring-violet-400">
        <CloudUpload size={26} />
        {label}
        <input
          aria-label={label}
          className="sr-only"
          type="file"
          accept={accept}
          disabled={progress !== null}
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setError("");
            e.target.value = "";
          }}
        />
      </label>
      {file && (
        <Button
          className="w-full [overflow-wrap:anywhere]"
          variant="outline"
          disabled={progress !== null}
          onClick={upload}
        >
          {error ? "Retry upload" : "Upload"} {file.name}
        </Button>
      )}
      {progress !== null && (
        <div role="status">
          <progress className="w-full" max={100} value={progress} />
          <p className="text-xs">
            {progress === 100
              ? "Checking and saving…"
              : `${progress}% uploaded`}
          </p>
        </div>
      )}
      {error && <ErrorState error={new Error(error)} />}
      <p className="text-xs text-stone-500">
        JPEG, PNG or WebP up to 20 MB.
        {accept.includes(".3mf") && " 3MF or STL up to 250 MB."}
      </p>
    </div>
  );
}

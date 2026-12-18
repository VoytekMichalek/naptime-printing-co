"use client";
import { useState } from "react";
import { Copy } from "lucide-react";
import { QuickMessageLinks } from "./quick-message-links";
import { brand } from "../content/brand";
export function ContactActions({
  name,
  slug,
}: {
  name?: string;
  slug?: string;
}) {
  const [notice, setNotice] = useState("");
  return (
    <div className="grid gap-3">
      <QuickMessageLinks />
      <a
        className="button-secondary justify-center"
        href={"/enquire" + (slug ? "?product=" + encodeURIComponent(slug) : "")}
      >
        Send an enquiry
      </a>
      {name && (
        <button
          className="mx-auto inline-flex items-center gap-2 py-2 text-xs text-[#665b63] hover:text-[#302b30]"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                `Hi! I’m interested in ${name}. ${window.location.origin}/products/${slug}`,
              );
              setNotice(
                "Enquiry copied. Paste it into your Instagram or Facebook chat.",
              );
            } catch {
              setNotice(
                "Could not copy. You can copy this page’s address instead.",
              );
            }
          }}
        >
          <Copy size={13} />
          Copy enquiry message
        </button>
      )}
      <p role="status" className="text-center text-xs">
        {notice}
      </p>
      <p className="text-center text-xs leading-5 text-[#746a72]">
        Chat won’t open?{" "}
        <a
          className="underline underline-offset-4"
          href={`https://www.instagram.com/${brand.instagram}/`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Instagram profile
        </a>
        {brand.facebookProfileUrl && (
          <>
            {" · "}
            <a
              className="underline underline-offset-4"
              href={brand.facebookProfileUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Facebook profile
            </a>
          </>
        )}
      </p>
    </div>
  );
}

import { timestamp } from "../lib/dates";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import {
  Heading,
  Panel,
  ErrorState,
  Loading,
} from "../components/ui/primitives";
const buildLabels: Record<string, string> = {
  version: "Version",
  tag: "Release Tag",
  commit: "Build Commit",
  builtAt: "Build Time",
};
export function System() {
  const q = useQuery({
    queryKey: ["system"],
    queryFn: () => api<Record<string, string>>("/admin/system"),
  });
  return (
    <>
      <Heading
        title="System"
        description="The version currently running in your studio."
      />
      <Panel>
        {q.isPending ? (
          <Loading />
        ) : q.error ? (
          <ErrorState error={q.error} />
        ) : (
          <dl className="system-details">
            {Object.entries(q.data).map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-stone-500 uppercase tracking-wider">
                  {buildLabels[k] ?? k.replace(/([a-z])([A-Z])/g, "$1 $2")}
                </dt>
                <dd className="mt-1 break-all font-mono text-sm">
                  {/^\d{4}-\d{2}-\d{2}T/.test(v) ? timestamp(v) : v}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </Panel>
    </>
  );
}
export function Guides() {
  const [slug, setSlug] = useState("getting-started");
  const list = useQuery({
    queryKey: ["guides"],
    queryFn: () => api<{ slug: string }[]>("/admin/guides"),
  });
  const q = useQuery({
    queryKey: ["guide", slug],
    queryFn: () => api<{ markdown: string }>("/admin/guides/" + slug),
  });
  return (
    <>
      <Heading
        title="Your studio guide"
        description="A handy reference for the everyday things."
      />
      <div className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Guide chapters" className="guide-chapters">
          {list.data?.map((g) => (
            <button
              key={g.slug}
              onClick={() => setSlug(g.slug)}
              className={
                "block w-full rounded-lg px-4 py-3 text-left text-sm capitalize " +
                (g.slug === slug
                  ? "bg-[#eee4f1] font-semibold"
                  : "hover:bg-white")
              }
            >
              {g.slug.replaceAll("-", " ")}
            </button>
          ))}
          {list.error && <ErrorState error={list.error} />}
        </nav>
        <Panel>
          {q.isPending ? (
            <Loading />
          ) : q.error ? (
            <ErrorState error={q.error} />
          ) : (
            <article className="space-y-4 text-sm leading-7">
              {q.data.markdown.split("\n\n").map((p, i) =>
                p.startsWith("# ") ? (
                  <h2 key={i} className="text-2xl font-semibold">
                    {p.slice(2)}
                  </h2>
                ) : p.startsWith("## ") ? (
                  <h3 key={i} className="mt-6 text-lg font-semibold">
                    {p.slice(3)}
                  </h3>
                ) : (
                  <p key={i} className="whitespace-pre-wrap">
                    {p}
                  </p>
                ),
              )}
            </article>
          )}
        </Panel>
      </div>
    </>
  );
}

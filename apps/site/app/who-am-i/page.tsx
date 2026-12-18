import { Heart } from "lucide-react";
import { brand } from "../../src/content/brand";
export const metadata = {
  title: "Who am I",
  alternates: { canonical: "/who-am-i" },
};
export default function About() {
  return (
    <article className="mx-auto max-w-3xl rounded-[32px] bg-[#fffbf4] px-5 pb-24 pt-8 text-center sm:px-8">
      {brand.about.photo ? (
        <img
          src={brand.about.photo}
          alt={brand.about.name ?? "The maker behind Naptime Printing Co"}
          width={650}
          height={650}
          className="mx-auto mb-10 aspect-[4/3] w-full rounded-[32px] object-cover"
        />
      ) : (
        <div className="mx-auto mb-10 flex size-24 items-center justify-center rounded-full bg-[#f0e7e8]">
          <Heart size={35} className="text-[#a67788]" strokeWidth={1.4} />
        </div>
      )}
      <h1 className="brand-font mt-5 text-4xl font-bold">
        {brand.about.name ? `Hi, I’m ${brand.about.name}.` : "Who am I"}
      </h1>
      {brand.about.blurb ? (
        <div className="mt-8 whitespace-pre-line text-left text-base leading-8 text-[#796b74]">
          {brand.about.blurb}
        </div>
      ) : (
        <p className="mx-auto mt-8 max-w-xl text-base leading-8 text-[#796b74]">
          About page coming soon.
        </p>
      )}
      <a
        className="button-primary mt-9"
        href="https://www.instagram.com/naptimeprintingco/"
        target="_blank"
        rel="noopener noreferrer"
      >
        Instagram ↗
      </a>
    </article>
  );
}

"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="brand-font text-3xl font-bold">
        Unable to load this page
      </h1>
      <p className="my-6 text-sm leading-7">
        Please try again or contact us on Instagram.
      </p>
      <button className="button-primary" onClick={reset}>
        Try again
      </button>
      <a
        className="button-secondary ml-3"
        href="https://www.instagram.com/naptimeprintingco/"
      >
        Instagram ↗
      </a>
    </section>
  );
}

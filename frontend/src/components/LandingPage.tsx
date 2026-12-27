
import Logo from "./Logo";

type LandingPageProps = {
  onStart: () => void;
  onSignIn: () => void;
};

const features = [
  {
    number: "01",
    title: "Smart conversion",
    description: "Transform raster images into editable SVG graphics.",
    icon: (
      <svg viewBox="0 0 64 64" fill="none" className="h-16 w-16">
        <rect x="5" y="9" width="23" height="23" rx="5" stroke="#64748b" strokeWidth="2" />
        <path d="M10 26l6-7 5 5 3-3 4 4" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M34 20h9m-4-4l4 4-4 4" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M44 10h12v12H44zM44 42h12v12H44zM12 42h12v12H12z" stroke="#3b82f6" strokeWidth="2" />
        <path d="M24 48h8m-4-4l4 4-4 4M38 26v10m-4-5l4 5 4-5" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    number: "02",
    title: "Live comparison",
    description: "Compare your original image and vector output side by side.",
    icon: (
      <svg viewBox="0 0 64 64" fill="none" className="h-16 w-16">
        <rect x="5" y="9" width="25" height="42" rx="5" stroke="#64748b" strokeWidth="2" />
        <rect x="34" y="9" width="25" height="42" rx="5" stroke="#22d3ee" strokeWidth="2" />
        <path d="M10 39l7-9 5 5 4-6 4 6" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M39 39l7-15 7 15" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M32 15v30" stroke="#3b82f6" strokeWidth="2" strokeDasharray="3 3" />
      </svg>
    ),
  },
  {
    number: "03",
    title: "Flexible export",
    description: "Export your vector artwork in SVG, PDF and EPS formats.",
    icon: (
      <svg viewBox="0 0 64 64" fill="none" className="h-16 w-16">
        <path d="M17 7h21l12 12v38H17V7z" stroke="#64748b" strokeWidth="2" strokeLinejoin="round" />
        <path d="M38 7v13h12" stroke="#64748b" strokeWidth="2" strokeLinejoin="round" />
        <path d="M25 34h17M33.5 26v16m-6-6l6 6 6-6" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M24 49h18" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
];

export default function LandingPage({
  onStart,
  onSignIn,
}: LandingPageProps) {
  return (
    <main className="min-h-screen bg-[#080B12] text-white">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 md:px-8">
        <Logo size="md" />

        <div className="flex items-center gap-4 md:gap-8">
          <a
            href="#features"
            className="hidden text-sm text-slate-400 transition hover:text-white sm:block"
          >
            Features
          </a>
          <button
            type="button"
            onClick={onSignIn}
            className="text-sm text-slate-300 transition hover:text-white"
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={onStart}
            className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium transition hover:bg-blue-500 md:px-5"
          >
            Get started
          </button>
        </div>
      </nav>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 md:px-8 md:py-24 lg:grid-cols-2 lg:gap-16">
        <div>
          <div className="mb-6 inline-flex rounded-full border border-blue-500/30 bg-blue-500/10 px-4 py-2 text-xs font-medium tracking-wide text-blue-400">
            PROFESSIONAL IMAGE VECTORIZATION
          </div>

          <h1 className="max-w-xl text-5xl font-semibold leading-tight tracking-tight md:text-6xl">
            Turn your images into
            <span className="block bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
              scalable vectors.
            </span>
          </h1>

          <p className="mt-7 max-w-lg text-lg leading-8 text-slate-400">
            Transform raster images into clean SVG graphics. Fine-tune your
            results, compare designs and export in the formats you need.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={onStart}
              className="rounded-lg bg-blue-600 px-7 py-3.5 font-medium transition hover:bg-blue-500"
            >
              Start vectorizing <span aria-hidden="true">→</span>
            </button>
            <a
              href="#features"
              className="rounded-lg border border-slate-700 px-7 py-3.5 font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              Explore features
            </a>
          </div>

          <p className="mt-6 text-sm text-slate-500">
            Upload <span className="text-cyan-500">·</span> Convert{" "}
            <span className="text-cyan-500">·</span> Refine{" "}
            <span className="text-cyan-500">·</span> Export
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#101722] p-4 shadow-2xl shadow-blue-950/10 md:p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <span className="text-sm font-medium text-slate-200">
                Real vectorization result
              </span>
              <p className="mt-1 text-xs text-slate-500">
                Original image compared with VTracer output
              </p>
            </div>
            <span className="rounded-md bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-400">
              PNG → SVG
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0 rounded-xl bg-[#080B12] p-2.5 md:p-3">
              <div className="mb-3 flex items-center gap-2 text-xs text-slate-400">
                <span className="h-2 w-2 rounded-full bg-blue-400" />
                ORIGINAL PNG
              </div>
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-slate-800 bg-white">
                <img
                  src="/images/demo-original.png"
                  alt="Original raster logo before vectorization"
                  className="h-full w-full object-contain"
                  loading="eager"
                />
              </div>
            </div>

            <div className="min-w-0 rounded-xl bg-[#080B12] p-2.5 md:p-3">
              <div className="mb-3 flex items-center gap-2 text-xs text-slate-400">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                VTRACER SVG
              </div>
              <div className="checkerboard flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-slate-800">
                <img
                  src="/images/demo-vector.svg"
                  alt="Editable SVG generated by VTracer"
                  className="h-full w-full object-contain"
                  loading="eager"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#080B12] px-4 py-3">
            <span className="text-xs text-slate-400">
              Actual before-and-after example
            </span>
            <span className="text-xs font-medium text-cyan-400">
              SVG · PDF · EPS
            </span>
          </div>
        </div>
      </section>

      <section
        id="features"
        className="border-t border-slate-800 bg-[#0B1019] px-6 py-20 md:px-8"
      >
        <div className="mx-auto max-w-7xl">
          <div className="mb-12">
            <p className="text-sm font-medium uppercase tracking-widest text-cyan-400">
              Built for creative workflows
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
              Everything you need to work with vectors.
            </h2>
            <p className="mt-4 max-w-2xl leading-7 text-slate-400">
              From raster conversion to detailed comparisons and flexible
              exports, bring your artwork into a scalable format.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.number}
                className="group rounded-xl border border-slate-800 bg-[#101722] p-6 transition duration-300 hover:-translate-y-1 hover:border-blue-500/40 hover:bg-[#131d2b] md:p-7"
              >
                <div className="flex items-start justify-between">
                  <span className="text-sm font-medium text-cyan-400">
                    {feature.number}
                  </span>
                  <div className="rounded-xl border border-slate-700/70 bg-[#080B12] p-2 transition group-hover:border-cyan-500/30">
                    {feature.icon}
                  </div>
                </div>

                <h3 className="mt-6 text-xl font-semibold">
                  {feature.title}
                </h3>
                <p className="mt-3 leading-7 text-slate-400">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800 px-6 py-7 text-center text-sm text-slate-500">
        Vector AI · Transforming pixels into possibilities.
      </footer>
    </main>
  );
}

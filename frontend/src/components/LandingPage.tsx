
import Logo from "./Logo";

type LandingPageProps = {
  onStart: () => void;
  onSignIn: () => void;
};

export default function LandingPage({
  onStart,
  onSignIn,
}: LandingPageProps) {
  return (
    <main className="min-h-screen bg-[#080B12] text-white">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-8 py-6">
        <Logo size="md" />

        <div className="flex items-center gap-8">
          <a href="#features" className="text-sm text-slate-400 hover:text-white">
            Features
          </a>
          <button onClick={onSignIn} className="text-sm text-slate-300 hover:text-white">
            Sign in
          </button>
          <button
            onClick={onStart}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium hover:bg-blue-500"
          >
            Get started
          </button>
        </div>
      </nav>

      <section className="mx-auto grid max-w-7xl items-center gap-16 px-8 py-24 lg:grid-cols-2">
        <div>
          <div className="mb-6 inline-flex rounded-full border border-blue-500/30 bg-blue-500/10 px-4 py-2 text-xs font-medium text-blue-400">
            PROFESSIONAL IMAGE VECTORIZATION
          </div>

          <h1 className="max-w-xl text-5xl font-semibold leading-tight tracking-tight md:text-6xl">
            Turn your images into
            <span className="block text-cyan-400">scalable vectors.</span>
          </h1>

          <p className="mt-7 max-w-lg text-lg leading-8 text-slate-400">
            Transform raster images into clean SVG graphics.
            Fine-tune your results, compare designs and export
            in the formats you need.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <button
              onClick={onStart}
              className="rounded-lg bg-blue-600 px-7 py-3.5 font-medium hover:bg-blue-500"
            >
              Start vectorizing →
            </button>
            <a
              href="#features"
              className="rounded-lg border border-slate-700 px-7 py-3.5 font-medium text-slate-300 hover:border-slate-500"
            >
              Explore features
            </a>
          </div>

          <p className="mt-6 text-sm text-slate-500">
            Upload · Convert · Refine · Export
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#101722] p-5 shadow-2xl">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300">
              Vectorization preview
            </span>
            <span className="rounded-md bg-cyan-500/10 px-3 py-1 text-xs text-cyan-400">
              SVG OUTPUT
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#080B12] p-3">
              <div className="mb-3 text-xs text-slate-500">ORIGINAL</div>
              <div className="flex aspect-square items-center justify-center rounded-lg border border-slate-800 text-slate-600">
                PNG preview
              </div>
            </div>
            <div className="rounded-xl bg-[#080B12] p-3">
              <div className="mb-3 text-xs text-slate-500">VECTOR</div>
              <div className="checkerboard flex aspect-square items-center justify-center rounded-lg border border-slate-800">
                <svg viewBox="0 0 160 160" className="w-4/5" fill="none">
                  <path d="M30 25L80 135L130 25" stroke="#22D3EE" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M52 25L80 85L108 25" stroke="#3B82F6" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-lg bg-[#080B12] px-4 py-3">
            <span className="text-xs text-slate-500">Scalable vector graphics</span>
            <span className="text-xs font-medium text-cyan-400">SVG · PDF · EPS</span>
          </div>
        </div>
      </section>

      <section id="features" className="border-t border-slate-800 bg-[#0B1019] px-8 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12">
            <p className="text-sm font-medium uppercase tracking-widest text-cyan-400">
              Built for creative workflows
            </p>
            <h2 className="mt-3 text-3xl font-semibold">
              Everything you need to work with vectors.
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                number: "01",
                title: "Smart conversion",
                description: "Convert raster images into editable SVG graphics.",
              },
              {
                number: "02",
                title: "Live comparison",
                description: "Compare your original image and vector output side by side.",
              },
              {
                number: "03",
                title: "Flexible export",
                description: "Export your results in SVG, PDF and EPS formats.",
              },
            ].map((feature) => (
              <div key={feature.number} className="rounded-xl border border-slate-800 bg-[#101722] p-7">
                <span className="text-sm text-cyan-400">{feature.number}</span>
                <h3 className="mt-5 text-xl font-semibold">{feature.title}</h3>
                <p className="mt-3 leading-7 text-slate-400">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800 px-8 py-7 text-center text-sm text-slate-500">
        Vector AI · Transforming pixels into possibilities.
      </footer>
    </main>
  );
}

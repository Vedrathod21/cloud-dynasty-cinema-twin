import { CloudDynastyEmblem } from './CloudDynastyEmblem';

interface DynastyPillar {
  number: string;
  label: string;
  title: string;
  description: string;
  tab: string;
  action: string;
}

const SEVEN_PILLARS: DynastyPillar[] = [
  {
    number: '01',
    label: 'THE ENTRANCE',
    title: 'The Dynasty Begins',
    description: 'Executive command center, readiness gate, and portfolio sovereignty in one glance.',
    tab: 'dashboard',
    action: 'Enter Dashboard',
  },
  {
    number: '02',
    label: 'THE IDENTITY',
    title: 'The DNA of a Dynasty',
    description: 'Character DNA profiles, wardrobe continuity, and prop tracking across every frame.',
    tab: 'cast',
    action: 'Explore Cast DNA',
  },
  {
    number: '03',
    label: 'THE EMPIRE',
    title: 'The Ecosystem',
    description: 'Interconnected production parameters, multi-project orchestration, and global risk posture.',
    tab: 'overview',
    action: 'View Overview',
  },
  {
    number: '04',
    label: 'THE CREATION',
    title: 'Ideas Into Reality',
    description: 'Screenplay intelligence, shot planning, and cinematic storyboard craftsmanship.',
    tab: 'script',
    action: 'Open Script Studio',
  },
  {
    number: '05',
    label: 'THE VISION',
    title: 'Beyond the Horizon',
    description: 'Predictive what-if simulation for compute, budget, timeline, and generative fidelity.',
    tab: 'twin',
    action: 'Simulate Digital Twin',
  },
  {
    number: '06',
    label: 'THE LEGACY',
    title: 'Stories That Remain',
    description: 'Executive bibles, continuity audits, and multi-sheet Excel production archives.',
    tab: 'reports',
    action: 'Open Reports',
  },
  {
    number: '07',
    label: 'THE CONNECTION',
    title: 'Enter the Dynasty',
    description: 'AI production agent reasoning, approvals, and collaborative workflow alignment.',
    tab: 'agent',
    action: 'Launch Agent',
  },
];

interface DynastyBrandSectionsProps {
  onNavigate: (tab: string) => void;
}

export function DynastyBrandSections({ onNavigate }: DynastyBrandSectionsProps) {
  const handleSelect = (tab: string) => {
    onNavigate(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="print:hidden space-y-16 mt-20 pb-10">
      {/* Founding Statement */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="border-t border-[#252F3D] pt-14 text-center space-y-4">
          <p className="cd-label text-[11px] uppercase tracking-[0.28em] text-[#C8A96B]">
            Cloud Dynasty · Founding Philosophy
          </p>
          <h2 className="cd-heading text-3xl sm:text-5xl font-medium tracking-[0.04em] text-[#F4F3EF] max-w-4xl mx-auto leading-tight">
            We were never made to fit the sky.
          </h2>
          <p className="cd-display italic text-2xl sm:text-3xl text-[#D9E0E8]/90">
            We were made to redefine infinity.
          </p>
        </div>
      </section>

      {/* The Seven Pillars */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#252F3D] pb-4">
          <div>
            <p className="cd-label text-[11px] uppercase tracking-[0.24em] text-[#AAB7C8]">
              Architecture · Permanent Pillars
            </p>
            <h2 className="cd-heading text-3xl sm:text-4xl font-medium text-[#F4F3EF] mt-1">
              The Seven Pillars of Cloud Dynasty
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#929CAB] max-w-md">
            Royal in presence. Futuristic in execution. Eternal in identity. Every pillar links directly to a live Cinema Twin studio module.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SEVEN_PILLARS.map((pillar, idx) => (
            <button
              key={pillar.number}
              type="button"
              onClick={() => handleSelect(pillar.tab)}
              className={`group text-left cd-glass cd-glass-hover p-5 flex flex-col justify-between gap-5 ${
                idx === 0 ? 'lg:col-span-2' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="cd-label text-[11px] uppercase tracking-[0.22em] text-[#C8A96B]">
                    {pillar.number} · {pillar.label}
                  </span>
                  <span className="cd-heading text-3xl leading-none text-[#AAB7C8]/35 group-hover:text-[#C8A96B]/70 transition-colors tabular-nums">
                    {pillar.number}
                  </span>
                </div>
                <h3 className="cd-heading text-2xl font-medium text-[#F4F3EF] group-hover:text-[#D9E0E8]">
                  {pillar.title}
                </h3>
                <p className="text-xs leading-relaxed text-[#929CAB]">
                  {pillar.description}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#252F3D]/80">
                <span className="cd-nav-font text-[11px] uppercase tracking-[0.16em] text-[#D9E0E8] group-hover:text-[#C8A96B] transition-colors">
                  {pillar.action}
                </span>
                <span
                  aria-hidden="true"
                  className="text-sm text-[#AAB7C8] group-hover:text-[#C8A96B] group-hover:translate-x-0.5 transition-all"
                >
                  ↗
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Signature Light Realm Contrast Band */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="cd-light-realm px-6 sm:px-12 py-14 sm:py-16 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
          <div className="space-y-5 max-w-2xl">
            <p className="cd-label text-[11px] uppercase tracking-[0.26em] text-[#315D91]">
              A Different Dimension · 05
            </p>
            <h2 className="cd-heading text-4xl sm:text-5xl font-medium tracking-tight text-[#030509] leading-[1.08]">
              Not everything extraordinary lives in darkness.
              <span className="cd-display italic block text-[#315D91] mt-1">
                Some things are born in light.
              </span>
            </h2>
            <p className="text-sm sm:text-base text-[#252F3D] max-w-xl leading-relaxed">
              A space dedicated to clarity, imagination and the limitless possibilities of creation.
            </p>
          </div>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleSelect('twin')}
              className="cd-nav-font inline-flex items-center gap-3 rounded-[10px] border border-[#030509] bg-[#030509] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#F4F3EF] hover:bg-[#080F1D] hover:border-[#C8A96B] hover:text-[#C8A96B] transition-colors whitespace-nowrap"
            >
              <span>Discover the Vision</span>
              <span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function MonumentalDynastyFooter({ onNavigate }: DynastyBrandSectionsProps) {
  const handleSelect = (tab: string) => {
    onNavigate(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative z-10 print:hidden border-t border-[#252F3D] bg-[#030509]/92 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-14 pb-10 space-y-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[#252F3D]/80 pb-8">
          <div className="flex items-center gap-4">
            <CloudDynastyEmblem size={44} />
            <div>
              <p className="cd-label text-[10px] uppercase tracking-[0.28em] text-[#C8A96B]">
                The Dynasty Manifesto
              </p>
              <p className="cd-display italic text-xl text-[#D9E0E8]">
                Infinite Possibilities, One Eternal Dynasty.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {[
              { label: 'Dashboard', tab: 'dashboard' },
              { label: 'Script Studio', tab: 'script' },
              { label: 'Digital Twin', tab: 'twin' },
              { label: 'Agent', tab: 'agent' },
              { label: 'Reports', tab: 'reports' },
            ].map((item) => (
              <button
                key={item.tab}
                type="button"
                onClick={() => handleSelect(item.tab)}
                className="cd-nav-font text-[11px] uppercase tracking-[0.18em] text-[#AAB7C8] hover:text-[#C8A96B] transition-colors whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="text-center space-y-4 py-2">
          <div className="cd-heading cd-wordmark select-none text-[clamp(2.5rem,9vw,6.8rem)] font-medium tracking-[0.14em] leading-none">
            CLOUD DYNASTY
          </div>
          <p className="cd-display italic text-lg sm:text-xl text-[#D9E0E8]">
            Beyond Boundaries. Beyond Time.
          </p>
          <p className="cd-label text-[10px] sm:text-[11px] uppercase tracking-[0.3em] text-[#929CAB]">
            Built on Vision · United by Purpose · Defined by Infinity
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#252F3D]/60 text-[11px] text-[#929CAB]">
          <span>Cloud Dynasty · Cinema Twin — Production Digital Twin OS</span>
          <span className="cd-label uppercase tracking-[0.2em]">The Future Has No Ceiling</span>
        </div>
      </div>
    </footer>
  );
}

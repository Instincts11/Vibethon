import { Bell, Check, ChevronDown, Percent, Search, Shield, Sparkles, Wallet } from "lucide-react";

const PAGES = ["Overview", "Finances", "Intelligence", "Simulations"] as const;

const KPIS = [
  { label: "Net Worth", value: "₹12,50,000", delta: "↑ +8.2%", icon: Shield, iconBg: "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400", deltaClass: "text-violet-600 dark:text-violet-400" },
  { label: "Total Income", value: "₹1,85,000", delta: "↑ +12.5%", icon: Wallet, iconBg: "bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400", deltaClass: "text-violet-600 dark:text-violet-400" },
  { label: "Total Expenses", value: "₹1,32,000", delta: "↑ +6.1%", icon: Wallet, iconBg: "bg-rose-50 text-rose-500 dark:bg-rose-500/10 dark:text-rose-400", deltaClass: "text-rose-500 dark:text-rose-400" },
  { label: "Savings Rate", value: "28.4%", delta: "↑ +2.7 pp", icon: Percent, iconBg: "bg-orange-50 text-orange-500 dark:bg-orange-500/10 dark:text-orange-400", deltaClass: "text-violet-600 dark:text-violet-400" },
];

const BARS = [
  { month: "Jun", height: 46 },
  { month: "Aug", height: 70 },
  { month: "Sep", height: 56 },
  { month: "Oct", height: 96 },
  { month: "Nov", height: 64 },
];

export function HeroWalkthrough() {
  return (
    <div className="hero-tour relative mx-auto w-full max-w-[560px] lg:mx-0 lg:w-[640px] lg:max-w-none" style={{ zoom: "var(--hero-zoom, 1)" }}>
      <div className="hero-tour-card relative rounded-[32px] bg-[var(--ft-card)] p-3 shadow-[var(--ft-shadow)] ring-1 ring-violet-100 dark:bg-[#111113] dark:ring-white/10 sm:p-4">
        <div className="mb-3 flex items-center gap-3 px-1">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-600 text-[10px] font-bold text-white">F</span>
          <span className="text-[12px] font-extrabold text-slate-800 dark:text-zinc-100">FinTwin AI</span>
          <div className="hidden flex-1 items-center justify-center gap-4 sm:flex">
            {PAGES.map((page, index) => (
              <span
                key={page}
                className={`text-[11px] font-semibold ${index === 0 ? "text-violet-700 underline decoration-violet-600 decoration-2 underline-offset-[10px] dark:text-violet-300 dark:decoration-violet-400" : "text-slate-400 dark:text-zinc-500"}`}
              >
                {page}
              </span>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2 text-slate-400 dark:text-zinc-500">
            <Search className="h-3.5 w-3.5" />
            <Bell className="h-3.5 w-3.5" />
            <span className="h-6 w-6 overflow-hidden rounded-full bg-gradient-to-br from-violet-300 to-violet-600" />
          </div>
        </div>

        <div className="relative min-h-[380px] rounded-[24px] bg-[var(--ft-card-soft)] p-4 dark:bg-[#161618] sm:min-h-[420px] sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50 sm:text-2xl">Good evening, Bhanu Priya! 👋</p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">Here&apos;s your financial snapshot for November.</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[10px] font-semibold text-violet-700 ring-1 ring-violet-100 dark:bg-[#111113] dark:text-violet-300 dark:ring-white/10">
              This Month <ChevronDown className="h-3 w-3" />
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {KPIS.map((kpi, index) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className={`hero-hotspot hero-hotspot-${index} flex items-center gap-2 rounded-2xl bg-violet-50/70 px-2.5 py-3 shadow-sm ring-1 ring-violet-100 dark:bg-[#111113] dark:ring-white/10`}>
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${kpi.iconBg}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[10px] text-slate-500 dark:text-zinc-400">{kpi.label}</p>
                    <p className="text-[13px] font-extrabold text-slate-900 dark:text-zinc-50">{kpi.value}</p>
                    <p className={`text-[10px] font-semibold ${kpi.deltaClass}`}>{kpi.delta}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 grid gap-2.5 lg:grid-cols-[1.2fr_1fr]">
            <div className="hero-hotspot hero-hotspot-4 rounded-2xl bg-white p-3.5 shadow-sm dark:bg-[#111113]">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-bold text-slate-800 dark:text-zinc-100">Cash Flow Trend</p>
                <div className="flex items-center gap-3 text-[9px] text-slate-500 dark:text-zinc-400">
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-400" /> Income</span>
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-rose-300" /> Expenses</span>
                </div>
              </div>
              <div className="mt-3 flex h-[140px] gap-3 sm:h-[156px]">
                <div className="flex flex-col justify-between pb-4 text-[8px] text-slate-400 dark:text-zinc-500">
                  <span>₹2L</span>
                  <span>₹1.5L</span>
                  <span>₹1L</span>
                  <span>₹50K</span>
                  <span>₹0</span>
                </div>
                <div className="flex flex-1 items-end justify-between gap-2">
                  {BARS.map((bar) => (
                    <div key={bar.month} className="flex h-full flex-1 flex-col items-center justify-end">
                      <span className="hero-tour-bar w-[70%] max-w-9 origin-bottom rounded-md bg-emerald-400" style={{ height: `${bar.height}%` }} />
                      <span className="mt-1.5 text-[9px] text-slate-400 dark:text-zinc-500">{bar.month}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="hero-hotspot hero-hotspot-5 rounded-2xl bg-white p-3.5 shadow-sm dark:bg-[#111113]">
              <p className="text-[12px] font-bold text-slate-800 dark:text-zinc-100">Financial Health</p>
              <div className="mt-2 flex items-center gap-3">
                <svg viewBox="0 0 96 96" className="h-[116px] w-[116px] shrink-0">
                  <circle cx="48" cy="48" r="34" fill="none" stroke="#e8f9ee" strokeWidth="9" />
                  <circle cx="48" cy="48" r="34" fill="none" stroke="#22c55e" strokeWidth="9" strokeLinecap="round" className="hero-tour-ring-lg" />
                  <text x="48" y="46" textAnchor="middle" className="fill-slate-900 dark:fill-zinc-50" style={{ fontSize: "18px", fontWeight: 800 }}>
                    85
                  </text>
                  <text x="48" y="62" textAnchor="middle" className="fill-emerald-600" style={{ fontSize: "9px", fontWeight: 700 }}>
                    Excellent
                  </text>
                </svg>
                <ul className="space-y-2 text-[11px] font-medium text-slate-600 dark:text-zinc-300">
                  {["Positive Cash Flow", "Emergency Fund", "On Track Goals"].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="grid h-4 w-4 place-items-center rounded-full bg-emerald-50 text-emerald-500 dark:bg-emerald-500/10">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <PointerCursor />
        </div>

        <div className="hero-hotspot hero-hotspot-6 absolute -bottom-3 right-4 z-10 flex max-w-[320px] items-center gap-3 rounded-full bg-white px-4 py-2.5 text-[11px] font-medium text-slate-600 shadow-[0_18px_40px_rgba(76,29,149,0.18)] ring-1 ring-violet-100 dark:bg-[#111113] dark:text-zinc-300 dark:ring-white/10 sm:right-8">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-50 text-violet-600 dark:bg-white/5 dark:text-violet-400">
            <Sparkles className="h-4 w-4" />
          </span>
          <span>
            “You spent 18% more on food this month.
            <br />
            Want to see the breakdown?”
          </span>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-600 text-white">→</span>
        </div>
      </div>
    </div>
  );
}

function PointerCursor() {
  return (
    <svg className="hero-tour-cursor" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M5.2 3.1 19 14.2l-6.1.4 3.4 6.6-2.6 1.3-3.4-6.5-4.3 4.1z"
        fill="#111827"
        stroke="#fff"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
    </svg>
  );
}

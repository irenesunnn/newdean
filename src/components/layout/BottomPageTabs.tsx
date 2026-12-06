import type { DashboardTabKey } from '../../types/viewProps';

export interface BottomTabItem {
  key: DashboardTabKey;
  label: string;
  countText: string;
  tone: 'danger' | 'warn' | 'neutral';
}

export interface BottomPageTabsProps {
  tabs: BottomTabItem[];
  activeTab: DashboardTabKey;
  onSelectTab: (tab: DashboardTabKey) => void;
  capacitySummary: string;
  schemaVersion: string;
}

export function BottomPageTabs({
  tabs,
  activeTab,
  onSelectTab,
  capacitySummary,
  schemaVersion,
}: BottomPageTabsProps) {
  const activeIdx = Math.max(
    0,
    tabs.findIndex((t) => t.key === activeTab),
  );

  return (
    <footer
      className="fixed bottom-0 left-0 right-0 h-[36px] bg-[#F3F2F1] border-t border-[#D1D5DB] flex items-stretch justify-between px-3 z-40"
      aria-label="報表分頁導覽列"
    >
      <nav className="flex items-stretch overflow-x-auto" role="tablist">
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          const badgeClass =
            tab.tone === 'danger'
              ? 'bg-[#FEE2E2] text-[#991B1B]'
              : tab.tone === 'warn'
                ? 'bg-[#FEF3C7] text-[#92400E]'
                : 'bg-[#E5E7EB] text-[#374151]';

          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-report-tab={tab.key}
              onClick={() => onSelectTab(tab.key)}
              className={`border-r border-[#E1DFDD] px-4 text-[12px] font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors border-b-[3px] ${
                isActive
                  ? 'bg-white text-[#1F2937] border-b-[#118DFF]'
                  : 'bg-transparent text-[#4B5563] border-b-transparent hover:bg-[#E9E7E5] hover:text-[#1F2937]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold font-mono tabular-nums ${badgeClass}`}
              >
                {tab.countText}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="hidden md:flex items-center gap-3 text-[11px] text-[#6B7280] font-mono tabular-nums shrink-0 pl-3">
        <span>
          第 {activeIdx + 1} / {tabs.length} 頁
        </span>
        <span className="text-[#D1D5DB]">|</span>
        <span>{capacitySummary}</span>
        <span className="text-[#D1D5DB]">|</span>
        <span>v{schemaVersion}</span>
      </div>
    </footer>
  );
}

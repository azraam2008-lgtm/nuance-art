'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Calculator, ListChecks, Scale } from 'lucide-react';
import { useIsStaff } from '@/components/role';
import { useLiveData } from '@/components/live';
import { PageLoader, cx } from '@/components/ui';
import PricingPage from '../pricing/page';
import RulesPage from '../rules/page';
import OperationsPage from '../operations/page';

const TABS = [
  { key: 'pricing', label: 'Fiyat Hesapla', icon: Calculator, hint: 'Hangi fiyatla ne kazanırım?', owner: true },
  { key: 'rules', label: 'Komisyon & Kargo Kuralları', icon: Scale, hint: 'Pazaryerlerinin kestiği bedeller', owner: true },
  { key: 'operations', label: 'İşlem Merkezi', icon: ListChecks, hint: 'Pazaryerine gönderilemeyen işlemler', owner: false },
] as const;
type TabKey = (typeof TABS)[number]['key'];

/** Fiyat hesaplayıcı, maliyet kuralları ve işlem merkezi tek sayfada (sekmeli) */
export default function ToolsPage() {
  return <Suspense fallback={<PageLoader />}><ToolsInner /></Suspense>;
}

function ToolsInner() {
  const staff = useIsStaff();
  const sp = useSearchParams();
  const router = useRouter();
  const tabs = TABS.filter((t) => !(staff && t.owner));
  const wanted = sp.get('tab') as TabKey | null;
  const [tab, setTab] = useState<TabKey>(tabs.find((t) => t.key === wanted)?.key ?? tabs[0].key);
  useEffect(() => { const t = tabs.find((x) => x.key === wanted); if (t) setTab(t.key); }, [wanted]); // eslint-disable-line react-hooks/exhaustive-deps
  const jobs = useLiveData<{ counts?: { failed?: number; pending?: number } }>('/api/jobs');
  const failed = jobs.data?.counts?.failed ?? 0;

  function pick(k: TabKey) {
    setTab(k);
    router.replace(`/tools?tab=${k}`, { scroll: false });
  }

  return (
    <div className="space-y-4 fade-in">
      <div className="bg-white rounded-xl border border-slate-200 flex overflow-x-auto scroll-thin">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => pick(t.key)}
            className={cx('flex items-center gap-2 px-4 py-3 text-sm whitespace-nowrap border-b-2 -mb-px', tab === t.key ? 'border-indigo-600 text-indigo-700 font-semibold' : 'border-transparent text-slate-600 hover:text-slate-900')}>
            <t.icon className="w-4 h-4" />{t.label}
            {t.key === 'operations' && failed > 0 && <span className="text-[11px] rounded-full bg-rose-600 text-white px-1.5">{failed}</span>}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500 -mt-2">{TABS.find((t) => t.key === tab)?.hint}</p>
      {tab === 'pricing' ? <PricingPage /> : tab === 'rules' ? <RulesPage /> : <OperationsPage />}
    </div>
  );
}

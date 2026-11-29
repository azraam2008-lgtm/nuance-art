'use client';
import { ExternalLink, Gift, Megaphone, MessagesSquare, Palette, Star, Users } from 'lucide-react';
import { Card } from './ui';

// Trendyol bu işlemleri dış programlara (API) açmıyor; Kervan'dan yapılamaz.
// Kısayol satıcı panelini açar, menüde nereye tıklanacağı yazılır. Menü adları Trendyol güncellemeleriyle değişebilir.
const PANEL = 'https://partner.trendyol.com';
const ITEMS = [
  { icon: Megaphone, title: 'Reklam oluştur', path: 'Reklam → Reklam Oluştur' },
  { icon: Users, title: 'Influencer reklamı', path: 'Reklam → Influencer Reklamları' },
  { icon: Gift, title: 'Kupon ve indirim', path: 'Promosyon & Fiyat → Kupon / İndirim' },
  { icon: Palette, title: 'Mağaza tasarımı', path: 'Mağaza & Müşteri → Mağaza Tasarımı' },
  { icon: Star, title: 'Ürün değerlendirmeleri', path: 'Rapor → Değerlendirmeler' },
  { icon: MessagesSquare, title: 'Sipariş soruları', path: 'Mağaza & Müşteri → Müşteri Soruları → Sipariş Soruları' },
];

/** Trendyol satıcı panelinde yapılan işler için kısayollar */
export default function TrendyolShortcuts() {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 mb-1">
        <h2 className="font-semibold text-slate-900">Trendyol panelinde yapılanlar</h2>
        <a href={PANEL} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-orange-500 text-white px-3 py-1.5 text-sm font-medium hover:bg-orange-600">
          Trendyol satıcı panelini aç <ExternalLink className="w-4 h-4" />
        </a>
      </div>
      <p className="text-xs text-slate-500 mb-3">Bu işlemleri Trendyol dış programlara açmıyor, bu yüzden Kervan&apos;dan yapılamaz. Paneli açıp aşağıdaki menüden girin.</p>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {ITEMS.map((it) => (
          <li key={it.title}>
            <a href={PANEL} target="_blank" rel="noreferrer" className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 hover:border-orange-300 hover:bg-orange-50/40">
              <it.icon className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-slate-800">{it.title}</span>
                <span className="block text-[11px] text-slate-500">{it.path}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}

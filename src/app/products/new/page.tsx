'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check, FileText, Image as ImageIcon, Info, List, Package, Rocket, Store, Wand2, Wallet } from 'lucide-react';
import { api, useToast } from '@/components/live';
import { Button, Card, Field, MarketplaceBadge, cx, inputClass, tl2 } from '@/components/ui';
import ImageUploader from '@/components/ImageUploader';
import { AttributesForm, SearchPicker, attributesPayload, type AttrDef, type AttrValue } from '@/components/CatalogPickers';
import { ProfitTable, useQuotes } from '@/components/ProfitQuote';
import { MARKETPLACE_META, baseOf, type MarketplaceName } from '@/lib/marketplaces/meta';
import { CARRIERS_BY_MARKETPLACE } from '@/lib/fees/carriers';
import { DEFAULT_COMMISSION } from '@/lib/fees/commission-defaults';
import type { ListingDefaults } from '@/lib/marketplaces/guides';
import { EMPTY_VARIANTS, VariantOptionsEditor, VariantRowsEditor, variantLabel, variantProblems, type VariantState } from '@/components/VariantEditor';

interface Cred { marketplace: MarketplaceName; mode: 'live' | 'demo' | 'off'; extraConfig: Record<string, unknown> }
interface MpState {
  publish: boolean; price: string; carrier: string; handlingDays: number; sameDayTag: boolean; fastTag: boolean; commissionRate: string;
  category: { id: number | string; name: string } | null; brand: { id: number | string; name: string } | null;
  categoryId: string; brandId: string; attrs: Record<number, AttrValue>; attrDefs: AttrDef[];
}
interface Form {
  title: string; brand: string; category: string; barcode: string; sku: string; description: string; vatRate: string; desi: string;
  images: string[];
  costPrice: string; costVatRate: string; packagingCost: string; price: string; listPrice: string; stock: string; lowStockThreshold: string;
  variants: VariantState;
}
const EMPTY: Form = { title: '', brand: '', category: '', barcode: '', sku: '', description: '', vatRate: '20', desi: '1', images: [], costPrice: '', costVatRate: '20', packagingCost: '0', price: '', listPrice: '', stock: '', lowStockThreshold: '5', variants: EMPTY_VARIANTS };
/** Sayfa bölümleri (Trendyol "Tekil Ürün Oluştur" düzeni: tek sayfa, solda bölüm listesi) */
const SECTIONS = [
  { key: 'info', label: 'Ürün Bilgileri', icon: Package, hint: 'Ad, marka, barkod, seçenekler' },
  { key: 'photos', label: 'Fotoğraflar', icon: ImageIcon, hint: 'İlk fotoğraf kapak olur' },
  { key: 'desc', label: 'Ürün Açıklaması', icon: FileText, hint: 'Tüm pazaryerlerine aynı açıklama' },
  { key: 'price', label: 'Satış ve Varyant Bilgileri', icon: Wallet, hint: 'Fiyat, maliyet, stok' },
  { key: 'mps', label: 'Pazaryerleri', icon: Store, hint: 'Kategori, marka, kargo' },
  { key: 'review', label: 'Kontrol', icon: Rocket, hint: 'Özet ve kâr' },
] as const;
type SectionKey = (typeof SECTIONS)[number]['key'];
/** Açıklama şablonu: satıcının doldurması için başlıklar */
const DESC_TEMPLATE = '• Malzeme: \n• Ölçü: \n• Renk: \n• Paket içeriği: \n• Kullanım: \n• Bakım: ';
const DRAFT_KEY = 'nuance-art:new-product-draft';

const n = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));
/** İç kullanım EAN-13 barkodu (2 ile başlar, kontrol hanesi hesaplı) */
function makeBarcode() {
  const d = [2, ...Array.from({ length: 11 }, () => Math.floor(Math.random() * 10))];
  const sum = d.reduce((s, x, i) => s + x * (i % 2 ? 3 : 1), 0);
  return d.join('') + ((10 - (sum % 10)) % 10);
}
function makeSku(title: string) {
  const base = title.toLocaleUpperCase('tr-TR').replace(/Ç/g, 'C').replace(/Ğ/g, 'G').replace(/İ/g, 'I').replace(/Ö/g, 'O').replace(/Ş/g, 'S').replace(/Ü/g, 'U')
    .replace(/[^A-Z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w.slice(0, 4)).join('-');
  return `${base || 'NA'}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

const lc = (x: string) => x.trim().toLocaleLowerCase('tr-TR');
/** Trendyol varyant özelliği (ör. "Renk") seçenek adlarından biriyle karşılanıyor mu? */
function variantDefCovered(d: AttrDef, v: VariantState) {
  return d.varianter && v.options.some((o) => o.name.trim() && lc(o.name) === lc(d.name));
}
/** Bir seçenek için Trendyol özellikleri: ortak özellikler + seçenek değerleri (ör. Renk = Kırmızı) */
function trendyolVariantAttrs(defs: AttrDef[], common: Record<number, AttrValue>, attrs: Record<string, string>) {
  const own: Record<number, AttrValue> = {};
  for (const [name, value] of Object.entries(attrs)) {
    const d = defs.find((x) => lc(x.name) === lc(name));
    if (!d) continue;
    const match = d.values.find((x) => lc(x.name) === lc(value));
    own[d.id] = match ? { valueId: match.id } : { custom: value };
  }
  return attributesPayload({ ...common, ...own });
}

export default function NewProductPage() {
  const router = useRouter();
  const toast = useToast();
  const [active, setActive] = useState<SectionKey>('info');
  const descRef = useRef<HTMLTextAreaElement>(null);
  const [f, setF] = useState<Form>(EMPTY);
  const [creds, setCreds] = useState<Cred[] | null>(null);
  const [mps, setMps] = useState<Record<string, MpState>>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ id: string; results: Record<string, { ok: boolean; message: string }> } | null>(null);
  const set = (k: Exclude<keyof Form, 'variants'>, v: string | string[]) => setF((x) => ({ ...x, [k]: v }));
  const hasVariants = f.variants.enabled;
  const setVariants = (v: VariantState) => setF((x) => ({ ...x, variants: v }));

  // Taslak: sayfa yenilense de girilenler kaybolmasın
  useEffect(() => {
    try { const d = localStorage.getItem(DRAFT_KEY); if (d) { const p = JSON.parse(d); if (p?.f) setF({ ...EMPTY, ...p.f }); } } catch { /* yok say */ }
  }, []);
  useEffect(() => {
    if (done) return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ f })); } catch { /* yok say */ }
  }, [f, done]);

  useEffect(() => {
    Promise.all([
      api<{ credentials: Cred[] }>('/api/credentials'),
      api<{ listingDefaults: ListingDefaults }>('/api/onboarding').catch(() => ({ listingDefaults: {} as ListingDefaults })),
    ]).then(([c, o]) => {
      const live = c.credentials.filter((x) => x.mode !== 'off');
      setCreds(live);
      const init: Record<string, MpState> = {};
      for (const cr of live) {
        const d = o.listingDefaults?.[cr.marketplace] ?? {};
        init[cr.marketplace] = {
          publish: true, price: '', carrier: d.carrier ?? CARRIERS_BY_MARKETPLACE[cr.marketplace]?.[0] ?? '',
          handlingDays: d.handlingDays ?? 1, sameDayTag: !!d.sameDayTag, fastTag: !!d.fastTag,
          commissionRate: String(d.commissionRate ?? DEFAULT_COMMISSION[cr.marketplace] ?? ''),
          category: null, brand: null, categoryId: String(cr.extraConfig?.defaultCategoryId ?? ''), brandId: String(cr.extraConfig?.defaultBrandId ?? ''),
          attrs: {}, attrDefs: [],
        };
      }
      setMps(init);
    }).catch((e: Error) => toast(e.message, 'err'));
  }, [toast]);

  const [manualIds, setManualIds] = useState<Record<string, boolean>>({});
  const setMp = (mp: string, patch: Partial<MpState>) => setMps((x) => ({ ...x, [mp]: { ...x[mp], ...patch } }));
  const selected = Object.entries(mps).filter(([, s]) => s.publish).map(([k]) => k as MarketplaceName);
  const basePrice = n(f.price);

  // Canlı kâr hesabı: her pazaryeri için kendi fiyatı, kargo firması, termin ve komisyonuyla
  const quoteInput = useMemo(() => {
    if (!Number.isFinite(basePrice) || basePrice <= 0 || !Number.isFinite(n(f.costPrice))) return null;
    const list = (creds ?? []).map((c) => c.marketplace).filter((mp) => mps[mp]);
    return {
      unitCostNet: n(f.costPrice), costVatRate: n(f.costVatRate) || 0, vatRate: n(f.vatRate) || 0, desi: n(f.desi) || 1, packagingNet: n(f.packagingCost) || 0,
      quotes: list.map((mp) => {
        const s = mps[mp];
        const p = n(s.price);
        return { marketplace: mp, price: Number.isFinite(p) && p > 0 ? p : basePrice, carrier: s.carrier, sameDayTag: s.sameDayTag, fastTag: s.fastTag, handlingDays: s.handlingDays, commissionRate: Number.isFinite(n(s.commissionRate)) ? n(s.commissionRate) : null };
      }),
    };
  }, [basePrice, f.costPrice, f.costVatRate, f.vatRate, f.desi, f.packagingCost, mps, creds]);
  const quotes = useQuotes(quoteInput);

  // Adım doğrulamaları
  const problems = useMemo(() => {
    const p: Record<SectionKey, string[]> = { info: [], photos: [], desc: [], price: [], mps: [], review: [] };
    if (f.title.trim().length < 5) p.info.push('Ürün adı en az 5 karakter olmalı.');
    if (!f.brand.trim()) p.info.push('Marka girin.');
    if (!f.category.trim()) p.info.push('Kategori girin.');
    if (!hasVariants && !/^[0-9A-Za-z-]{4,64}$/.test(f.barcode.trim())) p.info.push('Barkod girin (en az 4 karakter, boşluksuz).');
    if (hasVariants && f.variants.rows.length < 2) p.info.push('Seçenekler: seçenek adını ve en az iki değer yazın (ör. Renk: Kırmızı, Mavi).');
    if (!f.sku.trim()) p.info.push('Stok kodu (SKU) girin.');
    if (f.description.trim().length < 30) p.desc.push('Açıklama en az 30 karakter olmalı — pazaryerleri kısa açıklamalı ürünleri reddedebilir.');
    if (!(n(f.desi) > 0)) p.price.push('Desi değeri girin.');
    if (!f.images.length) p.photos.push('En az bir fotoğraf ekleyin.');
    if (!(n(f.price) > 0)) p.price.push('Satış fiyatı girin.');
    if (!(n(f.costPrice) >= 0)) p.price.push('Ürün maliyetini girin (kâr hesabı için).');
    if (!hasVariants && (!(n(f.stock) >= 0) || !Number.isInteger(n(f.stock)))) p.price.push('Başlangıç stoğunu tam sayı olarak girin.');
    p.price.push(...variantProblems(f.variants));
    if (f.listPrice && n(f.listPrice) < n(f.price)) p.price.push('Liste (üstü çizili) fiyat satış fiyatından düşük olamaz.');
    for (const mp of selected) {
      const s = mps[mp];
      const label = MARKETPLACE_META[mp].label;
      if (baseOf(mp) === 'trendyol') {
        if (!s.category) p.mps.push(`${label}: kategori seçin.`);
        if (!s.brand) p.mps.push(`${label}: marka seçin (Trendyol'da kayıtlı marka).`);
        const missing = s.attrDefs.filter((d) => d.required && !s.attrs[d.id]?.valueId && !s.attrs[d.id]?.custom?.trim() && !(hasVariants && variantDefCovered(d, f.variants)));
        if (missing.length) p.mps.push(`${label}: zorunlu özellikler eksik — ${missing.map((d) => d.name).join(', ')}.`);
      } else if (['hepsiburada', 'n11', 'ciceksepeti', 'pazarama', 'idefix'].includes(baseOf(mp)) && !s.categoryId.trim()) {
        p.mps.push(`${label}: kategori seçin.`);
      }
      if ((baseOf(mp) === 'pazarama' || baseOf(mp) === 'idefix') && !s.brandId.trim()) p.mps.push(`${label}: marka seçin.`);
      if (s.price && !(n(s.price) > 0)) p.mps.push(`${label}: özel fiyat geçersiz.`);
    }
    return p;
  }, [f, mps, selected]);

  const allProblems = SECTIONS.flatMap((x) => problems[x.key].map((m) => ({ section: x.key, message: m })));
  const go = (k: SectionKey) => document.getElementById(`sec-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Hangi bölümdeyiz (sol listede vurgulanır)
  useEffect(() => {
    const els = SECTIONS.map((x) => document.getElementById(`sec-${x.key}`)).filter(Boolean) as HTMLElement[];
    if (!els.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setActive(vis.target.id.replace('sec-', '') as SectionKey);
    }, { rootMargin: '-80px 0px -60% 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [done]);

  /** Açıklamaya imleç konumunda metin ekler (madde işareti, şablon) */
  function insertDesc(text: string) {
    const el = descRef.current;
    const cur = f.description;
    const at = el ? el.selectionStart : cur.length;
    const prefix = at > 0 && cur[at - 1] !== '\n' && text.startsWith('•') ? '\n' : '';
    set('description', cur.slice(0, at) + prefix + text + cur.slice(at));
    setTimeout(() => { el?.focus(); const pos = at + prefix.length + text.length; el?.setSelectionRange(pos, pos); }, 0);
  }

  async function submit() {
    // Zararına satış koruması: seçili pazaryerlerinden biri bu fiyatla zarar ediyorsa onay iste
    const losing = (quotes.data ?? []).filter((q) => selected.includes(q.marketplace as MarketplaceName) && q.netProfit < 0);
    if (losing.length && !window.confirm(`Dikkat: ${losing.map((q) => `${MARKETPLACE_META[q.marketplace as MarketplaceName].label} (${tl2(q.netProfit)})`).join(', ')} bu fiyatla ZARAR ediyor.\n\nYine de yayınlamak istiyor musunuz? (Vazgeçip Pazaryerleri bölümünde o pazaryerine özel fiyat girebilirsiniz.)`)) return;
    setSaving(true);
    try {
      const marketplaceAttributes: Record<string, Record<string, unknown>> = {};
      const listingSettings: Record<string, Record<string, unknown>> = {};
      for (const [mp, s] of Object.entries(mps)) {
        listingSettings[mp] = { carrier: s.carrier, handlingDays: s.handlingDays, sameDayTag: s.sameDayTag, fastTag: s.fastTag, commissionRate: s.commissionRate, priceOverride: s.price || null };
        if (baseOf(mp) === 'trendyol') {
          marketplaceAttributes[mp] = { categoryId: s.category?.id, categoryName: s.category?.name, brandId: s.brand?.id, brandName: s.brand?.name, attributes: attributesPayload(s.attrs), dimensionalWeight: n(f.desi) || 1 };
        } else if (baseOf(mp) === 'etsy') {
          marketplaceAttributes[mp] = s.categoryId ? { taxonomyId: Number(s.categoryId), categoryName: s.category?.name } : {};
        } else {
          marketplaceAttributes[mp] = {
            ...(s.categoryId ? { categoryId: s.categoryId, categoryName: s.category?.name } : {}),
            ...(s.brandId ? { brandId: s.brandId, brandName: s.brand?.name } : {}),
          };
        }
      }
      // Seçenekli ürün: her seçenek kendi SKU, barkod, stok, fiyat ve (Trendyol için) varyant özelliğiyle gönderilir
      const variants = hasVariants ? f.variants.rows.map((r) => ({
        sku: r.sku, barcode: r.barcode, stock: Number(r.stock), price: r.price ? n(r.price) : undefined, attrs: r.attrs,
        marketplaceAttributes: Object.fromEntries(Object.entries(marketplaceAttributes).map(([mp, ma]) => [mp,
          baseOf(mp) === 'trendyol' && mps[mp] ? { ...ma, attributes: trendyolVariantAttrs(mps[mp].attrDefs, mps[mp].attrs, r.attrs) } : ma])),
      })) : undefined;
      const r = await api<{ product: { id: string }; results: Record<string, { ok: boolean; message: string }> }>('/api/products', {
        method: 'POST',
        body: {
          title: f.title.trim(), brand: f.brand.trim(), category: f.category.trim(), barcode: hasVariants ? f.variants.rows[0]?.barcode : f.barcode.trim(), sku: f.sku.trim(), variants,
          description: f.description, vatRate: n(f.vatRate), desi: n(f.desi), images: f.images,
          costPrice: n(f.costPrice), costVatRate: n(f.costVatRate), packagingCost: n(f.packagingCost) || 0,
          price: n(f.price), listPrice: f.listPrice ? n(f.listPrice) : undefined, stock: hasVariants ? 0 : n(f.stock), lowStockThreshold: n(f.lowStockThreshold) || 0,
          marketplaces: selected, listingSettings, marketplaceAttributes,
        },
      });
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* yok say */ }
      setDone({ id: r.product.id, results: r.results });
      toast('Ürün kaydedildi ve pazaryerlerine gönderildi.', 'ok');
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <div className="max-w-3xl mx-auto">
        <Card className="p-6">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 grid place-items-center"><Check className="w-5 h-5" /></div>
            <div><h2 className="text-lg font-semibold">{f.title}</h2><p className="text-sm text-slate-500">Ürün kaydedildi. Pazaryeri sonuçları:</p></div></div>
          <ul className="mt-4 divide-y divide-slate-100">
            {Object.entries(done.results).map(([mp, r]) => (
              <li key={mp} className="py-2 flex items-start gap-3 text-sm">
                <MarketplaceBadge name={mp} size="xs" />
                <span className={cx('flex-1', r.ok ? 'text-slate-700' : 'text-rose-700')}>{r.ok ? '✓ ' : '✗ '}{r.message}</span>
              </li>
            ))}
            {!Object.keys(done.results).length && <li className="py-2 text-sm text-slate-500">Hiçbir pazaryeri seçilmedi; ürün yalnızca stok havuzuna eklendi.</li>}
          </ul>
          <p className="text-xs text-slate-500 mt-3">Onay bekleyen (pending) ilanlar arka planda düzenli kontrol edilir; onaylanınca durum otomatik &quot;Aktif&quot; olur.</p>
          <div className="flex gap-2 mt-5">
            <Button onClick={() => router.push(`/products/${done.id}`)}>Ürün detayına git</Button>
            <Button variant="secondary" onClick={() => { setDone(null); setF(EMPTY); window.scrollTo({ top: 0 }); }}>Yeni ürün ekle</Button>
            <Link href="/products" className="ml-auto text-sm text-indigo-600 self-center">Yeni eklenen ürünler →</Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto pb-28">
      <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Tekil Ürün Oluştur</h1>
          <p className="text-sm text-slate-500">Bilgileri bir kez girin; seçtiğiniz tüm pazaryerlerine aynı anda gönderilir.</p>
        </div>
        <button type="button" className="text-xs text-slate-400 hover:text-rose-600" onClick={() => { if (confirm('Formdaki tüm bilgiler silinsin mi?')) { setF(EMPTY); window.scrollTo({ top: 0 }); } }}>Formu temizle</button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-5 items-start">
        {/* Sol: bölüm listesi (Trendyol düzeni) */}
        <nav className="hidden lg:block sticky top-20">
          <Card className="p-4">
            <ol>
              {SECTIONS.map((x, i) => {
                const okSec = x.key !== 'review' && problems[x.key].length === 0;
                const on = active === x.key;
                return (
                  <li key={x.key} className="relative pl-5 pb-5 last:pb-0">
                    {i < SECTIONS.length - 1 && <span className="absolute left-[5px] top-4 bottom-0 w-px bg-slate-200" />}
                    <span className={cx('absolute left-0 top-1 w-[11px] h-[11px] rounded-full border-2', on ? 'bg-white border-indigo-600 ring-4 ring-indigo-100' : okSec ? 'bg-emerald-500 border-emerald-500' : 'bg-white border-slate-300')} />
                    <button type="button" onClick={() => go(x.key)} className={cx('text-left text-sm leading-tight', on ? 'text-indigo-700 font-semibold' : 'text-slate-700 hover:text-slate-900')}>
                      {x.label}
                      <span className={cx('block text-[11px] font-normal mt-0.5', okSec ? 'text-emerald-600' : 'text-slate-400')}>{x.key === 'review' ? x.hint : okSec ? 'Tamam' : `${problems[x.key].length} eksik`}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </Card>
        </nav>

        <div className="space-y-4 min-w-0">
          <Section k="info" problems={problems.info}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2"><Field label="Ürün adı *" hint={`${f.title.length}/100 — Trendyol başlığı 100 karakterle sınırlar. Marka + ürün + öne çıkan özellik yazın.`}>
              <input className={inputClass} maxLength={150} value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="Örn. El Yapımı Saten Kurdele Toka 3'lü Set - Pudra" />
            </Field></div>
            <Field label="Marka *"><input className={inputClass} value={f.brand} onChange={(e) => set('brand', e.target.value)} placeholder="Markanızın adı" /></Field>
            <Field label="Kategori (iç kullanım) *" hint="Panelde gruplama için. Pazaryeri kategorisini Pazaryerleri bölümünde seçeceksiniz."><input className={inputClass} value={f.category} onChange={(e) => set('category', e.target.value)} placeholder="Saç Aksesuarı" /></Field>
            {!hasVariants && (
              <Field label="Barkod *" hint="Ürünün üzerindeki barkod. Yoksa 'Oluştur' ile iç barkod üretebilirsiniz.">
                <div className="flex gap-2"><input className={inputClass} value={f.barcode} onChange={(e) => set('barcode', e.target.value.replace(/\s/g, ''))} />
                  <Button variant="secondary" onClick={() => set('barcode', makeBarcode())}><Wand2 className="w-4 h-4" />Oluştur</Button></div>
              </Field>
            )}
            <Field label={hasVariants ? 'Ana ürün kodu *' : 'Stok kodu (SKU) *'} hint={hasVariants ? 'Seçenekleri pazaryerinde tek ilan altında toplayan kod. Seçeneklerin SKU\'ları bundan türetilir.' : 'Tüm pazaryerlerinde ortak stok kodu.'}>
              <div className="flex gap-2"><input className={inputClass} value={f.sku} onChange={(e) => set('sku', e.target.value.trim())} />
                <Button variant="secondary" onClick={() => set('sku', makeSku(f.title))}><Wand2 className="w-4 h-4" />Oluştur</Button></div>
            </Field>
            <div className="md:col-span-2"><VariantOptionsEditor value={f.variants} onChange={setVariants} baseSku={f.sku} /></div>

          </div>
          </Section>
          <Section k="photos" problems={problems.photos}>
            <ImageUploader images={f.images} onChange={(v) => set('images', v)} />
          </Section>
          <Section k="desc" problems={problems.desc}>
            <div className="flex flex-wrap items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-300 bg-slate-50 px-2 py-1.5">
              <button type="button" onClick={() => insertDesc('• ')} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-700 hover:bg-white"><List className="w-3.5 h-3.5" /> Madde ekle</button>
              <button type="button" onClick={() => insertDesc(DESC_TEMPLATE)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-700 hover:bg-white"><Wand2 className="w-3.5 h-3.5" /> Şablon ekle</button>
              <span className="ml-auto text-[11px] text-slate-400">{f.description.length} karakter</span>
            </div>
            <textarea ref={descRef} className={`${inputClass} rounded-t-none min-h-[220px]`} value={f.description} onChange={(e) => set('description', e.target.value)}
              placeholder={'Açık ve ayrıntılı bir açıklama satışları artırır, iade riskini azaltır.\n\n• Malzeme: %100 pamuk\n• Ölçü: 50 x 50 cm\n• Paket içeriği: 1 adet\n• Bakım: 30 derecede yıkayınız'} />
            <p className="text-xs text-slate-500 mt-1.5">Malzeme, ölçü, kullanım ve bakım bilgilerini yazın. Satır sonları korunur; tüm pazaryerlerine aynı açıklama gider.</p>
          </Section>
          <Section k="price" problems={problems.price}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="KDV oranı (satış)">
              <select className={inputClass} value={f.vatRate} onChange={(e) => set('vatRate', e.target.value)}>{['20', '10', '1', '0'].map((v) => <option key={v} value={v}>%{v}</option>)}</select>
            </Field>
            <Field label="Desi *" hint="Paketli (en × boy × yükseklik cm) ÷ 3000. Kargo ücreti buna göre hesaplanır.">
              <input className={inputClass} inputMode="decimal" value={f.desi} onChange={(e) => set('desi', e.target.value)} />
            </Field>
            <div />
            <Field label="Ürün maliyeti (KDV hariç) *" hint="Birim alış / üretim maliyeti."><input className={inputClass} inputMode="decimal" value={f.costPrice} onChange={(e) => set('costPrice', e.target.value)} /></Field>
            <Field label="Maliyet KDV oranı"><select className={inputClass} value={f.costVatRate} onChange={(e) => set('costVatRate', e.target.value)}>{['20', '10', '1', '0'].map((v) => <option key={v} value={v}>%{v}</option>)}</select></Field>
            <Field label="Ambalaj maliyeti (KDV hariç)"><input className={inputClass} inputMode="decimal" value={f.packagingCost} onChange={(e) => set('packagingCost', e.target.value)} /></Field>
            <Field label="Satış fiyatı (KDV dahil) *" hint="Tüm pazaryerlerinde varsayılan fiyat; Pazaryerleri bölümünde pazaryerine özel değiştirebilirsiniz."><input className={inputClass} inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value)} /></Field>
            <Field label="Liste fiyatı (üstü çizili)" hint="Boş bırakılırsa satış fiyatı."><input className={inputClass} inputMode="decimal" value={f.listPrice} onChange={(e) => set('listPrice', e.target.value)} /></Field>
            <div />
            {!hasVariants && <Field label="Başlangıç stoğu *" hint="Ortak stok havuzu: tüm pazaryerlerine aynı stok gönderilir, satış olunca hepsinde düşer."><input className={inputClass} inputMode="numeric" value={f.stock} onChange={(e) => set('stock', e.target.value)} /></Field>}
            <Field label="Kritik stok eşiği" hint="Bu seviyenin altında uyarı verilir."><input className={inputClass} inputMode="numeric" value={f.lowStockThreshold} onChange={(e) => set('lowStockThreshold', e.target.value)} /></Field>
            {hasVariants && <div className="md:col-span-3"><VariantRowsEditor value={f.variants} onChange={setVariants} basePrice={f.price} /></div>}
            {quotes.data && quotes.data.length > 0 && (
              <div className="md:col-span-3">
                <div className="text-sm font-medium mb-1">Bu fiyatta pazaryeri bazında kârınız</div>
                <ProfitTable results={quotes.data} compact />
              </div>
            )}
          </div>
          </Section>
          <Section k="mps" problems={problems.mps}>
          <div className="space-y-4">
            {creds === null ? <div className="text-sm text-slate-500">Yükleniyor…</div> : creds.length === 0 ? (
              <div className="text-sm text-amber-800 bg-amber-50 rounded-lg p-3 flex gap-2"><AlertTriangle className="w-4 h-4 mt-0.5" />Henüz bağlı pazaryeri yok. Ürün yalnızca stok havuzuna kaydedilir. <Link href="/settings" className="underline">API Bağlantıları</Link>&apos;ndan pazaryeri bağlayın.</div>
            ) : creds.map(({ marketplace: mp }) => {
              const s = mps[mp];
              if (!s) return null;
              const q = quotes.data?.find((x) => x.marketplace === mp);
              return (
                <div key={mp} className={cx('rounded-xl border p-4 transition', s.publish ? 'border-slate-200' : 'border-slate-100 bg-slate-50 opacity-70')}>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 accent-indigo-600" checked={s.publish} onChange={(e) => setMp(mp, { publish: e.target.checked })} />
                      <MarketplaceBadge name={mp} />
                    </label>
                    {q && s.publish && (
                      <span className={cx('ml-auto text-sm font-semibold tabular-nums', q.netProfit < 0 ? 'text-rose-600' : 'text-emerald-700')}>
                        Net kâr {tl2(q.netProfit)} <span className="text-xs font-normal text-slate-500">(%{(q.marginOnRevenue * 100).toFixed(1)})</span>
                      </span>
                    )}
                  </div>
                  {s.publish && (
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-4 gap-3">
                      <Field label="Bu pazaryerinde fiyat" hint={`Boş = ${Number.isFinite(basePrice) ? tl2(basePrice) : 'ortak fiyat'}`}>
                        <input className={inputClass} inputMode="decimal" value={s.price} placeholder={f.price} onChange={(e) => setMp(mp, { price: e.target.value })} />
                      </Field>
                      <Field label="Komisyon %" hint="Kategorinizin oranı">
                        <input className={inputClass} inputMode="decimal" value={s.commissionRate} onChange={(e) => setMp(mp, { commissionRate: e.target.value })} />
                      </Field>
                      <Field label="Kargo firması">
                        <select className={inputClass} value={s.carrier} onChange={(e) => setMp(mp, { carrier: e.target.value })}>
                          {(CARRIERS_BY_MARKETPLACE[mp] ?? []).map((c) => <option key={c}>{c}</option>)}
                        </select>
                      </Field>
                      <Field label="Kargoya teslim (gün)">
                        <select className={inputClass} value={s.handlingDays} onChange={(e) => setMp(mp, { handlingDays: Number(e.target.value) })}>
                          {[0, 1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>{d === 0 ? 'Aynı gün' : `${d} iş günü`}</option>)}
                        </select>
                      </Field>
                      {(baseOf(mp) === 'trendyol' || baseOf(mp) === 'hepsiburada') && (
                        <div className="md:col-span-4 flex flex-wrap gap-4 text-sm">
                          <label className="flex items-center gap-2"><input type="checkbox" className="accent-indigo-600" checked={s.sameDayTag} onChange={(e) => setMp(mp, { sameDayTag: e.target.checked, ...(e.target.checked ? { handlingDays: 0 } : {}) })} /> Bugün Kargoda etiketi</label>
                          {baseOf(mp) === 'trendyol' && <label className="flex items-center gap-2"><input type="checkbox" className="accent-indigo-600" checked={s.fastTag} onChange={(e) => setMp(mp, { fastTag: e.target.checked })} /> Hızlı Teslimat</label>}
                          <span className="text-xs text-slate-500 flex items-center gap-1"><Info className="w-3.5 h-3.5" /> Etiketler kargo baremini ve platform bedelini etkiler; tablo otomatik güncellenir.</span>
                        </div>
                      )}
                      {baseOf(mp) === 'trendyol' ? (
                        <>
                          <div className="md:col-span-2"><SearchPicker marketplace={mp} kind="categories" label="Trendyol kategorisi *" value={s.category} onChange={(v) => setMp(mp, { category: v, attrs: {}, attrDefs: [] })} placeholder="Örn. toka, kurdele…" /></div>
                          <div className="md:col-span-2"><SearchPicker marketplace={mp} kind="brands" label="Trendyol markası *" value={s.brand} onChange={(v) => setMp(mp, { brand: v })} placeholder={f.brand || 'Marka adı'} /></div>
                          <div className="md:col-span-4"><AttributesForm marketplace={mp} categoryId={s.category?.id ?? null} value={s.attrs} onChange={(v) => setMp(mp, { attrs: v })} onLoaded={(d) => setMp(mp, { attrDefs: d })} /></div>
                        </>
                      ) : baseOf(mp) === 'koctas' ? (
                        <p className="md:col-span-4 text-xs text-slate-500">Koçtaş: ürün, Mirakl kataloğunda barkod ile eşleştirilir. Eşleşmezse Koçtaş paneli üzerinden ürün kartı açılması gerekir.</p>
                      ) : (
                        <>
                          <div className="md:col-span-2">
                            {manualIds[mp] ? (
                              <Field label={`${MARKETPLACE_META[mp].label} kategori numarası${baseOf(mp) === 'etsy' ? '' : ' *'}`} hint="Pazaryeri panelindeki kategori numarası.">
                                <input className={inputClass} value={s.categoryId} onChange={(e) => setMp(mp, { categoryId: e.target.value.trim(), category: null })} />
                              </Field>
                            ) : (
                              <SearchPicker marketplace={mp} kind="categories" label={`${MARKETPLACE_META[mp].label} kategorisi${baseOf(mp) === 'etsy' ? '' : ' *'}`}
                                value={s.category ?? (s.categoryId ? { id: s.categoryId, name: `Kategori #${s.categoryId}` } : null)}
                                onChange={(v) => setMp(mp, { category: v, categoryId: v ? String(v.id) : '' })} placeholder="Örn. toka, kurdele, mum…" />
                            )}
                            <button type="button" className="text-[11px] text-indigo-600 mt-1" onClick={() => setManualIds((x) => ({ ...x, [mp]: !x[mp] }))}>
                              {manualIds[mp] ? 'Listeden arayarak seç' : 'Kategori numarasını elle yaz'}
                            </button>
                          </div>
                          {(baseOf(mp) === 'pazarama' || baseOf(mp) === 'idefix') && (
                            <div className="md:col-span-2">
                              {manualIds[`${mp}:brand`] ? (
                                <Field label={`${MARKETPLACE_META[mp].label} marka numarası *`}>
                                  <input className={inputClass} value={s.brandId} onChange={(e) => setMp(mp, { brandId: e.target.value.trim(), brand: null })} />
                                </Field>
                              ) : (
                                <SearchPicker marketplace={mp} kind="brands" label={`${MARKETPLACE_META[mp].label} markası *`}
                                  value={s.brand ?? (s.brandId ? { id: s.brandId, name: `Marka #${s.brandId}` } : null)}
                                  onChange={(v) => setMp(mp, { brand: v, brandId: v ? String(v.id) : '' })} placeholder={f.brand || 'Marka adı'} />
                              )}
                              <button type="button" className="text-[11px] text-indigo-600 mt-1" onClick={() => setManualIds((x) => ({ ...x, [`${mp}:brand`]: !x[`${mp}:brand`] }))}>
                                {manualIds[`${mp}:brand`] ? 'Listeden arayarak seç' : 'Marka numarasını elle yaz'}
                              </button>
                            </div>
                          )}
                          {baseOf(mp) === 'etsy' && <p className="md:col-span-4 text-xs text-slate-500">Etsy: kategori seçmezseniz API Bağlantıları&apos;ndaki varsayılan kullanılır. Fiyat, mağaza para birimine güncel TCMB kuruyla çevrilir.</p>}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {quotes.data && quotes.data.length > 0 && (
              <div>
                <div className="text-sm font-medium mb-1">Pazaryeri karşılaştırması</div>
                <ProfitTable results={quotes.data.filter((q) => mps[q.marketplace]?.publish)} />
              </div>
            )}
          </div>
          </Section>
          <Section k="review" problems={problems.review}>
          <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5">
            <div className="space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {f.images[0] && <img src={f.images[0]} alt="" className="w-full aspect-[2/3] object-cover rounded-xl border" />}
              <div className="grid grid-cols-4 gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {f.images.slice(1).map((u, i) => <img key={u} src={u} alt="" className="aspect-square object-cover rounded border" title={`${i + 2}. fotoğraf`} />)}
              </div>
              <p className="text-[11px] text-slate-500">{f.images.length} fotoğraf bu sırayla gönderilecek.</p>
            </div>
            <div className="space-y-3 text-sm min-w-0">
              <h3 className="text-lg font-semibold">{f.title}</h3>
              <div className="text-slate-500 break-words">{f.brand} · {f.category} · {hasVariants ? `Ana kod ${f.sku}` : `SKU ${f.sku} · Barkod ${f.barcode}`} · KDV %{f.vatRate} · {f.desi} desi</div>
              {hasVariants && (
                <div className="text-xs text-slate-600 mt-1">
                  <b>{f.variants.rows.length} seçenek:</b> {f.variants.rows.map((r) => `${variantLabel(r.attrs)} (${r.stock || 0} adet)`).join(', ')}
                </div>
              )}
              <div className="flex flex-wrap gap-4">
                <div><div className="text-xs text-slate-500">Satış fiyatı</div><div className="font-semibold">{tl2(n(f.price))}</div></div>
                <div><div className="text-xs text-slate-500">Maliyet</div><div className="font-semibold">{tl2(n(f.costPrice))}</div></div>
                <div><div className="text-xs text-slate-500">Başlangıç stoğu</div><div className="font-semibold">{f.stock} adet</div></div>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-slate-700 bg-slate-50 rounded-lg p-3 max-h-48 overflow-y-auto">{f.description}</pre>
              <div>
                <div className="font-medium mb-1">Yayınlanacak pazaryerleri ({selected.length})</div>
                {quotes.data && <ProfitTable results={quotes.data.filter((q) => mps[q.marketplace]?.publish)} />}
                {!selected.length && <p className="text-slate-500">Pazaryeri seçilmedi — ürün yalnızca stok havuzuna kaydedilecek.</p>}
              </div>
              {quotes.data?.some((q) => mps[q.marketplace]?.publish && q.netProfit < 0) && (
                <div className="text-amber-800 bg-amber-50 rounded-lg p-2 flex gap-2"><AlertTriangle className="w-4 h-4 mt-0.5" />Bazı pazaryerlerinde bu fiyatla zarar ediyorsunuz. Fiyatı Pazaryerleri bölümünde pazaryerine özel yükseltebilirsiniz.</div>
              )}
            </div>
          </div>
          </Section>
        </div>
      </div>

      {/* Alt çubuk: eksikler ve yayınla (Trendyol "Ürünü Onaya Gönder") */}
      <div className="fixed bottom-14 lg:bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex items-center gap-3">
          {allProblems.length ? (
            <button type="button" onClick={() => go(allProblems[0].section)} className="text-left text-xs sm:text-sm text-amber-800 min-w-0">
              <span className="font-semibold">{allProblems.length} eksik bilgi</span>
              <span className="hidden md:inline text-amber-700"> — {allProblems[0].message}</span>
              <span className="block sm:inline sm:ml-1 underline">Göster</span>
            </button>
          ) : <span className="text-sm text-emerald-700 inline-flex items-center gap-1.5"><Check className="w-4 h-4" /> Tüm bilgiler tamam</span>}
          <div className="ml-auto shrink-0">
            <Button loading={saving} disabled={allProblems.length > 0} onClick={submit}><Rocket className="w-4 h-4" />{selected.length ? `Kaydet ve ${selected.length} pazaryerinde yayınla` : 'Kaydet'}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Bölüm kartı: başlık, açıklama, o bölümün eksikleri */
function Section({ k, problems, children }: { k: SectionKey; problems: string[]; children: React.ReactNode }) {
  const meta = SECTIONS.find((x) => x.key === k)!;
  const Icon = meta.icon;
  return (
    <section id={`sec-${k}`} className="scroll-mt-24">
      <Card className="p-4 sm:p-6">
        <div className="flex items-start gap-3 mb-4">
          <span className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 grid place-items-center shrink-0"><Icon className="w-4 h-4" /></span>
          <div className="min-w-0">
            <h2 className="font-semibold text-slate-900">{meta.label}</h2>
            <p className="text-xs text-slate-500">{meta.hint}</p>
          </div>
          {problems.length === 0 && k !== 'review' && <span className="ml-auto text-xs text-emerald-600 inline-flex items-center gap-1"><Check className="w-3.5 h-3.5" />Tamam</span>}
        </div>
        {children}
        {problems.length > 0 && (
          <ul className="mt-4 text-xs text-amber-800 bg-amber-50 rounded-lg p-3 space-y-0.5">{problems.map((p) => <li key={p}>• {p}</li>)}</ul>
        )}
      </Card>
    </section>
  );
}

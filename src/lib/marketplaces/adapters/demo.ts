import type { MarketplaceName } from '../meta';
import { MARKETPLACE_META, ORDER_PREFIX } from '../meta';
import type {
  AdapterResult, CustomerQuestion, MarketplaceAdapter, NormalizedOrder, OrderStatusUpdate, ProductPayload, RemoteProduct, StockUpdate,
} from '../types';

const wait = (min: number, max: number) => new Promise((r) => setTimeout(r, min + Math.random() * (max - min)));

/**
 * Demo / Simülasyon adaptörü.
 * Gerçek API anahtarı girilene kadar (veya FORCE_DEMO_MODE=true iken) tüm pazaryerleri bu adaptörü kullanır.
 * Ağ çağrısı yapmaz; gecikmeyi ve pazaryeri yanıtlarını gerçekçi biçimde taklit eder.
 * Sipariş üretimi /api/simulate üzerinden yapılır; motor aynı akışı (apply_order → stok gönderimi) çalıştırır.
 */
export class DemoAdapter implements MarketplaceAdapter {
  readonly mode = 'demo' as const;
  constructor(readonly name: MarketplaceName) {}

  /** Deneme mağazası: örnek müşteri soruları (yalnızca Trendyol'da, gerçek davranışa benzesin) */
  async fetchQuestions(opts: { answered: boolean }): Promise<CustomerQuestion[]> {
    if (!this.name.startsWith('trendyol')) return [];
    const now = Date.now();
    if (opts.answered) return [
      { id: `${this.name}-a1`, text: 'Ürün pamuklu mu?', customerName: 'S** T**', productTitle: 'Örnek ürün — Pamuk Nevresim', imageUrl: null, productUrl: null, createdAt: new Date(now - 30 * 3600_000).toISOString(), answered: true, answer: 'Merhaba, ürünümüz %100 pamuktur. İyi günler dileriz.', answeredAt: new Date(now - 29.6 * 3600_000).toISOString() },
      { id: `${this.name}-a2`, text: 'Kargoya ne zaman verilir?', customerName: 'E** K**', productTitle: 'Örnek ürün — Waffle Pike', imageUrl: null, productUrl: null, createdAt: new Date(now - 60 * 3600_000).toISOString(), answered: true, answer: 'Siparişiniz 1 iş günü içinde kargoya verilir.', answeredAt: new Date(now - 57 * 3600_000).toISOString() },
    ];
    return [
      { id: `${this.name}-q1`, text: 'Merhaba, bu ürünün kumaşı yıkanınca çeker mi?', customerName: 'A** Y**', productTitle: 'Örnek ürün — Kadife Kırlent Kılıfı 45x45', imageUrl: null, productUrl: null, createdAt: new Date(now - 3 * 3600_000).toISOString(), answered: false, answer: null },
      { id: `${this.name}-q2`, text: 'Siparişim ne zaman kargoya verilir?', customerName: 'M** K**', productTitle: 'Örnek ürün — Waffle Pike', imageUrl: null, productUrl: null, createdAt: new Date(now - 26 * 3600_000).toISOString(), answered: false, answer: null },
    ];
  }

  async answerQuestion(): Promise<AdapterResult> {
    await wait(200, 500);
    return { ok: true, message: 'Cevap gönderildi (deneme mağazası — gerçekte gönderilmedi).' };
  }

  async testConnection(): Promise<AdapterResult> {
    await wait(300, 700);
    return { ok: true, message: `${MARKETPLACE_META[this.name].label}: Demo modu aktif (gerçek API çağrısı yapılmadı).` };
  }

  async createProduct(p: ProductPayload): Promise<AdapterResult> {
    await wait(400, 1200);
    if (!p.category.trim()) {
      return { ok: false, status: 'error', message: 'Kategori eşlemesi eksik (simülasyon).' };
    }
    const prefix = ORDER_PREFIX[this.name];
    return {
      ok: true,
      status: 'active',
      externalId: `${prefix}-${Math.floor(100000 + Math.random() * 900000)}`,
      message: `${MARKETPLACE_META[this.name].at} yayınlandı (simülasyon).`,
    };
  }

  async checkListing(): Promise<AdapterResult> {
    return { ok: true, status: 'active', message: 'Onaylandı (simülasyon).' };
  }

  async updateStock(items: StockUpdate[]): Promise<AdapterResult> {
    await wait(150, 600);
    return { ok: true, message: `${items.length} ürün stoğu güncellendi (simülasyon).` };
  }

  async fetchOrders(): Promise<NormalizedOrder[]> {
    return [];
  }

  async fetchProducts(page: number): Promise<RemoteProduct[]> {
    await wait(300, 700);
    if (page > 0) return [];
    const base = { description: '', brand: 'Örnek Atölye', vatRate: 20, costPrice: 0, images: [] as string[], attributes: {} };
    return [
      { ...base, externalId: 'TY-88112', sku: 'JUT-301', barcode: '8690000001100', title: 'Pamuklu Jüt Kurdele 1 cm x 25 m - Natürel', category: 'Hediye Paketleme', price: 69.9, listPrice: 84.9, stock: 80, costPrice: 22 },
      { ...base, externalId: 'TY-88140', sku: 'MKR-015', barcode: '8690000001117', title: 'Makrome Duvar Süsü - Küçük Boy', category: 'Ev Dekorasyon', price: 249.9, listPrice: 299.9, stock: 30, costPrice: 95 },
      { ...base, externalId: 'TY-88203', sku: 'TRR-044', barcode: '8690000001124', title: 'Sukulent Teraryum Seti (Cam Fanus)', category: 'Bahçe & Bitki', price: 399.9, listPrice: 449.9, stock: 22, costPrice: 160 },
      { ...base, externalId: 'TY-88317', sku: 'KRD-002', barcode: '8690000001131', title: 'Saten Kurdele 2,5 cm x 10 m - Lacivert', category: 'Hediye Paketleme', price: 49.9, listPrice: 59.9, stock: 40, costPrice: 18 },
    ].map((p) => ({ ...p, description: `${p.title} — Trendyol mağazasından aktarıldı.` }));
  }

  async sendInvoiceLink(u: { invoiceNumber: string }): Promise<AdapterResult> {
    return { ok: true, message: `Deneme: fatura ${u.invoiceNumber} pazaryerine bildirilmiş sayıldı (gerçek istek yok).` };
  }

  async updateOrderStatus(u: OrderStatusUpdate): Promise<AdapterResult> {
    await wait(100, 300);
    return { ok: true, message: `[Simülasyon] ${MARKETPLACE_META[this.name].label} sipariş durumu: ${u.status}` };
  }

  async updateProduct(): Promise<AdapterResult> {
    await wait(100, 300);
    return { ok: true, message: `[Simülasyon] ${MARKETPLACE_META[this.name].label} ürün içeriği güncellendi.` };
  }
}

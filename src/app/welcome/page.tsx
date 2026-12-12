import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, BarChart3, Bell, Boxes, CalendarDays, Calculator, Check, FlaskConical, Laptop, Lightbulb, MessageCircleQuestion, Package, RefreshCw, ShieldCheck, ShoppingCart, Smartphone, Sparkles, Truck, Users } from 'lucide-react';
import { BrandMark, BrandName } from '@/components/Brand';
import Reveal from '@/components/Reveal';
import { BRAND } from '@/lib/brand';

export const metadata = { title: `${BRAND.name} — ${BRAND.tagline}`, description: 'Trendyol, Hepsiburada, N11 ve diğer pazaryerlerindeki ürün, stok, sipariş ve kârınızı tek panelden yönetin.' };

// Renkler: kum zemin, koyu petrol yeşili, mercan vurgu
const INK = 'text-[#14232B]';
const MARKETS = ['Trendyol', 'Hepsiburada', 'N11', 'Çiçeksepeti', 'Pazarama', 'idefix', 'Koçtaş', 'Etsy'];

const CAPABILITIES = [
  { icon: Package, t: 'Tek seferde ürün yükleme', d: 'Ürünü bir kez girin; seçtiğiniz bütün pazaryerlerine aynı anda gönderilsin.' },
  { icon: Boxes, t: 'Ortak stok havuzu', d: 'Bir pazaryerinde satılınca stok tüm ilanlarda kendiliğinden düşer.' },
  { icon: ShoppingCart, t: 'Siparişler tek listede', d: 'Sekmeler, filtreler, ürün fotoğrafları ve kargoya kalan süre dakikasıyla.' },
  { icon: Truck, t: 'Kargo etiketi', d: 'Seçtiğiniz siparişlerin etiketlerini tek tuşla yazdırın, yazdırılmayanları görün.' },
  { icon: Calculator, t: 'Gerçek kâr', d: 'Komisyon, kargo, hizmet bedeli ve stopaj sonrası her siparişte net kazancınız.' },
  { icon: BarChart3, t: 'Trendyol tarzı raporlar', d: 'Canlı performans, temel metrikler, en çok satanlar, il ve saat dağılımı.' },
  { icon: Lightbulb, t: 'Size özel öneriler', d: 'Bitmek üzere olan stok, zararına satan ve satışı düşen ürünler.' },
  { icon: MessageCircleQuestion, t: 'Müşteri soruları', d: 'Trendyol sorularını panelden, hazır cevaplarla hızlıca yanıtlayın.' },
  { icon: CalendarDays, t: 'Satış takvimi', d: 'Özel günler, kargo son günleri ve kendi notlarınız tek takvimde.' },
  { icon: Users, t: 'Ekip ve roller', d: 'Personel kâr ve şifreleri göremez; kim ne yaptı kayıtta.' },
  { icon: Bell, t: 'E-posta bildirimleri', d: 'Yeni sipariş, biten stok ve gecikmeler; isterseniz her sabah özet.' },
  { icon: RefreshCw, t: 'Kaybolmayan işlemler', d: 'Gönderilemeyen işlem kayda geçer ve kendiliğinden tekrar denenir.' },
];

const STEPS = [
  { t: 'Ücretsiz hesap açın', d: 'E-posta ve şifreyle 1 dakikada mağazanızı oluşturun. Kurulum, kart veya ek hesap gerekmez.' },
  { t: 'Pazaryerlerinizi bağlayın', d: 'Sattığınız pazaryerlerini seçin; resimli rehberle API bilgilerinizi girin.' },
  { t: 'Ürünlerinizi tek tuşla çekin', d: 'Mevcut ürünleriniz birleştirilerek panele gelir; siparişler kendiliğinden akar.' },
];

/** Giriş yapmamış ziyaretçiler için tanıtım sayfası */
export default function WelcomePage() {
  return (
    <div className={`min-h-screen bg-[#FBF7F1] ${INK} overflow-x-hidden`}>
      {/* Üst çubuk */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[#FBF7F1]/80 border-b border-[#14232B]/5">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3">
          <Link href="/welcome" className="flex items-center gap-2.5 shrink-0"><BrandMark size={34} /><span className="hidden sm:block"><BrandName /></span><span className="sm:hidden font-semibold">{BRAND.name}</span></Link>
          <nav className="hidden md:flex items-center gap-6 ml-10 text-sm text-[#14232B]/70">
            <a href="#ozellikler" className="hover:text-[#14232B]">Özellikler</a>
            <a href="#telefon" className="hover:text-[#14232B]">Telefonda</a>
            <a href="#baslangic" className="hover:text-[#14232B]">Nasıl başlanır</a>
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm">
            <Link href="/login" className="px-3 py-2 rounded-full hover:bg-[#14232B]/5 whitespace-nowrap">Giriş yap</Link>
            <Link href="/signup" className="px-4 py-2 rounded-full bg-[#0F6B63] text-white font-medium hover:bg-[#0B5650] shadow-sm whitespace-nowrap">Ücretsiz başla</Link>
          </div>
        </div>
      </header>

      {/* Giriş bölümü */}
      <section className="relative">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_15%_10%,#CFEDE7_0,transparent_70%),radial-gradient(ellipse_50%_45%_at_90%_30%,#FDE0D3_0,transparent_70%)]" />
        <div className="relative max-w-6xl mx-auto px-4 pt-14 sm:pt-20 pb-10 text-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/80 ring-1 ring-[#14232B]/10 px-3 py-1 text-xs sm:text-sm text-[#0F6B63] shadow-sm">
              <Sparkles className="w-4 h-4 text-[#F26B4F]" /> 8 pazaryeri · tek panel · web sitesinden hemen kullanın
            </span>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="mt-6 font-serif text-4xl sm:text-6xl lg:text-7xl leading-[1.05] tracking-tight max-w-4xl mx-auto">
              Tüm pazarlarınız <span className="italic text-[#0F6B63]">tek kervanda</span><span className="text-[#F26B4F]">.</span>
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-6 text-base sm:text-xl text-[#14232B]/70 max-w-2xl mx-auto leading-relaxed">
              Trendyol&apos;dan Etsy&apos;ye ürün, stok, sipariş ve kârınızı tek yerden yönetin. Bir yerde satış olunca stok her yerde düşsün; her siparişte gerçekten ne kazandığınızı görün.
            </p>
          </Reveal>
          <Reveal delay={240}>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-[#0F6B63] text-white font-semibold px-6 py-3.5 shadow-lg shadow-[#0F6B63]/20 hover:bg-[#0B5650]">Ücretsiz hesap aç <ArrowRight className="w-4 h-4" /></Link>
              <a href="#ozellikler" className="inline-flex items-center gap-2 rounded-full bg-white ring-1 ring-[#14232B]/10 px-6 py-3.5 font-medium hover:ring-[#14232B]/25">Neler yapabiliyoruz?</a>
            </div>
            <p className="mt-3 text-xs text-[#14232B]/50">Kredi kartı gerekmez · Kurulum yok · Tarayıcıdan ve telefondan çalışır</p>
          </Reveal>

          {/* Bilgisayar + telefon görünümü */}
          <Reveal delay={320} className="relative mt-14 sm:mt-16">
            <div className="hidden sm:block"><LaptopFrame src="/welcome/panel-ana-sayfa.jpg" alt="Kervan ana sayfası: satış performansı, aksiyonlar ve son siparişler" /></div>
            <div className="sm:hidden mx-auto w-[70%] max-w-[260px]"><PhoneFrame src="/welcome/telefon-ana-sayfa.jpg" alt="Kervan telefonda" /></div>
            <div className="hidden sm:block absolute -right-2 lg:-right-10 -bottom-10 w-[150px] lg:w-[200px] float-slow">
              <PhoneFrame src="/welcome/telefon-ana-sayfa.jpg" alt="Kervan telefonda" />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Pazaryerleri şeridi */}
      <section className="py-10 border-y border-[#14232B]/5 bg-white/50">
        <p className="text-center text-xs uppercase tracking-[0.2em] text-[#14232B]/45">Bağlanabilen pazaryerleri</p>
        <div className="mt-5 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
          <div className="marquee flex w-max gap-3">
            {[...MARKETS, ...MARKETS].map((m, i) => (
              <span key={i} className="rounded-full bg-white ring-1 ring-[#14232B]/10 px-5 py-2 text-sm sm:text-base font-medium text-[#14232B]/75 whitespace-nowrap">{m}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Öne çıkan özellikler: sırayla kayan bölümler */}
      <div id="ozellikler" className="scroll-mt-20">
        <Feature
          kicker="Yeni ürün"
          title={<>Tek tuşla <span className="italic text-[#0F6B63]">bütün pazaryerlerine</span></>}
          text="Ürün adını, fotoğraflarını, fiyatını ve stoğunu bir kez girin. Kervan seçtiğiniz her pazaryerine kendi kurallarıyla gönderir; renk/beden gibi seçenekler tek ilan altında toplanır."
          points={['Eksik bilgileri gönderimden önce gösterir', 'Her pazaryeri için ayrı sonuç: hangisi yayında, hangisi hata verdi', 'Excel ile toplu ürün yükleme']}
          visual={<PublishVisual />}
        />
        <Feature
          reverse
          kicker="Siparişler"
          title={<>Bütün siparişler <span className="italic text-[#0F6B63]">tek listede</span></>}
          text="Yeni, işleme alınan, kargodaki ve iade siparişler Trendyol paneline benzer sekmelerde. Kargoya kalan süre dakikasıyla, ürün fotoğraflarıyla; mağazaya göre tek dokunuşla süzün."
          points={['Bugün kargolanması gerekenler ve gecikenler en üstte', 'Kargo etiketi yazdırma ve takip', 'Durum değişince pazaryerine kendiliğinden bildirilir']}
          visual={<LaptopFrame src="/welcome/panel-siparisler.jpg" alt="Kervan siparişler ekranı" />}
        />
        <Feature
          kicker="Ortak stok"
          title={<>Bir yerde satıldı, <span className="italic text-[#0F6B63]">her yerde düştü</span></>}
          text="Aynı ürünü birden fazla pazaryerinde — hatta aynı pazaryerindeki iki ayrı mağazanızda — satıyorsanız stok tek havuzdan yönetilir. Fazla satış ve iptal derdi biter."
          points={['Aynı sipariş iki kez gelse bile stok bir kez düşer', 'Güvenlik stoğu: son ürünleri ayırabilirsiniz', 'İptal ve iadede stok geri eklenir']}
          visual={<StockVisual />}
        />
        <Feature
          reverse
          kicker="Raporlar"
          title={<>Rakamlar <span className="italic text-[#0F6B63]">göz önünde</span></>}
          text="Canlı performans, son 6 ay özeti, temel metrikler, en çok satanlar, il ve saat dağılımı, iptal-iade oranları. Komisyon, kargo ve stopaj sonrası gerçek kârınızı görün."
          points={['Bugün / dün saat saat karşılaştırma', 'Excel ile indirme', 'Personel kâr ve maliyet bilgilerini göremez']}
          visual={<LaptopFrame src="/welcome/panel-raporlar.jpg" alt="Kervan rapor özeti" />}
        />
        <Feature
          kicker="Satış takvimi"
          title={<>Özel günleri <span className="italic text-[#0F6B63]">kaçırmayın</span></>}
          text="Anneler Günü, Black Friday, bayramlar ve yılbaşı; yanında kargoya son günü gelen siparişleriniz ve kendi kampanya notlarınız."
          points={['En yakın etkinlikler listesi', 'Bayram öncesi kargo hatırlatması', 'Ekibinizle ortak notlar']}
          visual={<LaptopFrame src="/welcome/panel-takvim.jpg" alt="Kervan satış takvimi" />}
        />
      </div>

      {/* Telefon ve bilgisayar */}
      <section id="telefon" className="scroll-mt-20 relative overflow-hidden bg-[#0E3B38] text-white">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_50%_60%_at_80%_20%,rgba(242,107,79,0.25),transparent_70%),radial-gradient(ellipse_50%_60%_at_10%_90%,rgba(45,190,170,0.25),transparent_70%)]" />
        <div className="relative max-w-6xl mx-auto px-4 py-20 sm:py-28 grid lg:grid-cols-2 gap-12 items-center">
          <Reveal>
            <p className="text-sm uppercase tracking-[0.2em] text-[#8FD9CD]">Her ekranda</p>
            <h2 className="mt-3 font-serif text-4xl sm:text-5xl leading-tight">Bilgisayarda da, <span className="italic text-[#FFB59E]">telefonda da</span> aynı rahatlık.</h2>
            <p className="mt-5 text-white/75 text-lg leading-relaxed">Kervan bir web sitesidir: program kurmanız ya da başka bir hesap açmanız gerekmez. Adresi açın, giriş yapın, işinize bakın.</p>
            <div className="mt-8 grid sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-5">
                <Laptop className="w-6 h-6 text-[#8FD9CD]" />
                <div className="mt-3 font-semibold">Bilgisayara uyumlu</div>
                <p className="mt-1 text-sm text-white/65">Geniş tablolar, filtreler, toplu işlemler ve raporlar.</p>
              </div>
              <div className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-5">
                <Smartphone className="w-6 h-6 text-[#FFB59E]" />
                <div className="mt-3 font-semibold">Telefona uyumlu</div>
                <p className="mt-1 text-sm text-white/65">Alt menü, kart görünümü; siparişe yoldan bile bakın.</p>
              </div>
            </div>
          </Reveal>
          <Reveal delay={150} className="flex justify-center gap-4 sm:gap-6">
            <div className="w-[42%] max-w-[220px] mt-12"><PhoneFrame src="/welcome/telefon-siparisler.jpg" alt="Siparişler telefonda" dark /></div>
            <div className="w-[42%] max-w-[220px]"><PhoneFrame src="/welcome/telefon-raporlar.jpg" alt="Raporlar telefonda" dark /></div>
          </Reveal>
        </div>
      </section>

      {/* Tüm yetenekler */}
      <section className="max-w-6xl mx-auto px-4 py-20 sm:py-28">
        <Reveal className="text-center max-w-2xl mx-auto">
          <p className="text-sm uppercase tracking-[0.2em] text-[#F26B4F]">Hepsi bir arada</p>
          <h2 className="mt-3 font-serif text-4xl sm:text-5xl leading-tight">Bir satıcının ihtiyacı olan her şey</h2>
        </Reveal>
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CAPABILITIES.map(({ icon: Icon, t, d }, i) => (
            <Reveal key={t} delay={(i % 3) * 80}>
              <div className="h-full rounded-3xl bg-white ring-1 ring-[#14232B]/5 p-6 shadow-[0_1px_0_rgba(20,35,43,0.04),0_12px_30px_-18px_rgba(20,35,43,0.25)] hover:-translate-y-1 transition-transform">
                <span className={`w-11 h-11 rounded-2xl grid place-items-center ${i % 2 ? 'bg-[#FDE7DE] text-[#D9553A]' : 'bg-[#DDF1ED] text-[#0F6B63]'}`}><Icon className="w-5 h-5" /></span>
                <h3 className="mt-4 font-semibold text-lg">{t}</h3>
                <p className="mt-1.5 text-sm text-[#14232B]/65 leading-relaxed">{d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Nasıl başlanır */}
      <section id="baslangic" className="scroll-mt-20 bg-white/60 border-y border-[#14232B]/5">
        <div className="max-w-6xl mx-auto px-4 py-20 sm:py-24">
          <Reveal className="text-center">
            <h2 className="font-serif text-4xl sm:text-5xl">Üç adımda başlayın</h2>
          </Reveal>
          <ol className="mt-12 grid md:grid-cols-3 gap-6">
            {STEPS.map((s, i) => (
              <Reveal key={s.t} delay={i * 100}>
                <li className="relative h-full rounded-3xl bg-[#FBF7F1] ring-1 ring-[#14232B]/5 p-7">
                  <span className="font-serif text-6xl text-[#0F6B63]/20 absolute right-6 top-3 select-none">{i + 1}</span>
                  <span className="w-10 h-10 rounded-full bg-[#0F6B63] text-white grid place-items-center font-semibold">{i + 1}</span>
                  <h3 className="mt-4 font-semibold text-lg">{s.t}</h3>
                  <p className="mt-1.5 text-sm text-[#14232B]/65 leading-relaxed">{s.d}</p>
                </li>
              </Reveal>
            ))}
          </ol>
          <Reveal>
            <div className="mt-8 rounded-3xl bg-[#FFF3EC] ring-1 ring-[#F26B4F]/20 p-6 flex flex-col sm:flex-row gap-4 sm:items-center">
              <span className="w-11 h-11 rounded-2xl bg-white text-[#D9553A] grid place-items-center shrink-0"><FlaskConical className="w-5 h-5" /></span>
              <p className="text-sm sm:text-base text-[#14232B]/80"><b>Henüz pazaryeri hesabınız yok mu?</b> Kayıttan sonra <b>deneme mağazasını</b> açın: örnek ürün ve siparişlerle paneli gerçek bir pazaryerine bağlanmadan deneyin.</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Güven */}
      <section className="max-w-6xl mx-auto px-4 py-16">
        <Reveal>
          <div className="grid sm:grid-cols-3 gap-6 text-center">
            {[
              [ShieldCheck, 'Verileriniz size özel', 'Her mağazanın bilgisi ayrı tutulur; API anahtarları şifreli saklanır.'],
              [RefreshCw, 'Panel kapalıyken de çalışır', 'Siparişler ve stok 5 dakikada bir kendiliğinden eşitlenir.'],
              [Check, 'Dürüst gösterim', 'Pazaryerinin vermediği bilgiyi uydurmayız; desteklenmeyeni açıkça yazarız.'],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof ShieldCheck;
              return (
                <div key={t as string}>
                  <I className="w-7 h-7 mx-auto text-[#0F6B63]" />
                  <div className="mt-3 font-semibold">{t as string}</div>
                  <p className="mt-1 text-sm text-[#14232B]/60">{d as string}</p>
                </div>
              );
            })}
          </div>
        </Reveal>
      </section>

      {/* Son çağrı */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0F6B63] to-[#0B4541] text-white px-6 py-14 sm:p-16 text-center">
            <div aria-hidden className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-[#F26B4F]/30 blur-3xl" />
            <div aria-hidden className="absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-[#2DBEAA]/25 blur-3xl" />
            <h2 className="relative font-serif text-4xl sm:text-5xl">Kervanınızı bugün yola çıkarın.</h2>
            <p className="relative mt-4 text-white/75 max-w-xl mx-auto">Ücretsiz hesap açın, pazaryerlerinizi bağlayın, ürünlerinizi tek tuşla panele alın.</p>
            <Link href="/signup" className="relative mt-8 inline-flex items-center gap-2 rounded-full bg-white text-[#0F6B63] font-semibold px-7 py-3.5 hover:bg-[#FBF7F1]">Mağazamı oluştur <ArrowRight className="w-4 h-4" /></Link>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-[#14232B]/10">
        <div className="max-w-6xl mx-auto px-4 py-8 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-[#14232B]/55">
          <span className="flex items-center gap-2"><BrandMark size={22} /> © {new Date().getFullYear()} {BRAND.name}</span>
          <Link href="/legal/terms" className="hover:text-[#14232B]">Kullanım şartları</Link>
          <Link href="/legal/privacy" className="hover:text-[#14232B]">Gizlilik</Link>
          <Link href="/legal/kvkk" className="hover:text-[#14232B]">KVKK aydınlatma</Link>
          <span className="sm:ml-auto text-xs">Görseller örnek verilerle hazırlanmıştır.</span>
        </div>
      </footer>
    </div>
  );
}

function Feature({ kicker, title, text, points, visual, reverse }: { kicker: string; title: ReactNode; text: string; points: string[]; visual: ReactNode; reverse?: boolean }) {
  return (
    <section className="max-w-6xl mx-auto px-4 py-16 sm:py-24 grid lg:grid-cols-[5fr_7fr] gap-10 lg:gap-16 items-center">
      <Reveal className={reverse ? 'lg:order-2' : ''}>
        <p className="text-sm uppercase tracking-[0.2em] text-[#F26B4F]">{kicker}</p>
        <h2 className="mt-3 font-serif text-3xl sm:text-5xl leading-tight">{title}</h2>
        <p className="mt-5 text-[#14232B]/70 text-base sm:text-lg leading-relaxed">{text}</p>
        <ul className="mt-6 space-y-2.5">
          {points.map((p) => (
            <li key={p} className="flex gap-3 text-sm sm:text-base"><span className="mt-0.5 w-5 h-5 rounded-full bg-[#DDF1ED] text-[#0F6B63] grid place-items-center shrink-0"><Check className="w-3.5 h-3.5" /></span>{p}</li>
          ))}
        </ul>
      </Reveal>
      <Reveal delay={120} className={reverse ? 'lg:order-1' : ''}>{visual}</Reveal>
    </section>
  );
}

/** Bilgisayar ekranı çerçevesi */
function LaptopFrame({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="mx-auto max-w-5xl">
      <div className="rounded-t-2xl bg-[#1B2730] p-2 sm:p-3 pb-0 sm:pb-0 shadow-[0_40px_80px_-30px_rgba(20,35,43,0.45)]">
        <div className="flex items-center gap-1.5 px-1 pb-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#F26B4F]" /><span className="w-2.5 h-2.5 rounded-full bg-[#F4B860]" /><span className="w-2.5 h-2.5 rounded-full bg-[#4CC3A5]" />
          <span className="ml-3 flex-1 max-w-xs h-5 rounded-md bg-white/10 text-[10px] text-white/50 grid place-items-center">kervan · panel</span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} loading="lazy" className="block w-full rounded-t-lg bg-white" width={1280} height={800} />
      </div>
      <div className="h-3 sm:h-4 bg-gradient-to-b from-[#C9CED3] to-[#9DA4AB] rounded-b-2xl mx-[-2%]" />
    </div>
  );
}

/** Telefon çerçevesi */
function PhoneFrame({ src, alt, dark }: { src: string; alt: string; dark?: boolean }) {
  return (
    <div className={`relative rounded-[2.2rem] p-2 ${dark ? 'bg-black ring-1 ring-white/15' : 'bg-[#1B2730]'} shadow-[0_30px_60px_-20px_rgba(20,35,43,0.55)]`}>
      <span className="absolute top-3 left-1/2 -translate-x-1/2 w-16 h-4 rounded-full bg-black z-10" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" className="block w-full rounded-[1.7rem] bg-white" width={390} height={844} />
    </div>
  );
}

/** Tek üründen 8 pazaryerine giden yayın çizimi */
function PublishVisual() {
  const colors = ['#E0823F', '#CF6650', '#8A6BBE', '#4F8FD1', '#3FA7A0', '#CDA03D', '#BF5652', '#A97A52'];
  return (
    <div className="relative rounded-[2rem] bg-white ring-1 ring-[#14232B]/5 p-6 sm:p-10 shadow-[0_30px_60px_-30px_rgba(20,35,43,0.35)]">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-8">
        <div className="rounded-2xl bg-[#FBF7F1] ring-1 ring-[#14232B]/10 p-4">
          <div className="aspect-[3/4] rounded-xl bg-gradient-to-br from-[#F7D9C9] via-[#F3E6D6] to-[#DCEFEA] grid place-items-center">
            <Package className="w-10 h-10 text-[#0F6B63]/60" />
          </div>
          <div className="mt-3 h-2.5 rounded-full bg-[#14232B]/15 w-4/5" />
          <div className="mt-2 h-2 rounded-full bg-[#14232B]/10 w-1/2" />
          <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#0F6B63] text-white text-[11px] px-2.5 py-1"><Sparkles className="w-3 h-3" />Yayınla</div>
        </div>
        <div className="flex flex-col items-center gap-1 text-[#0F6B63]">
          {[0, 1, 2].map((i) => <ArrowRight key={i} className="w-5 h-5" style={{ opacity: 0.35 + i * 0.3 }} />)}
        </div>
        <ul className="space-y-2">
          {MARKETS.map((m, i) => (
            <li key={m} className="flex items-center gap-2 rounded-xl bg-[#FBF7F1] ring-1 ring-[#14232B]/5 px-3 py-1.5 text-xs sm:text-sm">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: colors[i] }} />
              <span className="flex-1 truncate">{m}</span>
              <Check className="w-3.5 h-3.5 text-[#0F6B63]" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Ortak stok çizimi: satış → havuz → tüm ilanlar */
function StockVisual() {
  const rows = [['Trendyol', '#E0823F'], ['Trendyol 2. mağaza', '#B8457A'], ['Hepsiburada', '#CF6650'], ['N11', '#8A6BBE']];
  return (
    <div className="rounded-[2rem] bg-gradient-to-br from-[#0F6B63] to-[#0B4541] p-6 sm:p-10 text-white shadow-[0_30px_60px_-30px_rgba(11,69,65,0.6)]">
      <div className="flex items-center gap-3 rounded-2xl bg-white/10 ring-1 ring-white/15 p-4">
        <span className="w-10 h-10 rounded-xl bg-[#F26B4F] grid place-items-center shrink-0"><ShoppingCart className="w-5 h-5" /></span>
        <div className="text-sm"><b>Yeni sipariş</b> · Trendyol<div className="text-white/65 text-xs">Pamuk Nevresim Takımı × 1</div></div>
      </div>
      <div className="flex justify-center py-3 text-white/50"><ArrowRight className="w-5 h-5 rotate-90" /></div>
      <div className="rounded-2xl bg-white text-[#14232B] p-5 text-center">
        <div className="text-xs uppercase tracking-widest text-[#14232B]/50">Ortak stok</div>
        <div className="mt-1 font-serif text-5xl">
          <span className="text-[#14232B]/30 line-through text-3xl align-middle mr-2">20</span>19
        </div>
      </div>
      <div className="flex justify-center py-3 text-white/50"><ArrowRight className="w-5 h-5 rotate-90" /></div>
      <div className="grid grid-cols-2 gap-2">
        {rows.map(([m, c]) => (
          <div key={m} className="flex items-center gap-2 rounded-xl bg-white/10 ring-1 ring-white/10 px-3 py-2 text-xs sm:text-sm">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: c }} />
            <span className="flex-1 truncate">{m}</span><b>19</b>
          </div>
        ))}
      </div>
    </div>
  );
}

# open-ctf

[English](README.md) | Türkçe

[![Next.js 16](https://img.shields.io/badge/Next.js-16-262d36)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-262d36)](https://supabase.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-262d36)](https://www.typescriptlang.org)
[![MIT License](https://img.shields.io/badge/license-MIT-262d36)](LICENSE)

Jeopardy tarzı Capture The Flag etkinlikleri için sade, kendi sunucunuzda
çalışan, markanıza uyarlanabilir platform. Next.js ve Supabase ile
geliştirilmiştir, Node.js çalışan her yerde çalışır.

![Ana sayfa](docs/screenshots/home.png)

## Özellikler

- **Challenge'lar:** kategori, zorluk seviyesi, dosya, ücretsiz veya puan
  karşılığı açılan ipuçları.
- **Skor tablosu:** herkese açık, kendini yenileyen, First Blood ve dondurma
  destekli.
- **Admin paneli:** etkinlik süresi, gönderimleri durdurma, challenge'lar,
  oyuncular, gönderimler ve her admin değişikliğinin kaydı.
- **Adil oyun:** geri alınabilir diskalifiye ve çözüm iptali.
- **Türkçe ve İngilizce:** dil header'dan değişir, saatler her oyuncunun kendi
  saat diliminde görünür.
- **White-label:** ad, görseller, renkler, kurallar ve flag öneki tek dosyada.
- **Taşınabilir:** belirli bir sağlayıcıya bağımlı eklentisi olmayan, kendi
  kendine yeten bir Node.js sunucusu.

## Ekran görüntüleri

| Challenge listesi | Challenge ayrıntısı |
| --- | --- |
| ![Challenge listesi](docs/screenshots/challenges.png) | ![Dosyaları, ipuçları ve flag formuyla bir challenge](docs/screenshots/challenge-detail.png) |

| Skor tablosu | Admin paneli |
| --- | --- |
| ![Skor tablosu](docs/screenshots/scoreboard.png) | ![Admin paneli](docs/screenshots/admin.png) |

## Hızlı başlangıç

Node.js 22.18 veya üzeri ve bir Supabase projesi gerekir.

1. Depoyu klonlayın ve bağımlılıkları kurun:

   ```bash
   git clone <depo-adresi> open-ctf
   cd open-ctf
   npm install
   ```

2. `.env.example` dosyasını `.env.local` olarak kopyalayın ve tüm değerleri
   doldurun:

   | Değişken | Amaç |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase proje adresi |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Herkese açık (anon) anahtar |
   | `SUPABASE_SERVICE_ROLE_KEY` | Yalnızca sunucu için. Asla paylaşmayın. |
   | `FLAG_PEPPER` | Flag hash'leri için sunucu sırrı, en az 32 karakter |

3. Veritabanını [Supabase kurulumu](#supabase-kurulumu) bölümündeki gibi
   hazırlayın.

4. Uygulamayı başlatın ve <http://localhost:3000> adresini açın:

   ```bash
   npm run dev
   ```

5. Kayıt olun, ardından kendinizi [admin](#ilk-admin) yapın.

İsterseniz herkese açık demo challenge'ları bir geliştirme projesine yükleyin:

```bash
npm run seed:demo          # hedef projeyi gösterir
npm run seed:demo apply
npm run seed:demo remove
```

## Supabase kurulumu

1. Yeni bir projede [`supabase/schema.sql`](supabase/schema.sql) dosyasını SQL
   Editor'da bir kez, ardından
   [`supabase/migrations/`](supabase/migrations) içindeki her dosyayı numara
   sırasıyla çalıştırın. Mevcut bir projeyi güncellerken yalnızca eksik
   migration'ları çalıştırın.

2. **Authentication > URL Configuration** altında Site URL'yi ayarlayın ve
   `<adresiniz>/auth/callback` adresini yönlendirme adreslerine ekleyin
   (geliştirme için `http://localhost:3000/auth/callback`).

3. Supabase'in yerleşik e-posta servisi saatte yalnızca birkaç ileti gönderir.
   Yerel geliştirmede **Confirm email** ayarını kapatın, etkinlik için kendi SMTP
   sunucunuzu tanımlayın.

Supabase panelindeki **Add user** formuyla hesap oluşturulamaz: kayıt için
kullanıcı adı ve kuralların kabulü gerekir.

## İlk admin

Normal şekilde kayıt olun, ardından şunu çalıştırın:

```bash
npm run admin:promote kullanici_adiniz
```

Komut `.env.local` içindeki projeyi kullanır ve adresini yazdırır.
`npm run admin:demote` yetkiyi geri alır. Başka bir proje için bunun yerine o
projenin SQL Editor'ında şunu çalıştırın:

```sql
select public.set_user_role('kullanici_adiniz', 'admin');
```

Roller web uygulamasından değiştirilemez. Son adminin yetkisi alınamaz, hesabı
silinemez.

## Marka uyarlama

[`src/config/brand.config.ts`](src/config/brand.config.ts) dosyasını düzenleyin:
ad, varsayılan dil, slogan, görseller, bağlantılar, flag öneki, renkler ve
kurallar.

`public/brand/` klasöründe nötr yer tutucu görseller bulunur. Kendi
görsellerinizle değiştirin, yolunu ve piksel boyutunu `assets` altında belirtin:

| Alan | Göründüğü yer | Yer tutucu | Boyut |
| --- | --- | --- | --- |
| `logo` | header ve tarayıcı sekmesi | `logo.svg` | 128×128 |
| `hero` | ana sayfa | `hero.svg` | 512×256 |
| `notFound` | 404 sayfası ve boş durumlar | `not-found.svg` | 207×128 |

- Tarayıcının gösterebildiği her biçim ve her boyut kullanılabilir. Logo kare
  olmalıdır.
- Bir görseli kaldırmak için alanı `null` yapın.
- Piksel çizimlerin net kalması için alana `pixelated: true` ekleyin.
- Yer tutucuların renkleri dosyanın içindedir. `palette` değişince renkleri
  değişmez.
- Git'e girmesini istemediğiniz görselleri, yok sayılan `.local-brand/`
  klasöründe tutabilirsiniz.

Flag önekini veya `FLAG_PEPPER` değerini değiştirmek mevcut flag hash'lerini
geçersiz kılar.

## Diller

Ziyaretçiler Türkçe ve İngilizce arasında header'dan geçiş yapar, seçimi bir
çerez (`open_ctf_locale`) hatırlar. URL'ler değişmez.

- `brand.config.ts` içindeki `defaultLocale` değerini `"tr"` veya `"en"` yapın.
  Ziyaretçi bir dil seçene kadar geçerlidir. Tarayıcının dili kullanılmaz.
- `brand.config.ts` içindeki metinler ya her dil için tek bir metindir ya da
  `{ tr: "…", en: "…" }` biçimindedir.
- Diğer tüm metinler [`src/i18n/messages/`](src/i18n/messages) altındadır.
  `npm test`, iki dilde aynı anahtarların ve yer tutucuların bulunduğunu denetler.
- Challenge başlıkları, açıklamaları, kategorileri ve ipuçları girildiği gibi
  görünür.
- Doğrulama e-postalarını Supabase gönderir. Çevirilerini Supabase panelinde
  **Authentication > Email Templates** altında yapın.

## Etkinlik yönetimi

Adminler header'da bir **Admin** bağlantısı görür. Diğer herkes o adreste 404
sayfasıyla karşılaşır. Paneldeki saatler UTC'dir; etkinlik saati alanları değeri
kendi saat diliminizde de gösterir.

- **Etkinlik:** başlangıç ve bitiş, gönderimleri durdurma, skor dondurma ve canlı
  sıralama. Challenge'lar etkinlik başlayana kadar gizli kalır.
- **Challenge'lar:** taslak oluşturun, flag'i belirleyin, ipucu ve dosya ekleyin,
  ardından yayınlayın. Kaydedilen flag değiştirilebilir ama tekrar gösterilmez.
  Değiştirmek mevcut çözümleri etkilemez. Bir challenge en fazla 50 MB'lık 10
  dosya içerebilir.
- **Oyuncular:** bir oyuncuyu diskalifiye edin veya tek bir çözümü iptal edin.
  İkisi de geri alınabilir.
- **Gönderimler:** kimin ne zaman flag gönderdiği ve doğru olup olmadığı.
  Gönderilen metin saklanmaz.

Dondurma, sonraki çözümleri bir admin tabloyu açana kadar skor tablosundan,
profillerden, First Blood kayıtlarından ve çözüm sayılarından gizler. Oyuncular
kendi skorlarını ve çözümlerini görmeye devam eder. Diskalifiye edilen oyuncular
ve iptal edilen çözümler, dondurma sırasında bile hemen kaybolur.

Yayından kaldırılan bir challenge; ipuçları ve dosyalarıyla birlikte tüm
sayfalardan ve skorlardan çıkar. Silmek, çözümlerini de kalıcı olarak siler.

## Yayına alma

`npm run build`, `.next/standalone` içinde kendi kendine yeten bir sunucu
oluşturur. `NEXT_PUBLIC_` değişkenleri build sırasında sabitlenir.
`SUPABASE_SERVICE_ROLE_KEY` ve `FLAG_PEPPER` değerlerini sunucu başlarken verin.

`public` klasörünü `.next/standalone/public`, `.next/static` klasörünü
`.next/standalone/.next/static` konumuna kopyalayın, ardından
`node .next/standalone/server.js` komutunu çalıştırın.

Uygulamanın önündeki reverse proxy, `/api/admin/challenges/` altında 50 MB'lık
istek gövdelerini kabul etmelidir; aksi halde dosya yüklemeleri başarısız olur
(nginx'te `client_max_body_size`).

## Güvenlik

- **Flag'ler** yalnızca `HMAC-SHA256(FLAG_PEPPER, salt || flag)` olarak,
  oyuncuların erişemediği bir tabloda saklanır ve yalnızca sunucuda doğrulanır.
- **Hız sınırı:** her hesap dakikada en fazla 5 yanlış flag gönderebilir. Flag'ler
  yine de tahmin edilemez olmalıdır.
- **Veritabanı:** her tabloda row level security açıktır; yetkiler yalnızca
  tarayıcının ihtiyaç duyduğu yerlerde, açıkça verilir.
- **Admin erişimi** her sayfa ve API isteğinde veritabanından kontrol edilir, bu
  yüzden yetki kaldırma hemen geçerli olur.
- **İpuçları:** kilitli bir ipucunun metni yalnızca adminlere gönderilir.
- **Dosyalar** her zaman indirme olarak, 60 saniyede geçersizleşen imzalı
  adreslerle sunulur.
- **Herkese açık veriler:** skor tablosu kullanıcı adlarını, skorları ve çözüm
  zamanlarını gösterir. Oyuncu profilleri giriş gerektirir.

Gerçek challenge'ları asla commit etmeyin. `/private/` klasörü git tarafından yok
sayılır.

Güvenlik açıklarını [SECURITY.md](SECURITY.md) dosyasındaki gibi özel olarak
bildirin.

## Lisans

[MIT](LICENSE)

# Siirt Fıstığı Alım ve Üretici Ödeme Sistemi (BMH-405 Dönem Projesi)

- **Ogrenci:** Munir El Hannus (220304107)
- **Proje:** Siirt Fıstığı Alım ve Üretici Ödeme Sistemi
- **Teknolojiler:** Next.js (TypeScript), PostgreSQL, Prisma, Tailwind CSS

## Projenin Amaci
Bir alım firması veya kooperatifin üreticilerden fıstık teslim aldığı, tartım ve kalite süreçlerini yönettiği ve üretici ödemelerini takip ettiği web tabanlı veritabanı uygulamasıdır.

### Kapsanan Konular
- Üretici kaydı
- Kantar tartımı
- Kalite sınıflandırması
- Günlük fiyat
- Avans ve kesintiler
- Ödeme
- Depo stoku
- Raporlama

## Kurulum ve Calistirma
```bash
npm install
cp .env.example .env
# .env icindeki DATABASE_URL degerini kendi PostgreSQL baglantinizla guncelleyin
npx prisma generate
npx prisma db push
npx tsx ./prisma/seed.ts
npm run dev
```

## Giris Bilgileri
- **Yonetici:** `yonetici` / `123456`
- **KantarPersoneli:** `kantar` / `123456`
- **KalitePersoneli:** `kalite` / `123456`
- **MuhasebePersoneli:** `muhasebe` / `123456`
- **DepoSorumlusu:** `depo` / `123456`

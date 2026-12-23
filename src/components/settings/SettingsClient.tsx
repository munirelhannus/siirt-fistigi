"use client";

import Link from "next/link";
import { Settings, ShieldCheck, Scale, Wallet, Warehouse, ArrowUpRight } from "lucide-react";

type SettingsUser = {
  userId?: number | string;
  username?: string;
  fullName?: string;
  role?: string;
};

export function SettingsClient({ user }: { user?: SettingsUser }) {
  const role = user?.role ?? "-";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2ECE6] bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-[#0E6B3A]" />
            <h2 className="text-lg font-bold text-[#14261C]">Sistem Ayarları ve Kurallar</h2>
          </div>
          <p className="mt-1 text-xs text-[#68786F]">
            Oturum bilgileri, aktif rol yetkileri ve Siirt Fıstığı alım/ödeme sisteminin temel iş kuralları.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#E6F4EC] px-3.5 py-2 text-xs font-semibold text-[#0E6B3A] hover:bg-[#D4ECDE]"
        >
          Ana Sayfa
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0E6B3A]" />
            <h3 className="text-sm font-bold text-[#14261C]">Oturum ve Yetki Özeti</h3>
          </div>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-[#F0F4F2] py-1.5">
              <dt className="text-[#68786F]">Ad Soyad</dt>
              <dd className="font-semibold text-[#14261C]">{user?.fullName ?? "-"}</dd>
            </div>
            <div className="flex justify-between border-b border-[#F0F4F2] py-1.5">
              <dt className="text-[#68786F]">Kullanıcı Adı</dt>
              <dd className="font-medium text-[#3F5A4A]">{user?.username ?? "-"}</dd>
            </div>
            <div className="flex justify-between py-1.5">
              <dt className="text-[#68786F]">Aktif Rol</dt>
              <dd className="rounded-full bg-[#EEF5F0] px-2.5 py-0.5 font-semibold text-[#0E6B3A]">
                {role}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#0E6B3A]" />
            <h3 className="text-sm font-bold text-[#14261C]">Birim ve Hassasiyet Standartları</h3>
          </div>
          <ul className="space-y-2 text-xs text-[#3F5A4A]">
            <li>• Ağırlık birimi: <strong>kg</strong> (Net = Brüt - Dara &gt; 0)</li>
            <li>• Para birimi: <strong>TL</strong> (2 ondalık basamak hassasiyeti)</li>
            <li>• Fiyat sabitleme: Teslimat onay anında uygulanır; geçmiş onaylı kayıtlar değişmez.</li>
            <li>• Kalite sınıfı: Yalnızca fiyat güncellenir; isim düzenleme ve silme kapalıdır.</li>
          </ul>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#0E6B3A]" />
            <h3 className="text-sm font-bold text-[#14261C]">Mali ve Ödeme Kuralları</h3>
          </div>
          <ul className="space-y-2 text-xs text-[#3F5A4A]">
            <li>• Ürün tutarı = Net × Birim fiyat</li>
            <li>• Net ödeme = Ürün tutarı - Avans - Kesintiler (kesinti gerekçesi zorunlu)</li>
            <li>• Eksi ödeme ve bakiye aşımı engellenir; tamamlanmış mali kayıtlar doğrudan silinmez.</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <Warehouse className="h-4 w-4 text-[#0E6B3A]" />
            <h3 className="text-sm font-bold text-[#14261C]">Stok ve Denetim (Audit)</h3>
          </div>
          <ul className="space-y-2 text-xs text-[#3F5A4A]">
            <li>• Stok girişi teslimat onayında, ters hareket iptalde otomatik oluşur.</li>
            <li>• Negatif stok engellenir; kritik değişiklik ve iptaller gerekçeyle AuditLogs kaydına alınır.</li>
          </ul>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
        <h3 className="mb-2 text-sm font-bold text-[#14261C]">
          Teslimat ID (#2 / #4) İdempotent Kayıt Örneği
        </h3>
        <p className="mb-3 text-xs text-[#68786F]">
          Stok ve onay takibi üretici adına değil, benzersiz teslimat numarasına (deliveryId) göre yapılır; aynı isimli kayıtlarda karışıklığı önlemek için listede #ID esas alınır.
        </p>
        <div className="grid gap-3 text-xs md:grid-cols-3">
          <div className="rounded-xl bg-[#F6FAF7] p-3">
            <div className="font-semibold text-[#0E6B3A]">1. Onay (#2)</div>
            <div className="mt-1 text-[#3F5A4A]">
              StockMovement (Giris) oluşturulur, stockPosted = true ve birim fiyat sabitlenir.
            </div>
          </div>
          <div className="rounded-xl bg-[#F6FAF7] p-3">
            <div className="font-semibold text-[#0E6B3A]">2. Tekrar Onay (#2)</div>
            <div className="mt-1 text-[#3F5A4A]">
              Aynı deliveryId için kayıt bulunduğundan mevcut teslimat döner; stok iki kez eklenmez.
            </div>
          </div>
          <div className="rounded-xl bg-[#F6FAF7] p-3">
            <div className="font-semibold text-[#0E6B3A]">Aynı Gün 2. Teslimat (#4)</div>
            <div className="mt-1 text-[#3F5A4A]">
              Farklı deliveryId olduğu için bağımsız Giris hareketi ve kendi kilitli fiyatı oluşur.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

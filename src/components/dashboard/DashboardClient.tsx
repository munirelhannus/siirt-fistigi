"use client";
import { PaymentsClient } from "@/components/payments/PaymentsClient";
import ReportsClient from "@/components/reports/ReportsClient";
import { QualityClient } from "@/components/quality/QualityClient";
import { PricingClient } from "@/components/pricing/PricingClient";
import { WarehouseClient } from "@/components/warehouse/WarehouseClient";
import { UsersClient } from "@/components/users/UsersClient";
import { SettingsClient } from "@/components/settings/SettingsClient";
import { ProducersClient } from "@/components/producers/ProducersClient";



import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  Users,
  Package,
  Wallet,
  Warehouse,
  ArrowRight,
  FileText,
  Zap,
  UserPlus,
  Scale,
  CreditCard,
  BarChart3,
  X,
} from "lucide-react";
import { Sidebar } from "./Sidebar";
import { MonthlyPurchaseChart, QualityDonutChart } from "./Charts";
import { ROLE_NAV_ACCESS, SessionUser } from "./types";

interface RawApiResponse {
  producers?: Array<Record<string, unknown>>;
  deliveries?: Array<{
    deliveryId: number | string;
    deliveryDate?: string;
    createdAt?: string;
    netWeight?: number | string;
    unitPrice?: number | string;
    totalAmount?: number | string;
    status?: string;
    qualityName?: string | null;
    producer?: { firstName?: string; lastName?: string } | null;
  }>;
  stockBalances?: Array<{
    qualityId: number;
    qualityName?: string | null;
    availableQuantity?: number | string;
  }>;
  payments?: Array<{
    paymentId: number | string;
    amount?: number | string;
    paymentDate?: string;
    createdAt?: string;
  }>;
  auditLogs?: Array<{
    logId: number | string;
    createdAt?: string;
  }>;
}

const MONTH_NAMES = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const SLICE_COLORS = ["#0E6B3A", "#E6A817", "#D4C9A8", "#3E4DB8", "#2B8A6E"];
const SECTION_LABELS: Record<string, string> = {
  producers: "Üretici Yönetimi",
  deliveries: "Teslimat İşlemleri",
  quality: "Kalite Yönetimi",
  pricing: "Fiyat Yönetimi",
  payments: "Ödeme İşlemleri",
  warehouse: "Depo ve Stok",
  reports: "Raporlar",
  users: "Kullanıcı Yönetimi",
  settings: "Ayarlar",
};

export function DashboardClient({ initialUser }: { initialUser: SessionUser }) {
  const searchParams = useSearchParams();
  const activeSection = searchParams.get("section") ?? "";
  const isSubSection = ["quality", "pricing", "warehouse", "reports", "users", "settings"].includes(activeSection);

  const [raw, setRaw] = useState<RawApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [heroImgOk, setHeroImgOk] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/overview", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || `Oturum veya erişim hatası (${res.status})`);
        }
        return res.json();
      })
      .then((payload: RawApiResponse) => {
        if (active) {
          setRaw(payload);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

    const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    window.location.href = "/login";
  };
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  };

  const computed = useMemo(() => {
    const producers = raw?.producers ?? [];
    const deliveries = raw?.deliveries ?? [];
    const stockBalances = raw?.stockBalances ?? [];
    const payments = raw?.payments ?? [];
    const auditLogs = raw?.auditLogs ?? [];

    const totalProducers = producers.length;
    const totalDeliveryKg = deliveries.reduce((acc, d) => acc + (Number(d.netWeight) || 0), 0);
    const totalPaymentsTl = payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const warehouseStockKg = stockBalances.reduce((acc, b) => acc + (Number(b.availableQuantity) || 0), 0);

    const monthTotals = Array.from({ length: 12 }, () => ({ purchaseKg: 0, paymentTl: 0 }));
    let latestMonthIdx = new Date().getMonth();

    for (const d of deliveries) {
      const dt = new Date(d.deliveryDate || d.createdAt || Date.now());
      const m = dt.getMonth();
      monthTotals[m].purchaseKg += Number(d.netWeight) || 0;
      latestMonthIdx = m;
    }
    for (const p of payments) {
      const dt = new Date(p.paymentDate || p.createdAt || Date.now());
      const m = dt.getMonth();
      monthTotals[m].paymentTl += Number(p.amount) || 0;
    }

    const windowMonths = Array.from({ length: 6 }, (_, offset) => {
      const idx = (latestMonthIdx - 5 + offset + 12) % 12;
      return {
        month: MONTH_NAMES[idx],
        purchaseKg: Math.round(monthTotals[idx].purchaseKg),
        paymentTl: Math.round(monthTotals[idx].paymentTl),
      };
    });

    const qualityTotals = new Map<string, number>();
    for (const d of deliveries) {
      const q = d.qualityName || "Diğer";
      qualityTotals.set(q, (qualityTotals.get(q) ?? 0) + (Number(d.netWeight) || 0));
    }
    const qualitySum = Array.from(qualityTotals.values()).reduce((a, b) => a + b, 0);
    const qualityDistribution = Array.from(qualityTotals.entries()).map(([label, kg], idx) => ({
      label,
      percentage: qualitySum > 0 ? Math.round((kg / qualitySum) * 100) : 0,
      color: SLICE_COLORS[idx % SLICE_COLORS.length],
    }));

    const recentDeliveries = deliveries.map((d) => {
      const dt = new Date(d.deliveryDate || d.createdAt || Date.now());
      const year = dt.getFullYear();
      const idStr = String(d.deliveryId).padStart(4, "0");
      const fullName = `${d.producer?.firstName ?? ""} ${d.producer?.lastName ?? ""}`.trim() || "-";
      return {
        deliveryId: Number(d.deliveryId),
        code: `T-${year}-${idStr}`,
        producerName: fullName,
        date: dt.toLocaleDateString("tr-TR"),
        netWeightKg: Number(d.netWeight) || 0,
        qualityName: d.qualityName || "-",
        unitPriceTl: Number(d.unitPrice) || 0,
        totalAmountTl: Number(d.totalAmount) || 0,
        status: d.status || "-",
      };
    });

    const lastLogDate = auditLogs[0]?.createdAt
      ? new Date(auditLogs[0].createdAt).toLocaleString("tr-TR")
      : "-";

    return {
      totalProducers,
      totalDeliveryKg: Math.round(totalDeliveryKg),
      totalPaymentsTl: Math.round(totalPaymentsTl),
      warehouseStockKg: Math.round(warehouseStockKg),
      monthlySeries: windowMonths,
      qualityDistribution,
      recentDeliveries,
      unreadNotifications: Math.min(auditLogs.length, 9),
      lastLoginAt: lastLogDate,
    };
  }, [raw]);

  const filteredDeliveries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return computed.recentDeliveries.slice(0, 8);
    return computed.recentDeliveries
      .filter(
        (d) =>
          d.code.toLowerCase().includes(q) ||
          d.producerName.toLowerCase().includes(q) ||
          d.qualityName.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [computed.recentDeliveries, search]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F6F5] p-6 flex items-center justify-center text-[#1B4332]">
        <div className="rounded-xl bg-white px-6 py-4 shadow-sm border border-[#E3EAE6] text-sm font-medium">
          Gösterge paneli yükleniyor...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#F4F6F5] p-6 flex items-center justify-center">
        <div className="max-w-md rounded-2xl bg-white p-6 shadow-sm border border-red-200 text-center space-y-3">
          <div className="text-base font-bold text-red-700">Erişim Hatası</div>
          <p className="text-sm text-[#4A5D52]">{error}</p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-lg bg-[#0B4F2C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#083D22]"
          >
            Giriş Sayfasına Git
          </Link>
        </div>
      </div>
    );
  }

  const role = initialUser.role;
  const canSeeProducers = ROLE_NAV_ACCESS.producers.includes(role);
  const canSeeDeliveries = ROLE_NAV_ACCESS.deliveries.includes(role);
  const canSeePayments = ROLE_NAV_ACCESS.payments.includes(role);
  const canSeeWarehouse = ROLE_NAV_ACCESS.warehouse.includes(role);
  const canSeeReports = ROLE_NAV_ACCESS.reports.includes(role);

  const kpis = [
    {
      label: "Toplam Üretici",
      value: computed.totalProducers.toLocaleString("tr-TR"),
      href: "/dashboard?section=producers",
      allowed: canSeeProducers,
      bg: "bg-[#E6F4EC]",
      iconBg: "bg-[#BCE3CC] text-[#146C3C]",
      accent: "text-[#146C3C]",
      Icon: Users,
    },
    {
      label: "Toplam Teslimat",
      value: `${computed.totalDeliveryKg.toLocaleString("tr-TR")} kg`,
      href: "/dashboard?section=deliveries",
      allowed: canSeeDeliveries,
      bg: "bg-[#FDF2DF]",
      iconBg: "bg-[#F4D39B] text-[#A86A14]",
      accent: "text-[#A86A14]",
      Icon: Package,
    },
    {
      label: "Toplam Ödeme",
      value: `${computed.totalPaymentsTl.toLocaleString("tr-TR")} TL`,
      href: "/dashboard?section=payments",
      allowed: canSeePayments,
      bg: "bg-[#E5F4EB]",
      iconBg: "bg-[#B8E2C8] text-[#116A39]",
      accent: "text-[#116A39]",
      Icon: Wallet,
    },
    {
      label: "Depo Stoku",
      value: `${computed.warehouseStockKg.toLocaleString("tr-TR")} kg`,
      href: "/dashboard?section=warehouse",
      allowed: canSeeWarehouse,
      bg: "bg-[#ECEEFC]",
      iconBg: "bg-[#CFD4F7] text-[#3E4DB8]",
      accent: "text-[#3E4DB8]",
      Icon: Warehouse,
    },
  ];

  const quickActions = [
    {
      label: "Yeni Üretici Kaydı",
      allowed: role === "Yonetici",
      bg: "bg-[#E4F3EA] text-[#125C33] hover:bg-[#D5ECDF]",
      Icon: UserPlus,
      onClick: () => { window.location.href = "/dashboard?section=producers"; },
    },
    {
      label: "Teslimat Kaydı Oluştur",
      allowed: (role === "Yonetici" || role === "KantarPersoneli"),
      bg: "bg-[#FDF1DC] text-[#9A5E0F] hover:bg-[#F9E5C1]",
      Icon: Scale,
      onClick: () => { window.location.href = "/dashboard/deliveries"; },
    },
    {
      label: "Ödeme Yap",
      allowed: (role === "Yonetici" || role === "MuhasebePersoneli"),
      bg: "bg-[#ECEEFC] text-[#3948B5] hover:bg-[#DFE3F9]",
      Icon: CreditCard,
      href: "/dashboard/payments",
    },
    {
      label: "Rapor Al",
      allowed: (role === "Yonetici" || role === "MuhasebePersoneli" || role === "DepoSorumlusu"),
      bg: "bg-[#E5F4EB] text-[#126638] hover:bg-[#D4ECDE]",
      Icon: BarChart3,
      onClick: () => { window.location.href = "/dashboard?section=reports"; },
    },
  ];

  return (
    <div className={`min-h-screen flex bg-[#F4F6F5] text-[#14261C] ${isSubSection ? "sub-section-active" : ""}`}>
      <Sidebar
        role={role}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        activeKey={activeSection && SECTION_LABELS[activeSection] ? activeSection : "dashboard"}
        onBlockedNav={(label) => showToast(`${label} için yetkiniz bulunmuyor.`)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 bg-white px-4 lg:px-6 border-b border-[#E6ECE8]">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-[#24362C] hover:bg-[#F0F4F2]"
              aria-label="Menüyü aç"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#7A8A82] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Üretici adı veya işlem no ile arayın..."
                className="w-full rounded-full bg-[#F1F4F2] pl-10 pr-4 py-2 text-sm text-[#14261C] placeholder:text-[#7A8A82] focus:outline-none focus:ring-2 focus:ring-[#0E6B3A]/30"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => showToast(`Son ${computed.unreadNotifications} işlem kaydı mevcut.`)}
              className="relative rounded-full p-2 text-[#24362C] hover:bg-[#F1F4F2]"
              aria-label="Bildirimler"
            >
              <Bell className="h-5 w-5" />
              {computed.unreadNotifications > 0 && (
                <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                  {computed.unreadNotifications}
                </span>
              )}
            </button>

            <div className="flex items-center gap-2.5 pl-2 border-l border-[#E6ECE8]">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0E6B3A] text-xs font-bold text-white">
                {initialUser.fullName
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-sm font-semibold text-[#14261C]">{initialUser.fullName}</div>
                <div className="text-xs text-[#68786F]">{role}</div>
              </div>
              <ChevronDown className="h-4 w-4 text-[#68786F]" />
            </div>
          </div>
          <button type="button" onClick={handleLogout} className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100">Çıkış Yap</button>
</header>

        <main className="flex-1 p-4 lg:p-6 space-y-5 max-w-[1440px] w-full mx-auto">
          {toast && (
            <div className="rounded-xl bg-[#0B4F2C] px-4 py-2.5 text-sm text-white shadow">
              {toast}
            </div>
          )}

          {activeSection === "producers" ? (
            <ProducersClient initialUser={initialUser} />
          ) : activeSection === "payments" ? (
            <PaymentsClient user={initialUser} />
) : (
            activeSection === "settings" ? (
            <SettingsClient user={initialUser} />
          ) : activeSection === "users" ? (
            <UsersClient userRole={initialUser.role} />
          ) : activeSection === "warehouse" ? (
            <WarehouseClient />
          ) : activeSection === "pricing" ? (
            <PricingClient userRole={initialUser.role} />
          ) : activeSection === "quality" ? (
            <QualityClient userRole={initialUser.role} />
          ) : activeSection === "reports" ? (
            <ReportsClient />
          ) : activeSection && SECTION_LABELS[activeSection] && (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      Seçili bölüm: <strong>{SECTION_LABELS[activeSection]}</strong> — modül ekranı bir sonraki aşamada bağlanacak.
    </div>
  )
)}

          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#DCEBE2] via-[#EBF2E6] to-[#F3E5C8] px-6 py-7 border border-[#DFEAE3]">
            {heroImgOk && (
              <>
                <img
                  src="/images/hero-pistachio.jpeg"
                  alt="Siirt Fıstığı"
                  onError={() => setHeroImgOk(false)}
                  className="pointer-events-none absolute inset-y-0 right-0 h-full w-full sm:w-2/3 object-cover object-right opacity-95"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#E4EFE8] via-[#E4EFE8]/75 to-transparent" />
              </>
            )}
            <div className="relative z-10 max-w-2xl">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123A24]">
                Hoş Geldiniz, {initialUser.fullName}
              </h1>
              <p className="mt-1 text-sm text-[#3F5A4A]">
                Siirt Fıstığı Alım ve Üretici Ödeme Sistemi
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {kpis.map(({ label, value, href, allowed, bg, iconBg, accent, Icon }) => (
              <div
                key={label}
                className={`rounded-2xl ${bg} p-4 border border-black/5 flex flex-col justify-between gap-3`}
              >
                <div className="flex items-center gap-3.5">
                  <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#4A5D52]">{label}</div>
                    <div className="text-xl font-extrabold text-[#14261C] truncate">
                      {allowed ? value : "Yetki Yok"}
                    </div>
                  </div>
                </div>
                <div className="border-t border-black/10 pt-2 flex justify-end">
                  {allowed ? (
                    <Link
                      href={href}
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${accent} hover:underline`}
                    >
                      Detayları Gör <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <span className="text-xs text-[#68786F]">Kısıtlı</span>
                  )}
                </div>
              </div>
            ))}
          </section>

          <section className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2">
              <MonthlyPurchaseChart data={computed.monthlySeries} />
            </div>
            <QualityDonutChart
              totalKg={computed.totalDeliveryKg}
              slices={computed.qualityDistribution}
            />
          </section>

          <section className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2 rounded-2xl bg-white p-5 shadow-sm border border-[#E6ECE8]">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#0E6B3A]" />
                  <h2 className="text-base font-bold text-[#14261C]">Son Teslimatlar</h2>
                </div>
                {canSeeDeliveries && (
                  <Link
                    href="/dashboard?section=deliveries"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E6B3A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#094D29]"
                  >
                    Tümünü Gör <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E6ECE8] text-xs font-semibold text-[#5A6B62]">
                      <th className="py-2.5 pr-3">İşlem No</th>
                      <th className="py-2.5 px-3">Üretici</th>
                      <th className="py-2.5 px-3">Tarih</th>
                      <th className="py-2.5 px-3">Net Ağırlık</th>
                      <th className="py-2.5 px-3">Kalite</th>
                      <th className="py-2.5 px-3">Birim Fiyat</th>
                      <th className="py-2.5 px-3">Toplam Tutar</th>
                      <th className="py-2.5 pl-3">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4F2]">
                    {filteredDeliveries.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-xs text-[#68786F]">
                          Kayıt bulunamadı.
                        </td>
                      </tr>
                    ) : (
                      filteredDeliveries.map((row) => (
                        <tr key={row.deliveryId} className="hover:bg-[#F8FAF9]">
                          <td className="py-2.5 pr-3 font-medium text-[#14261C] whitespace-nowrap">
                            {row.code}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{row.producerName}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-[#5A6B62]">{row.date}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {row.netWeightKg.toLocaleString("tr-TR")} kg
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap font-medium">
                            {row.qualityName}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {row.unitPriceTl.toLocaleString("tr-TR")} TL
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap font-semibold">
                            {row.totalAmountTl.toLocaleString("tr-TR")} TL
                          </td>
                          <td className="py-2.5 pl-3 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                row.status.includes("Onay")
                                  ? "bg-[#E2F3E9] text-[#156C3C]"
                                  : "bg-[#FDF0D5] text-[#A46710]"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 shadow-sm border border-[#E6ECE8] flex flex-col">
              <div className="mb-4 flex items-center gap-2">
                <Zap className="h-4 w-4 text-[#E6A817]" />
                <h2 className="text-base font-bold text-[#14261C]">Hızlı İşlemler</h2>
              </div>

              <div className="grid grid-cols-2 gap-3 flex-1">
                {quickActions.map(({ label, allowed, bg, Icon, onClick }) => (
                  <button
                    key={label}
                    type="button"
                    disabled={!allowed}
                    onClick={onClick}
                    className={`flex flex-col items-center justify-center gap-2 rounded-xl p-4 text-center text-xs font-bold transition ${
                      allowed
                        ? bg
                        : "bg-gray-100 text-gray-400 cursor-not-allowed"
                    }`}
                  >
                    <Icon className="h-6 w-6" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
          <style>{`.sub-section-active .dashboard-overview-blocks { display: none !important; }`}</style>
      </main>

        <footer className="bg-white border-t border-[#E6ECE8] px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#68786F]">
          <div>© 2026 Siirt Fıstığı Yönetim Sistemi. Tüm hakları saklıdır.</div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
            <span>Sistem Aktif | Son İşlem: {computed.lastLoginAt}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}




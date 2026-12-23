"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Warehouse, RefreshCw, ArrowUpRight, Search } from "lucide-react";

type QualityStockRow = {
  qualityId: number;
  qualityName: string;
  availableStockKg: number;
  deliveryCount: number;
  activeUnitPrice: number | null;
};

type MovementRow = {
  movementId: number;
  deliveryId?: number | null;
  qualityId: number;
  movementType: string;
  quantity: number | string;
  reason?: string | null;
  description?: string | null;
  createdAt: string;
  quality?: { qualityName?: string | null } | null;
  creator?: { fullName?: string | null } | null;
};

function formatMovementDate(raw?: string | null) {
    if (!raw) return "-";
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleString("tr-TR");
  }

function formatSafeMovementDate(item: unknown): string {
  const r = (item ?? {}) as Record<string, unknown>;
  const raw = r.createdAt ?? r.movementDate ?? r.date ?? null;
  if (!raw) return "-";
  const d = raw instanceof Date ? raw : new Date(String(raw));
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function WarehouseClient() {
  const [qualities, setQualities] = useState<QualityStockRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [qRes, mRes] = await Promise.all([
        fetch("/api/qualities", { cache: "no-store" }),
        fetch("/api/stock/movements", { cache: "no-store" }),
      ]);
      if (!qRes.ok) throw new Error("Stok bakiyeleri alınamadı.");
      const qData = await qRes.json();
      setQualities(Array.isArray(qData?.qualities) ? qData.qualities : []);

      if (mRes.ok) {
        const mData = await mRes.json();
        const list = Array.isArray(mData)
          ? mData
          : Array.isArray(mData?.movements)
            ? mData.movements
            : [];
        setMovements(list);
      } else {
        setMovements([]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bilinmeyen hata");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const totalStockKg = useMemo(
    () => qualities.reduce((acc, q) => acc + (Number(q.availableStockKg) || 0), 0),
    [qualities]
  );

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (typeFilter !== "ALL" && m.movementType !== typeFilter) return false;
      if (!q) return true;
      const qName = (m.quality?.qualityName ?? "").toLowerCase();
      const desc = (m.description ?? m.reason ?? "").toLowerCase();
      const idMatch = String(m.movementId).includes(q) || String(m.deliveryId ?? "").includes(q);
      return qName.includes(q) || desc.includes(q) || idMatch;
    });
  }, [movements, search, typeFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2ECE6] bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <Warehouse className="h-5 w-5 text-[#0E6B3A]" />
            <h2 className="text-lg font-bold text-[#14261C]">Depo ve Stok Yönetimi</h2>
          </div>
          <p className="mt-1 text-xs text-[#68786F]">
            Stok girişleri teslimat onayında, ters hareketler iptalde otomatik oluşur; eksi stok engellenir.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4E2DA] bg-white px-3 py-2 text-xs font-semibold text-[#14261C] hover:bg-[#F5F8F6]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Yenile
          </button>
          <Link
            href="/dashboard/deliveries"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E6B3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094D29]"
          >
            Teslimatlara Git
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E2ECE6] bg-white p-4">
          <p className="text-xs text-[#68786F]">Toplam Depo Stoku</p>
          <p className="mt-1 text-xl font-bold text-[#14261C]">
            {totalStockKg.toLocaleString("tr-TR")} kg
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2ECE6] bg-white p-4">
          <p className="text-xs text-[#68786F]">Kalite Sınıfı Sayısı</p>
          <p className="mt-1 text-xl font-bold text-[#0E6B3A]">{qualities.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E2ECE6] bg-white p-4">
          <p className="text-xs text-[#68786F]">Son Stok Hareketi</p>
          <p className="mt-1 text-xl font-bold text-[#14261C]">{movements.length}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
        <h3 className="mb-3 text-sm font-bold text-[#14261C]">Kalite Bazlı Stok Bakiyeleri</h3>
        {loading ? (
          <p className="py-6 text-center text-xs text-[#68786F]">Yükleniyor...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EFEA] text-[#68786F]">
                  <th className="py-2.5 pr-3">Kalite</th>
                  <th className="py-2.5 px-3">Teslimat Adedi</th>
                  <th className="py-2.5 px-3">Aktif Fiyat</th>
                  <th className="py-2.5 pl-3 text-right">Mevcut Bakiye</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F2]">
                {qualities.map((q) => (
                  <tr key={q.qualityId} className="hover:bg-[#F8FAF9]">
                    <td className="py-3 pr-3 font-semibold text-[#14261C]">{q.qualityName}</td>
                    <td className="py-3 px-3 text-[#3F5A4A]">{q.deliveryCount}</td>
                    <td className="py-3 px-3 text-[#3F5A4A]">
                      {q.activeUnitPrice != null
                        ? `${q.activeUnitPrice.toLocaleString("tr-TR")} TL`
                        : "-"}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold text-[#0E6B3A]">
                      {Number(q.availableStockKg).toLocaleString("tr-TR")} kg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#14261C]">Stok Hareketleri (StockMovement)</h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A8A82]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Teslimat no, kalite veya açıklama..."
                className="rounded-full bg-[#F1F4F2] py-1.5 pl-8 pr-3 text-xs text-[#14261C] focus:outline-none"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-[#D4E2DA] bg-white px-2.5 py-1.5 text-xs text-[#14261C]"
            >
              <option value="ALL">Tüm Hareketler</option>
              <option value="Giris">Giriş (Giris)</option>
              <option value="IptalTersHareket">İptal Ters Hareket</option>
            </select>
          </div>
        </div>

        {filteredMovements.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#68786F]">Gösterilecek stok hareketi yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EFEA] text-[#68786F]">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 px-3">Tür</th>
                  <th className="py-2 px-3">Kalite</th>
                  <th className="py-2 px-3">Miktar</th>
                  <th className="py-2 px-3">Teslimat</th>
                  <th className="py-2 px-3">Açıklama / Gerekçe</th>
                  <th className="py-2 pl-3">Tarih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F2]">
                {filteredMovements.map((m) => (
                  <tr key={m.movementId} className="hover:bg-[#F8FAF9]">
                    <td className="py-2.5 pr-3 text-[#68786F]">#{m.movementId}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={
                          m.movementType === "Giris"
                            ? "rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                            : "rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                        }
                      >
                        {m.movementType}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#14261C]">
                      {m.quality?.qualityName ?? `#${m.qualityId}`}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[#14261C]">
                      {Number(m.quantity).toLocaleString("tr-TR")} kg
                    </td>
                    <td className="py-2.5 px-3 text-[#3F5A4A]">
                      {m.deliveryId ? `#${m.deliveryId}` : "-"}
                    </td>
                    <td className="py-2.5 px-3 text-[#68786F]">
                      {m.reason || m.description || "-"}
                    </td>
                    <td className="py-2.5 pl-3 text-[#68786F]">
                      {formatMovementDate(m.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

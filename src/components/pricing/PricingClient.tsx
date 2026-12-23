"use client";

import { useEffect, useState } from "react";
import { Tag, RefreshCw, Pencil, Check, X, History } from "lucide-react";

type QualityPriceRow = {
  qualityId: number;
  qualityName: string;
  activeUnitPrice: number | null;
  priceValidFrom: string | null;
  availableStockKg: number;
};

type PriceHistoryRow = {
  priceId: number;
  qualityId: number;
  unitPrice: number | string;
  validFrom: string;
  validTo: string | null;
  quality?: { qualityName?: string | null } | null;
  creator?: { fullName?: string | null } | null;
};

export function PricingClient({ userRole }: { userRole?: string }) {
  const isAdmin = userRole === "Yonetici";
  const [qualities, setQualities] = useState<QualityPriceRow[]>([]);
  const [history, setHistory] = useState<PriceHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [qRes, pRes] = await Promise.all([
        fetch("/api/qualities", { cache: "no-store" }),
        fetch("/api/prices", { cache: "no-store" }),
      ]);
      if (!qRes.ok || !pRes.ok) throw new Error("Fiyat verileri alınamadı.");
      const qData = await qRes.json();
      const pData = await pRes.json();
      setQualities(Array.isArray(qData?.qualities) ? qData.qualities : []);
      setHistory(Array.isArray(pData?.history) ? pData.history : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bilinmeyen hata");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleUpdatePrice(qualityId: number) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qualityId, unitPrice: Number(editPrice) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Fiyat güncellenemedi.");
      setEditingId(null);
      setEditPrice("");
      setNotice("Yalnızca birim fiyat güncellendi; kalite adı ve geçmiş onaylı teslimatlar değişmedi.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hata oluştu.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2ECE6] bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <Tag className="h-5 w-5 text-[#0E6B3A]" />
            <h2 className="text-lg font-bold text-[#14261C]">Fiyat Yönetimi</h2>
          </div>
          <p className="mt-1 text-xs text-[#68786F]">
            Bu ekranda yalnızca birim fiyat güncellenir; kalite adı değiştirilemez ve sınıf silinemez.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4E2DA] bg-white px-3 py-2 text-xs font-semibold text-[#14261C] hover:bg-[#F5F8F6]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Yenile
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
        <h3 className="mb-3 text-sm font-bold text-[#14261C]">Aktif Birim Fiyatlar</h3>
        {loading ? (
          <p className="py-6 text-center text-xs text-[#68786F]">Yükleniyor...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EFEA] text-[#68786F]">
                  <th className="py-2.5 pr-3">Kalite (Sabit)</th>
                  <th className="py-2.5 px-3">Mevcut Stok</th>
                  <th className="py-2.5 px-3">Aktif Fiyat (TL)</th>
                  <th className="py-2.5 pl-3 text-right">Fiyat İşlemi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F2]">
                {qualities.map((q) => (
                  <tr key={q.qualityId} className="hover:bg-[#F8FAF9]">
                    <td className="py-3 pr-3 font-semibold text-[#14261C]">{q.qualityName}</td>
                    <td className="py-3 px-3 text-[#3F5A4A]">
                      {q.availableStockKg.toLocaleString("tr-TR")} kg
                    </td>
                    <td className="py-3 px-3 font-medium text-[#0E6B3A]">
                      {editingId === q.qualityId ? (
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          className="w-28 rounded border border-[#0E6B3A] px-2 py-1 text-xs text-[#14261C]"
                        />
                      ) : q.activeUnitPrice != null ? (
                        `${q.activeUnitPrice.toLocaleString("tr-TR")} TL`
                      ) : (
                        <span className="text-amber-600">Tanımsız</span>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {isAdmin ? (
                        editingId === q.qualityId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={saving || !editPrice}
                              onClick={() => handleUpdatePrice(q.qualityId)}
                              className="inline-flex items-center gap-1 rounded bg-[#0E6B3A] px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              <Check className="h-3 w-3" /> Kaydet
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditPrice("");
                              }}
                              className="inline-flex items-center rounded border border-[#D4E2DA] px-1.5 py-1 text-[11px] text-[#68786F]"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(q.qualityId);
                              setEditPrice(q.activeUnitPrice != null ? String(q.activeUnitPrice) : "");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D4E2DA] px-2.5 py-1 text-[11px] font-semibold text-[#14261C] hover:bg-[#F5F8F6]"
                          >
                            <Pencil className="h-3 w-3" /> Fiyat Güncelle
                          </button>
                        )
                      ) : (
                        <span className="text-[11px] text-[#8A9A92]">Salt okunur</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-[#0E6B3A]" />
          <h3 className="text-sm font-bold text-[#14261C]">Fiyat Geçmişi (PriceHistory)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E8EFEA] text-[#68786F]">
                <th className="py-2 pr-3">Kalite</th>
                <th className="py-2 px-3">Birim Fiyat</th>
                <th className="py-2 px-3">Başlangıç</th>
                <th className="py-2 px-3">Bitiş</th>
                <th className="py-2 pl-3">Kaydeden</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F4F2]">
              {history.map((h) => (
                <tr key={h.priceId}>
                  <td className="py-2.5 pr-3 font-medium text-[#14261C]">
                    {h.quality?.qualityName ?? `#${h.qualityId}`}
                  </td>
                  <td className="py-2.5 px-3 text-[#0E6B3A]">
                    {Number(h.unitPrice).toLocaleString("tr-TR")} TL
                  </td>
                  <td className="py-2.5 px-3 text-[#3F5A4A]">
                    {new Date(h.validFrom).toLocaleString("tr-TR")}
                  </td>
                  <td className="py-2.5 px-3 text-[#68786F]">
                    {h.validTo ? new Date(h.validTo).toLocaleString("tr-TR") : "Aktif"}
                  </td>
                  <td className="py-2.5 pl-3 text-[#3F5A4A]">{h.creator?.fullName ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

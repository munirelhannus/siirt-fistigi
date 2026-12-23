"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Plus, RefreshCw, ArrowUpRight, Pencil, X, Check } from "lucide-react";

type QualityRow = {
  qualityId: number;
  qualityName: string;
  description: string | null;
  isActive: boolean;
  deliveryCount: number;
  availableStockKg: number;
  activeUnitPrice: number | null;
  priceValidFrom: string | null;
};

export function QualityClient({ userRole }: { userRole?: string }) {
  const isAdmin = userRole === "Yonetici";
  const [rows, setRows] = useState<QualityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editPrice, setEditPrice] = useState("");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/qualities", { cache: "no-store" });
      if (!res.ok) throw new Error("Kalite verileri alınamadı.");
      const data = await res.json();
      setRows(Array.isArray(data?.qualities) ? data.qualities : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bilinmeyen hata");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAddQuality(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/qualities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qualityName: newName,
          description: newDesc || null,
          initialPrice: newPrice ? Number(newPrice) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Kalite eklenemedi.");
      setNewName("");
      setNewDesc("");
      setNewPrice("");
      setShowAdd(false);
      setNotice("Yeni kalite sınıfı eklendi.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hata oluştu.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSavePrice(qualityId: number) {
    setSubmitting(true);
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
      setNotice("Birim fiyat güncellendi. Geçmiş onaylı teslimatlar etkilenmez.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hata oluştu.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2ECE6] bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#0E6B3A]" />
            <h2 className="text-lg font-bold text-[#14261C]">Kalite ve Fiyat Yönetimi</h2>
          </div>
          <p className="mt-1 text-xs text-[#68786F]">
            Birim fiyat değişiklikleri yalnızca yeni onaylanacak teslimatlara uygulanır; onaylı kayıtlar sabit kalır.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4E2DA] bg-white px-3 py-2 text-xs font-semibold text-[#14261C] hover:bg-[#F5F8F6]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Yenile
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E6B3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094D29]"
            >
              <Plus className="h-3.5 w-3.5" />
              Yeni Kalite Ekle
            </button>
          )}
          <Link
            href="/dashboard/deliveries"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E6F4EC] px-3.5 py-2 text-xs font-semibold text-[#0E6B3A] hover:bg-[#D4ECDE]"
          >
            Teslimatlar
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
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

      {showAdd && isAdmin && (
        <form onSubmit={handleAddQuality} className="grid gap-3 rounded-2xl border border-[#DCE8E1] bg-white p-5 sm:grid-cols-4">
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Kalite adı (ör. 3. Sınıf)"
            className="rounded-lg border border-[#D4E2DA] px-3 py-2 text-xs text-[#14261C]"
          />
          <input
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Açıklama (opsiyonel)"
            className="rounded-lg border border-[#D4E2DA] px-3 py-2 text-xs text-[#14261C]"
          />
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            placeholder="Başlangıç fiyatı (TL)"
            className="rounded-lg border border-[#D4E2DA] px-3 py-2 text-xs text-[#14261C]"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0E6B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094D29] disabled:opacity-60"
          >
            {submitting ? "Kaydediliyor..." : "Kaydet"}
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-[#E2ECE6] bg-white p-5">
        {loading ? (
          <p className="py-8 text-center text-xs text-[#68786F]">Yükleniyor...</p>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#68786F]">Henüz kalite sınıfı yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EFEA] text-[#68786F]">
                  <th className="py-2.5 pr-3">ID</th>
                  <th className="py-2.5 px-3">Kalite</th>
                  <th className="py-2.5 px-3">Teslimat</th>
                  <th className="py-2.5 px-3">Mevcut Stok (kg)</th>
                  <th className="py-2.5 px-3">Aktif Birim Fiyat (TL)</th>
                  <th className="py-2.5 pl-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F2]">
                {rows.map((row) => (
                  <tr key={row.qualityId} className="hover:bg-[#F8FAF9]">
                    <td className="py-3 pr-3 text-[#68786F]">#{row.qualityId}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#14261C]">{row.qualityName}</div>
                      {row.description && (
                        <div className="text-[11px] text-[#68786F]">{row.description}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-[#3F5A4A]">{row.deliveryCount}</td>
                    <td className="py-3 px-3 text-[#3F5A4A]">
                      {row.availableStockKg.toLocaleString("tr-TR")} kg
                    </td>
                    <td className="py-3 px-3 font-medium text-[#0E6B3A]">
                      {editingId === row.qualityId ? (
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          className="w-28 rounded border border-[#0E6B3A] px-2 py-1 text-xs text-[#14261C]"
                        />
                      ) : row.activeUnitPrice != null ? (
                        `${row.activeUnitPrice.toLocaleString("tr-TR")} TL`
                      ) : (
                        <span className="text-amber-600">Fiyat yok</span>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {isAdmin ? (
                        editingId === row.qualityId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={submitting || !editPrice}
                              onClick={() => handleSavePrice(row.qualityId)}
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
                              setEditingId(row.qualityId);
                              setEditPrice(row.activeUnitPrice != null ? String(row.activeUnitPrice) : "");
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
    </div>
  );
}

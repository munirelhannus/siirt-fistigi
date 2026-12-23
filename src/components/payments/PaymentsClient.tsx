"use client";

import { useEffect, useState, useCallback } from "react";
import type { SessionUser } from "@/components/dashboard/types";

type ProducerItem = {
  producerId: number;
  fullName: string;
  nationalId: string;
  status: string;
  remainingBalance?: string | number;
};

type BalanceSummary = {
  totalDeliveries: string;
  totalAdvances: string;
  totalDeductions: string;
  totalPayments: string;
  netEntitlement: string;
  remainingBalance: string;
};

type PaymentRow = {
  paymentId: number;
  producerId: number;
  amount: string;
  paymentMethod: string;
  referenceNumber: string | null;
  status: string;
  paymentDate: string;
};

function fmtTl(val?: string | null) {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return "0,00 TL";
  return `${num.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
}

export function PaymentsClient({ user }: { user: SessionUser }) {
  const canManage = user.role === "Yonetici" || user.role === "MuhasebePersoneli";

  const [producers, setProducers] = useState<ProducerItem[]>([]);
  const [selectedProducerId, setSelectedProducerId] = useState<number | "">("");
  const [balanceFilter, setBalanceFilter] = useState<"ALL" | "POSITIVE" | "ZERO" | "NEGATIVE">("ALL");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [summary, setSummary] = useState<BalanceSummary | null>(null);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"Nakit" | "BankaTransferi">("Nakit");
  const [referenceNumber, setReferenceNumber] = useState("");

  const loadData = useCallback(async (producerId?: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = producerId ? `?producerId=${producerId}` : "";
      const res = await fetch(`/api/payments${qs}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error ?? "Ödeme verileri yüklenemedi.");
        return;
      }
      setProducers(data.producers ?? []);
      const activeId = data.selectedProducerId ?? "";
      setSelectedProducerId(activeId);
      setSummary(data.summary ?? null);
      setPayments(data.payments ?? []);
    } catch {
      setErrorMsg("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
    }
  }, []);

  

  useEffect(() => {
    void loadData();
  }, [loadData]);
useEffect(() => {
    if (filteredProducers.length === 0) {
      if (selectedProducerId !== "") {
        setSelectedProducerId("");
        setSummary(null);
        setPayments([]);
      }
      return;
    }
    const exists = filteredProducers.some((p) => p.producerId === Number(selectedProducerId));
    if (!exists) {
      const firstId = filteredProducers[0].producerId;
      setSelectedProducerId(firstId);
      void loadData(firstId);
    }
  }, [balanceFilter, producers, selectedProducerId]);
  const selectedProducer = producers.find((p) => p.producerId === Number(selectedProducerId));

  const filteredProducers = producers.filter((prod) => {
    const raw = prod.remainingBalance ?? 0;
    const bal = Number(raw);
    if (!Number.isFinite(bal)) return balanceFilter === "ALL";
    if (balanceFilter === "POSITIVE") return bal > 0;
    if (balanceFilter === "ZERO") return bal === 0;
    if (balanceFilter === "NEGATIVE") return bal < 0;
    return true;
  });

  const filteredPayments = payments.filter((pay) => {
    if (methodFilter !== "ALL" && pay.paymentMethod !== methodFilter) return false;
    if (statusFilter !== "ALL" && pay.status !== statusFilter) return false;
    return true;
  });
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !selectedProducerId) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          producerId: Number(selectedProducerId),
          amount: amount.trim(),
          paymentMethod,
          referenceNumber: referenceNumber.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error ?? "Ödeme kaydedilemedi.");
        return;
      }
      setSuccessMsg("Ödeme başarıyla kaydedildi.");
      setAmount("");
      setReferenceNumber("");
      await loadData(Number(selectedProducerId));
    } catch {
      setErrorMsg("Ödeme sırasında ağ hatası oluştu.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Ödeme İşlemleri & Cari Hesap</h1>
          <p className="text-sm text-slate-500">
            Onaylı teslimat, avans/kesinti ve kısmi ödeme bakiyesi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-slate-700">Üretici:</label>
          <select
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            value={selectedProducerId}
            onChange={(e) => {
              const id = Number(e.target.value);
              setSelectedProducerId(id);
              loadData(id);
            }}
          >
            {filteredProducers.map((p) => (
              <option key={p.producerId} value={p.producerId}>
                {p.fullName} ({p.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {selectedProducer?.status === "Pasif" && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Dikkat: Seçili üretici <strong>Pasif</strong> durumda;       <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Bakiye Durumu</label>
          <select
            value={balanceFilter}
            onChange={(e) => setBalanceFilter(e.target.value as "ALL" | "POSITIVE" | "ZERO" | "NEGATIVE")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="ALL">Tüm Bakiyeler</option>
            <option value="POSITIVE">Bakiye Var (&gt; 0)</option>
            <option value="ZERO">Kapandı (= 0)</option>
            <option value="NEGATIVE">Eksi Bakiye (&lt; 0)</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Ödeme Yöntemi Filtresi</label>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="ALL">Tüm Yöntemler</option>
            <option value="Nakit">Nakit</option>
            <option value="BankaTransferi">BankaTransferi</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Ödeme Durumu Filtresi</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="ALL">Tüm Durumlar</option>
            <option value="KismiOdendi">KismiOdendi</option>
            <option value="Tamamlandi">Tamamlandi</option>
            <option value="Bekliyor">Bekliyor</option>
            <option value="IptalEdildi">IptalEdildi</option>
          </select>
        </div>
      </div>
      yeni ödeme kaydı engellenebilir.
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {successMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">Yükleniyor...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
            <div className="rounded-xl border bg-white p-4">
              <div className="text-xs text-slate-500">Onaylı Teslimat</div>
              <div className="mt-1 text-base font-bold">{fmtTl(summary?.totalDeliveries)}</div>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <div className="text-xs text-slate-500">Avanslar</div>
              <div className="mt-1 text-base font-bold">{fmtTl(summary?.totalAdvances)}</div>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <div className="text-xs text-slate-500">Kesintiler</div>
              <div className="mt-1 text-base font-bold">{fmtTl(summary?.totalDeductions)}</div>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <div className="text-xs text-slate-500">Net Hakediş</div>
              <div className="mt-1 text-base font-bold">{fmtTl(summary?.netEntitlement)}</div>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <div className="text-xs text-slate-500">Ödenen</div>
              <div className="mt-1 text-base font-bold">{fmtTl(summary?.totalPayments)}</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="text-xs text-emerald-700">Kalan Bakiye</div>
              <div className="mt-1 text-base font-bold text-emerald-900">
                {fmtTl(summary?.remainingBalance)}
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="rounded-xl border bg-white p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-800">      <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Bakiye Durumu</label>
          <select
            value={balanceFilter}
            onChange={(e) => setBalanceFilter(e.target.value as "ALL" | "POSITIVE" | "ZERO" | "NEGATIVE")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="ALL">Tüm Bakiyeler</option>
            <option value="POSITIVE">Bakiye Var (&gt; 0)</option>
            <option value="ZERO">Kapandı (= 0)</option>
            <option value="NEGATIVE">Eksi Bakiye (&lt; 0)</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Ödeme Yöntemi Filtresi</label>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="ALL">Tüm Yöntemler</option>
            <option value="Nakit">Nakit</option>
            <option value="BankaTransferi">BankaTransferi</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Ödeme Durumu Filtresi</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="ALL">Tüm Durumlar</option>
            <option value="KismiOdendi">KismiOdendi</option>
            <option value="Tamamlandi">Tamamlandi</option>
            <option value="Bekliyor">Bekliyor</option>
            <option value="IptalEdildi">IptalEdildi</option>
          </select>
        </div>
      </div>
      Yeni Ödeme Kaydı</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Tutar (TL)</label>
                <input
                  type="text"
                  required
                  placeholder="Örn: 5000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Ödeme Yöntemi</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as "Nakit" | "BankaTransferi")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Nakit">Nakit</option>
                  <option value="BankaTransferi">Banka Transferi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Referans No</label>
                <input
                  type="text"
                  maxLength={100}
                  placeholder="Opsiyonel"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={submitting || !selectedProducerId}
                  className="w-full rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {submitting ? "Kaydediliyor..." : "Ödeme Kaydet"}
                </button>
              </div>
            </div>
          </form>

          <div className="rounded-xl border bg-white overflow-hidden">
            <div className="border-b px-5 py-3 text-sm font-semibold text-slate-800">
              Ödeme Geçmişi
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Tutar</th>
                    <th className="px-4 py-3">Yöntem</th>
                    <th className="px-4 py-3">Referans</th>
                    <th className="px-4 py-3">Durum</th>
                    <th className="px-4 py-3">Tarih</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                        Bu üretici için ödeme kaydı bulunmuyor.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((row) => (
                      <tr key={row.paymentId}>
                        <td className="px-4 py-3">#{row.paymentId}</td>
                        <td className="px-4 py-3 font-medium">{fmtTl(row.amount)}</td>
                        <td className="px-4 py-3">{row.paymentMethod}</td>
                        <td className="px-4 py-3">{row.referenceNumber ?? "-"}</td>
                        <td className="px-4 py-3">{row.status}</td>
                        <td className="px-4 py-3">
                          {new Date(row.paymentDate).toLocaleString("tr-TR")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Download, Printer, RefreshCw, Search } from "lucide-react";

type ReportRow = {
  producerId: number;
  fullName: string;
  nationalId: string;
  status: string;
  totalDeliveries: string;
  totalKg?: number | string;
  totalAdvances: string;
  totalDeductions: string;
  totalPayments: string;
  netEntitlement: string;
  remainingBalance: string;
};

type ReportTotals = {
  producersCount: number;
  deliveriesCount: number;
  totalDeliveryKg: string;
  totalDeliveryAmount: string;
  advancesCount: number;
  totalAdvances: string;
  deductionsCount: number;
  totalDeductions: string;
  paymentsCount: number;
  totalPayments: string;
};

type BalanceFilter = "ALL" | "POSITIVE" | "NEGATIVE" | "ZERO";

export default function ReportsClient() {
  const printStyle = `@media print { body * { visibility: hidden; } .reports-print-root, .reports-print-root * { visibility: visible; } .reports-print-root { position: absolute; left: 0; top: 0; width: 100%; } }`;
  const [totals, setTotals] = useState<ReportTotals | null>(null);
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<BalanceFilter>("ALL");

  async function loadReport() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Rapor verileri alınamadı.");
      }
      setTotals(data.totals ?? null);
      setRows(Array.isArray(data.rows) ? data.rows : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Beklenmeyen hata.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport();
  }, []);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesQuery =
        !q ||
        r.fullName.toLowerCase().includes(q) ||
        r.nationalId.toLowerCase().includes(q);
      if (!matchesQuery) return false;

      const bal = Number(r.remainingBalance);
      if (filter === "POSITIVE") return bal > 0;
      if (filter === "NEGATIVE") return bal < 0;
      if (filter === "ZERO") return bal === 0;
      return true;
    });
  }, [rows, query, filter]);

  return (
    <div className="space-y-5 reports-print-root">
      <style>{printStyle}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-5 border border-[#E6ECE8] shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-[#14261C]">Raporlar</h2>
          <p className="text-xs text-[#5C6F64]">
            Üretici bazlı teslimat, avans, kesinti, ödeme ve kalan bakiye özeti
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DFD8] bg-white px-3 py-2 text-xs font-semibold text-[#14261C] hover:bg-[#F4F8F6]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Yenile
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0E6B3A] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E6B3A] hover:bg-[#E5F4EB] print:hidden"
          >
            <Printer className="h-3.5 w-3.5" />
            PDF İndir
          </button>
          <a
            href="/api/reports?format=csv"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E6B3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094D29]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV İndir
          </a>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {totals && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-xl bg-white p-4 border border-[#E6ECE8]">
            <div className="text-xs text-[#5C6F64]">Üretici</div>
            <div className="mt-1 text-lg font-bold text-[#14261C]">{totals.producersCount}</div>
          </div>
          <div className="rounded-xl bg-white p-4 border border-[#E6ECE8]">
            <div className="text-xs text-[#5C6F64]">Teslimat (kg)</div>
            <div className="mt-1 text-lg font-bold text-[#14261C]">{totals.totalDeliveryKg}</div>
          </div>
          <div className="rounded-xl bg-white p-4 border border-[#E6ECE8]">
            <div className="text-xs text-[#5C6F64]">Avans (TL)</div>
            <div className="mt-1 text-lg font-bold text-[#14261C]">{totals.totalAdvances}</div>
          </div>
          <div className="rounded-xl bg-white p-4 border border-[#E6ECE8]">
            <div className="text-xs text-[#5C6F64]">Kesinti (TL)</div>
            <div className="mt-1 text-lg font-bold text-[#14261C]">{totals.totalDeductions}</div>
          </div>
          <div className="rounded-xl bg-white p-4 border border-[#E6ECE8]">
            <div className="text-xs text-[#5C6F64]">Ödeme (TL)</div>
            <div className="mt-1 text-lg font-bold text-[#0E6B3A]">{totals.totalPayments}</div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-[#E6ECE8] shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-[#EEF2EF]">
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-[#74857B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Üretici veya T.C. ara..."
              className="w-full rounded-lg border border-[#D4DFD8] pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-[#0E6B3A]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ["ALL", "Tümü"],
                ["POSITIVE", "Bakiye Var (> 0)"],
                ["NEGATIVE", "Eksi Bakiye (< 0)"],
                ["ZERO", "Kapandı (= 0)"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-lg px-3 py-1.5 font-semibold ${
                  filter === key
                    ? "bg-[#0E6B3A] text-white"
                    : "bg-[#F2F6F4] text-[#35483D] hover:bg-[#E4ECE7]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F7FAF8] text-xs uppercase text-[#5C6F64]">
              <tr>
                <th className="px-4 py-3">Üretici</th>
                <th className="px-4 py-3">T.C.</th>
                <th className="px-4 py-3">Teslimat (kg)</th>
                <th className="px-4 py-3">Avans</th>
                <th className="px-4 py-3">Kesinti</th>
                <th className="px-4 py-3">Ödeme</th>
                <th className="px-4 py-3">Net Hak Ediş</th>
                <th className="px-4 py-3">Kalan Bakiye</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EF]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#5C6F64]">
                    Yükleniyor...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#5C6F64]">
                    Kayıt bulunamadı.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => {
                  const bal = Number(r.remainingBalance);
                  const balClass =
                    bal < 0
                      ? "text-red-700 font-semibold"
                      : bal > 0
                      ? "text-[#0E6B3A] font-semibold"
                      : "text-[#5C6F64]";
                  return (
                    <tr key={r.producerId} className="hover:bg-[#FAFDFB]">
                      <td className="px-4 py-3 font-medium text-[#14261C]">{r.fullName}</td>
                      <td className="px-4 py-3 text-[#5C6F64]">{r.nationalId}</td>
                      <td className="px-4 py-3">{r.totalKg !== undefined ? `${Number(r.totalKg).toLocaleString("tr-TR")} kg` : r.totalDeliveries}</td>
                      <td className="px-4 py-3">{r.totalAdvances}</td>
                      <td className="px-4 py-3">{r.totalDeductions}</td>
                      <td className="px-4 py-3">{r.totalPayments}</td>
                      <td className="px-4 py-3">{r.netEntitlement}</td>
                      <td className={`px-4 py-3 ${balClass}`}>{r.remainingBalance}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

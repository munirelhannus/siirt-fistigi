"use client";

import { useState } from "react";
import { BarChart3, PieChart } from "lucide-react";

interface MonthlyPoint {
  month: string;
  purchaseKg: number;
  paymentTl: number;
}

interface QualitySlice {
  label: string;
  percentage: number;
  color: string;
}

export function MonthlyPurchaseChart({ data }: { data: MonthlyPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const safeData = data.length > 0 ? data : [];
  const maxKg = Math.max(20000, ...safeData.map((d) => d.purchaseKg));
  const maxTl = Math.max(1500000, ...safeData.map((d) => d.paymentTl));

  const width = 620;
  const height = 220;
  const padL = 16;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const points = safeData.map((d, i) => {
    const stepX = plotW / Math.max(safeData.length, 1);
    const x = padL + i * stepX + stepX / 2;
    const barH = (d.purchaseKg / maxKg) * plotH;
    const barY = padT + (plotH - barH);
    const lineY = padT + (plotH - (d.paymentTl / maxTl) * plotH);
    return { ...d, x, barW: Math.min(42, stepX * 0.52), barH, barY, lineY };
  });

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.lineY}`).join(" ");

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm border border-[#E6ECE8]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#0E6B3A]" />
          <h2 className="text-base font-bold text-[#14261C]">Aylık Alım ve Ödeme Grafiği</h2>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#4A5D52]">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0E6B3A]" />
            Alım Miktarı (kg)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E6A817]" />
            Ödeme Tutarı (TL)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-[64px_1fr_84px] items-center gap-2">
        <div className="flex h-[220px] flex-col justify-between py-3 text-[11px] text-[#68786F] text-right pr-1">
          <span>{maxKg.toLocaleString("tr-TR")}</span>
          <span>{Math.round(maxKg * 0.75).toLocaleString("tr-TR")}</span>
          <span>{Math.round(maxKg * 0.5).toLocaleString("tr-TR")}</span>
          <span>{Math.round(maxKg * 0.25).toLocaleString("tr-TR")}</span>
          <span>0</span>
        </div>

        <div className="relative">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[220px] overflow-visible">
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padT + plotH * ratio;
              return (
                <line
                  key={ratio}
                  x1={padL}
                  x2={width - padR}
                  y1={y}
                  y2={y}
                  stroke="#E8EEEA"
                  strokeDasharray="3 3"
                />
              );
            })}

            {points.map((p, idx) => (
              <g
                key={p.month}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={p.x - p.barW / 2}
                  y={p.barY}
                  width={p.barW}
                  height={Math.max(2, p.barH)}
                  rx={4}
                  fill={hoveredIdx === idx ? "#094A28" : "#0E6B3A"}
                />
                <text
                  x={p.x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-[#5A6B62] text-[11px]"
                >
                  {p.month}
                </text>
              </g>
            ))}

            {points.length > 0 && (
              <path d={linePath} fill="none" stroke="#E6A817" strokeWidth={2.5} />
            )}

            {points.map((p, idx) => (
              <circle
                key={`${p.month}-dot`}
                cx={p.x}
                cy={p.lineY}
                r={hoveredIdx === idx ? 5.5 : 4}
                fill="#FFFFFF"
                stroke="#E6A817"
                strokeWidth={2.5}
              />
            ))}
          </svg>

          {hoveredIdx !== null && points[hoveredIdx] && (
            <div className="pointer-events-none absolute top-2 right-2 rounded-lg bg-[#14261C] px-3 py-2 text-xs text-white shadow">
              <div className="font-semibold">{points[hoveredIdx].month}</div>
              <div>Alım: {points[hoveredIdx].purchaseKg.toLocaleString("tr-TR")} kg</div>
              <div>Ödeme: {points[hoveredIdx].paymentTl.toLocaleString("tr-TR")} TL</div>
            </div>
          )}
        </div>

        <div className="flex h-[220px] flex-col justify-between py-3 text-[11px] text-[#68786F] pl-1">
          <span>{(maxTl / 1000000).toFixed(1).replace(".", ",")}M TL</span>
          <span>{Math.round(maxTl * 0.66).toLocaleString("tr-TR")} TL</span>
          <span>{Math.round(maxTl * 0.33).toLocaleString("tr-TR")} TL</span>
          <span>0 TL</span>
        </div>
      </div>
    </div>
  );
}

export function QualityDonutChart({
  totalKg,
  slices,
}: {
  totalKg: number;
  slices: QualitySlice[];
}) {
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm border border-[#E6ECE8] flex flex-col justify-between">
      <div className="mb-3 flex items-center gap-2">
        <PieChart className="h-4 w-4 text-[#0E6B3A]" />
        <h2 className="text-base font-bold text-[#14261C]">Kalite Dağılımı</h2>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-auto">
        <div className="relative h-44 w-44 shrink-0">
          <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
            <circle cx="80" cy="80" r={radius} fill="none" stroke="#EEF2EF" strokeWidth="22" />
            {slices.map((s) => {
              const len = (Math.max(0, s.percentage) / 100) * circumference;
              const dash = `${len} ${circumference}`;
              const currentOffset = -offsetAcc;
              offsetAcc += len;
              return (
                <circle
                  key={s.label}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="22"
                  strokeDasharray={dash}
                  strokeDashoffset={currentOffset}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-extrabold text-[#14261C]">
              {totalKg.toLocaleString("tr-TR")}
            </span>
            <span className="text-xs font-medium text-[#68786F]">kg</span>
          </div>
        </div>

        <ul className="space-y-2.5 text-sm">
          {slices.map((s) => (
            <li key={s.label} className="flex items-center justify-between gap-5">
              <span className="flex items-center gap-2 text-[#24362C]">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label}
              </span>
              <span className="font-semibold text-[#14261C]">%{s.percentage}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
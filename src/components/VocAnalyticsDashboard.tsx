"use client";

import { useEffect, useState } from "react";
import type { VocAnalytics } from "@/lib/support-ticket-analytics";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const CHART_PRIMARY = "#1ed760";
const CHART_SECONDARY = "rgba(255,255,255,0.45)";
const CHART_GRID = "#2a2a2a";
const CHART_AXIS = "#b3b3b3";

type Props = { analytics: VocAnalytics };

function StatCard({
  title,
  value,
  hint,
}: {
  title: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-lg bg-spotify-surface p-4 shadow-spotify-card ring-1 ring-spotify-border transition-colors hover:bg-spotify-raised">
      <p className="text-xs font-bold uppercase tracking-wide text-spotify-muted">{title}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums text-white">{value}</p>
      {hint ? <p className="mt-1 text-xs text-spotify-subtle">{hint}</p> : null}
    </div>
  );
}

function ChartPlaceholder() {
  return (
    <div
      className="flex h-full w-full min-h-[200px] items-center justify-center rounded-lg border border-dashed border-spotify-border-mid bg-spotify-raised/50 text-xs text-spotify-muted"
      aria-hidden
    >
      차트를 준비하는 중입니다…
    </div>
  );
}

function BreakdownTable({
  title,
  rows,
  labelHeader,
}: {
  title: string;
  rows: { label: string; count: number; effortHours: number; sharePercent: number }[];
  labelHeader: string;
}) {
  return (
    <div className="overflow-hidden rounded-lg bg-spotify-surface shadow-spotify-card ring-1 ring-spotify-border">
      <div className="border-b border-spotify-border px-4 py-3">
        <h3 className="text-sm font-bold text-white">{title}</h3>
        <p className="mt-0.5 text-xs text-spotify-muted">건수·처리 공수·비중을 한눈에 비교합니다.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-spotify-border text-left text-sm">
          <thead className="bg-spotify-raised text-xs font-bold uppercase tracking-wide text-spotify-muted">
            <tr>
              <th className="px-4 py-2.5">{labelHeader}</th>
              <th className="px-4 py-2.5 text-right">건수</th>
              <th className="px-4 py-2.5 text-right">공수 합계</th>
              <th className="px-4 py-2.5 text-right">비중</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-spotify-border">
            {rows.map((r) => (
              <tr key={r.label} className="transition-colors hover:bg-spotify-raised/80">
                <td className="max-w-[220px] truncate px-4 py-2.5 font-semibold text-white" title={r.label}>
                  {r.label}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-spotify-muted">{r.count}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-spotify-muted">
                  {r.effortHours}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-spotify-subtle">
                  {r.sharePercent}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function VocAnalyticsDashboard({ analytics }: Props) {
  const [chartsReady, setChartsReady] = useState(false);
  useEffect(() => {
    setChartsReady(true);
  }, []);

  const { summary, bySystem, byCategory, byChannel, byAssignee, dailyTrend } = analytics;

  const periodHint =
    summary.dateFrom && summary.dateTo
      ? `${summary.dateFrom} ~ ${summary.dateTo}`
      : "기간 정보 없음";

  const systemChartData = bySystem.slice(0, 10).map((r) => ({ label: r.label, 건수: r.count }));
  const categoryChartData = byCategory.map((r) => ({ label: r.label, 건수: r.count }));

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-bold text-white">요약 지표</h2>
        <p className="mt-1 text-sm text-spotify-muted">전체 데이터를 집계한 핵심 수치입니다.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="총 요청 건수" value={`${summary.ticketCount}건`} hint={periodHint} />
        <StatCard title="처리 공수 합계" value={`${summary.totalEffortHours}`} hint="처리공수 기준" />
        <StatCard title="건당 평균 공수" value={`${summary.avgEffortPerTicket}`} />
        <StatCard
          title="시스템 / 담당자 수"
          value={`${summary.uniqueSystems} / ${summary.uniqueAssignees}`}
          hint="고유 시스템 · 고유 처리자"
        />
      </div>

      <div>
        <h2 className="text-lg font-bold text-white">추이 및 분포</h2>
        <p className="mt-1 text-sm text-spotify-muted">일별 건수와 공수 추이, 상위 시스템·유형별 분포입니다.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg bg-spotify-surface p-4 shadow-spotify-card ring-1 ring-spotify-border">
          <h3 className="text-sm font-bold text-white">일별 건수·공수</h3>
          <p className="mt-0.5 text-xs text-spotify-muted">막대: 건수 / 선: 공수 합계</p>
          <div className="mt-4 h-[300px] w-full min-h-[260px] min-w-0">
            {chartsReady ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailyTrend} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid stroke={CHART_GRID} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: CHART_AXIS, fontSize: 10 }}
                    interval="preserveStartEnd"
                    angle={-30}
                    textAnchor="end"
                    height={48}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: CHART_AXIS, fontSize: 11 }}
                    allowDecimals={false}
                    width={36}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: CHART_AXIS, fontSize: 11 }}
                    width={40}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid #4d4d4d",
                      fontSize: 12,
                      backgroundColor: "#181818",
                      color: "#fff",
                    }}
                    labelFormatter={(label) => `요청일 ${label}`}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, color: "#b3b3b3" }} />
                  <Bar yAxisId="left" dataKey="count" name="건수" fill={CHART_PRIMARY} radius={[4, 4, 0, 0]} />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="effortHours"
                    name="공수"
                    stroke={CHART_SECONDARY}
                    strokeWidth={2}
                    dot={{ r: 2 }}
                    activeDot={{ r: 4 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <ChartPlaceholder />
            )}
          </div>
        </div>

        <div className="rounded-lg bg-spotify-surface p-4 shadow-spotify-card ring-1 ring-spotify-border">
          <h3 className="text-sm font-bold text-white">시스템별 건수 (상위 10)</h3>
          <p className="mt-0.5 text-xs text-spotify-muted">요청이 많은 시스템 순입니다.</p>
          <div className="mt-4 h-[300px] w-full min-h-[260px] min-w-0">
            {chartsReady ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={systemChartData}
                  margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                >
                  <CartesianGrid stroke={CHART_GRID} strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fill: CHART_AXIS, fontSize: 11 }} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={100}
                    tick={{ fill: CHART_AXIS, fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid #4d4d4d",
                      fontSize: 12,
                      backgroundColor: "#181818",
                      color: "#fff",
                    }}
                  />
                  <Bar dataKey="건수" fill={CHART_PRIMARY} radius={[0, 4, 4, 0]} name="건수" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ChartPlaceholder />
            )}
          </div>
        </div>

        <div className="rounded-lg bg-spotify-surface p-4 shadow-spotify-card ring-1 ring-spotify-border lg:col-span-2">
          <h3 className="text-sm font-bold text-white">요청 구분별 건수</h3>
          <p className="mt-0.5 text-xs text-spotify-muted">문의·권한·오류 등 유형별 분포입니다.</p>
          <div className="mt-4 h-[280px] w-full min-h-[240px] min-w-0 max-w-3xl mx-auto">
            {chartsReady ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} margin={{ top: 8, right: 8, left: 0, bottom: 48 }}>
                  <CartesianGrid stroke={CHART_GRID} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: CHART_AXIS, fontSize: 11 }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={56}
                  />
                  <YAxis tick={{ fill: CHART_AXIS, fontSize: 11 }} allowDecimals={false} width={36} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid #4d4d4d",
                      fontSize: 12,
                      backgroundColor: "#181818",
                      color: "#fff",
                    }}
                  />
                  <Bar dataKey="건수" fill={CHART_SECONDARY} radius={[4, 4, 0, 0]} name="건수" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ChartPlaceholder />
            )}
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-bold text-white">집계 표</h2>
        <p className="mt-1 text-sm text-spotify-muted">차트와 동일한 기준으로 표로 정리했습니다.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BreakdownTable title="시스템별" rows={bySystem} labelHeader="시스템" />
        <BreakdownTable title="요청 구분별" rows={byCategory} labelHeader="구분" />
        <BreakdownTable title="요청 채널별" rows={byChannel} labelHeader="채널" />
        <BreakdownTable title="처리자별" rows={byAssignee} labelHeader="처리자" />
      </div>
    </div>
  );
}

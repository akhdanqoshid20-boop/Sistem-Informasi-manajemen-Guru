"use client";

import { Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { STATUSES } from "@/utils/attendance";
import { formatPercent, formatScore } from "@/utils/format";

const INK = "#56657f", GRID = "#e6ebf3", NAVY = "#14305c";
const axis = { tick: { fill: INK, fontSize: 12 }, axisLine: false, tickLine: false } as const;
const tip = {
  contentStyle: { borderRadius: 10, border: "1px solid #dde4ee", fontSize: 13, boxShadow: "0 6px 20px rgb(14 34 68 / .12)" },
  labelStyle: { fontWeight: 700, color: "#14233f" }, itemStyle: { color: "#14233f", padding: 0 },
  cursor: { fill: "#edf1f7" },
};
const legend = (v: string) => <span style={{ color: INK, fontSize: 12 }}>{v}</span>;

export type StatusPoint = { label: string; hadir: number; terlambat: number; izin: number; sakit: number; alpa: number };

export function StatusBars({ data }: { data: StatusPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }} maxBarSize={30}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" {...axis} minTickGap={12} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip {...tip} />
        <Legend iconType="circle" iconSize={8} formatter={legend} itemSorter={null} />
        {STATUSES.map((s) => <Bar key={s.value} dataKey={s.value} name={s.label} stackId="a" fill={s.color} stroke="#fff" strokeWidth={1} isAnimationActive={false} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendLine({ data, name, percent, color = NAVY }: {
  data: { label: string; value: number }[]; name: string; percent?: boolean; color?: string;
}) {
  const fmt = percent ? formatPercent : formatScore;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 22, right: 22, left: -14, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" {...axis} minTickGap={16} padding={{ left: 14, right: 14 }} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} {...axis} />
        <Tooltip {...tip} cursor={{ stroke: "#c4cfde" }} formatter={(v) => [fmt(Number(v)), name]} />
        <Line type="linear" dataKey="value" stroke={color} strokeWidth={2} dot={{ r: 4, fill: color, stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false}>
          {data.length <= 6 && <LabelList dataKey="value" position="top" offset={10} fill="#14233f" fontSize={12} formatter={(v) => fmt(Number(v))} />}
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}

export function HorizontalBars({ data, name, percent }: { data: { label: string; value: number }[]; name: string; percent?: boolean }) {
  const fmt = percent ? formatPercent : formatScore;
  return (
    <ResponsiveContainer width="100%" height={Math.max(130, data.length * 36 + 16)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 52, left: 0, bottom: 0 }} barSize={16}>
        <XAxis type="number" domain={[0, 100]} hide />
        <YAxis type="category" dataKey="label" width={92} {...axis} />
        <Tooltip {...tip} formatter={(v) => [fmt(Number(v)), name]} />
        <Bar dataKey="value" fill={NAVY} radius={[0, 4, 4, 0]} isAnimationActive={false} background={{ fill: "#edf1f7", radius: 4 }}>
          <LabelList dataKey="value" position="right" fill="#14233f" fontSize={12} formatter={(v) => fmt(Number(v))} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Columns({ data, name }: { data: { label: string; jumlah: number }[]; name: string }) {
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={data} margin={{ top: 22, right: 4, left: -22, bottom: 0 }} maxBarSize={44}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" {...axis} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip {...tip} formatter={(v) => [`${v} siswa`, name]} />
        <Bar dataKey="jumlah" fill={NAVY} radius={[4, 4, 0, 0]} isAnimationActive={false}>
          <LabelList dataKey="jumlah" position="top" fill="#14233f" fontSize={12} formatter={(v) => (Number(v) ? String(v) : "")} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

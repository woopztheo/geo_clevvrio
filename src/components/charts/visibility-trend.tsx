"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

interface DataPoint {
  date: string;
  score: number;
  mentionRate: number;
  shareOfVoice: number;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1E2426] text-white text-xs rounded px-3 py-2 shadow-lg">
      <p className="text-[#9BA9A7] mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: {p.dataKey === "score" ? p.value : `${Math.round(p.value * 100)}%`}
        </p>
      ))}
    </div>
  );
}

export function VisibilityTrendChart({ data }: { data: DataPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center border border-dashed border-[#D8D3CD] rounded text-xs text-[#6E7775]">
        No trend data yet — run prompts to start tracking
      </div>
    );
  }

  const formatted = data.map((d) => ({
    ...d,
    date: formatDate(d.date),
  }));

  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#1E2426" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#1E2426" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: "#6E7775", fontFamily: "monospace" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 10, fill: "#6E7775", fontFamily: "monospace" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="score"
            name="Score"
            stroke="#1E2426"
            strokeWidth={2}
            fill="url(#scoreGradient)"
            dot={false}
            activeDot={{ r: 3, fill: "#1E2426" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

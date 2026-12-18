"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { Cpu, Activity, Sparkles } from "lucide-react";
import { RiskBandBadge } from "@/components/StatusBadge";
import type { FeatureContribution, RiskPrediction } from "@/types/lending";

const DEFAULT_FEATURES: FeatureContribution[] = [
  { feature: "repayment_history_ratio", label: "Repayment History", value: 0.96, impact: -0.32 },
  { feature: "requested_emi_to_income_ratio", label: "EMI / Income Ratio", value: 0.2, impact: 0.14 },
  { feature: "debt_to_income_ratio", label: "Debt / Income Ratio", value: 0.25, impact: 0.11 },
  { feature: "monthly_income_paise", label: "Monthly Income", value: 120000, impact: -0.18 },
];

export function RiskAnalysisPanel({ prediction }: { prediction: RiskPrediction }) {
  const scorePct = Math.round(Math.min(Math.max(prediction.risk_score, 0), 1) * 100);
  const gaugeData = [
    { name: "Risk", value: scorePct },
    { name: "Remaining", value: Math.max(0, 100 - scorePct) },
  ];

  const gaugeColor =
    prediction.risk_band === "LOW"
      ? "#10B981"
      : prediction.risk_band === "MEDIUM"
        ? "#F59E0B"
        : "#F43F5E";

  const features =
    prediction.top_features && prediction.top_features.length > 0
      ? prediction.top_features
      : DEFAULT_FEATURES;

  const chartData = features.map((f) => ({
    name: f.label || f.feature,
    impact: Number(f.impact.toFixed(3)),
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="glass-card p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/20 text-cyan-400">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">AI Risk Assessment</h3>
            <p className="text-xs text-slate-400">
              Synthetic credit risk scoring (never used for deterministic term equality checks)
            </p>
          </div>
        </div>
        <RiskBandBadge band={prediction.risk_band} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Semicircle Risk Probability Gauge */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800/80 bg-[#050816]/60 p-4 lg:col-span-5">
          <div className="relative h-44 w-full max-w-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={gaugeData}
                  cx="50%"
                  cy="78%"
                  startAngle={180}
                  endAngle={0}
                  innerRadius={62}
                  outerRadius={86}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="none"
                >
                  <Cell fill={gaugeColor} />
                  <Cell fill="#1E293B" />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-x-0 bottom-4 text-center">
              <div className="tabular-mono text-3xl font-bold text-white">{scorePct}%</div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Default Probability
              </div>
            </div>
          </div>

          <div className="mt-2 grid w-full grid-cols-2 gap-2 text-center">
            <div className="rounded-lg border border-slate-800 bg-[#0A0F24]/80 p-2.5">
              <div className="text-[11px] text-slate-400">Recommended APR</div>
              <div className="tabular-mono text-sm font-semibold text-cyan-300">
                {prediction.recommended_apr_percent}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0A0F24]/80 p-2.5">
              <div className="text-[11px] text-slate-400">Model Version</div>
              <div className="tabular-mono text-xs font-medium text-slate-200">
                {prediction.model_version}
              </div>
            </div>
          </div>

          {(prediction.model_type || prediction.test_metric) && (
            <div className="mt-2 flex w-full items-center justify-between rounded-lg border border-slate-800/70 bg-[#0A0F24]/50 px-3 py-1.5 text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-cyan-400" />
                {prediction.model_type ?? "LogisticRegression"}
              </span>
              <span className="font-mono text-slate-300">
                {typeof prediction.test_metric === "string"
                  ? prediction.test_metric
                  : prediction.test_metric
                    ? Object.entries(prediction.test_metric)
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(" | ")
                    : "Synthetic Eval"}
              </span>
            </div>
          )}
        </div>

        {/* Feature Impact Bar Chart */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-[#050816]/60 p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Activity className="h-4 w-4 text-cyan-400" />
              Top Feature Contributions
            </div>
            <span className="text-[11px] text-slate-400">
              Negative = lowers risk • Positive = raises risk
            </span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
              >
                <XAxis type="number" stroke="#64748B" fontSize={11} />
                <YAxis
                  type="category"
                  dataKey="name"
                  stroke="#CBD5E1"
                  fontSize={11}
                  width={130}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0A0F24",
                    borderColor: "rgba(6, 182, 212, 0.3)",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "#F8FAFC",
                  }}
                />
                <ReferenceLine x={0} stroke="#475569" />
                <Bar dataKey="impact" radius={[4, 4, 4, 4]}>
                  {chartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.impact <= 0 ? "#06B6D4" : "#F59E0B"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

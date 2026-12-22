import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { FileBarChart } from "lucide-react-native";
import { Card, Heading, Page, Pill, SectionTitle } from "../src/components/ui";
import { supabase } from "../src/lib/supabase";
import { theme } from "../src/theme";
import { API_BASE_URL } from "../src/lib/config";

type Report = { kpi?: Record<string, number | string>; trend?: Array<{ tgl: number; plan: number; actual: number | null }>; lines?: Array<{ line: string; actual_mtd: number; plan_mtd: number; ach: number; supervisor?: string }> };
const fmt = (v: number) => Math.round(v || 0).toLocaleString("id-ID");

export default function WeeklyPerformanceScreen() {
  const [data, setData] = useState<Report | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    supabase.auth.getSession().then(({ data: auth }) => {
      if (!auth.session?.access_token) throw new Error("Please sign in again.");
      return fetch(API_BASE_URL + "/api/mobile/weekly-performance", { headers: { Authorization: "Bearer " + auth.session.access_token } });
    }).then(async response => {
      const json = await response.json();
      if (!response.ok || !json.ok) throw new Error(json.error || "Weekly Performance unavailable.");
      setData(json);
    }).catch(e => setError(e instanceof Error ? e.message : "Connection error.")).finally(() => setBusy(false));
  }, []);
  const k = data?.kpi || {};
  const actual = Number(k.actual_mtd || 0);
  const plan = Number(k.plan_mtd || 0);
  const achievement = plan > 0 ? actual / plan * 100 : Number(k.ach_mtd || 0) * 100;
  const maxTrend = Math.max(1, ...(data?.trend || []).map(x => Math.max(x.plan || 0, x.actual || 0)));

  return <Page><ScrollView showsVerticalScrollIndicator={false}>
    <Heading eyebrow="PRODUCTION ANALYTICS" title="Weekly Performance" subtitle="Monthly production performance overview" right={<View style={styles.icon}><FileBarChart size={19} color={theme.colors.blue} /></View>} />
    {busy ? <ActivityIndicator color={theme.colors.blue} style={{ margin: 35 }} /> : error ? <Card><Text style={styles.error}>{error}</Text></Card> : <>
      <Card style={styles.hero}><Text style={styles.heroLabel}>MTD ACHIEVEMENT</Text><Text style={styles.heroValue}>{achievement.toFixed(1)}%</Text><View style={styles.progress}><View style={[styles.progressFill, { width: Math.min(100, achievement) + "%" }]} /></View><Text style={styles.heroFoot}>Actual {fmt(actual)} pcs · Plan {fmt(plan)} pcs</Text></Card>
      <View style={styles.grid}>
        <Card style={styles.kpi}><Text style={styles.label}>ACTUAL MTD</Text><Text style={styles.value}>{fmt(actual)}</Text></Card>
        <Card style={styles.kpi}><Text style={styles.label}>PLAN MTD</Text><Text style={styles.value}>{fmt(plan)}</Text></Card>
        <Card style={styles.kpi}><Text style={styles.label}>NET VARIANCE</Text><Text style={[styles.value, { color: Number(k.net_var_mtd || 0) < 0 ? theme.colors.red : theme.colors.green }]}>{fmt(Number(k.net_var_mtd || actual - plan))}</Text></Card>
        <Card style={styles.kpi}><Text style={styles.label}>PRODUCTIVITY</Text><Text style={styles.value}>{Number(k.prod_mtd || 0).toFixed(2)}</Text></Card>
      </View>
      <SectionTitle title="Daily trend · Plan vs actual" />
      <Card>{(data?.trend || []).slice(-10).map((point, i) => <View key={i} style={styles.trendRow}><Text style={styles.day}>D{point.tgl}</Text><View style={styles.bars}><View style={[styles.barPlan, { width: Math.max(2, point.plan / maxTrend * 100) + "%" }]} /><View style={[styles.barActual, { width: Math.max(2, (point.actual || 0) / maxTrend * 100) + "%" }]} /></View><Text style={styles.trendValue}>{fmt(point.actual || 0)}</Text></View>)}<View style={styles.legend}><View style={styles.legendItem}><View style={styles.legendPlan} /><Text style={styles.legendText}>Plan</Text></View><View style={styles.legendItem}><View style={styles.legendActual} /><Text style={styles.legendText}>Actual</Text></View></View></Card>
      <SectionTitle title="Line performance" />
      {(data?.lines || []).slice(0, 12).map((line, i) => <Card key={line.line} style={styles.line}><View style={styles.lineCode}><Text style={styles.lineCodeText}>{line.line}</Text></View><View style={{ flex: 1 }}><Text style={styles.lineTitle}>Line {line.line}</Text><Text style={styles.lineSub}>{line.supervisor || "Supervisor not listed"}</Text></View><View style={styles.lineRight}><Text style={styles.lineAch}>{(Number(line.ach || 0) * 100).toFixed(1)}%</Text><Text style={styles.lineActual}>{fmt(Number(line.actual_mtd || 0))} pcs</Text></View></Card>)}
    </>}
    <View style={{ height: 24 }} />
  </ScrollView></Page>;
}
const styles = StyleSheet.create({
  icon: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  hero: { backgroundColor: theme.colors.navy, borderColor: theme.colors.navy, padding: 19 },
  heroLabel: { color: "#C6D5F0", fontSize: 9, fontWeight: "900", letterSpacing: 1.2 },
  heroValue: { color: "#FFFFFF", fontSize: 36, fontWeight: "900", marginTop: 6 },
  progress: { height: 7, backgroundColor: "#334A6E", borderRadius: 8, overflow: "hidden", marginTop: 13 },
  progressFill: { height: 7, backgroundColor: "#6ED2B0", borderRadius: 8 },
  heroFoot: { color: "#D6E3FF", fontSize: 10, marginTop: 9 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 9, marginTop: 10 },
  kpi: { width: "48.5%", padding: 13 },
  label: { color: theme.colors.muted, fontSize: 9, fontWeight: "900", letterSpacing: 0.7 },
  value: { color: theme.colors.ink, fontSize: 19, fontWeight: "900", marginTop: 8 },
  trendRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 11 },
  day: { color: theme.colors.muted, fontSize: 9, width: 22, fontWeight: "800" },
  bars: { flex: 1, gap: 3 },
  barPlan: { height: 6, borderRadius: 5, backgroundColor: "#A9C5F8" },
  barActual: { height: 6, borderRadius: 5, backgroundColor: theme.colors.blue },
  trendValue: { color: theme.colors.ink, fontSize: 9, width: 46, textAlign: "right", fontWeight: "700" },
  legend: { flexDirection: "row", gap: 16, marginTop: 5 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendPlan: { width: 8, height: 8, borderRadius: 2, backgroundColor: "#A9C5F8" },
  legendActual: { width: 8, height: 8, borderRadius: 2, backgroundColor: theme.colors.blue },
  legendText: { color: theme.colors.muted, fontSize: 9 },
  line: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8, padding: 12 },
  lineCode: { width: 39, height: 39, borderRadius: 12, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  lineCodeText: { color: theme.colors.blue, fontSize: 11, fontWeight: "900" },
  lineTitle: { color: theme.colors.ink, fontSize: 11, fontWeight: "900" },
  lineSub: { color: theme.colors.muted, fontSize: 9, marginTop: 3 },
  lineRight: { alignItems: "flex-end" },
  lineAch: { color: theme.colors.green, fontSize: 12, fontWeight: "900" },
  lineActual: { color: theme.colors.muted, fontSize: 9, marginTop: 3 },
  error: { color: theme.colors.red, fontSize: 12 }
});

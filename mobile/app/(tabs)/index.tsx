import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ArrowDownRight, ArrowUpRight, Bell, Factory, RefreshCw, TrendingUp } from "lucide-react-native";
import { supabase } from "../../src/lib/supabase";
import { theme } from "../../src/theme";
import { Card, Heading, Page, Pill, SectionTitle } from "../../src/components/ui";

import { API_BASE_URL } from "../../src/lib/config";
const API = API_BASE_URL;
type LiveData = { kpi?: { plan_per_day?: number; act_per_day?: number; updated_at?: string }; updated_at_label?: string; schedules?: Array<{ line_code: string; daily_plan: number; buyer?: string; style?: string }> };

const number = (v?: number) => Math.round(v || 0).toLocaleString("id-ID");

export default function DashboardScreen() {
  const [data, setData] = useState<LiveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [user, setUser] = useState("IE Team");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      const [{ data: { user: authUser } }, response] = await Promise.all([
        supabase.auth.getUser(),
        fetch(API_BASE_URL + "/api/live-pulse")
      ]);
      if (!authUser) { router.replace("/"); return; }
      const { data: profile } = await supabase.from("profiles").select("display_name, username").eq("id", authUser.id).maybeSingle();
      setUser(profile?.display_name || profile?.username || "IE Team");
      if (!response.ok) throw new Error("Dashboard belum dapat dimuat.");
      setData(await response.json());
    } catch (e) { setError(e instanceof Error ? e.message : "Koneksi gagal."); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  const plan = data?.kpi?.plan_per_day || 0;
  const actual = data?.kpi?.act_per_day || 0;
  const achievement = plan > 0 ? actual / plan * 100 : 0;
  const gap = actual - plan;

  return (
    <Page>
      <ScrollView showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        <View style={styles.topline}>
          <View><Text style={styles.eyebrow}>IE SEWING · DRESS 2</Text><Text style={styles.greeting}>Good evening, {user}</Text><Text style={styles.caption}>Production at a glance</Text></View>
          <View style={styles.avatar}><Factory size={20} color="#FFFFFF" /></View>
        </View>
        <Card style={styles.hero}>
          <View style={styles.heroTop}><View><Text style={styles.heroLabel}>TODAY'S ACHIEVEMENT</Text><Text style={styles.heroValue}>{achievement.toFixed(1)}<Text style={styles.percent}>%</Text></Text></View><Pill label="LIVE MONITORING" tone="green" /></View>
          <View style={styles.progressBg}><View style={[styles.progressFill, { width: Math.min(100, achievement) + "%" }]} /></View>
          <View style={styles.heroFoot}><Text style={styles.heroFootText}>Actual {number(actual)} pcs</Text><Text style={styles.heroFootText}>Plan {number(plan)} pcs</Text></View>
        </Card>
        <View style={styles.kpiGrid}>
          <Card style={styles.kpi}><Text style={styles.kpiLabel}>DAILY PLAN</Text><Text style={styles.kpiValue}>{number(plan)}</Text><Text style={styles.kpiUnit}>pieces</Text></Card>
          <Card style={styles.kpi}><Text style={styles.kpiLabel}>ACTUAL OUTPUT</Text><Text style={styles.kpiValue}>{number(actual)}</Text><Text style={styles.kpiUnit}>pieces</Text></Card>
          <Card style={styles.kpi}><Text style={styles.kpiLabel}>NET VARIANCE</Text><Text style={[styles.kpiValue, { color: gap >= 0 ? theme.colors.green : theme.colors.red }]}>{gap > 0 ? "+" : ""}{number(gap)}</Text><Text style={styles.kpiUnit}>pieces</Text></Card>
          <Card style={styles.kpi}><Text style={styles.kpiLabel}>ACHIEVEMENT</Text><Text style={styles.kpiValue}>{achievement.toFixed(1)}%</Text><Text style={styles.kpiUnit}>vs daily plan</Text></Card>
        </View>
        <SectionTitle title="Quick access" action="View all" onPress={() => router.push("/(tabs)/more")} />
        <View style={styles.quickGrid}>
          <Quick label="Daily Input" detail="Update production" icon="＋" onPress={() => router.push("/(tabs)/input")} />
          <Quick label="Live Production" detail="Line-by-line status" icon="◉" onPress={() => router.push("/(tabs)/monitor")} />
          <Quick label="Skill Matrix" detail="Operator directory" icon="♙" onPress={() => router.push("/(tabs)/people")} />
          <Quick label="Weekly Reports" detail="Shipment & performance" icon="▥" onPress={() => router.push("/(tabs)/more")} />
        </View>
        <SectionTitle title="Production status" action="Refresh" onPress={load} />
        {loading ? <ActivityIndicator color={theme.colors.blue} style={{ margin: 28 }} /> : error ? <Card><Text style={styles.error}>{error}</Text></Card> : (data?.schedules || []).slice(0, 4).map((line, i) => <Card key={line.line_code} style={styles.lineCard}><View style={styles.lineIcon}><Text style={styles.lineIconText}>{line.line_code}</Text></View><View style={{ flex: 1 }}><Text style={styles.lineName}>Line {line.line_code}</Text><Text style={styles.lineMeta}>{[line.buyer, line.style].filter(Boolean).join(" · ") || "Production line"}</Text></View><Pill label="Scheduled" tone="blue" /></Card>)}
        <Text style={styles.updated}>Last sync: {data?.updated_at_label || "—"}  ·  Pull down to refresh</Text>
        <View style={{ height: 25 }} />
      </ScrollView>
    </Page>
  );
}

function Quick({ label, detail, icon, onPress }: { label: string; detail: string; icon: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.7, transform: [{ scale: 0.985 }] }]}><Text style={styles.quickIcon}>{icon}</Text><Text style={styles.quickLabel}>{label}</Text><Text style={styles.quickDetail}>{detail}</Text></Pressable>;
}
const styles = StyleSheet.create({
  topline: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 19 },
  eyebrow: { color: theme.colors.blue, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  greeting: { color: theme.colors.ink, fontSize: 22, fontWeight: "900", marginTop: 5 },
  caption: { color: theme.colors.muted, fontSize: 12, marginTop: 4 },
  avatar: { width: 43, height: 43, borderRadius: 15, backgroundColor: theme.colors.navy, alignItems: "center", justifyContent: "center" },
  hero: { backgroundColor: theme.colors.navy, borderColor: theme.colors.navy, padding: 19, marginBottom: 12 },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  heroLabel: { color: "#C6D5F0", fontSize: 9, fontWeight: "800", letterSpacing: 1.2 },
  heroValue: { color: "#FFFFFF", fontSize: 38, fontWeight: "900", marginTop: 5 },
  percent: { fontSize: 21, color: "#D6E3FF" },
  progressBg: { height: 7, backgroundColor: "#334A6E", borderRadius: 9, marginTop: 17, overflow: "hidden" },
  progressFill: { height: 7, backgroundColor: "#6ED2B0", borderRadius: 9 },
  heroFoot: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  heroFootText: { color: "#D6E3FF", fontSize: 10, fontWeight: "700" },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpi: { width: "48.4%", padding: 14 },
  kpiLabel: { color: theme.colors.muted, fontSize: 9, fontWeight: "900", letterSpacing: 0.7 },
  kpiValue: { color: theme.colors.ink, fontSize: 22, fontWeight: "900", marginTop: 9 },
  kpiUnit: { color: "#98A3B3", fontSize: 10, marginTop: 2 },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  quickItem: { width: "48.4%", backgroundColor: "#FFFFFF", borderRadius: 17, padding: 14, borderColor: theme.colors.border, borderWidth: 1 },
  quickIcon: { color: theme.colors.blue, fontSize: 22, fontWeight: "900", marginBottom: 9 },
  quickLabel: { color: theme.colors.ink, fontSize: 12, fontWeight: "800" },
  quickDetail: { color: theme.colors.muted, fontSize: 10, marginTop: 4 },
  lineCard: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 8, padding: 12 },
  lineIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  lineIconText: { color: theme.colors.blue, fontSize: 12, fontWeight: "900" },
  lineName: { color: theme.colors.ink, fontSize: 12, fontWeight: "800" },
  lineMeta: { color: theme.colors.muted, fontSize: 10, marginTop: 3 },
  updated: { color: "#98A3B3", fontSize: 10, textAlign: "center", marginTop: 16 },
  error: { color: theme.colors.red, fontSize: 12 }
});

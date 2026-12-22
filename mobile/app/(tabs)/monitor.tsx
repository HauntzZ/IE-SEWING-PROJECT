import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Activity, Clock3, RefreshCw } from "lucide-react-native";
import { Card, Heading, Page, Pill, SectionTitle } from "../../src/components/ui";
import { theme } from "../../src/theme";

type Schedule = { line_code: string; daily_plan?: number; work_plan?: number; buyer?: string; style?: string; shift?: string };
type Live = { schedules?: Schedule[]; updated_at_label?: string };
import { API_BASE_URL } from "../../src/lib/config";
const API = API_BASE_URL;

export default function MonitorScreen() {
  const [data, setData] = useState<Live | null>(null);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setError("");
      const res = await fetch(API_BASE_URL + "/api/live-pulse");
      if (!res.ok) throw new Error("Live production feed is temporarily unavailable.");
      setData(await res.json());
    } catch (e) { setError(e instanceof Error ? e.message : "Connection error."); }
    finally { setBusy(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return <Page><ScrollView showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
    <Heading eyebrow="REAL-TIME OPERATIONS" title="Live Production" subtitle="Current line schedules and activity" right={<View style={styles.liveDot}><View style={styles.dot} /><Text style={styles.liveText}>LIVE</Text></View>} />
    <Card style={styles.summary}><View><Text style={styles.summaryLabel}>ACTIVE LINE SCHEDULES</Text><Text style={styles.summaryValue}>{data?.schedules?.length ?? "—"}</Text></View><Activity size={26} color="#BBD3FF" /><Text style={styles.summaryFoot}>Last update · {data?.updated_at_label || "—"}</Text></Card>
    <SectionTitle title="Line overview" action="Refresh" onPress={load} />
    {busy ? <ActivityIndicator color={theme.colors.blue} style={{ margin: 30 }} /> : error ? <Card><Text style={styles.error}>{error}</Text></Card> : (data?.schedules || []).map((s, i) => <Card key={s.line_code + i} style={styles.line}><View style={styles.lineCode}><Text style={styles.lineCodeText}>{s.line_code}</Text></View><View style={{ flex: 1 }}><Text style={styles.lineTitle}>Line {s.line_code}</Text><Text style={styles.lineSub}>{[s.buyer, s.style].filter(Boolean).join(" · ") || "Production schedule"}</Text></View><View style={styles.lineRight}><Pill label={s.shift || "Scheduled"} tone="green" /><Text style={styles.plan}>{Math.round(s.daily_plan || 0).toLocaleString("id-ID")} pcs</Text></View></Card>)}
    <Text style={styles.note}>Pull down to refresh. Data is read from the existing IE Sewing live monitoring feed.</Text>
    <View style={{ height: 24 }} />
  </ScrollView></Page>;
}
const styles = StyleSheet.create({
  liveDot: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: theme.colors.greenSoft, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 7 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.green },
  liveText: { color: theme.colors.green, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  summary: { backgroundColor: theme.colors.navy, borderColor: theme.colors.navy, flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 18 },
  summaryLabel: { color: "#C6D5F0", fontSize: 9, fontWeight: "900", letterSpacing: 1.1 },
  summaryValue: { color: "#FFFFFF", fontSize: 34, fontWeight: "900", marginTop: 5 },
  summaryFoot: { position: "absolute", bottom: 12, left: 18, color: "#C6D5F0", fontSize: 9 },
  line: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 9, padding: 13 },
  lineCode: { width: 43, height: 43, borderRadius: 13, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  lineCodeText: { color: theme.colors.blue, fontSize: 12, fontWeight: "900" },
  lineTitle: { color: theme.colors.ink, fontSize: 12, fontWeight: "900" },
  lineSub: { color: theme.colors.muted, fontSize: 10, marginTop: 4 },
  lineRight: { alignItems: "flex-end", gap: 5 },
  plan: { color: theme.colors.ink, fontSize: 10, fontWeight: "800" },
  error: { color: theme.colors.red, fontSize: 12 },
  note: { color: theme.colors.muted, fontSize: 10, lineHeight: 15, marginTop: 14, textAlign: "center" }
});

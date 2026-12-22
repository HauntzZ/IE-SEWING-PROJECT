import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { Activity, ShieldAlert } from "lucide-react-native";
import { Card, Heading, Page, Pill } from "../src/components/ui";
import { theme } from "../src/theme";
import { supabase } from "../src/lib/supabase";
import { API_BASE_URL } from "../src/lib/config";

export default function AdminLivePulseScreen() {
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session?.access_token) throw new Error("Please sign in again.");
      return fetch(API_BASE_URL + "/api/mobile/live-pulse", { headers: { Authorization: "Bearer " + data.session.access_token } });
    }).then(async r => {
      if (!r.ok) throw new Error("Live Pulse data unavailable.");
      setData(await r.json());
    }).catch(e => setError(e instanceof Error ? e.message : "Connection error.")).finally(() => setBusy(false));
  }, []);
  return <Page><ScrollView showsVerticalScrollIndicator={false}>
    <Heading eyebrow="ADMIN CONTROL" title="Admin Live Pulse" subtitle="Live line schedules and production totals" right={<View style={styles.icon}><Activity size={19} color={theme.colors.blue} /></View>} />
    <Card style={styles.summary}><Text style={styles.label}>ACTIVE SCHEDULES</Text><Text style={styles.value}>{data?.schedules?.length ?? "—"}</Text><Pill label="LIVE FEED" tone="green" /></Card>
    {busy ? <ActivityIndicator color={theme.colors.blue} style={{ margin: 30 }} /> : error ? <Card><Text style={styles.error}>{error}</Text></Card> : (data?.schedules || []).map((s: any, i: number) => <Card key={i} style={styles.row}><View style={styles.line}><Text style={styles.lineText}>{s.line_code}</Text></View><View style={{ flex: 1 }}><Text style={styles.name}>Line {s.line_code}</Text><Text style={styles.meta}>{s.buyer || "—"} · {s.style || "—"}</Text></View><Text style={styles.plan}>{Math.round(s.daily_plan || 0).toLocaleString("id-ID")}</Text></Card>)}
    <Card style={styles.notice}><ShieldAlert color={theme.colors.amber} size={18} /><Text style={styles.noticeText}>Admin editing controls will be enabled only after the role-protected mobile write API is implemented and verified.</Text></Card>
  </ScrollView></Page>;
}
const styles = StyleSheet.create({
  icon: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  summary: { backgroundColor: theme.colors.navy, borderColor: theme.colors.navy, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  label: { color: "#C6D5F0", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  value: { color: "#FFFFFF", fontSize: 32, fontWeight: "900" },
  row: { flexDirection: "row", alignItems: "center", gap: 11, marginTop: 8, padding: 12 },
  line: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  lineText: { color: theme.colors.blue, fontSize: 11, fontWeight: "900" },
  name: { color: theme.colors.ink, fontSize: 12, fontWeight: "900" },
  meta: { color: theme.colors.muted, fontSize: 10, marginTop: 4 },
  plan: { color: theme.colors.ink, fontSize: 11, fontWeight: "900" },
  notice: { flexDirection: "row", gap: 10, marginTop: 16, backgroundColor: theme.colors.amberSoft, borderColor: "#F5E6C3" },
  noticeText: { color: theme.colors.amber, flex: 1, fontSize: 10, lineHeight: 15 },
  error: { color: theme.colors.red, fontSize: 12 }
});

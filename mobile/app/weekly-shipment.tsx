import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Truck } from "lucide-react-native";
import { Card, Heading, Page, Pill } from "../src/components/ui";
import { theme } from "../src/theme";
import { API_BASE_URL } from "../src/lib/config";

type Pair = [number, number];
type Weekly = { w: Array<{ sew: Pair; tra: Pair; pol: Pair; shp: Pair }>; lim: number[]; upd: string };
const stages = [{ key: "sew", label: "Sewing", color: "#2463EB" }, { key: "tra", label: "Transfer", color: "#3CA6C8" }, { key: "pol", label: "Polishing", color: "#9A78D0" }, { key: "shp", label: "Shipment", color: "#16845B" }] as const;

export default function WeeklyShipmentScreen() {
  const [data, setData] = useState<Weekly | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch(API_BASE_URL + "/api/weekly-shipment").then(async r => {
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.error || "Weekly Shipment data unavailable.");
      setData(j);
    }).catch(e => setError(e instanceof Error ? e.message : "Connection error.")).finally(() => setBusy(false));
  }, []);
  return <Page><ScrollView showsVerticalScrollIndicator={false}>
    <Heading eyebrow="SUPPLY CHAIN FLOW" title="Weekly Shipment" subtitle="Plan vs actual · W1 to W5" right={<View style={styles.icon}><Truck size={19} color={theme.colors.blue} /></View>} />
    {busy ? <ActivityIndicator color={theme.colors.blue} style={{ margin: 35 }} /> : error ? <Card><Text style={styles.error}>{error}</Text></Card> : data && <>
      <Card style={styles.info}><Pill label="DATABASE CONNECTED" tone="green" /><Text style={styles.updated}>Last update · {data.upd || "—"}</Text></Card>
      {data.w.map((week, idx) => <Card key={idx} style={styles.week}><View style={styles.weekTop}><Text style={styles.weekTitle}>WEEK {idx + 1}</Text><Pill label="Saved data" tone="blue" /></View>
        {stages.map(stage => {
          const pair = week[stage.key];
          const pct = pair[0] > 0 ? pair[1] / pair[0] * 100 : 0;
          return <View key={stage.key} style={styles.stage}>
            <View style={styles.stageHead}><Text style={styles.stageName}>{stage.label}</Text><Text style={styles.stagePct}>{pct.toFixed(1)}%</Text></View>
            <View style={styles.track}><View style={[styles.fill, { width: Math.min(100, pct) + "%", backgroundColor: stage.color }]} /></View>
            <View style={styles.values}><Text style={styles.value}>Plan {Math.round(pair[0]).toLocaleString("id-ID")}</Text><Text style={styles.value}>Actual {Math.round(pair[1]).toLocaleString("id-ID")}</Text></View>
          </View>;
        })}
      </Card>)}
      <Card><Text style={styles.limitTitle}>WIP LIMITS</Text><Text style={styles.limitText}>Sewing → Transfer: {data.lim[0]} pcs</Text><Text style={styles.limitText}>Transfer → Polishing: {data.lim[1]} pcs</Text><Text style={styles.limitText}>Polishing → Shipment: {data.lim[2]} pcs</Text></Card>
    </>}
    <Text style={styles.foot}>Native read view. Editing requires the authenticated mobile API to be completed.</Text>
    <View style={{ height: 24 }} />
  </ScrollView></Page>;
}
const styles = StyleSheet.create({
  icon: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  info: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 13 },
  updated: { color: theme.colors.muted, fontSize: 9 },
  week: { marginTop: 11 },
  weekTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 15 },
  weekTitle: { color: theme.colors.ink, fontSize: 13, fontWeight: "900", letterSpacing: 0.6 },
  stage: { marginBottom: 15 },
  stageHead: { flexDirection: "row", justifyContent: "space-between", marginBottom: 7 },
  stageName: { color: theme.colors.ink, fontSize: 11, fontWeight: "800" },
  stagePct: { color: theme.colors.muted, fontSize: 10, fontWeight: "800" },
  track: { height: 7, borderRadius: 8, backgroundColor: theme.colors.canvas, overflow: "hidden" },
  fill: { height: 7, borderRadius: 8 },
  values: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  value: { color: theme.colors.muted, fontSize: 9 },
  limitTitle: { color: theme.colors.ink, fontSize: 10, fontWeight: "900", letterSpacing: 1, marginBottom: 8 },
  limitText: { color: theme.colors.muted, fontSize: 11, lineHeight: 19 },
  error: { color: theme.colors.red, fontSize: 12 },
  foot: { color: theme.colors.muted, fontSize: 10, textAlign: "center", marginTop: 14, lineHeight: 15 }
});

import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CalendarDays, CheckCircle2, Clock3, FileSpreadsheet, Info, Save } from "lucide-react-native";
import { Page, Heading, Card, Pill } from "../../src/components/ui";
import { theme } from "../../src/theme";
import { supabase } from "../../src/lib/supabase";
import { API_BASE_URL } from "../../src/lib/config";

export default function InputScreen() {
  const [line, setLine] = useState("1");
  const [lineOptions, setLineOptions] = useState<string[]>(["1","2","3A","3B","4A","4B","5","8A","8B","9A","9B","11A","11B","12A","12B","13A","13B"]);
  useEffect(() => { supabase.auth.getSession().then(async ({ data }) => { if (!data.session?.access_token) return; try { const res = await fetch(API_BASE_URL + "/api/mobile/skill-matrix", { headers: { Authorization: "Bearer " + data.session.access_token } }); const json = await res.json(); if (res.ok && json.ok) { const active = (json.lines || []).filter((x: { is_active?: boolean }) => x.is_active).map((x: { line_code: string }) => x.line_code); if (active.length) { setLineOptions(active); setLine(current => active.includes(current) ? current : active[0]); } } } catch { /* keep last known line list until next refresh */ } }); }, []);
  const [plan, setPlan] = useState("");
  const [actual, setActual] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  function localDateISO() { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"); }

  async function saveInput() {
    setNotice("");
    const planValue = Number(plan.replace(",", "."));
    const actualValue = Number(actual.replace(",", "."));
    if (!plan.trim() || !actual.trim() || !Number.isFinite(planValue) || !Number.isFinite(actualValue) || planValue < 0 || actualValue < 0) {
      setNotice("Plan dan actual wajib berupa angka valid dan tidak boleh negatif.");
      return;
    }
    try {
      setBusy(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Sesi login berakhir. Silakan login ulang.");
      const response = await fetch(API_BASE_URL + "/api/mobile/daily-output", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + session.access_token },
        body: JSON.stringify({ production_date: localDateISO(), line_code: line, plan_pcs: planValue, actual_pcs: actualValue })
      });
      const result = await response.json();
      if (!response.ok || !result.ok || !result.verified) throw new Error(result.error || "Data belum berhasil diverifikasi.");
      setNotice("Saved and verified · " + result.saved + " line record(s).");
      setPlan("");
      setActual("");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal menyimpan data. Periksa koneksi.");
    } finally { setBusy(false); }
  }

  return (
    <Page>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Heading eyebrow="PRODUCTION WORKSPACE" title="Daily Input" subtitle="Fast, guided production data entry" right={<Pill label="IE ACCESS" />} />
        <Card style={styles.dateCard}><CalendarDays size={18} color={theme.colors.blue} /><View style={{ flex: 1 }}><Text style={styles.dateTitle}>Production date</Text><Text style={styles.dateText}>{new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</Text></View><Pill label="Today" /></Card>
        <Text style={styles.section}>SELECT PRODUCTION LINE</Text>
        <Card>
          <View style={styles.lineWrap}>{lineOptions.map(x => <Pressable key={x} onPress={() => setLine(x)} style={[styles.lineChip, line === x && styles.lineChipActive]}><Text style={[styles.lineChipText, line === x && styles.lineChipTextActive]}>{x}</Text></Pressable>)}</View>
        </Card>
        <Text style={styles.section}>PRODUCTION PERFORMANCE</Text>
        <Card>
          <Text style={styles.label}>Daily plan (pcs)</Text>
          <TextInput value={plan} onChangeText={setPlan} keyboardType="number-pad" placeholder="e.g. 4500" style={styles.input} placeholderTextColor="#9AA6B7" />
          <Text style={[styles.label, { marginTop: 16 }]}>Actual output (pcs)</Text>
          <TextInput value={actual} onChangeText={setActual} keyboardType="number-pad" placeholder="e.g. 4210" style={styles.input} placeholderTextColor="#9AA6B7" />
          <View style={styles.info}><Info size={16} color={theme.colors.blue} /><Text style={styles.infoText}>Data akan memperbarui Daily Performance dan dashboard setelah server mengonfirmasi penyimpanan.</Text></View>
          <Pressable onPress={saveInput} disabled={busy} style={({ pressed }) => [styles.save, pressed && { opacity: 0.85 }, busy && { opacity: 0.7 }]}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <><Save color="#FFFFFF" size={18} /><Text style={styles.saveText}>Save production input</Text></>}
          </Pressable>
          {!!notice && <Text style={styles.notice}>{notice}</Text>}
        </Card>
        <Text style={styles.section}>OTHER INPUT METHODS</Text>
        <Card style={styles.uploadCard}><FileSpreadsheet size={22} color={theme.colors.green} /><View style={{ flex: 1 }}><Text style={styles.uploadTitle}>Excel daily performance</Text><Text style={styles.uploadSub}>Workbook upload will be added in the next integration pass</Text></View><Pill label="In progress" tone="amber" /></Card>
        <View style={{ height: 24 }} />
      </ScrollView>
    </Page>
  );
}
const styles = StyleSheet.create({
  dateCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  dateTitle: { color: theme.colors.muted, fontSize: 10, fontWeight: "700" },
  dateText: { color: theme.colors.ink, fontSize: 13, fontWeight: "800", marginTop: 3 },
  section: { color: theme.colors.muted, fontSize: 10, fontWeight: "900", letterSpacing: 1.1, marginTop: 23, marginBottom: 10 },
  label: { color: theme.colors.ink, fontSize: 11, fontWeight: "800", marginBottom: 9 },
  lineWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  lineChip: { minWidth: 42, height: 38, borderRadius: 11, borderWidth: 1, borderColor: theme.colors.border, alignItems: "center", justifyContent: "center", paddingHorizontal: 8, backgroundColor: "#FFFFFF" },
  lineChipActive: { backgroundColor: theme.colors.navy, borderColor: theme.colors.navy },
  lineChipText: { color: theme.colors.muted, fontSize: 11, fontWeight: "800" },
  lineChipTextActive: { color: "#FFFFFF" },
  segment: { flexDirection: "row", backgroundColor: theme.colors.canvas, borderRadius: 13, padding: 4, gap: 4 },
  segmentItem: { flex: 1, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 10 },
  segmentActive: { backgroundColor: "#FFFFFF", elevation: 1 },
  segmentText: { color: theme.colors.muted, fontSize: 11, fontWeight: "700" },
  segmentTextActive: { color: theme.colors.navy, fontWeight: "900" },
  input: { height: 49, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, paddingHorizontal: 13, fontSize: 15, color: theme.colors.ink, backgroundColor: "#FBFCFE", fontWeight: "700" },
  twoCol: { flexDirection: "row", gap: 11, marginTop: 16 },
  info: { flexDirection: "row", gap: 9, padding: 12, backgroundColor: theme.colors.blueSoft, borderRadius: 12, marginTop: 17 },
  infoText: { color: "#36547F", fontSize: 10, lineHeight: 15, flex: 1 },
  save: { height: 52, backgroundColor: theme.colors.navy, borderRadius: 14, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9, marginTop: 18 },
  saveText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  notice: { color: theme.colors.amber, fontSize: 11, lineHeight: 16, marginTop: 12 },
  uploadCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  uploadTitle: { color: theme.colors.ink, fontSize: 12, fontWeight: "800" },
  uploadSub: { color: theme.colors.muted, fontSize: 10, marginTop: 3 }
});

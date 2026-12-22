import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CalendarDays, CheckCircle2, Clock3, FileSpreadsheet, Info, Save } from "lucide-react-native";
import { Page, Heading, Card, Pill } from "../../src/components/ui";
import { theme } from "../../src/theme";

export default function InputScreen() {
  const [line, setLine] = useState("1");
  const [plan, setPlan] = useState("");
  const [actual, setActual] = useState("");
  const [hours, setHours] = useState("8");
  const [shift, setShift] = useState<"MORNING" | "NIGHT">("MORNING");
  const [notice, setNotice] = useState("");

  return (
    <Page>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Heading eyebrow="PRODUCTION WORKSPACE" title="Daily Input" subtitle="Fast, guided production data entry" right={<Pill label="IE ACCESS" />} />
        <Card style={styles.dateCard}><CalendarDays size={18} color={theme.colors.blue} /><View style={{ flex: 1 }}><Text style={styles.dateTitle}>Production date</Text><Text style={styles.dateText}>{new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</Text></View><Pill label="Today" /></Card>
        <Text style={styles.section}>LINE & SHIFT</Text>
        <Card>
          <Text style={styles.label}>Select production line</Text>
          <View style={styles.lineWrap}>{["1","2","3A","3B","4A","4B","5","8A","8B","9A","9B","11A","11B","12A","12B","13A","13B"].map(x => <Pressable key={x} onPress={() => setLine(x)} style={[styles.lineChip, line === x && styles.lineChipActive]}><Text style={[styles.lineChipText, line === x && styles.lineChipTextActive]}>{x}</Text></Pressable>)}</View>
          <Text style={[styles.label, { marginTop: 19 }]}>Shift</Text>
          <View style={styles.segment}>{(["MORNING","NIGHT"] as const).map(s => <Pressable key={s} onPress={() => setShift(s)} style={[styles.segmentItem, shift === s && styles.segmentActive]}><Text style={[styles.segmentText, shift === s && styles.segmentTextActive]}>{s === "MORNING" ? "Morning" : "Night shift"}</Text></Pressable>)}</View>
        </Card>
        <Text style={styles.section}>PRODUCTION TARGET</Text>
        <Card>
          <Text style={styles.label}>Daily plan (pcs)</Text>
          <TextInput value={plan} onChangeText={setPlan} keyboardType="number-pad" placeholder="e.g. 4,500" style={styles.input} placeholderTextColor="#9AA6B7" />
          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}><Text style={styles.label}>Actual output (pcs)</Text><TextInput value={actual} onChangeText={setActual} keyboardType="number-pad" placeholder="0" style={styles.input} placeholderTextColor="#9AA6B7" /></View>
            <View style={{ flex: 1 }}><Text style={styles.label}>Working hours</Text><TextInput value={hours} onChangeText={setHours} keyboardType="decimal-pad" placeholder="8" style={styles.input} placeholderTextColor="#9AA6B7" /></View>
          </View>
          <View style={styles.info}><Info size={16} color={theme.colors.blue} /><Text style={styles.infoText}>Angka akan divalidasi sebelum disimpan. Data produksi aktual tidak akan ditimpa tanpa konfirmasi.</Text></View>
          <Pressable onPress={() => setNotice("Form mobile sudah siap secara UI. Penyimpanan produksi akan diaktifkan setelah endpoint API mobile dan izin role selesai diverifikasi.")} style={styles.save}><Save color="#FFFFFF" size={18} /><Text style={styles.saveText}>Save production input</Text></Pressable>
          {!!notice && <Text style={styles.notice}>{notice}</Text>}
        </Card>
        <Text style={styles.section}>OTHER INPUT METHODS</Text>
        <Card style={styles.uploadCard}><FileSpreadsheet size={22} color={theme.colors.green} /><View style={{ flex: 1 }}><Text style={styles.uploadTitle}>Excel daily performance</Text><Text style={styles.uploadSub}>Upload the standard workbook from your phone</Text></View><Pill label="Coming next" tone="amber" /></Card>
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

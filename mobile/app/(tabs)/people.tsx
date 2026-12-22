import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Plus, Search, Users } from "lucide-react-native";
import { Card, Heading, Page, Pill } from "../../src/components/ui";
import { theme } from "../../src/theme";
import { supabase } from "../../src/lib/supabase";

type Operator = { id: number | string; name: string; process?: string; smv?: number; line_code?: string; grade?: string };
import { API_BASE_URL } from "../../src/lib/config";
const API = API_BASE_URL;


export default function PeopleScreen() {
  const [operators, setOperators] = useState<Operator[]>([]);
  const [query, setQuery] = useState("");
  const [line, setLine] = useState("ALL");
  const [lineOptions, setLineOptions] = useState<string[]>(["ALL"]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [role, setRole] = useState("viewer");
  const [showForm, setShowForm] = useState(false);
  const [formBusy, setFormBusy] = useState(false);
  const [formMessage, setFormMessage] = useState("");
  const [name, setName] = useState("");
  const [nik, setNik] = useState("");
  const [process, setProcess] = useState("");
  const [smv, setSmv] = useState("");
  const [selectedLine, setSelectedLine] = useState("1");
  const load = useCallback(async () => {
    try {
      setError("");
      const { data: auth } = await supabase.auth.getSession();
      if (!auth.session?.access_token) throw new Error("Please sign in again.");
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) { const { data: profile } = await supabase.from("profiles").select("role").eq("id", userData.user.id).maybeSingle(); setRole(profile?.role || "viewer"); }
      const res = await fetch(API_BASE_URL + "/api/mobile/skill-matrix", { headers: { Authorization: "Bearer " + auth.session.access_token } });
      if (!res.ok) throw new Error("Skill Matrix data could not be loaded.");
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Skill Matrix data could not be loaded.");
      setOperators(json.operators || []);
      const activeLines = (json.lines || []).filter((x: { is_active?: boolean }) => x.is_active).map((x: { line_code: string }) => x.line_code);
      setLineOptions(["ALL", ...activeLines]);
      if (activeLines.length) setSelectedLine(current => activeLines.includes(current) ? current : activeLines[0]);
    } catch (e) { setError(e instanceof Error ? e.message : "Connection error."); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const filtered = useMemo(() => operators.filter(o => (line === "ALL" || o.line_code === line) && o.name.toLowerCase().includes(query.toLowerCase())), [operators, line, query]);
  async function saveOperator() {
    setFormMessage("");
    if (!name.trim() || !nik.trim() || !process.trim() || !smv.trim()) { setFormMessage("Lengkapi nama, NIK, proses, dan SMV."); return; }
    try {
      setFormBusy(true);
      const { data: auth } = await supabase.auth.getSession();
      if (!auth.session?.access_token) throw new Error("Please sign in again.");
      const response = await fetch(API_BASE_URL + "/api/mobile/skill-matrix", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + auth.session.access_token }, body: JSON.stringify({ action: "add_operator", name: name.trim(), nik: nik.trim(), process: process.trim(), smv, line_code: selectedLine }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Operator could not be saved.");
      setFormMessage("Operator saved successfully.");
      setName(""); setNik(""); setProcess(""); setSmv("");
      setShowForm(false);
      await load();
    } catch (e) { setFormMessage(e instanceof Error ? e.message : "Save failed."); }
    finally { setFormBusy(false); }
  }

  return <Page><View style={{ flex: 1 }}>
    <Heading eyebrow="PEOPLE & CAPABILITY" title="Skill Matrix" subtitle={operators.length + " operators in directory"} right={role === "admin" ? <Pressable onPress={() => setShowForm(v => !v)} style={styles.addButton}><Plus color="#FFFFFF" size={16} /><Text style={styles.addText}>Add</Text></Pressable> : <View style={styles.icon}><Users color={theme.colors.blue} size={19} /></View>} />
    {showForm && role === "admin" && <Card style={styles.form}><Text style={styles.formTitle}>Register new operator</Text><TextInput value={name} onChangeText={setName} placeholder="Operator full name" style={styles.formInput} placeholderTextColor="#9AA6B7" /><TextInput value={nik} onChangeText={setNik} placeholder="Employee NIK" style={styles.formInput} placeholderTextColor="#9AA6B7" /><TextInput value={process} onChangeText={setProcess} placeholder="Sewing process / operation" style={styles.formInput} placeholderTextColor="#9AA6B7" /><TextInput value={smv} onChangeText={setSmv} placeholder="SMV" keyboardType="decimal-pad" style={styles.formInput} placeholderTextColor="#9AA6B7" /><Text style={styles.formLabel}>LINE</Text><View style={styles.lineWrap}>{lineOptions.filter(x => x !== "ALL").map(x => <Pressable key={x} onPress={() => setSelectedLine(x)} style={[styles.lineChip, selectedLine === x && styles.lineChipActive]}><Text style={[styles.lineChipText, selectedLine === x && styles.lineChipTextActive]}>{x}</Text></Pressable>)}</View><Pressable onPress={saveOperator} disabled={formBusy} style={styles.saveButton}><Text style={styles.saveText}>{formBusy ? "Saving..." : "Save operator"}</Text></Pressable>{!!formMessage && <Text style={styles.formMessage}>{formMessage}</Text>}</Card>}
    <View style={styles.search}><Search color={theme.colors.muted} size={18} /><TextInput value={query} onChangeText={setQuery} placeholder="Search operator name..." placeholderTextColor="#9AA6B7" style={styles.searchInput} /></View>
    <Text style={styles.filterLabel}>FILTER BY LINE</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters}>{lineOptions.map(x => <Pressable key={x} onPress={() => setLine(x)} style={[styles.filter, line === x && styles.filterActive]}><Text style={[styles.filterText, line === x && styles.filterTextActive]}>{x === "ALL" ? "All lines" : "Line " + x}</Text></Pressable>)}</ScrollView>
    {busy ? <ActivityIndicator color={theme.colors.blue} style={{ margin: 30 }} /> : error ? <Card><Text style={styles.error}>{error}</Text></Card> : <ScrollView showsVerticalScrollIndicator={false}>
      <Text style={styles.count}>{filtered.length} operators found</Text>
      {filtered.map(o => <Card key={String(o.id)} style={styles.operator}><View style={styles.avatar}><Text style={styles.avatarText}>{o.name.slice(0,1).toUpperCase()}</Text></View><View style={{ flex: 1 }}><Text style={styles.name}>{o.name}</Text><Text style={styles.meta}>{o.process || "Process not specified"} · Line {o.line_code || "—"}</Text><Text style={styles.smv}>SMV {Number(o.smv || 0).toFixed(2)}</Text></View><Pill label={"GRADE " + (o.grade || "—")} tone={o.grade === "A" ? "green" : o.grade === "B" ? "blue" : "amber"} /></Card>)}
      {!filtered.length && <Card><Text style={styles.empty}>No operators match your search.</Text></Card>}
    </ScrollView>}
  </View></Page>;
}
const styles = StyleSheet.create({
  icon: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  addButton: { height: 38, borderRadius: 12, paddingHorizontal: 13, backgroundColor: theme.colors.navy, flexDirection: "row", alignItems: "center", gap: 5 },
  addText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
  form: { marginBottom: 15 },
  formTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: "900", marginBottom: 12 },
  formInput: { height: 44, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 11, paddingHorizontal: 12, color: theme.colors.ink, fontSize: 12, marginBottom: 8, backgroundColor: "#FBFCFE" },
  formLabel: { color: theme.colors.muted, fontSize: 9, fontWeight: "900", marginTop: 5, marginBottom: 7 },
  lineWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  lineChip: { minWidth: 36, height: 32, borderRadius: 9, borderWidth: 1, borderColor: theme.colors.border, alignItems: "center", justifyContent: "center", paddingHorizontal: 7 },
  lineChipActive: { backgroundColor: theme.colors.navy, borderColor: theme.colors.navy },
  lineChipText: { color: theme.colors.muted, fontSize: 10, fontWeight: "800" },
  lineChipTextActive: { color: "#FFFFFF" },
  saveButton: { height: 44, backgroundColor: theme.colors.navy, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 13 },
  saveText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
  formMessage: { color: theme.colors.green, fontSize: 10, marginTop: 9 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, height: 48, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 14, backgroundColor: "#FFFFFF", paddingHorizontal: 13 },
  searchInput: { flex: 1, color: theme.colors.ink, fontSize: 12 },
  filterLabel: { color: theme.colors.muted, fontSize: 9, fontWeight: "900", letterSpacing: 1.1, marginTop: 19, marginBottom: 9 },
  filters: { flexGrow: 0, marginBottom: 12 },
  filter: { paddingHorizontal: 13, height: 34, justifyContent: "center", borderRadius: 99, borderWidth: 1, borderColor: theme.colors.border, marginRight: 7, backgroundColor: "#FFFFFF" },
  filterActive: { backgroundColor: theme.colors.navy, borderColor: theme.colors.navy },
  filterText: { color: theme.colors.muted, fontSize: 10, fontWeight: "700" },
  filterTextActive: { color: "#FFFFFF" },
  count: { color: theme.colors.muted, fontSize: 10, fontWeight: "700", marginBottom: 10, marginTop: 3 },
  operator: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 8, padding: 12 },
  avatar: { width: 39, height: 39, borderRadius: 13, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  avatarText: { color: theme.colors.blue, fontSize: 15, fontWeight: "900" },
  name: { color: theme.colors.ink, fontSize: 12, fontWeight: "900" },
  meta: { color: theme.colors.muted, fontSize: 10, marginTop: 3 },
  smv: { color: theme.colors.muted, fontSize: 9, marginTop: 4 },
  empty: { color: theme.colors.muted, fontSize: 12, textAlign: "center" },
  error: { color: theme.colors.red, fontSize: 12 }
});

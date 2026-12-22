import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Activity, ChevronRight, ClipboardList, FileBarChart, LogOut, Settings2, Truck, UserRound } from "lucide-react-native";
import { supabase } from "../../src/lib/supabase";
import { Card, Heading, Page, Pill } from "../../src/components/ui";
import { theme } from "../../src/theme";
import { supabase } from "../../src/lib/supabase";

const items = [
  { title: "Weekly Performance", subtitle: "Production plan, actual, trend and line results", icon: FileBarChart, tag: "REPORT" },
  { title: "Weekly Shipment", subtitle: "Sewing → Transfer → Polishing → Shipment", icon: Truck, tag: "REPORT" },
  { title: "Admin Live Pulse", subtitle: "Line schedules and hourly production control", icon: Activity, tag: "ADMIN" },
  { title: "Account & preferences", subtitle: "Profile, app settings and session security", icon: Settings2, tag: "ACCOUNT" }
];

export default function MoreScreen() {
  const [role, setRole] = useState("viewer");
  useEffect(() => { supabase.auth.getUser().then(async ({ data }) => { if (data.user) { const { data: p } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle(); setRole(p?.role || "viewer"); } }); }, []);
  async function signOut() {
    Alert.alert("Sign out", "Are you sure you want to sign out from IE Sewing?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: async () => { await supabase.auth.signOut(); router.replace("/"); } }
    ]);
  }
  return <Page><ScrollView showsVerticalScrollIndicator={false}>
    <Heading eyebrow="WORKSPACE" title="More" subtitle="Reports, administration and account" />
    <Card style={styles.profile}><View style={styles.avatar}><UserRound color="#FFFFFF" size={21} /></View><View style={{ flex: 1 }}><Text style={styles.profileTitle}>IE Sewing Workspace</Text><Text style={styles.profileSub}>Connected to Dress 2 production system</Text></View><Pill label="CONNECTED" tone="green" /></Card>
    <Text style={styles.group}>REPORTS & MANAGEMENT</Text>
    {items.filter(item => item.tag !== "ADMIN" || role === "admin").map((item, i) => {
      const Icon = item.icon;
      return <Pressable key={item.title} onPress={() => item.title === "Weekly Shipment" ? router.push("/weekly-shipment") : item.title === "Weekly Performance" ? router.push("/weekly-performance") : item.title === "Admin Live Pulse" ? router.push("/admin-live-pulse") : Alert.alert(item.title, "Account preferences will be available in the next module.")} style={({ pressed }) => [styles.menu, pressed && { opacity: 0.7 }]}><View style={styles.menuIcon}><Icon size={19} color={theme.colors.blue} /></View><View style={{ flex: 1 }}><Text style={styles.menuTitle}>{item.title}</Text><Text style={styles.menuSub}>{item.subtitle}</Text></View><ChevronRight size={17} color="#9AA6B7" /></Pressable>;
    })}
    <Text style={styles.group}>SESSION</Text>
    <Pressable onPress={signOut} style={styles.logout}><LogOut size={18} color={theme.colors.red} /><Text style={styles.logoutText}>Sign out</Text></Pressable>
    <Text style={styles.version}>IE SEWING MOBILE · VERSION 1.0.0{ "\n" }BUSANA APPAREL GROUP · DRESS 2</Text>
    <View style={{ height: 28 }} />
  </ScrollView></Page>;
}
const styles = StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "center", gap: 11, padding: 14 },
  avatar: { width: 43, height: 43, borderRadius: 14, backgroundColor: theme.colors.navy, alignItems: "center", justifyContent: "center" },
  profileTitle: { color: theme.colors.ink, fontSize: 12, fontWeight: "900" },
  profileSub: { color: theme.colors.muted, fontSize: 10, marginTop: 4 },
  group: { color: theme.colors.muted, fontSize: 9, fontWeight: "900", letterSpacing: 1.2, marginTop: 25, marginBottom: 10 },
  menu: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, marginBottom: 8 },
  menuIcon: { width: 39, height: 39, borderRadius: 12, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  menuTitle: { color: theme.colors.ink, fontSize: 12, fontWeight: "800" },
  menuSub: { color: theme.colors.muted, fontSize: 10, lineHeight: 14, marginTop: 4 },
  logout: { flexDirection: "row", alignItems: "center", gap: 10, padding: 15, backgroundColor: theme.colors.redSoft, borderRadius: 14 },
  logoutText: { color: theme.colors.red, fontSize: 12, fontWeight: "900" },
  version: { color: "#9AA6B7", fontSize: 9, fontWeight: "700", textAlign: "center", letterSpacing: 0.8, lineHeight: 16, marginTop: 28 }
});

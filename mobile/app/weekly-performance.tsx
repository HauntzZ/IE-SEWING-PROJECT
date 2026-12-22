import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { ExternalLink, FileBarChart, ShieldCheck } from "lucide-react-native";
import { Card, Heading, Page, Pill } from "../src/components/ui";
import { theme } from "../src/theme";

export default function WeeklyPerformanceScreen() {
  return <Page>
    <Heading eyebrow="PRODUCTION ANALYTICS" title="Weekly Performance" subtitle="Daily output, plan vs actual, and line performance" right={<View style={styles.icon}><FileBarChart size={19} color={theme.colors.blue} /></View>} />
    <Card style={styles.card}>
      <View style={styles.mark}><ShieldCheck color={theme.colors.green} size={23} /></View>
      <Text style={styles.title}>Native report integration</Text>
      <Text style={styles.body}>The report is available in the existing IE Sewing web workspace. The native analytics view is being connected to a dedicated read API so the mobile app can preserve the same calculations and permissions.</Text>
      <Pill label="API INTEGRATION PENDING" tone="amber" />
      <Pressable onPress={() => Linking.openURL("https://ie-d2.vercel.app/weekly-performance")} style={styles.button}><Text style={styles.buttonText}>Open current report</Text><ExternalLink color="#FFFFFF" size={16} /></Pressable>
    </Card>
  </Page>;
}
const styles = StyleSheet.create({
  icon: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.colors.blueSoft, alignItems: "center", justifyContent: "center" },
  card: { padding: 20, marginTop: 10 },
  mark: { width: 48, height: 48, borderRadius: 15, backgroundColor: theme.colors.greenSoft, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  title: { color: theme.colors.ink, fontSize: 17, fontWeight: "900" },
  body: { color: theme.colors.muted, fontSize: 12, lineHeight: 19, marginTop: 9, marginBottom: 17 },
  button: { height: 48, borderRadius: 13, backgroundColor: theme.colors.navy, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, marginTop: 17 },
  buttonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" }
});

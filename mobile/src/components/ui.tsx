import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronRight } from "lucide-react-native";
import { theme } from "../theme";

export function Page({ children }: { children: ReactNode }) {
  return <SafeAreaView edges={["top", "left", "right"]} style={styles.page}>{children}</SafeAreaView>;
}
export function Heading({ eyebrow, title, subtitle, right }: { eyebrow?: string; title: string; subtitle?: string; right?: ReactNode }) {
  return <View style={styles.heading}><View style={{ flex: 1 }}>{!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}<Text style={styles.title}>{title}</Text>{!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}</View>{right}</View>;
}
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}
export function SectionTitle({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text>{!!action && <Pressable onPress={onPress} style={styles.action}><Text style={styles.actionText}>{action}</Text><ChevronRight size={14} color={theme.colors.blue} /></Pressable>}</View>;
}
export function Pill({ label, tone = "blue" }: { label: string; tone?: "blue" | "green" | "amber" | "red" }) {
  const map = { blue: [theme.colors.blueSoft, theme.colors.blue], green: [theme.colors.greenSoft, theme.colors.green], amber: [theme.colors.amberSoft, theme.colors.amber], red: [theme.colors.redSoft, theme.colors.red] } as const;
  return <View style={[styles.pill, { backgroundColor: map[tone][0] }]}><Text style={{ color: map[tone][1], fontSize: 10, fontWeight: "800" }}>{label}</Text></View>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.canvas, paddingHorizontal: 18, paddingTop: 17 },
  heading: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
  eyebrow: { color: theme.colors.blue, fontSize: 10, fontWeight: "900", letterSpacing: 1.5, marginBottom: 5 },
  title: { color: theme.colors.ink, fontSize: 25, fontWeight: "900", letterSpacing: -0.6 },
  subtitle: { color: theme.colors.muted, fontSize: 12, marginTop: 5 },
  card: { backgroundColor: theme.colors.surface, borderRadius: 19, padding: 16, borderWidth: 1, borderColor: theme.colors.border, shadowColor: "#1B3153", shadowOpacity: 0.035, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  section: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 23, marginBottom: 11 },
  sectionTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: "800" },
  action: { flexDirection: "row", alignItems: "center", gap: 1 },
  actionText: { color: theme.colors.blue, fontSize: 11, fontWeight: "800" },
  pill: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 6 }
});

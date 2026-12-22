import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Tabs, router } from "expo-router";
import { Activity, BarChart3, ClipboardPenLine, Users, LayoutGrid } from "lucide-react-native";
import { supabase } from "../../src/lib/supabase";
import { theme } from "../../src/theme";

export default function TabLayout() {
  const [ready, setReady] = useState(false);
  const [role, setRole] = useState("viewer");
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      if (!data.session) { router.replace("/"); return; }
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        const { data: profile } = await supabase.from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
        if (active) setRole(profile?.role || "viewer");
      }
      if (active) setReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) router.replace("/");
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);
  if (!ready) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.canvas }}><ActivityIndicator color={theme.colors.blue} /></View>;
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: theme.colors.blue,
      tabBarInactiveTintColor: "#8995A8",
      tabBarStyle: { height: 68, paddingTop: 8, paddingBottom: 9, borderTopColor: theme.colors.border, backgroundColor: "#FFFFFF", elevation: 12 },
      tabBarLabelStyle: { fontSize: 10, fontWeight: "700" }
    }}>
      <Tabs.Screen name="index" options={{ title: "Overview", tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} /> }} />
      <Tabs.Screen name="input" options={{ title: "Input", href: role === "viewer" ? null : undefined, tabBarIcon: ({ color, size }) => <ClipboardPenLine color={color} size={size} /> }} />
      <Tabs.Screen name="monitor" options={{ title: "Live", tabBarIcon: ({ color, size }) => <Activity color={color} size={size} /> }} />
      <Tabs.Screen name="people" options={{ title: "People", tabBarIcon: ({ color, size }) => <Users color={color} size={size} /> }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: ({ color, size }) => <BarChart3 color={color} size={size} /> }} />
    </Tabs>
  );
}

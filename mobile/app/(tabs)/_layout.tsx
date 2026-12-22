import { Tabs } from "expo-router";
import { Activity, BarChart3, ClipboardPenLine, Users, LayoutGrid } from "lucide-react-native";
import { theme } from "../../src/theme";

export default function TabLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: theme.colors.blue,
      tabBarInactiveTintColor: "#8995A8",
      tabBarStyle: { height: 68, paddingTop: 8, paddingBottom: 9, borderTopColor: theme.colors.border, backgroundColor: "#FFFFFF", elevation: 12 },
      tabBarLabelStyle: { fontSize: 10, fontWeight: "700" }
    }}>
      <Tabs.Screen name="index" options={{ title: "Overview", tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} /> }} />
      <Tabs.Screen name="input" options={{ title: "Input", tabBarIcon: ({ color, size }) => <ClipboardPenLine color={color} size={size} /> }} />
      <Tabs.Screen name="monitor" options={{ title: "Live", tabBarIcon: ({ color, size }) => <Activity color={color} size={size} /> }} />
      <Tabs.Screen name="people" options={{ title: "People", tabBarIcon: ({ color, size }) => <Users color={color} size={size} /> }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: ({ color, size }) => <BarChart3 color={color} size={size} /> }} />
    </Tabs>
  );
}

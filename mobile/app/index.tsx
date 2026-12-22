import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { ShieldCheck, Factory, Eye, EyeOff } from "lucide-react-native";
import { supabase, supabaseConfigured, usernameToLoginEmail } from "../src/lib/supabase";
import { theme } from "../src/theme";

export default function LoginScreen() {
  useEffect(() => { supabase.auth.getSession().then(({ data }) => { if (data.session) router.replace("/(tabs)"); }); }, []);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn() {
    setError("");
    if (!supabaseConfigured) { setError("Konfigurasi aplikasi belum lengkap. Hubungi administrator."); return; }
    try {
      setBusy(true);
      const email = usernameToLoginEmail(username);
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw new Error("Username atau password tidak sesuai.");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesi login tidak dapat diverifikasi.");
      const { data: profile, error: profileError } = await supabase.from("profiles").select("username, role, display_name").eq("id", user.id).single();
      if (profileError || !profile) throw new Error("Profil akun tidak ditemukan.");
      router.replace("/(tabs)");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Login gagal. Coba kembali.");
    } finally { setBusy(false); }
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.hero}>
        <View style={styles.logo}><Factory color="#FFFFFF" size={27} strokeWidth={2.2} /></View>
        <Text style={styles.brand}>IE SEWING</Text>
        <Text style={styles.subBrand}>GARMENT PRODUCTION CONTROL</Text>
        <View style={styles.heroRule} />
        <Text style={styles.headline}>Control the floor.{ "\n" }Move production forward.</Text>
        <Text style={styles.description}>One connected workspace for sewing performance, daily input, and operational visibility.</Text>
      </View>
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View><Text style={styles.cardTitle}>Welcome back</Text><Text style={styles.cardSub}>Sign in to your IE workspace</Text></View>
          <View style={styles.secure}><ShieldCheck size={18} color={theme.colors.green} /></View>
        </View>
        <Text style={styles.label}>USERNAME</Text>
        <TextInput value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} placeholder="Enter your username" placeholderTextColor="#9AA6B7" style={styles.input} returnKeyType="next" />
        <Text style={[styles.label, { marginTop: 17 }]}>PASSWORD</Text>
        <View style={styles.passwordWrap}>
          <TextInput value={password} onChangeText={setPassword} secureTextEntry={!showPassword} placeholder="Enter your password" placeholderTextColor="#9AA6B7" style={styles.passwordInput} returnKeyType="done" onSubmitEditing={signIn} />
          <Pressable onPress={() => setShowPassword(v => !v)} hitSlop={12}>{showPassword ? <EyeOff size={19} color={theme.colors.muted} /> : <Eye size={19} color={theme.colors.muted} />}</Pressable>
        </View>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Pressable onPress={signIn} disabled={busy} style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, busy && { opacity: 0.7 }]}>
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Sign in securely</Text>}
        </Pressable>
        <Text style={styles.note}>Your existing IE Sewing account and role permissions apply.</Text>
      </View>
      <Text style={styles.footer}>BUSANA APPAREL GROUP  ·  DRESS 2</Text>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.canvas, justifyContent: "center", paddingHorizontal: 22, paddingVertical: 30 },
  hero: { paddingHorizontal: 5, marginBottom: 28 },
  logo: { width: 54, height: 54, borderRadius: 17, backgroundColor: theme.colors.navy, alignItems: "center", justifyContent: "center", marginBottom: 17 },
  brand: { color: theme.colors.navy, fontSize: 13, fontWeight: "900", letterSpacing: 2.8 },
  subBrand: { color: theme.colors.muted, fontSize: 9, fontWeight: "700", letterSpacing: 1.7, marginTop: 4 },
  heroRule: { width: 42, height: 3, borderRadius: 3, backgroundColor: theme.colors.blue, marginTop: 22, marginBottom: 18 },
  headline: { color: theme.colors.ink, fontSize: 31, lineHeight: 37, fontWeight: "800", letterSpacing: -0.8 },
  description: { color: theme.colors.muted, fontSize: 13, lineHeight: 20, marginTop: 10, maxWidth: 300 },
  card: { backgroundColor: theme.colors.surface, borderRadius: 25, padding: 22, borderWidth: 1, borderColor: theme.colors.border, shadowColor: "#15294A", shadowOpacity: 0.07, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 3 },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 24 },
  cardTitle: { color: theme.colors.ink, fontSize: 21, fontWeight: "800" },
  cardSub: { color: theme.colors.muted, fontSize: 12, marginTop: 4 },
  secure: { width: 38, height: 38, borderRadius: 13, backgroundColor: theme.colors.greenSoft, alignItems: "center", justifyContent: "center" },
  label: { color: "#718096", fontSize: 10, fontWeight: "800", letterSpacing: 1.3, marginBottom: 8 },
  input: { height: 52, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 14, paddingHorizontal: 15, color: theme.colors.ink, fontSize: 14, backgroundColor: "#FBFCFE" },
  passwordWrap: { height: 52, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 14, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", backgroundColor: "#FBFCFE" },
  passwordInput: { flex: 1, color: theme.colors.ink, fontSize: 14 },
  button: { height: 54, borderRadius: 15, backgroundColor: theme.colors.navy, alignItems: "center", justifyContent: "center", marginTop: 22 },
  buttonPressed: { transform: [{ scale: 0.985 }], backgroundColor: theme.colors.blue },
  buttonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800", letterSpacing: 0.2 },
  error: { color: theme.colors.red, fontSize: 12, marginTop: 12, lineHeight: 17 },
  note: { color: theme.colors.muted, fontSize: 10, lineHeight: 15, textAlign: "center", marginTop: 16 },
  footer: { textAlign: "center", color: "#9AA6B7", fontSize: 9, fontWeight: "800", letterSpacing: 1.5, marginTop: 28 }
});

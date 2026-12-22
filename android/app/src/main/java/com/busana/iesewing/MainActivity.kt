package com.busana.iesewing

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.coroutines.launch
import org.json.JSONObject

private val Navy = Color(0xFF0B2D55)
private val Blue = Color(0xFF1677E8)
private val Page = Color(0xFFF3F6FB)

class MainActivity : ComponentActivity() {
    private val prefs by lazy {
        val key = MasterKey.Builder(this).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build()
        EncryptedSharedPreferences.create(
            this, "ie_sewing_session", key,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = lightColorScheme(primary = Blue, background = Page)) {
                var token by remember { mutableStateOf(prefs.getString("access_token", null).orEmpty()) }
                var username by remember { mutableStateOf(prefs.getString("username", "").orEmpty()) }
                var role by remember { mutableStateOf(prefs.getString("role", "").orEmpty()) }
                if (token.isBlank()) {
                    LoginScreen { user, pass ->
                        val result = IEApi.login(user, pass)
                        if (result.ok) {
                            token = result.body.optString("access_token")
                            val profile = result.body.optJSONObject("user") ?: JSONObject()
                            username = profile.optString("username", user)
                            role = profile.optString("role", "")
                            prefs.edit().putString("access_token", token)
                                .putString("refresh_token", result.body.optString("refresh_token"))
                                .putString("username", username).putString("role", role).apply()
                        }
                        result
                    }
                } else {
                    NativeHome(username, role, token) {
                        prefs.edit().clear().apply()
                        token = ""; username = ""; role = ""
                    }
                }
            }
        }
    }
}

@Composable
private fun LoginScreen(onLogin: suspend (String, String) -> ApiResult) {
    var username by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    Box(Modifier.fillMaxSize().background(Page).padding(24.dp), contentAlignment = Alignment.Center) {
        Column(
            Modifier.fillMaxWidth().background(Color.White, RoundedCornerShape(24.dp)).padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text("IE SEWING", color = Navy, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text("Dress 2 · Production Management", color = Color.Gray)
            OutlinedTextField(username, { username = it }, label = { Text("Username") },
                singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(password, { password = it }, label = { Text("Password") },
                singleLine = true, visualTransformation = PasswordVisualTransformation(),
                modifier = Modifier.fillMaxWidth())
            if (error.isNotBlank()) Text(error, color = MaterialTheme.colorScheme.error)
            Button(onClick = {
                if (username.isBlank() || password.isBlank()) {
                    error = "Username dan password wajib diisi."
                    return@Button
                }
                busy = true
                error = ""
                scope.launch {
                    val result = onLogin(username.trim(), password)
                    busy = false
                    if (!result.ok) error = result.message
                }
            }, enabled = !busy, modifier = Modifier.fillMaxWidth().height(50.dp)) {
                if (busy) CircularProgressIndicator(Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp)
                else Text("LOGIN")
            }
            Text("Secure sign-in · Existing IE Sewing account", color = Color.Gray,
                style = MaterialTheme.typography.labelSmall)
        }
    }
}

private data class NativeMenu(val title: String, val subtitle: String, val path: String)

private val menuItems = listOf(
    NativeMenu("Dashboard", "Daily output and sewing performance", "/api/mobile/dashboard"),
    NativeMenu("Monitoring", "Real-time line production", "/api/mobile/monitoring"),
    NativeMenu("Daily Input", "Daily performance Excel upload", "/api/mobile/daily-input"),
    NativeMenu("Weekly Shipment", "Sewing to shipment flow", "/api/mobile/weekly-shipment"),
    NativeMenu("Weekly Performance", "Weekly plan vs actual", "/api/mobile/weekly-performance"),
    NativeMenu("Skill Matrix", "Operator skill directory", "/api/mobile/skill-matrix")
)

@Composable
private fun NativeHome(username: String, role: String, token: String, onLogout: () -> Unit) {
    var selected by remember { mutableStateOf(menuItems.first()) }
    var payload by remember { mutableStateOf<JSONObject?>(null) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    fun load(item: NativeMenu) {
        selected = item
        loading = true
        error = ""
        payload = null
        scope.launch {
            val result = IEApi.get(item.path, token)
            loading = false
            if (result.ok) payload = result.body.optJSONObject("data") ?: result.body
            else error = result.message
        }
    }

    LaunchedEffect(Unit) { load(menuItems.first()) }

    Scaffold(
        topBar = {
            Column(Modifier.fillMaxWidth().background(Navy).padding(horizontal = 18.dp, vertical = 16.dp)) {
                Text("IE SEWING", color = Color.White, fontWeight = FontWeight.Bold,
                    style = MaterialTheme.typography.titleLarge)
                Text("Dress 2 · $username · $role", color = Color(0xFFD6E5F8),
                    style = MaterialTheme.typography.labelMedium)
            }
        },
        bottomBar = {
            NavigationBar {
                NavigationBarItem(selected.title == "Dashboard", { load(menuItems[0]) },
                    icon = { Text("⌂") }, label = { Text("Home") })
                NavigationBarItem(selected.title == "Monitoring", { load(menuItems[1]) },
                    icon = { Text("◉") }, label = { Text("Monitor") })
                NavigationBarItem(selected.title == "Daily Input", { load(menuItems[2]) },
                    icon = { Text("＋") }, label = { Text("Input") })
                NavigationBarItem(selected.title == "Skill Matrix", { load(menuItems[5]) },
                    icon = { Text("▦") }, label = { Text("People") })
            }
        }
    ) { padding ->
        LazyColumn(
            Modifier.fillMaxSize().background(Page).padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Text(selected.title, style = MaterialTheme.typography.headlineSmall,
                    color = Navy, fontWeight = FontWeight.Bold)
                Text(selected.subtitle, color = Color.Gray)
            }
            item {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    menuItems.forEach { item ->
                        if (item.title != selected.title) {
                            OutlinedButton(onClick = { load(item) }, modifier = Modifier.fillMaxWidth()) {
                                Text(item.title, modifier = Modifier.weight(1f))
                                Text("›")
                            }
                        }
                    }
                }
            }
            item {
                when {
                    loading -> Box(Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator()
                    }
                    error.isNotBlank() -> Text(error, color = MaterialTheme.colorScheme.error)
                    payload != null -> DataPanel(payload!!)
                    else -> Text("Pilih menu untuk memuat data.")
                }
            }
            item {
                OutlinedButton(onClick = onLogout, modifier = Modifier.fillMaxWidth()) { Text("Logout") }
            }
        }
    }
}

@Composable
private fun DataPanel(json: JSONObject) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        json.keys().asSequence().toList().forEach { key ->
            val value = json.opt(key)
            Card(colors = CardDefaults.cardColors(containerColor = Color.White),
                shape = RoundedCornerShape(14.dp)) {
                Column(Modifier.fillMaxWidth().padding(14.dp)) {
                    Text(key.replace('_', ' ').uppercase(), color = Color.Gray,
                        style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                    Text(value?.toString() ?: "-", color = Navy, style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
    }
}

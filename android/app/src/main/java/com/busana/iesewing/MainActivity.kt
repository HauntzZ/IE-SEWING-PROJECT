package com.busana.iesewing

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.ui.platform.LocalContext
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
                var refreshToken by remember { mutableStateOf(prefs.getString("refresh_token", "").orEmpty()) }
                if (token.isBlank()) {
                    LoginScreen { user, pass ->
                        val result = IEApi.login(user, pass)
                        if (result.ok) {
                            token = result.body.optString("access_token")
                            val profile = result.body.optJSONObject("user") ?: JSONObject()
                            username = profile.optString("username", user)
                            role = profile.optString("role", "")
                            refreshToken = result.body.optString("refresh_token")
                            prefs.edit().putString("access_token", token)
                                .putString("refresh_token", result.body.optString("refresh_token"))
                                .putString("username", username).putString("role", role).apply()
                        }
                        result
                    }
                } else {
                    NativeHome(username, role, token, refreshToken, onSessionUpdate = { newToken, newRefresh ->
                        token = newToken
                        refreshToken = newRefresh
                        prefs.edit().putString("access_token", newToken).putString("refresh_token", newRefresh).apply()
                    }, onLogout = {
                        prefs.edit().clear().apply()
                        token = ""; username = ""; role = ""; refreshToken = ""
                    })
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

private data class NativeMenu(val title: String, val subtitle: String, val path: String, val adminOnly: Boolean = false)

private val menuItems = listOf(
    NativeMenu("Dashboard", "Daily output and sewing performance", "/api/mobile/dashboard"),
    NativeMenu("Monitoring", "Real-time line production", "/api/mobile/monitoring"),
    NativeMenu("Daily Input", "Daily performance Excel upload", "/api/mobile/daily-input"),
    NativeMenu("Weekly Shipment", "Sewing to shipment flow", "/api/mobile/weekly-shipment"),
    NativeMenu("Weekly Performance", "Weekly plan vs actual", "/api/mobile/weekly-performance"),
    NativeMenu("Skill Matrix", "Operator skill directory", "/api/mobile/skill-matrix"),
    NativeMenu("Admin Monitoring", "Manage live line production", "/api/mobile/monitoring", true),
    NativeMenu("Admin Finishing", "Edit weekly shipment and WIP", "/api/mobile/weekly-shipment", true),
    NativeMenu("Skill Matrix Management", "Manage operator and line master", "/api/mobile/skill-matrix", true)
)

@Composable
private fun NativeHome(
    username: String, role: String, token: String, refreshToken: String,
    onSessionUpdate: (String, String) -> Unit, onLogout: () -> Unit
) {
    var selected by remember { mutableStateOf(menuItems.first()) }
    var activeToken by remember(token) { mutableStateOf(token) }
    var activeRefreshToken by remember(refreshToken) { mutableStateOf(refreshToken) }
    var payload by remember { mutableStateOf<JSONObject?>(null) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val visibleMenuItems = menuItems.filter { !it.adminOnly || role == "admin" }
    var uploadMessage by remember { mutableStateOf("") }
    var uploading by remember { mutableStateOf(false) }
    val documentPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            uploading = true
            uploadMessage = ""
            scope.launch {
                var result = IEApi.uploadDailyInput(context, uri, activeToken)
                if (!result.ok && result.statusCode == 401 && activeRefreshToken.isNotBlank()) {
                    val refreshed = IEApi.refresh(activeRefreshToken)
                    if (refreshed.ok) {
                        activeToken = refreshed.body.optString("access_token")
                        activeRefreshToken = refreshed.body.optString("refresh_token", activeRefreshToken)
                        onSessionUpdate(activeToken, activeRefreshToken)
                        result = IEApi.uploadDailyInput(context, uri, activeToken)
                    }
                }
                uploading = false
                uploadMessage = if (result.ok) {
                    "Upload berhasil: ${result.body.optInt("rows")} baris data."
                } else result.message
            }
        }
    }

    fun load(item: NativeMenu) {
        selected = item
        loading = true
        error = ""
        payload = null
        scope.launch {
            var result = IEApi.get(item.path, activeToken)
            if (!result.ok && result.statusCode == 401 && activeRefreshToken.isNotBlank()) {
                val refreshed = IEApi.refresh(activeRefreshToken)
                if (refreshed.ok) {
                    activeToken = refreshed.body.optString("access_token")
                    activeRefreshToken = refreshed.body.optString("refresh_token", activeRefreshToken)
                    onSessionUpdate(activeToken, activeRefreshToken)
                    result = IEApi.get(item.path, activeToken)
                }
            }
            loading = false
            if (result.ok) payload = result.body.optJSONObject("data") ?: result.body
            else error = result.message
        }
    }

    LaunchedEffect(Unit) { load(visibleMenuItems.first()) }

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
                NavigationBarItem(selected.title == "Dashboard", { load(visibleMenuItems[0]) },
                    icon = { Text("⌂") }, label = { Text("Home") })
                NavigationBarItem(selected.title == "Monitoring", { load(visibleMenuItems[1]) },
                    icon = { Text("◉") }, label = { Text("Monitor") })
                NavigationBarItem(selected.title == "Daily Input", { load(visibleMenuItems[2]) },
                    icon = { Text("＋") }, label = { Text("Input") })
                NavigationBarItem(selected.title == "Skill Matrix", { load(visibleMenuItems.firstOrNull { it.title == "Skill Matrix" } ?: visibleMenuItems[0]) },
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
                    visibleMenuItems.forEach { item ->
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
            if (selected.title == "Daily Input") {
                item {
                    Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Text("Upload Daily Performance", color = Navy, fontWeight = FontWeight.Bold)
                            Text("Pilih file .xlsx dengan sheet INPUT_PLAN dan INPUT_ACTUAL.", color = Color.Gray)
                            Button(onClick = {
                                documentPicker.launch(arrayOf("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/octet-stream"))
                            }, enabled = !uploading, modifier = Modifier.fillMaxWidth()) {
                                if (uploading) CircularProgressIndicator(Modifier.size(18.dp), color = Color.White, strokeWidth = 2.dp)
                                else Text("Pilih File Excel")
                            }
                            if (uploadMessage.isNotBlank()) Text(uploadMessage, color = if (uploadMessage.startsWith("Upload berhasil")) Color(0xFF15803D) else MaterialTheme.colorScheme.error)
                        }
                    }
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

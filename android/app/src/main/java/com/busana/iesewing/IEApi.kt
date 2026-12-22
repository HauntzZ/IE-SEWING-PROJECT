package com.busana.iesewing

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

data class ApiResult(val ok: Boolean, val body: JSONObject, val message: String = "")

object IEApi {
    private const val BASE_URL = "https://ie-d2.vercel.app"
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()

    suspend fun login(username: String, password: String): ApiResult = withContext(Dispatchers.IO) {
        val body = JSONObject().put("username", username).put("password", password)
        val request = Request.Builder().url(BASE_URL + "/api/mobile/login")
            .header("Accept", "application/json")
            .post(body.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .build()
        execute(request)
    }

    suspend fun get(path: String, token: String): ApiResult = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(BASE_URL + path)
            .header("Authorization", "Bearer $token")
            .header("Accept", "application/json").get().build()
        execute(request)
    }

    private fun execute(request: Request): ApiResult {
        return try {
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                val json = try { JSONObject(raw) } catch (_: Exception) { JSONObject() }
                ApiResult(response.isSuccessful && json.optBoolean("ok", true), json,
                    json.optString("error", if (response.isSuccessful) "" else "Request gagal (${response.code})"))
            }
        } catch (_: IOException) {
            ApiResult(false, JSONObject(), "Tidak dapat terhubung. Periksa koneksi internet.")
        }
    }
}

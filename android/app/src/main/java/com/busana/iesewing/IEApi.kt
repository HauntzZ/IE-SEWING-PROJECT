package com.busana.iesewing

import android.content.Context
import android.net.Uri

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

data class ApiResult(val ok: Boolean, val body: JSONObject, val message: String = "", val statusCode: Int = 0)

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


    suspend fun refresh(refreshToken: String): ApiResult = withContext(Dispatchers.IO) {
        val body = JSONObject().put("refresh_token", refreshToken)
        val request = Request.Builder().url(BASE_URL + "/api/mobile/refresh")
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


    suspend fun uploadDailyInput(context: Context, uri: Uri, token: String): ApiResult = withContext(Dispatchers.IO) {
        try {
            val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                ?: return@withContext ApiResult(false, JSONObject(), "File tidak dapat dibaca.")
            val fileBody = bytes.toRequestBody("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet".toMediaType())
            val multipart = MultipartBody.Builder().setType(MultipartBody.FORM)
                .addFormDataPart("file", "daily-performance.xlsx", fileBody).build()
            val request = Request.Builder().url(BASE_URL + "/api/mobile/daily-input")
                .header("Authorization", "Bearer $token")
                .header("Accept", "application/json")
                .post(multipart).build()
            execute(request)
        } catch (_: Exception) {
            ApiResult(false, JSONObject(), "File gagal dibaca. Coba pilih ulang.")
        }
    }

    private fun execute(request: Request): ApiResult {
        return try {
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                val json = try { JSONObject(raw) } catch (_: Exception) { JSONObject() }
                ApiResult(response.isSuccessful && json.optBoolean("ok", true), json,
                    json.optString("error", if (response.isSuccessful) "" else "Request gagal (${response.code})"), response.code)
            }
        } catch (_: IOException) {
            ApiResult(false, JSONObject(), "Tidak dapat terhubung. Periksa koneksi internet.")
        }
    }
}

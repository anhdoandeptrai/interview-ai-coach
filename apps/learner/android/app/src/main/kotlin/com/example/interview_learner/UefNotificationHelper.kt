package com.example.interview_learner

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import java.net.HttpURLConnection
import java.net.URL

object UefNotificationHelper {
    const val CHANNEL_ID = "uef_coach_high_priority"

    fun showNotification(
        context: Context,
        notificationId: Int,
        title: String,
        body: String,
        imageUrl: String?,
        contentType: String?,
        dataBundle: Bundle,
    ) {
        ensureNotificationChannel(context)

        val pendingFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }

        val isNightMode = (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES
        val titleColor = if (isNightMode) 0xFFF9FAFB.toInt() else 0xFF111827.toInt()
        val bodyColor = if (isNightMode) 0xFFD1D5DB.toInt() else 0xFF374151.toInt()

        val collapsedViews = RemoteViews(context.packageName, R.layout.notification_uef_custom).apply {
            setTextViewText(R.id.noti_title, title)
            setTextViewText(R.id.noti_body, body)
            setTextColor(R.id.noti_title, titleColor)
            setTextColor(R.id.noti_body, bodyColor)
        }
        val expandedViews = RemoteViews(context.packageName, R.layout.notification_uef_expanded).apply {
            setImageViewResource(R.id.noti_brand_logo, R.drawable.uef_noti_logo)
            setTextViewText(R.id.noti_title, title)
            setTextViewText(R.id.noti_body, body)
            setTextColor(R.id.noti_title, titleColor)
            setTextColor(R.id.noti_body, bodyColor)
        }

        val attachedBitmap = if (
            contentType == "IMAGE" &&
            !imageUrl.isNullOrBlank() &&
            !imageUrl.endsWith("/uef-noti-logo.png")
        ) {
            fetchBitmap(imageUrl)
        } else {
            null
        }
        if (attachedBitmap != null) {
            collapsedViews.setImageViewBitmap(R.id.noti_large_image, attachedBitmap)
            expandedViews.setImageViewBitmap(R.id.noti_attached_photo, attachedBitmap)
            expandedViews.setViewVisibility(R.id.noti_attached_photo, View.VISIBLE)
        } else {
            collapsedViews.setImageViewResource(R.id.noti_large_image, R.drawable.uef_noti_logo)
            expandedViews.setViewVisibility(R.id.noti_attached_photo, View.GONE)
        }

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            action = Intent.ACTION_MAIN
            addCategory(Intent.CATEGORY_LAUNCHER)
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtras(dataBundle)
        }
        val contentPendingIntent = PendingIntent.getActivity(
            context,
            notificationId,
            launchIntent,
            pendingFlags,
        )

        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_uef_notification)
            .setColor(0xFF0068B7.toInt())
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(collapsedViews)
            .setCustomHeadsUpContentView(collapsedViews)
            .setCustomBigContentView(expandedViews)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(contentPendingIntent)
            .build()

        context.getSystemService(NotificationManager::class.java)
            ?.notify(notificationId, notification)
    }

    private fun ensureNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "UEF Coach Notifications",
                NotificationManager.IMPORTANCE_HIGH,
            ).apply {
                description = "Tin nhắn mới, lời mời ứng tuyển và kết quả luyện tập từ UEF Coach."
                enableVibration(true)
            }
            context.getSystemService(NotificationManager::class.java)
                ?.createNotificationChannel(channel)
        }
    }

    private fun fetchBitmap(urlString: String): Bitmap? {
        return try {
            val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
                connectTimeout = 4000
                readTimeout = 4000
                doInput = true
            }
            conn.connect()
            if (conn.responseCode in 200..299) {
                conn.inputStream.use { BitmapFactory.decodeStream(it) }
            } else {
                null
            }
        } catch (_: Exception) {
            null
        }
    }
}

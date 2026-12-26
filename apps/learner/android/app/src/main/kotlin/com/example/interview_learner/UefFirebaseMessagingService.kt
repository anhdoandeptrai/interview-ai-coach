package com.example.interview_learner

import android.app.ActivityManager
import android.os.Bundle
import com.google.firebase.messaging.RemoteMessage
import io.flutter.plugins.firebase.messaging.FlutterFirebaseMessagingService

class UefFirebaseMessagingService : FlutterFirebaseMessagingService() {

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)

        val title = remoteMessage.data["title"] ?: remoteMessage.notification?.title ?: return
        val body = remoteMessage.data["body"] ?: remoteMessage.notification?.body ?: ""
        val imageUrl = remoteMessage.data["image"]
        val contentType = remoteMessage.data["contentType"]

        // When the app is in the foreground, Flutter's in-app banner handles it.
        if (isAppInForeground()) return

        val dataBundle = Bundle().apply {
            for ((k, v) in remoteMessage.data) {
                putString(k, v)
            }
        }
        val notificationId = (System.currentTimeMillis() and 0x7FFFFFFF).toInt()
        UefNotificationHelper.showNotification(
            context = this,
            notificationId = notificationId,
            title = title,
            body = body,
            imageUrl = imageUrl,
            contentType = contentType,
            dataBundle = dataBundle,
        )
    }

    private fun isAppInForeground(): Boolean {
        val manager = getSystemService(ActivityManager::class.java) ?: return false
        val processes = manager.runningAppProcesses ?: return false
        return processes.any {
            it.processName == packageName &&
                it.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
        }
    }
}

import type { Bindings } from './shared';
import { base64Url } from './shared';

type FcmServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
  private_key_id?: string;
};

type PushMessage = {
  title: string;
  body: string;
  data: Record<string, string>;
  image?: string;
};

export const DEFAULT_PUSH_LOGO_URL = 'https://interview-mobile-edge-api.doanda22.workers.dev/brand/uef-noti-logo.png';

export function formatMessagePushPreview(text: string, attachmentsCount: number): {
  contentType: 'TEXT' | 'IMAGE';
  contentTypeLabel: string;
  preview: string;
} {
  const cleaned = text.replace(/\s+/gu, ' ').trim();
  if (attachmentsCount > 0) {
    return {
      contentType: 'IMAGE',
      contentTypeLabel: 'Tin nhắn hình ảnh',
      preview: cleaned
        ? `[Hình ảnh] ${cleaned.slice(0, 260)}`
        : attachmentsCount > 1
          ? `Đã gửi ${attachmentsCount} hình ảnh`
          : 'Đã gửi một hình ảnh',
    };
  }
  return {
    contentType: 'TEXT',
    contentTypeLabel: 'Tin nhắn',
    preview: cleaned.slice(0, 300) || 'Bạn có tin nhắn mới.',
  };
}

let cachedAccessToken: { account: string; token: string; expiresAt: number } | null = null;

function decodePrivateKey(pem: string): ArrayBuffer {
  const encoded = pem
    .replace(/-----BEGIN PRIVATE KEY-----/gu, '')
    .replace(/-----END PRIVATE KEY-----/gu, '')
    .replace(/\s/gu, '');
  const binary = atob(encoded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return bytes.buffer;
}

async function accessToken(account: FcmServiceAccount): Promise<string> {
  if (cachedAccessToken?.account === account.client_email && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.token;
  }
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT', ...(account.private_key_id ? { kid: account.private_key_id } : {}) };
  const claims = {
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  };
  const unsigned = `${base64Url(new TextEncoder().encode(JSON.stringify(header)))}.${base64Url(new TextEncoder().encode(JSON.stringify(claims)))}`;
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    decodePrivateKey(account.private_key.replaceAll('\\n', '\n')),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(unsigned)));
  const assertion = `${unsigned}.${base64Url(signature)}`;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!response.ok) throw new Error(`FCM OAuth failed (${response.status})`);
  const result = await response.json() as { access_token?: string; expires_in?: number };
  if (!result.access_token) throw new Error('FCM OAuth response did not include an access token');
  cachedAccessToken = {
    account: account.client_email,
    token: result.access_token,
    expiresAt: Date.now() + Number(result.expires_in ?? 3600) * 1000,
  };
  return result.access_token;
}

export async function sendPushToUser(env: Bindings, userId: string, message: PushMessage): Promise<void> {
  const credentialsJson = env.FCM_SERVICE_ACCOUNT_JSON;
  if (!credentialsJson) return;
  try {
    const account = JSON.parse(credentialsJson) as FcmServiceAccount;
    if (!account.project_id || !account.client_email || !account.private_key) return;
    const preference = await env.DB.prepare('SELECT notifications_enabled FROM user_settings WHERE user_id=?')
      .bind(userId).first<{ notifications_enabled: number }>();
    if (preference && preference.notifications_enabled === 0) return;
    const devices = await env.DB.prepare('SELECT token, platform FROM push_tokens WHERE user_id=?')
      .bind(userId).all<{ token: string; platform: string | null }>();
    if (!devices.results.length) return;
    const token = await accessToken(account);
    const imageUrl = message.image || DEFAULT_PUSH_LOGO_URL;
    await Promise.all(devices.results.map(async (device) => {
      try {
        const isAndroid = (device.platform ?? '').toLowerCase() === 'android';
        const payload = isAndroid
          ? {
            token: device.token,
            data: {
              ...message.data,
              title: message.title,
              body: message.body,
              image: imageUrl,
            },
            android: {
              priority: 'high',
            },
          }
          : {
            token: device.token,
            notification: {
              title: message.title,
              body: message.body,
              image: imageUrl,
            },
            data: {
              ...message.data,
              title: message.title,
              body: message.body,
              image: imageUrl,
            },
            android: {
              priority: 'high',
              notification: {
                channel_id: 'uef_coach_high_priority',
                sound: 'default',
                color: '#0068B7',
                image: imageUrl,
              },
            },
            apns: {
              headers: { 'apns-priority': '10' },
              payload: { aps: { sound: 'default', 'mutable-content': 1 } },
              fcm_options: { image: imageUrl },
            },
          };
        const response = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(account.project_id)}/messages:send`, {
          method: 'POST',
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          body: JSON.stringify({ message: payload }),
        });
        if (!response.ok) {
          const error = await response.text();
          if (response.status === 404 || error.includes('UNREGISTERED')) {
            await env.DB.prepare('DELETE FROM push_tokens WHERE token=?').bind(device.token).run();
          }
          console.warn('FCM delivery failed', response.status);
        }
      } catch {
        console.warn('FCM delivery request failed');
      }
    }));
  } catch (error) {
    console.warn('FCM push delivery skipped', error instanceof Error ? error.message : 'invalid configuration');
  }
}

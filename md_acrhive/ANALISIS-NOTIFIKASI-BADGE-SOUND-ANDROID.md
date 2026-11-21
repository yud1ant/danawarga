# Analisis: Notifikasi Push di Android (Banner, Sound, Badge)

> Dibuat untuk pegangan saat dikerjakan nanti. Fokus platform: **Android** (iOS diabaikan).
>
> ⚠️ **Diagnosis diperbarui** setelah user konfirmasi: banner/popup JUGA tidak muncul.
> Artinya **push notification sama sekali tidak sampai ke device**. Yang selama ini
> dianggap "notifikasi" hanya badge menu bawah (dari realtime Supabase).

---

## Gejala Sebenarnya

| Komponen | Status | Sumber |
|---|---|---|
| Notifikasi banner/popup (tray) | ❌ Tidak muncul | Push notification |
| Sound | ❌ Tidak bunyi | Push notification |
| Badge launcher (titik/angka di ikon app) | ❌ Tidak muncul | App Badge API + push |
| Badge menu bawah (angka di tab nav) | ✅ Muncul | Realtime Supabase via `setBadge(tabId)` |

**Kesimpulan:** masalah utamanya BUKAN "badge/sound tweak". Masalahnya adalah
**push notification gagal sampai ke device Android**. Banner/sound/badge launcher
semuanya konsekuensi dari push yang tidak nyampe.

---

## 3 Sistem yang Sering Tertukar

| Sistem | Lokasi | API | Status di Repo |
|---|---|---|---|
| **Push Notification** (banner/tray/sound) | Home screen + tray Android | `registration.showNotification()` di SW | ❌ Tidak nyampe ke device |
| **App Badge** (titik/angka ikon launcher) | Home screen Android | `navigator.setAppBadge()` | ⚠️ Hanya di SW, gak sync dari app |
| **Badge Menu** (angka tab nav bawah) | Di dalam app | `setBadge(tabId)` (helper internal) | ✅ Jalan (ini yang terlihat) |

---

## Alur Push End-to-End (di mana kemungkinan putus)

```
[1] User klik "Aktifkan Notifikasi" di app
        │  enablePushNotifications()  → pushNotifications.js:47
        ▼
[2] Browser minta izin + subscribe pushManager
        │  Notification.requestPermission()
        │  pushManager.subscribe({ applicationServerKey: VAPID_PUBLIC_KEY })
        ▼
[3] Simpan subscription ke Supabase  ❓ TITIK GAGAL POTENSIAL #1
        │  supabase.from('push_subscriptions').upsert(...)
        │  onConflict: 'endpoint'
        ▼
[4] Admin/bendahara kirim pengingat
        │  sendPushBroadcast()  → TunggakanPage.jsx:119 / BroadcastPage.jsx:57
        ▼
[5] Edge function "send-push" dipanggil  ❓ TITIK GAGAL POTENSIAL #2
        │  supabase.functions.invoke('send-push')
        │  → query push_subscriptions WHERE tenant_id + aktif + target
        │  → webpush.sendNotification(sub.subscription, notification)
        ▼
[6] FCM/Chrome push service kirim ke device  ❓ TITIK GAGAL POTENSIAL #3
        │  (berdasarkan endpoint + keys)
        ▼
[7] Service worker terima push event  ❓ TITIK GAGAL POTENSIAL #4
        │  sw.js:78  self.addEventListener('push', ...)
        ▼
[8] showNotification() → banner + sound + badge
```

---

## 🔴 Titik Gagal Potensial (urut prioritas)

### #1 — Subscription tidak tersimpan / tidak cocok saat kirim

**Lokasi:**
- `src/lib/pushNotifications.js:71-83` (simpan subscription)
- `supabase/functions/send-push/index.ts:105-127` (query target)

**Masalah:**

a. **`user_id` mismatch.** Saat subscribe, dipakai `effectiveUser` (gabungan `user` + `currentUserWarga`). Lihat `AppLayout.jsx:398-404`:
```js
enablePushNotifications({
  tenantId: activeCommunityId,
  user: effectiveUser,         // ← { ...user, ...currentUserWarga }
  role: userRoles[0] || 'warga',
})
```
Di `pushNotifications.js:74`:
```js
user_id: user.id,
```
Tapi `effectiveUser` adalah spread `{ ...user, ...currentUserWarga }`. Kalau `currentUserWarga.id` (id warga) **menimpa** `user.id` (id akun), maka `user_id` di subscription = id warga.

Saat kirim pengingat dari TunggakanPage, `user_ids` yang dikirim bisa jadi **id akun** atau **id warga** — kalau beda, **target query tidak nemu subscription** → push gak dikirim.

b. **`tenant_id` mismatch.** Subscription disimpan dengan `activeCommunityId`. Kalau saat kirim, `tenant_id` beda, query `eq('tenant_id', tenantId)` gak nemu.

c. **`onConflict: 'endpoint'`** artinya 1 device = 1 baris. Kalau user login dengan akun berbeda di device yang sama, subscription ditimpa, `user_id` terakhir yang menang. User lama gak dapat push.

**Cara verifikasi:** cek di Supabase Dashboard → table `push_subscriptions` → apakah ada baris untuk user yang dituju? `user_id`-nya cocok dengan yang dipakai di `user_ids` saat kirim pengingat?

---

### #2 — Edge function gagal / VAPID secret kosong

**Lokasi:** `supabase/functions/send-push/index.ts:83-90`

```ts
if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
  return json({ error: 'VAPID secrets belum lengkap.' }, 500);
}
```

**Masalah:** kalau runtime secrets di edge function belum di-set (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`), function langsung return error 500 → push gak pernah dikirim.

**Cara verifikasi:**
```bash
supabase secrets list
```
Pastikan ketiga secret ada. `VAPID_PUBLIC_KEY` di edge function **harus sama** dengan `VAPID_PUBLIC_KEY` di frontend (`pushNotifications.js:3`).

---

### #3 — VAPID key frontend ≠ edge function

**Lokasi:**
- Frontend: `src/lib/pushNotifications.js:3`
- Edge function: `VAPID_PUBLIC_KEY` secret

```js
export const VAPID_PUBLIC_KEY = 'BBCw-JXLMgdXVHaIAULj4XHlkwnsG7OH4M9pzXjZoaUS3jolD9jbbqaVSUk3TRNkrF37nBHoqw800w2B2np9huQ';
```

Jika subscription dibuat dengan VAPID key A, tapi edge function kirim dengan VAPID key B → **FCM/Chrome tolak** (401/403). Push gak nyampe.

**Cara verifikasi:** bandingkan `VAPID_PUBLIC_KEY` di frontend vs secret di Supabase. Harus identik.

---

### #4 — Service worker tidak aktif di Android PWA

**Lokasi:** `src/main.jsx:9-27`

```js
const isLocalDevHost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
if (isLocalDevHost && 'serviceWorker' in navigator) {
  // unregister + clear cache di localhost
}
```

**Masalah:** ini hanya untuk localhost, oke. Tapi `registerServiceWorker()` di `pushNotifications.js:29-34` hanya register di production host non-localhost. Kalau PWA diakses via host yang dideteksi sebagai localhost (misal reverse proxy), SW gak register → gak ada push.

**Cara verifikasi:** di Android Chrome, buka `chrome://inspect` atau console → cek `navigator.serviceWorker.controller` apakah ada.

---

### #5 — `self.navigator.setAppBadge` (bug minor badge, bukan penyebab utama)

**Lokasi:** `public/sw.js:101-108`

```js
if ('setAppBadge' in self.navigator) {
  await self.navigator.setAppBadge();
}
```

Ini hanya soal badge launcher, **bukan penyebab banner gak muncul**. Tapi tetap perlu diperbaiki agar badge launcher muncul SETELAH push jalan.

**Masalah:** feature detection `self.navigator` kurang reliable di SW; `setAppBadge()` tanpa argumen cuma bikin titik, bukan angka.

---

## 🔍 Langkah Diagnosis (urut dari yang paling mungkin)

### Langkah A — Cek data subscription di Supabase (PALING PENTING)

Jalankan di Supabase SQL Editor:
```sql
SELECT id, tenant_id, user_id, role, endpoint,
       aktif, last_seen_at, created_at
FROM push_subscriptions
WHERE aktif = true
ORDER BY created_at DESC
LIMIT 20;
```

**Yang dicek:**
1. Ada baris? Kalau kosong → subscription gak pernah tersimpan (titik gagal #1).
2. `user_id`-nya cocok dengan user yang dikirimi pengingat?
3. `tenant_id`-nya cocok?
4. `aktif = true`?

### Langkah B — Cek log edge function

Jalankan:
```bash
supabase functions logs send-push
```

Lihat error. Kalau ada "VAPID secrets belum lengkap" → titik gagal #2.
Kalau ada error 401/403 dari webpush → titik gagal #3.

### Langkah C — Cek return `sendPushBroadcast` di frontend

`TunggakanPage.jsx:131-133`:
```js
const internalCount = res.internal_count || userIds.length;
const pushCount = res.success_count || 0;
setToast(`Pengingat internal ke ${internalCount} warga${pushCount > 0 ? `, push ke ${pushCount} device` : ''}`, 'success');
```

**Kalau toast cuma bilang "Pengingat internal ke N warga" (TANPA "push ke X device")** → berarti `success_count = 0` → push gak pernah dikirim ke device manapun. Ini **konfirmasi kuat** titik gagal #1/#2/#3.

### Langkah D — Cek permission & subscription di device

Di Android Chrome (PWA), buka console:
```js
Notification.permission           // harus 'granted'
const reg = await navigator.serviceWorker.ready
const sub = await reg.pushManager.getSubscription()
console.log(sub)                 // harus ada object dengan endpoint
```

Kalau `sub` null → subscription gak dibuat di device → titik gagal #4.
Kalau `sub` ada tapi gak ada di table Supabase → titik gagal #1.

### Langkah E — Tes kirim push manual ke endpoint langganan

Kalau A-D sudah oke tapi tetap gak nyampe, kirim test langsung dari edge function dengan subscription yang sudah diketahui. Cek apakah `webpush.sendNotification` throw atau sukses.

---

## 🛠️ Rekomendasi Perbaikan (saat dikerjakan)

### Prioritas 1: Investigasi titik gagal (#1, #2, #3)

Jalankan Langkah A–C di atas dulu. Tanpa tahu di titik mana push putus, fix badge/sound gak ada gunanya.

### Prioritas 2: Konsistensi `user_id` (titik #1)

Pastikan `user_id` yang disimpan saat subscribe **SAMA** dengan `user_id` yang dipakai di `user_ids` saat kirim. Kemungkinan perlu pakai satu id stabil (misal `account_id` atau `user.id` akun) di kedua sisi.

Lokasi perlu disamakan:
- `pushNotifications.js:74` → `user_id: user.id`
- `AppLayout.jsx:401` → `user: effectiveUser` (perlu pastikan `.id`-nya id yang dipakai sender)
- `TunggakanPage.jsx:124-127` → `user_ids: userIds` (asal `userIds` harus konsisten)

### Prioritas 3: Perbaiki `sw.js` (titik #5, untuk badge + vibrate)

```js
// Ganti block setAppBadge (sw.js:101-108)
try {
  if ('setAppBadge' in navigator) {
    await navigator.setAppBadge(data.badgeCount || 1);
  }
} catch {
  // Badge support bervariasi; notifikasi tetap muncul.
}

// Tambah vibrate di options (sw.js:90-99)
const options = {
  body: data.body || 'Ada notifikasi baru.',
  icon: data.icon || '/logo-danawarga-192.png',
  badge: data.badge || '/logo-danawarga-192.png',
  tag: data.tag || data.type || 'danawarga-notification',
  renotify: true,
  vibrate: [200, 100, 200],
  data: { url: data.url || DEFAULT_URL },
};
```

### Prioritas 4: Bump `CACHE_NAME` service worker

`sw.js:1`: `CACHE_NAME = 'danawarga-pwa-v5'`. Setelah edit SW, bump ke `v6` agar client ambil SW baru. Tanpa ini perangkat lama tetap pakai SW lama.

### Prioritas 5: Sync badge dari app (opsional, setelah push jalan)

Di `AppLayout.jsx`, tambahkan sync badge saat unread berubah:
```js
useEffect(() => {
  const unread = unreadIuranReminders + (visibleBroadcasts?.length || 0);
  if (unread > 0 && 'setAppBadge' in navigator) {
    navigator.setAppBadge(unread).catch(() => {});
  } else if ('clearAppBadge' in navigator) {
    navigator.clearAppBadge().catch(() => {});
  }
}, [unreadIuranReminders, visibleBroadcasts]);
```

---

## 📝 Catatan Penting

1. **Sound di Android Web Push** memang tidak bisa di-control dari kode secara penuh. Setelah push jalan, sound bergantung pada notification channel + Android settings. Tambah `vibrate` hanya membantu feedback haptic.

2. **Badge launcher** di Android bergantung pada: (a) push yang nyampe → notif di tray, (b) App Badge API, (c) launcher vendor (MIUI/ColorOS bisa disable default).

3. **Jangan asumsi "badge menu muncul = notifikasi jalan".** Badge menu itu dari realtime Supabase, sama sekali beda alur dengan push notification.

4. **Urutan fix yang benar:** pastikan push nyampe dulu (Langkah A–C), baru perbaiki badge/sound. Fix badge tanpa push jalan = sia-sia.

---

## 🎯 Hipotesis Terkuat

Berdasarkan gejala (banner/sound/badge launcher SEMUA gak muncul, hanya badge menu):

**Hipotesis 1 (paling mungkin):** subscription tersimpan tapi `user_id` tidak cocok dengan `user_ids` saat kirim pengingat. Akibatnya query target di edge function nemu 0 subscription → `success_count = 0` → push gak dikirim. Toast cuma bilang "Pengingat internal ke N warga" tanpa "push ke X device".

**Hipotesis 2:** VAPID secrets belum di-set di edge function → function return 500 → push gak pernah diproses.

**Hipotesis 3:** VAPID key frontend ≠ VAPID key edge function → FCM tolak push.

Konfirmasi via Langkah A–C untuk tahu pasti yang mana.

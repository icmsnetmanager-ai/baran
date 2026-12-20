/* Service Worker — بارش (نسخه ۰٫۳۴)
   کش آفلاین + اعلان سیستم‌عامل + اعلان ثابت + بروزرسانی خودکار نسخه؛ با هر انتشار CACHE_VER را یک واحد بالا ببرید. */
const CACHE_VER = 'barsh-v34';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-180.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_VER).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_VER).map(k => caches.delete(k)))).then(() => self.clients.claim()).then(() => stickyRestore()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  /* درخواست‌های خارجی (آب‌وهوا، ماهواره، نقشه، ویکی‌پدیا…) از شبکه پاسخ می‌گیرند و کش نمی‌شوند */
  if (url.origin !== location.origin) return;
  /* نسخه ۰٫۲۶ (باگ-۴): فایل‌های خود برنامه «اول شبکه، آفلاین از کش» — با هر انتشار
     نسخه تازه بلافاصله دیده می‌شود؛ قبلاً «اول کش» بود و آپدیت مخزن نمایش داده نمی‌شد. */
  e.respondWith((async () => {
    try {
      const fresh = await fetch(e.request);
      try { if (fresh && fresh.ok) { const cp = fresh.clone(); caches.open(CACHE_VER).then(c => c.put(e.request, cp)).catch(() => {}); } } catch (_) {}
      return fresh;
    } catch (err) {
      const hit = await caches.match(e.request, { ignoreSearch: true });
      return hit || caches.match('./index.html');
    }
  })());
});
/* ⏰ یادآور سیستم‌عاملی — نسخه ۰٫۱۹ */
/* خلاصه کارهای نزدیک که اپ می‌فرستد؛ برای اعلان دوره‌ای روزانه نگه داشته می‌شود */
let REMIND_DIGEST = null;
/* 📌 اعلان ثابت نوار اطلاع‌رسانی — نسخه ۰٫۳۴ */
let STICKY = null;
async function stickyRestore(){
  try{
    const c = await caches.open('barsh-remind');
    const r = await c.match('sticky');
    if(!r) return;
    const d = await r.json();
    if(d && d.on) await showSticky(d);
  }catch(err){}
}
async function showSticky(d){
  try{
    STICKY = d;
    await self.registration.showNotification(d.title || '🌾 بارش فعال است', {
      body: d.body || 'لمس برای باز شدن برنامه',
      tag: 'barsh-sticky', lang: 'fa', dir: 'rtl', silent: true,
      requireInteraction: true, data: { url: './' }
    });
  }catch(err){}
}
async function hideSticky(){
  try{ STICKY = null; const ns = await self.registration.getNotifications({tag:'barsh-sticky'}); ns.forEach(n => n.close()); }catch(err){}
}
self.addEventListener('message', e => {
  try {
    const d = e.data || {};
    if (d.type === 'barsh-digest') {
      REMIND_DIGEST = d;
      caches.open('barsh-remind').then(c => c.put('digest', new Response(JSON.stringify(d)))).catch(() => {});
    }
    if (d.type === 'barsh-sticky') {   /* ۰٫۳۴: اعلان ثابت (مثل تقویم فارسی) */
      if (d.on) { showSticky(d); caches.open('barsh-remind').then(c => c.put('sticky', new Response(JSON.stringify(d)))).catch(() => {}); }
      else { hideSticky(); caches.open('barsh-remind').then(c => c.put('sticky', new Response(JSON.stringify({on:false})))).catch(() => {}); }
    }
    if (d.type === 'SKIP_WAITING') { self.skipWaiting(); } /* نسخه ۰٫۲۶ (باگ-۴) */
  } catch (err) {}
});
/* کلیک روی اعلان: باز کردن/متمرکز کردن اپ */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of cs) { try { await c.focus(); return; } catch (err) {} }
    try { await self.clients.openWindow((e.notification.data && e.notification.data.url) || './'); } catch (err) {}
  })());
});
/* بیدارسازی دوره‌ای (فقط PWA نصب‌شده اندروید/دسکتاپ کروم) — خلاصه کارهای امروز/عقب‌افتاده */
self.addEventListener('periodicsync', e => {
  if (e.tag !== 'barsh-remind') return;
  e.waitUntil((async () => {
    try {
      /* ۰٫۳۴: اعلان ثابت پس از بیدارسازی دوره‌ای هم تازه شود */
      await stickyRestore();
      let d = REMIND_DIGEST;
      if (!d) {
        const c = await caches.open('barsh-remind');
        const r = await c.match('digest');
        if (r) d = await r.json();
      }
      if (!d || !d.n) return;
      const fresh = d.t && (Date.now() - d.t) < 72 * 3600 * 1000;
      if (!fresh) return;
      const lines = (d.items || []).slice(0, 5).join('\n');
      await self.registration.showNotification('⏰ یادآور روزانه بارش', {
        body: d.n + ' کار نزدیک/عقب‌افتاده دارید:\n' + lines,
        tag: 'barsh-daily', lang: 'fa', dir: 'rtl', renotify: true,
        data: { url: './' }
      });
    } catch (err) {}
  })());
});
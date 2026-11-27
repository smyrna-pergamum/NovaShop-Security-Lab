# Adım 3 — Kaba Kuvvet Saldırısı (Brute Force)

## Senaryo
Yönetici panelindeki "Finansal Kasa" zayıf bir parola kullanıyor ve `/api/v1/vault-unlock`
uç noktasında hız sınırlaması, hesap kilitleme veya CAPTCHA yok.

## Görev
1. Yönetici oturumu açıkken (Adım 2) kasa formunu kullanın.
2. Eğitim panelindeki 50 kelimelik deneme listesini kullanarak doğru parolayı bulun.
3. HTTP `200 OK` yanıtını ve dönen bayrağı (Flag 3) yakalayın.

Panelde **"Listeyi dene"** butonu, listedeki her kelimeyi `/api/v1/vault-unlock` adresine
gerçek birer POST isteği olarak sırayla gönderir (rate limit olmadığı için hepsi başarılı
döner). Doğru parola: `summer2024`.

## Kademeli ipuçları
1. **Kavramsal:** Zayıf bir parola, deneme sayısı sınırsızsa özellikle risklidir.
2. **Yönlendirici:** Çalışma alanındaki istek simülatörüyle deneme listesini test edin.
3. **Teknik:** Doğru parola listede: `summer2024`.

## Güvenli kod (remediation)
```js
// Zafiyetli: sınırsız deneme, zayıf parola
app.post('/vault-unlock', (req, res) => {
  if (req.body.password === vaultPassword) unlock();
});

// Güvenli: yetki + hız sınırı + ilerleyen gecikme + denetim
app.post('/vault-unlock',
  requireAdmin, accountRateLimit, progressiveDelay,
  verifyStrongPassword, auditAttempt, unlock
);
```

**Alınacak önlemler:** Güçlü parolalar, sınırlı yeniden deneme hızı, ilerleyen gecikmeler
ve izleme kullanın. Denemeleri hesaba ve kaynağa bağlayın; yalnızca CAPTCHA'ya veya global
IP sınırına güvenmeyin.

## Kaynak kod
- Zafiyet: `server/target.mjs` → `vaultUnlock()`
- Parola listesi: `web/lessons.js` → `wordlist` (50 kelime)

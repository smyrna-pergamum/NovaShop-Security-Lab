# NovaShop Security Lab — Eğitim İçeriği (Türkçe)

Bu klasör, beş adımlı senaryonun her biri için **görev metni**, **kademeli ipuçları**
ve **güvenli kodlama (remediation) dokümantasyonunu** içerir. Arayüzdeki metinler altı
dilde (`web/i18n.js`, `web/lessons.js`) tutulur; buradaki belgeler eğitmenler için
ayrıntılı Türkçe referanstır.

> ⚠️ **Yasal uyarı:** Buradaki teknikleri yalnızca bu laboratuvarda veya açıkça test
> yetkiniz olan sistemlerde uygulayın. Tüm veriler kurgusaldır.

## Adımlar

| # | Konu | Zafiyet sınıfı | Belge |
|---|------|----------------|-------|
| 1 | Keşif ve yanlış yapılandırma | Security Misconfiguration | [adim-1-yanlis-yapilandirma.md](adim-1-yanlis-yapilandirma.md) |
| 2 | Kimlik doğrulama atlatma | SQL Injection (login bypass) | [adim-2-sql-login-bypass.md](adim-2-sql-login-bypass.md) |
| 3 | Kaba kuvvet saldırısı | Brute Force / rate limit yokluğu | [adim-3-brute-force.md](adim-3-brute-force.md) |
| 4 | İstemci taraflı kod enjeksiyonu | Stored XSS | [adim-4-stored-xss.md](adim-4-stored-xss.md) |
| 5 | Veritabanından veri çekme | Union-Based SQL Injection | [adim-5-union-sql.md](adim-5-union-sql.md) |

## Akış kuralı

Senaryo **doğrusaldır**: kullanıcı, bulunduğu adımın zafiyetini gerçekten istismar edip
(`evidence`) üretilen `FLAG{...}` değerini eğitim paneline girmeden bir sonraki adıma
geçemez. Skor motoru (`server/engine.mjs`) bu kuralı sunucu tarafında doğrular; bir
sonraki adımın bayrağı erkenden bulunsa bile kabul edilmez.

## Puanlama

- Her tamamlanan adım: **+100 puan** (toplam 500).
- Her açılan ipucu: **−10 puan** (adım başına en fazla 3 ipucu).
- Skor hiçbir zaman negatif olmaz.

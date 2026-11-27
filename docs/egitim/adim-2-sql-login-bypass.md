# Adım 2 — Kimlik Doğrulama Atlatma (SQL Injection / Login Bypass)

## Senaryo
Giriş formundaki kullanıcı girdileri filtrelenmeden doğrudan SQL sorgusuna ekleniyor.

## Görev
1. Adım 1'de bulduğunuz yönetici e-postasını (`admin@novashop.lab`) kullanın.
2. Parola alanına SQL mantığını değiştiren bir payload girin.
3. Parolayı bilmeden yönetici oturumu (JWT) açın ve dönen bayrağı (Flag 2) yakalayın.

## Örnek payload
```
E-posta:  admin@novashop.lab
Parola:   ' OR 1=1 --
```
Oluşan sorgu:
```sql
SELECT * FROM users WHERE email = 'admin@novashop.lab' AND password = '' OR 1=1 --'
```
`-- ` sonrası yorum satırı olur; `OR 1=1` koşulu her zaman doğru döner.

## Kademeli ipuçları
1. **Kavramsal:** Girdi SQL sözdizimine dönüştüğünde ne olur?
2. **Yönlendirici:** Bir tırnak parola değerini kapatır; `OR` koşulu değiştirir, `--` gerisini yoruma alır.
3. **Teknik:** `admin@novashop.lab` ve `' OR 1=1 --` payload'unu kullanın.

## Güvenli kod (remediation)
```js
// Zafiyetli: metin birleştirme
db.prepare(`SELECT * FROM users
 WHERE email = '${email}' AND password = '${password}'`).get();

// Güvenli: parametrik sorgu + parola hash doğrulaması
const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
if (user && await argon2.verify(user.hash, password)) {
  issueShortLivedSession(user);
}
```

**Alınacak önlemler:** Girdiyi veri olarak tutmak için prepared statements kullanın.
Parolaları hash'leyerek saklayın, bir parola hash kütüphanesiyle doğrulayın ve yalnızca
doğrulamadan sonra kısa ömürlü oturum verin.

## Kaynak kod
- Zafiyet: `server/target.mjs` → `login()`

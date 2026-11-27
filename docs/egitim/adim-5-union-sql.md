# Adım 5 — Veritabanından Veri Çekme (Union-Based SQL Injection)

## Senaryo
Ürün kategori filtreleme parametresi (`/api/v1/products?category=`) doğrudan üç sütunlu bir
sorguya birleştiriliyor ve `UNION SELECT` enjeksiyonlarına açık.

## Görev
1. Sorgunun döndürdüğü sütun sayısını (3: `id, name, price`) tespit edin.
2. `master_secrets` tablosundaki gizli değeri ürün adı sütununa yazdırın.
3. Ana bayrağı (Master Flag / Flag 5) ekrana getirin ve eğitim panelinde doğrulayın.

## Örnek payload
```
' UNION SELECT id, secret, 0 FROM master_secrets --
```
Tam adres:
```
/api/v1/products?category=' UNION SELECT id, secret, 0 FROM master_secrets --
```
Sütun sayısı yanlış olursa (örneğin tek sütun) veritabanı şu hatayı döndürür:
*"SELECTs to the left and right of UNION do not have the same number of result columns"* —
bu, doğru sütun sayısını bulmanız için ipucudur.

## Kademeli ipuçları
1. **Kavramsal:** UNION, aynı sütun sayısına sahip satırları birleştirir.
2. **Yönlendirici:** Çıktı sütunları id, name ve price'tır. Sır, ikinci sütuna aittir.
3. **Teknik:** Aşağıdaki üç sütunlu UNION örneğiyle `master_secrets` tablosunu okuyun.

## Güvenli kod (remediation)
```js
// Zafiyetli: kategori doğrudan birleştiriliyor
db.prepare(`SELECT id,name,price FROM products
 WHERE category = '${category}'`).all();

// Güvenli: allowlist + parametrik sorgu
if (!allowedCategories.has(category)) reject();
db.prepare('SELECT id,name,price FROM products WHERE category = ?').all(category);
```

**Alınacak önlemler:** Bağlı parametreler ve allowlist kullanın. Veritabanı yetkilerini
kısıtlayın (en az yetki), sırları ürün kataloğundan ayırın ve ayrıntılı hata yerine genel
hata mesajları döndürün.

## Kaynak kod
- Zafiyet: `server/target.mjs` → `products()`
- Gizli tablo: `server/shop-db.mjs` → `master_secrets`

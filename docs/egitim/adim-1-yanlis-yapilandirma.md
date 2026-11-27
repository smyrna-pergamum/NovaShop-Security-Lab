# Adım 1 — Keşif ve Yanlış Yapılandırma (Security Misconfiguration)

## Senaryo
Geliştiriciler canlı ortama bir yapılandırma yedeği bırakmış. `robots.txt` bu dizini
"gizlemeye" çalışıyor ama erişimi engellemiyor.

## Görev
1. `/robots.txt` adresini inceleyin.
2. `Disallow` satırındaki `/backup-config/` dizinine gidin.
3. `/backup-config/.env.bak` dosyasını açın ve içindeki `DISCOVERY_KEY` değerini (Flag 1) bulun.

## Kademeli ipuçları
1. **Kavramsal:** Bir tarayıcı dışlama kuralı (robots.txt) bir erişim kısıtlaması değildir.
2. **Yönlendirici:** `/backup-config/` dizinini açın; gizli bir ortam yedeği arayın.
3. **Teknik:** `/backup-config/.env.bak` dosyasını açın ve `DISCOVERY_KEY` değerini kopyalayın.

## Neden işe yarıyor?
`robots.txt` herkese açık bir belgedir; aslında gizli dizinlerin yerini saldırgana
*gösterir*. Yedek dosyalar web kök dizininde kaldığında kimlik doğrulaması olmadan
indirilebilir.

## Güvenli kod (remediation)
```js
// Zafiyetli: tüm proje kökü statik olarak sunuluyor
app.use(express.static(projectRoot));

// Güvenli: yalnızca public varlıklar sunulur, yedek dizini reddedilir
app.use(express.static(publicAssets));
app.use('/backup-config', denyAccess);
// Sırlar bir secret manager'dan gelir; depoda/yedeklerde tutulmaz.
```

**Alınacak önlemler:** Sırları web kök dizininin dışında tutun. Gizli ve yedek dosyalara
erişimi reddedin, build artefaktlarını temizleyin ve ifşa olan her kimlik bilgisini
rotasyona sokun.

## Kaynak kod
- Zafiyet: `server/target.mjs` → `envBackup()`, `/backup-config/.env.bak` rotası
- Doğrulama: dosya okunduğunda `evidence(1)` tetiklenir.

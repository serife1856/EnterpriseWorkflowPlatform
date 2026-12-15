# EnterpriseWorkflowPlatform — Kurumsal İş Akışı ve Yönetim Platformu

**.NET 10 Web API**, **PostgreSQL** ve **React 19 (TypeScript + Vite)** ile geliştirilmiş kurumsal iş akışı, personel yönetimi, görev takibi, destek talebi ve kurum içi mesajlaşma platformu.

---

## Arayüz Ekran Görüntüleri

### 1. Giriş Ekranı
![Giriş Ekranı](docs/screenshots/01-login.png)

### 2. Genel Bakış (Dashboard)
![Genel Bakış](docs/screenshots/02-overview.png)

### 3. Hakkımda (Personel Özlük & Çalışma Bilgileri)
Personeller kendi sayfalarında güncel maaş, kalan yıllık izin hakkı, işe başlama saati, işe giriş tarihi, bölüm ve atanan görevlerini görüntüleyebilir.
![Hakkımda](docs/screenshots/03-about.png)

### 4. Personeller Arası Mesajlaşma (Mesaj Kutusu)
Departmana göre personel filtreleme, alıcı personel seçimi, hızlı seçim kartları, gelen/gönderilen mesaj kutusu ve üst menüde canlı okunmamış mesaj sayısı bildirimi.
![Mesaj Kutusu](docs/screenshots/04-messages.png)

### 5. Görev Atama, CKEditor 5 Hizmet Yorumu & jQuery DataTables
Yöneticiler personellere görev atayabilir; çalışanlar görev veya talep tamamlandığında **CKEditor 5** zengin metin editörü ile hizmet/tamamlama yorumu ekleyebilir. Tüm tablolar **jQuery DataTables** (arama, sıralama, sayfalama) ile güçlendirilmiştir.
![Görevler](docs/screenshots/05-tasks.png)

### 6. Admin Personel Yönetim Paneli
Personel bilgilerini güncelleme (maaş, kalan izin hakkı, mesai saati, işe giriş tarihi), terfi/rol yetkilendirme (`Admin`, `Manager`, `Employee`), profil fotoğrafı ekleme/güncelleme/silme ve işten ayrılan personellerin sistem erişimini kapatma/açma.
![Personel Yönetimi](docs/screenshots/06-admin-users.png)

### 7. Bölüm (Departman) Yönetimi
Yeni departman ekleme, departman adını düzenleme, silme ve departman bazlı personel sayılarını izleme.
![Bölümler](docs/screenshots/07-departments.png)

---

## Temel Özellikler

- **Kimlik Doğrulama & Rol Bazlı Yetkilendirme**: ASP.NET Core Identity + JWT Bearer (`Admin`, `Manager`, `Employee`). İşten çıkarılan/pasif yapılan personellerin oturumu ve giriş yetkisi anında engellenir.
- **Admin Yönetim Paneli**:
  - Yeni bölüm (departman) ekleme, düzenleme ve silme
  - Personel bilgilerini güncelleme (ad, soyad, telefon, unvan, bölüm, maaş, kalan izin günü, işe başlama saati, işe giriş tarihi, hakkında)
  - Terfi ve yetki atama (`Employee` / `Manager` / `Admin`)
  - Personel profil fotoğrafı ekleme, güncelleme ve silme
  - İşten ayrılan personelin erişimini tek tıkla kapatma veya yeniden aktifleştirme
- **Personel "Hakkımda" Sayfası**: Kişisel maaş, kalan izin hakkı, mesai başlangıç saati, işe giriş tarihi ve atanmış görevlerin görünümü.
- **Görev & Destek Talebi Yönetimi**: Öncelik, teslim tarihi ve durum takibi.
- **CKEditor 5 Entegrasyonu**: İş tamamlandığında çalışanın zengin metin formatında hizmet/tamamlama yorumu yazabilmesi.
- **jQuery DataTables Entegrasyonu**: Tablolarda Türkçe dil destekli anlık arama, sıralama ve sayfalama.
- **Personeller Arası Mesajlaşma**: Alıcı personel seçimi, departman filtresi, gelen/gönderilen sekmeleri, okundu bilgisi ve üst menüde/sol menüde canlı okunmamış mesaj sayısı rozeti.

---

## Teknoloji Yığını

- **Backend**: .NET 10, ASP.NET Core Web API, Entity Framework Core, ASP.NET Core Identity, PostgreSQL (`Npgsql`), JWT Authentication, Swagger/OpenAPI
- **Frontend**: React 19, TypeScript, Vite, CKEditor 5, jQuery DataTables

---

## Kurulum ve Çalıştırma

### 1. Gereksinimler
- [.NET 10 SDK](https://dotnet.microsoft.com/)
- [Node.js 20+](https://nodejs.org/)
- [PostgreSQL](https://www.postgresql.org/)

### 2. Backend'i Başlatma
`EnterpriseWorkflowPlatform/appsettings.json` içindeki PostgreSQL bağlantı dizesini (`DefaultConnection`) kendi yerel veritabanınıza göre düzenleyin. Uygulama ilk açılışta veritabanı migration'larını otomatik uygular:

```bash
cd EnterpriseWorkflowPlatform
dotnet run --launch-profile https
```

API varsayılan olarak `https://localhost:7259` adresinde (Swagger: `https://localhost:7259/swagger`) çalışır.

### 3. Frontend'i Başlatma
```bash
cd enterprise-workflow-frontend
npm install
npm run dev
```

Arayüz varsayılan olarak `http://localhost:5173` adresinde açılır.

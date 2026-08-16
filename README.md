# Golden20Utility - Dynamic Island 20-20-20 Eye Care Utility

Golden20Utility adalah aplikasi desktop Windows yang bertindak seperti **Dynamic Island** (kapsul mengambang di atas layar) untuk memfasilitasi aturan kesehatan mata **20-20-20** (Fokus 20 menit, Istirahat 20 detik dengan menatap objek berjarak 20 kaki/6 meter).

Berbeda dengan timer otomatis biasa, aplikasi ini menerapkan **Sistem Relay Manual** di mana pengguna menekan tombol transisi (Start ➔ Rest ➔ Continue) secara sadar agar tidak membingungkan fase aktivitas mata mereka.

---

## 🚀 Fitur Utama

- **Desain Floating Notch**: Kapsul hitam minimalis mengambang di bagian atas desktop yang transparan penuh (frameless & always-on-top).
- **Relay System**:
  - `IDLE`: Menunggu dimulai.
  - `FOCUS`: Timer 20 menit (kapsul menyusut, layangkan mouse untuk melihat sisa waktu & tombol Pause/Reset).
  - `BREAK_PROMPT`: Peringatan istirahat berbunyi, meminta pengguna menekan tombol **Rest**.
  - `RESTING`: Timer mundur istirahat 20 detik dengan animasi ring/border hijau yang berputar.
  - `CONTINUE_PROMPT`: Alarm istirahat selesai berbunyi, meminta pengguna menekan **Continue** untuk mulai fokus kembali.
- **Nada Alarm Sintetis**: Menggunakan *Web Audio API* di frontend untuk menghasilkan suara chime (E5 ➔ A5 saat fokus selesai, dan nada ganda A5 ➔ A5 saat istirahat selesai) tanpa membutuhkan file audio eksternal.
- **Menu Pengaturan (Settings)**:
  - Mengubah posisi island secara instan (**Kiri**, **Tengah**, **Kanan** di bagian atas layar).
  - Mute/Unmute suara alarm.
  - **Test Mode**: Mengubah durasi Focus menjadi 10 detik dan Rest menjadi 5 detik untuk mempercepat pengujian alur program.

---

## 📁 Struktur Proyek

```text
├── main.go             # Inisialisasi window Wails (Transparent, Frameless, StartHidden)
├── app.go              # Logic Go: Load/Save settings (JSON), kalkulasi screen geometry & window repositioning
├── wails.json          # Konfigurasi proyek Wails
├── AGENTS.md           # Aturan & pedoman bagi AI coding agent untuk modifikasi kode
├── .memo/
│   └── memo.md         # Daftar kebutuhan sistem & perkembangan TODO list pengerjaan
└── frontend/
    └── src/
        ├── index.html  # Layout HTML capsule & panel masing-masing state
        ├── main.css    # Desain glassy, layout capsule, dan animasi rotating border
        └── main.js     # State machine UI, sound generator, dan event trigger ke Go backend
```

---

## 🛠️ Panduan Pengembangan (Live Development)

### Prasyarat (Prerequisites)
1. **Go SDK** (versi 1.25 atau lebih baru).
2. **Wails v2 CLI** (terpasang di `go/bin`):
   ```powershell
   go install github.com/wailsapp/wails/v2/cmd/wails@latest
   ```
3. **Microsoft WebView2 Runtime** (biasanya bawaan di Windows 10/11).

### Cara Menjalankan Mode Dev (Hot Reload)
Buka terminal di root direktori proyek, lalu jalankan:
```powershell
wails dev
```
Fitur ini akan mengaktifkan live-reloading pada frontend dan melakukan kompilasi otomatis pada Go backend ketika ada perubahan file.

### 💡 Catatan Penting untuk Developer
1. **Transparansi Window & Resizing (Windows DWM)**:
   Windows DWM membatasi area transparansi window (*layered window*) berdasarkan ukuran awal window saat pertama kali dibuat. Oleh karena itu, di `main.go`, ukuran window diinisialisasi sebesar **`320 x 320`** (bukan `180 x 40`) agar area perluasan window (saat menu settings terbuka atau saat hover) tetap memiliki background transparan penuh (tidak berubah menjadi kotak solid bersudut 90 derajat).
2. **Elemen Draggable**:
   Agar pengguna bisa menyeret island, gunakan CSS class dengan properti `--wails-draggable: drag;`. Pastikan elemen interaktif (tombol, input) di dalam kapsul menggunakan properti `--wails-draggable: no-drag;` agar tetap dapat diklik dengan normal.
3. **Lokasi Settings**:
   Preferensi pengguna disimpan dalam format JSON di `%APPDATA%/Golden20Utility/settings.json`.

---

## 📦 Cara Kompilasi (Build Production)

Untuk mengompilasi aplikasi menjadi satu file biner tunggal `.exe` tanpa konsol/terminal di belakangnya:

```powershell
wails build
```

Hasil kompilasi final yang siap didistribusikan akan berada di folder:
👉 `build/bin/Golden20Utility.exe`

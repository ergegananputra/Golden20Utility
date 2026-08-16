# Guidelines for AI Coding Agents - Golden20Utility

Golden20Utility adalah aplikasi desktop Windows untuk memfasilitasi aturan kesehatan mata 20-20-20 (Focus 20 menit, Rest 20 detik). Aplikasi ini dibuat menggunakan framework **Go + Wails v2** dengan frontend berbasis **Vanilla HTML, CSS, dan JS**.

---

## 1. Arsitektur Kode & Komponen Utama

### Backend (Go)
- **[main.go](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/main.go)**:
  - Mengonfigurasi properti window utama: `Width: 180, Height: 40`, `Frameless: true`, `AlwaysOnTop: true`, `StartHidden: true`.
  - Mengaktifkan transparansi penuh WebView2 melalui sub-options `Windows: &windows.Options{ WebviewIsTransparent: true, ... }`.
  - Menghubungkan fungsi `domReady` milik App ke `OnDomReady` Wails.
- **[app.go](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/app.go)**:
  - `Settings`: Menyimpan preferensi posisi island (`position`), fitur suara (`soundEnabled`), durasi fokus (`focusDuration`), durasi istirahat (`restDuration`), dan `testMode`. Konfigurasi disimpan sebagai file JSON di `%APPDATA%/Golden20Utility/settings.json`.
  - `ResizeAndPosition(width, height)`: Fungsi penting yang menghitung geometri layar utama melalui `runtime.ScreenGetAll` dan memosisikan window secara instan di **Top Left**, **Top Center**, atau **Top Right** dengan jarak `10px` dari atas layar.
  - `ExitApp()`: Memanggil `runtime.Quit` untuk keluar dari aplikasi secara aman.

### Frontend (HTML/CSS/JS)
- **[frontend/src/index.html](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/frontend/src/index.html)**:
  - Berisi struktur utama kapsul Dynamic Island (`#island`) dan panel state (`panelIdle`, `panelFocus`, `panelBreakPrompt`, `panelResting`, `panelContinuePrompt`, `panelSettings`).
- **[frontend/src/main.css](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/frontend/src/main.css)**:
  - Mengatur transparansi latar belakang (`background: transparent !important`).
  - Efek hover pada island untuk menampilkan tombol-tombol mini (Pause/Reset/Skip) dengan transisi mulus.
  - Mengatur efek border hijau yang berputar pada state **Resting** menggunakan pseudo-element `::before` (conic-gradient) yang berputar 360 derajat di belakang overlay hitam `::after`.
- **[frontend/src/main.js](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/frontend/src/main.js)**:
  - Mengelola logika state machine: `IDLE` ➔ `FOCUS` ➔ `BREAK_PROMPT` ➔ `RESTING` ➔ `CONTINUE_PROMPT`.
  - Menggunakan **Web Audio API** untuk menghasilkan nada alarm chime sintetis (tanpa file audio eksternal) saat focus selesai (E5 ➔ A5) dan rest selesai (Double A5).
  - Melakukan sinkronisasi ukuran window dengan Go backend (`ResizeAndPosition`) setiap kali state UI berubah atau saat hover terdeteksi.

---

## 2. Aturan & Konvensi Modifikasi Kode

Jika Anda (sebagai AI Agent) melakukan perubahan atau penambahan fitur di codebase ini, ikuti aturan wajib berikut:

1. **Jaga Latar Belakang Tetap Transparan**:
   - Seluruh elemen body, html, dan `.island-container` di frontend harus memiliki `background: transparent !important` agar bentuk notch hitam membulat mengambang dengan sempurna di desktop pengguna.
   
2. **Sinkronisasi Ukuran (Sizing & Padding)**:
   - Setiap kali memperbarui layout state di frontend, pastikan untuk menentukan ukuran dimensi island (`width` dan `height`) di `main.js`.
   - Selalu tambahkan **padding aman sebesar 16px** (8px di setiap sisi) untuk memberikan ruang bagi bayangan (box-shadow) dan efek border cahaya berputar agar tidak terpotong oleh batas window OS Windows.
   - Contoh perhitungan: `winWidth = width + 16`, `winHeight = height + 16`. Panggil `window.go.main.App.ResizeAndPosition(winWidth, winHeight)`.

3. **Draggable Area**:
   - Kapsul island utama menggunakan `--wails-draggable: drag` agar pengguna bisa menggeser/memindahkan window.
   - Semua tombol, input, dan tombol kontrol interaktif di dalamnya wajib memiliki `--wails-draggable: no-drag` agar tetap bisa diklik dan tidak ikut menyeret window.

4. **Sistem Relay Manual**:
   - Pertahankan alur perpindahan state manual (Start ➔ Rest ➔ Continue) agar pengguna sadar penuh akan fase aktivitas mata mereka dan tidak terganggu otomatisasi yang tiba-tiba.

5. **Uji Coba & Build**:
   - Gunakan `wails dev` untuk pengujian lokal interaktif secara cepat (hot reload).
   - Gunakan `wails build` untuk memverifikasi kebenaran kompilasi Go backend ke biner Windows final.

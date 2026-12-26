# Rumah 7 × 9 m

**[Viewer 3D di GitHub Pages](https://seekornorth.github.io/rumah-7x9-viewer/)** (setelah Pages aktif) · [Unduh HTML offline](https://github.com/seekornorth/rumah-7x9-viewer/raw/refs/heads/main/index.html)

Viewer interaktif untuk satu rumah dengan dua kamar, dua kamar mandi dan dapur. Buka **index.html** di browser atau tempatkan di hosting statis. Di GitHub Pages pilih **Deploy from a branch → main → / (root)**. Semua aset sudah di dalam HTML. Setelah diunduh, file bisa dibuka secara lokal tanpa jaringan pada browser yang menjalankan JavaScript lokal.

## Menjelajah

- Pilih salah satu dari 16 gambar tampilan. Kamar 1 adalah kamar utama, Kamar 2 di depan. Gunakan tombol panah kiri dan kanan pada papan ketik untuk berpindah.
- Seret untuk memutar atau melihat sekeliling dari dalam ruangan. Cubit atau gulir untuk zoom. Geser dua jari, gunakan tombol kanan tetikus atau aktifkan mode geser untuk menggeser posisi kamera. Tekan R untuk kembali ke posisi awal tampilan.
- Ketuk objek lalu pilih **Sembunyikan** atau **Isolasi**. Ketuk **Objek** untuk mencari, memilih, dan mengatur tiap komponen atau satu kelompok. Gunakan **Urungkan** atau **Tampilkan semua** untuk memulihkan.
- **Potongan** menampilkan bidang potong pada elevasi 1,21 m dari acuan model. Ikhtisar dan Denah menggunakannya secara otomatis. Pada tampilan Atas, matikan **Atap** dan **Plafon** untuk melihat isi bangunan dengan dinding utuh.
- Pengaturan objek berlaku selama sesi. Memilih tampilan baru mengembalikan pengaturan potongan sesuai tampilan tersebut dan mempertahankan objek yang disembunyikan secara manual.

## Pengembangan

Node.js 20+ dengan npm. Jalankan `npm install` lalu `npm run build`. Proses ini memeriksa geometri, merender gambar kecil setiap kamera dan menghasilkan index.html serta dist/index.html. Saat memperbarui sumber, sertakan index.html hasil build untuk GitHub Pages.

- src/mesh.bin adalah data siap pakai dari model COLLADA proyek ini. Berisi 93 objek, 48.234 titik dan 81.564 segitiga, termasuk objek interior. Data geometri bisa diekstrak oleh pengunjung.
- src/pack.py khusus untuk susunan dan satuan DAE asli proyek ini. Hanya diperlukan untuk menyiapkan ulang data dengan NumPy dan embreex. File DAE asli tidak diperlukan untuk build web.
- Pencahayaan dihitung sebagian di muka. Warna, kaca dan bayangan memakai pendekatan visual ringan. WebGL 1 menggambar saat ada perubahan. Jika WebGL tidak tersedia, rasterisasi CPU menggunakan resolusi adaptif dengan geometri yang sama.
- Pratinjau desain ini tidak untuk pengukuran konstruksi.

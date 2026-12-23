# Desain Lempar: loket fotokopi

Orang menyodorkan berkas, bilang maunya apa, lalu terima hasil dan nota.

## Benda dan perannya

| Benda                                | Bagian layar         | Warna                           |
| ------------------------------------ | -------------------- | ------------------------------- |
| Plang toko                           | Judul dan penjelasan | `--sign` + garis `--hvs-yellow` |
| Meja                                 | Latar                | `--counter`                     |
| Kertas putih                         | Berkas di meja       | `--sheet`                       |
| Papan layanan (HVS kuning)           | Tombol tujuan        | `--hvs-yellow`                  |
| Nota (rangkap merah muda, bergerigi) | Hasil                | `--hvs-pink`                    |
| Titipan resep (HVS hijau)            | Resep dari link      | `--hvs-green`                   |
| Stempel                              | Selesai              | `--stamp`                       |

## Token

Semua di `src/styles/tokens.css`. Huruf: Archivo (teks; lebar 62-75% untuk judul) dan Permanent Marker
(hanya coretan spidol: selisih ukuran dan layar lepas berkas). Keduanya lokal di `public/fonts`.

## Aturan

1. Tombol menyebut hasilnya ("Kompres hingga 2 MB"), bukan "Proses".
2. Layanan berbentuk baris daftar harga, bukan kartu ikon.
3. Satu gerak khas: stempel jatuh. Matikan saat `prefers-reduced-motion`.
4. Bayangan lembut seperti kertas. Tanpa gradasi hias, blur, atau bayangan geser keras.
5. `--stamp` hanya untuk stempel, gagal, dan "lebih besar".
6. Target sentuh minimal 44px (`--tap`), kontras AA, rancang dari lebar 320px.
7. Teks memakai bahasa Indonesia baku yang singkat dan netral, seperti produk profesional: "unduh", "tidak", "Anda".
   Nuansa loket fotokopi hanya di visual, tidak di teks. Kalau ada masalah, sebut penyebab dan jalan keluarnya. Ikon SVG sendiri di `Icon.svelte`.

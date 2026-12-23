# Lempar

Lempar filenya, bilang maunya apa. Nggak ada yang di-upload.

Lempar mengecilkan, mengubah, dan menggabung gambar serta PDF langsung di browser.

- **Batas ukuran.** Bilang "maksimal 500 KB", Lempar mencari mutu terbaik yang masih muat.
- **Foto iPhone.** HEIC jadi JPG.
- **PDF.** Gabung gambar dan PDF, kecilkan PDF tanpa merusak teksnya, atau ubah halaman jadi gambar.
- **Link resep.** Simpan pengaturan dalam link, misalnya `?ke=webp&lebar=1200&maks=500kb`.
- **Offline.** Setelah kunjungan pertama, Lempar jalan tanpa internet.

## Privasi

Semua konversi berjalan di perangkatmu. Header `Content-Security-Policy` di [vercel.json](vercel.json)
juga melarang halaman ini mengirim data ke server lain.

## Yang dibaca dan dihasilkan

| Masuk                                     | Keluar                    |
| ----------------------------------------- | ------------------------- |
| JPG, PNG, WebP, AVIF, HEIC, GIF, BMP, SVG | JPG, PNG, WebP, AVIF, PDF |
| PDF                                       | PDF, JPG, PNG, WebP, AVIF |

GIF atau WebP bergerak hanya diambil gambar pertamanya. PDF berkata sandi belum didukung.
PDF yang isinya hanya teks biasanya tidak bisa jauh lebih kecil.

## Menjalankan

Perlu Node.js 22.12 atau lebih baru dan pnpm 11.

```sh
pnpm install
pnpm dev
```

Cara kerja kode, tes, dan rilis ada di [CONTRIBUTING.md](CONTRIBUTING.md).

## Lisensi

[MIT](LICENSE). Pustaka pihak ketiga memakai lisensinya masing-masing; pembaca HEIC
[libheif](https://github.com/strukturag/libheif) memakai LGPL-3.0.

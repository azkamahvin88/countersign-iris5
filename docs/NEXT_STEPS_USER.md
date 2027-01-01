# Sisa langkah user/parent — IRIS 5 Sign-Speak (semua gratis, jangan bayar)

Status 16 Des 2026 ~10:48 WIB: MVP CounterSign jadi + tes hijau + demo mode
jalan. API access baru buka **16 Des 2026 20:00 WIB** (8 AM ET), jadi key
belum bisa diambil sebelum itu. Deadline submit: **1 Jan 2027 11:59 WIB**
(31 Dec 2026 11:59 PM ET). Subagent generik tidak bisa live browser, jadi
langkah signup di bawah untuk parent (browser Queta, direct Google dulu)
atau user sendiri. **Password/key jangan pernah lewat chat.**

## 1. Register hackathon (browser, ~2 menit)
1. Buka https://www.sign-speak.com/hackathon
2. Register: nama **Helmi Syaftika**, email aktif, country **Indonesia**,
   centang/accept Official Rules. Gratis, tidak ada pembayaran.
3. Screenshot/bukti registrasi + email konfirmasi bila ada.

## 2. Aktivasi API + ambil key (setelah 16 Des 20:00 WIB)
1. Buka https://client.sign-speak.com — login **direct Google dulu** bila
   ada opsi itu; kalau hanya email/password, user yang isi sendiri.
2. Accept API terms. Pastikan kredit **100 menit gratis** masuk.
   **Kalau diminta kartu/pembayaran: STOP, jangan bayar** — rules bilang
   tidak ada pembayaran untuk ikut/menang dan tidak ada tagihan saat kredit
   habis. Laporkan ke parent.
3. Buat/salin API key (PRIVATE untuk server; jangan share ke siapa pun,
   jangan commit, jangan kirim di chat — taruh langsung di env server/host).
4. Cek di portal: endpoint yang berlaku `/recognize-sign` + `X-api-key`
   (docs) atau `/v1/sign/translations` + Bearer (homepage). Catat hasilnya;
   kalau beda, ubah hanya `lib/signspeak.mjs`.

## 3. Smoke test live (hemat menit: 1 klip pendek saja dulu)
```bash
cd ~/workspace/garapan-hunt/iris5-sign-speak
SIGN_SPEAK_API_KEY=<key> npm start   # badge harus "LIVE — IRIS 5 connected"
```
- Sign 1 kalimat pendek ke kamera → cek teks + confidence masuk akal.
- Balas 1 kalimat staff → cek video avatar MP4 jalan.
- Catat: model yang dipakai, latency, sisa menit, dan apakah ada respons
  202 BATCH (verifikasi path polling `GET /recognize-sign/{id}`).
- Update bagian Product feedback di `docs/SUBMISSION_DRAFT.md` dengan
  pengalaman asli ini.

## 4. Deploy live link buat juri (gratis, tanpa kartu)
- Deploy folder ini ke host gratis yang user setujui (mis. Render/Railway/
  Fly free tier — cek syarat kartu; kalau minta kartu, pilih yang tidak).
- Set env `SIGN_SPEAK_API_KEY` di host secrets. Link harus bisa dibuka
  juri tanpa login dan tetap hidup sampai **5 Jan 2027**.
- Tes link di incognito: health, sample/demo, dan 1 flow live.

## 5. Repo publik (verifikasi teknis)
- Push folder ini ke GitHub publik (user yang punya akun; password tidak
  lewat chat). Pastikan `.env`/key tidak ikut (`.gitignore` sudah ada).
- README sudah siap; tambahkan live link di README setelah deploy.

## 6. Video demo ≤3 menit
- Ikuti `docs/DEMO_SCRIPT.md`. Wajib live mode + signing asli dengan izin
  (jangan pura-pura sign). Upload YouTube/Vimeo **unlisted**, tes incognito.

## 7. Submit (sekali, tidak bisa diedit)
- Isi form di https://www.sign-speak.com/hackathon dari
  `docs/SUBMISSION_DRAFT.md`, ganti semua [INSERT ...].
- Submit jauh sebelum **1 Jan 2027 11:59 WIB**, screenshot konfirmasi.
- Pantau email ~5 Jan 2027: pemenang harus balas affidavit/forms dalam
  **1 hari kerja** atau hadiah hangus. Siapkan W-8BEN bila diminta.

## Yang TIDAK dilakukan subagent ini
Tidak register, tidak login, tidak ambil key, tidak deploy, tidak submit,
tidak bayar apa pun — sesuai tugas. Semua di atas sisa user/parent.

## Update 16 Des 2026 malam (~20:21 WIB)
- Registrasi hackathon SUKSES: "Welcome aboard, Helmi! You're registered. Log in to the API portal to activate your access and get your $100 free credit." (Helmi Syaftika, helmi.syaftika@gmail.com, Indonesia, individu, Official Rules dicentang; tanpa pembayaran.)
- Aktivasi portal client.sign-speak.com BELUM beres: Sign in with Google berhenti di halaman password Google untuk helmi.syaftika@gmail.com (percobaan awal juga kena Cloudflare Turnstile gagal). Password tidak diisi sesuai aturan; kredit $100/100 menit + API key belum terverifikasi di dashboard. Endpoint resmi terkonfirmasi: POST https://api.sign-speak.com/recognize-sign + header X-api-key.
- Smoke live + deploy belum bisa jalan sebelum bosQu selesaikan sign-in Google portal sendiri (password/passkey miliknya, jangan lewat chat) dan key ditaruh di env server. Tes lokal CounterSign 18/18 hijau.

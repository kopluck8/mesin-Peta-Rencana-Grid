/*
 * Penggambar peta rencana grid (kanvas). Tata letak mengikuti "Tata Letak Informasi Peta yang
 * Ditandatangani Para Pihak" (spesifikasi peta cetak KLHK): muka peta di kiri, informasi tepi di
 * kanan; tanda tangan di panel kanan di bawah peta situasi, instansi paling bawah. Semua ukuran dalam milimeter kertas.
 */
(function () {
  'use strict';

  var R = 6378137;
  var FONT = 'Arial, "Liberation Sans", Helvetica, sans-serif';
  var SKALA = [10000, 25000, 50000, 75000, 100000, 125000, 150000, 200000, 250000];

  var TINDAKAN = [
    { kode: 1, nama: 'Patroli dan Pengecekan Rutin (Lokasi Kerawanan Tinggi)', warna: '#B5432F' },
    { kode: 2, nama: 'Patroli dan Pencegahan Karhut', warna: '#E8743B' },
    { kode: 3, nama: 'Patroli Fokus Identifikasi Potensi Gangguan', warna: '#E3A23B' },
    { kode: 4, nama: 'Patroli Rawan TIPIHUT', warna: '#F2D16B' },
    { kode: 5, nama: 'Patroli Eksplorasi', warna: '#6A4C93' },
    { kode: 6, nama: 'Kegiatan Terkait Keanekaragaman Hayati', warna: '#2A7F73' },
    { kode: 7, nama: 'Pre-emtif dan Preventif', warna: '#5B9BD5' },
    { kode: 8, nama: 'Pemantauan Ringan (Saat melewati grid/teridentifikasi potensi)', warna: '#C9DAD5' }
  ];
  // nama tindakan templat lama (sebelum 1 Desember 2026), supaya berkas lama tetap terbaca
  var TINDAKAN_LAMA = ['Patroli rutin dan penegakan', 'Patroli siaga karhut dan pencegahan', 'Tambah hari patroli', 'Penyelidikan cepat',
    'Patroli eksplorasi', 'Survei kehati', 'Penyuluhan atau penanganan tenurial', 'Pantau ringan'];
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var BULAN1 = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  // daftar bulan (1-12) menjadi teks rentang, mis. [8,9,10,11] -> 'Agu–Nov', [11,12,1] -> 'Nov–Jan'; angka=true -> '8–11'
  function rentangBulan(b, angka) {
    if (!b || !b.length) return '';
    var ada = {}; b.forEach(function (m) { ada[m] = true; });
    var nama = function (m) { return angka ? String(m) : BULAN[m - 1]; };
    if (b.length >= 12) return nama(1) + '–' + nama(12);
    var runs = [];
    for (var m = 1; m <= 12; m++) {
      if (!ada[m] || ada[m === 1 ? 12 : m - 1]) continue;
      var e = m; while (ada[e % 12 + 1]) e = e % 12 + 1;
      runs.push(m === e ? nama(m) : nama(m) + '–' + nama(e));
    }
    return runs.join(', ');
  }
  function warnaGelap(hex) {
    var n = parseInt(hex.slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 150;
  }
  // Simbologi zonasi Balai TN Tambora (sama dengan generator laporan SMART)
  var ZONA = { 'Zona Inti': '#ff0000', 'Zona Khusus': '#6e6e6e', 'Zona Pemanfaatan': '#4ce600', 'Zona Rehabilitasi': '#00c5ff',
    'Zona Rimba': '#ffff00', 'Zona Tradisional': '#732600', 'Zona Religi': '#c77dff' };
  var JALUR = {
    'Jalur Patroli': { warna: '#1a1a1a', lebar: 0.35, putus: null },
    'Jalur Pendakian': { warna: '#7a3e12', lebar: 0.45, putus: [2.2, 1.1] },
    'Jalur Eksplorasi': { warna: '#1a1a1a', lebar: 0.3, putus: [0.6, 0.8] },
    'Jalan Lain': { warna: '#8a8a8a', lebar: 0.4, putus: null }
  };
  // Peta dasar. OSM: ubin dimuat seperlunya untuk satu peta (kebijakan ubin OSM), atribusi wajib.
  var LATAR = {
    osm: { nama: 'OpenStreetMap', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', zMaks: 18, geserZ: -1, pekerja: 2, gelap: false,
      sumber: 'Peta dasar OpenStreetMap, \u00a9 kontributor OpenStreetMap (ODbL)' },
    esri: { nama: 'citra satelit Esri', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', zMaks: 17, geserZ: 0, pekerja: 8, gelap: true,
      sumber: 'Citra World Imagery, Esri' }
  };
  var WARNA_KAWASAN = '#8b1a1a', WARNA_RESOR = '#6a1b9a';

  function merc(lon, lat) {
    return [R * lon * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
  }
  function lonDari(x) { return x / R * 180 / Math.PI; }
  function latDari(y) { return (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * 180 / Math.PI; }

  function angkaID(n, d) {
    return Number(n).toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }
  function dms(v, sumbu) {
    var a = Math.abs(v), d = Math.floor(a), mf = (a - d) * 60, m = Math.floor(mf + 1e-9), s = Math.round((mf - m) * 60);
    if (s === 60) { s = 0; m += 1; }
    if (m === 60) { m = 0; d += 1; }
    var arah = sumbu === 'x' ? (v >= 0 ? 'BT' : 'BB') : (v >= 0 ? 'LU' : 'LS');
    return d + '° ' + m + '\' ' + s + '" ' + arah;
  }

  function poligonBbox(polys, bb) {
    polys.forEach(function (p) { p.forEach(function (ring) { ring.forEach(function (c) {
      var m = merc(c[0], c[1]);
      bb[0] = Math.min(bb[0], m[0]); bb[1] = Math.min(bb[1], m[1]); bb[2] = Math.max(bb[2], m[0]); bb[3] = Math.max(bb[3], m[1]);
    }); }); });
    return bb;
  }

  function muatGambar(src, batas) {
    return new Promise(function (ok) {
      var img = new Image();
      if (!/^data:/.test(src)) img.crossOrigin = 'anonymous';
      var t = setTimeout(function () { ok(null); }, batas || 9000);
      img.onload = function () { clearTimeout(t); ok(img); };
      img.onerror = function () { clearTimeout(t); ok(null); };
      img.src = src;
    });
  }

  /**
   * opsi: {
   *   data (PETA_DATA), sel: {Grid_ID: {kode, tindakan}}, fokus: {resor:[nama]} atau {semua:true},
   *   dpi, latar ('osm' | 'esri' | ''), zonasi, jalur,
   *   label ('jadwal' = nomor tindakan + bulan | 'semua' = + Grid_ID | 'grid' | 'tanpa'); sel[id].bulan = [1..12], sel[id].resor,
   *   judul, luasTeks: [[label, nilai]], dasar: [..], sumber: [..], catatan,
   *   surat: {lampiran, nomor, tanggal}, ttd: [{peran, jabatan, nama, nip}], tempatTanggal,
   *   instansi: [..], tahun, kemajuan: fn(teks)
   * }
   */
  async function gambar(opsi) {
    var D = opsi.data, dpi = opsi.dpi || 200, k = dpi / 25.4;
    var W = 420, H = 297, M = 10;
    var ATAS = H - M;                      // batas bawah bagian peta + informasi tepi
    var PANEL_W = 120, PANEL_X = W - M - PANEL_W;
    // bingkai luar muka peta sejajar dengan panel kanan (atas judul sampai bawah kotak instansi);
    // angka koordinat di lajur 5,5 mm di dalam bingkai luar, peta di bingkai dalam F
    var LJ = 5.5, FO = { x: M, y: M, w: PANEL_X - 4 - M, h: ATAS - M };
    var F = { x: FO.x + LJ, y: FO.y + LJ, w: FO.w - 2 * LJ, h: FO.h - 2 * LJ };

    var cv = document.createElement('canvas');
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    var g = cv.getContext('2d');
    g.scale(k, k);   // mulai sekarang satuan = mm
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.lineJoin = 'round'; g.lineCap = 'round';

    function huruf(ukuranPt, tebal, miring) {
      g.font = (miring ? 'italic ' : '') + (tebal ? 'bold ' : '') + (ukuranPt * 0.3528).toFixed(3) + 'px ' + FONT;
    }
    function bungkus(teks, lebar) {
      var hasil = [];
      String(teks).split('\n').forEach(function (par) {
        var kata = par.split(/\s+/).filter(Boolean), baris = '';
        if (!kata.length) { hasil.push(''); return; }
        kata.forEach(function (w) {
          var coba = baris ? baris + ' ' + w : w;
          if (g.measureText(coba).width > lebar && baris) { hasil.push(baris); baris = w; } else baris = coba;
        });
        hasil.push(baris);
      });
      return hasil;
    }

    // ---------------------------------------------------------------- cakupan dan skala
    var fokusResor = D.resor.filter(function (r) { return opsi.fokus.semua || opsi.fokus.resor.indexOf(r.nama) >= 0; });
    var bb = [Infinity, Infinity, -Infinity, -Infinity];
    if (opsi.fokus.semua) poligonBbox(D.kawasan.poligon, bb);
    fokusResor.forEach(function (r) { poligonBbox(r.poligon, bb); });
    Object.keys(opsi.sel).forEach(function (id) { if (D.grid[id]) poligonBbox([[D.grid[id]]], bb); });
    var cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
    var lat0 = latDari(cy), cosL = Math.cos(lat0 * Math.PI / 180);
    var lebarTanah = (bb[2] - bb[0]) * cosL, tinggiTanah = (bb[3] - bb[1]) * cosL;
    var skala = SKALA[SKALA.length - 1];
    for (var i = 0; i < SKALA.length; i++) {
      if (lebarTanah * 1000 / SKALA[i] <= F.w * 0.94 && tinggiTanah * 1000 / SKALA[i] <= F.h * 0.94) { skala = SKALA[i]; break; }
    }
    var s = cosL * 1000 / skala;            // mm kertas per meter Mercator
    var fx = F.x + F.w / 2, fy = F.y + F.h / 2;
    function px(lon, lat) { var m = merc(lon, lat); return [fx + (m[0] - cx) * s, fy - (m[1] - cy) * s]; }
    var batasM = { x0: cx - F.w / 2 / s, x1: cx + F.w / 2 / s, y0: cy - F.h / 2 / s, y1: cy + F.h / 2 / s };
    var batasG = { lon0: lonDari(batasM.x0), lon1: lonDari(batasM.x1), lat0: latDari(batasM.y0), lat1: latDari(batasM.y1) };

    function jalurPoligon(polys) {
      g.beginPath();
      polys.forEach(function (p) { p.forEach(function (ring) {
        ring.forEach(function (c, j) { var q = px(c[0], c[1]); if (j) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
        g.closePath();
      }); });
    }

    // ---------------------------------------------------------------- muka peta
    g.save();
    g.beginPath(); g.rect(F.x, F.y, F.w, F.h); g.clip();
    var latar = LATAR[opsi.latar] || null, latarOk = false;
    if (latar) {
      if (opsi.kemajuan) opsi.kemajuan('Memuat peta dasar ' + latar.nama + '...');
      latarOk = await gambarCitra(g, batasM, s, F, k, latar);
    }
    var citraOk = latarOk && latar.gelap;   // gaya garis terang di atas citra satelit
    if (!latarOk) {
      g.fillStyle = '#f3f4ef'; g.fillRect(F.x, F.y, F.w, F.h);
      jalurPoligon(D.kawasan.poligon); g.fillStyle = '#e4ecd9'; g.fill('evenodd');
    }
    if (opsi.zonasi) {
      g.globalAlpha = citraOk ? 0.35 : 0.45;
      D.zonasi.forEach(function (z) { jalurPoligon(z.poligon); g.fillStyle = ZONA[z.zona] || '#cccccc'; g.fill('evenodd'); });
      g.globalAlpha = 1;
    }
    // sel grid
    var alphaSel = citraOk ? 0.62 : 0.85;
    var ukuranSel = 1e6 / skala; // mm per 1 km
    Object.keys(D.grid).forEach(function (id) {
      var ring = D.grid[id], sel = opsi.sel[id];
      jalurPoligon([[ring]]);
      if (sel && sel.kode) {
        g.globalAlpha = alphaSel; g.fillStyle = TINDAKAN[sel.kode - 1].warna; g.fill(); g.globalAlpha = 1;
      }
      g.lineWidth = sel ? 0.12 : 0.08; g.strokeStyle = citraOk ? 'rgba(255,255,255,0.75)' : 'rgba(80,80,80,0.6)'; g.stroke();
    });
    // jalur
    if (opsi.jalur) {
      D.jalur.forEach(function (j) {
        var st = JALUR[j.tipe] || JALUR['Jalan Lain'];
        g.strokeStyle = citraOk && st.warna === '#1a1a1a' ? '#f5f0d8' : st.warna;
        g.lineWidth = st.lebar; g.setLineDash(st.putus || []);
        j.garis.forEach(function (ln) {
          g.beginPath();
          ln.forEach(function (c, n) { var q = px(c[0], c[1]); if (n) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
          g.stroke();
        });
      });
      g.setLineDash([]);
    }
    // batas resor dan kawasan
    D.resor.forEach(function (r) {
      jalurPoligon(r.poligon);
      g.setLineDash([1.6, 0.9]);
      g.lineWidth = fokusResor.indexOf(r) >= 0 ? 0.55 : 0.35;
      g.strokeStyle = citraOk ? '#e1b3ff' : WARNA_RESOR; g.stroke();
    });
    g.setLineDash([]);
    jalurPoligon(D.kawasan.poligon); g.lineWidth = 0.7; g.strokeStyle = WARNA_KAWASAN; g.stroke();
    // label sel: nomor tindakan (besar) dan bulan pelaksanaan indikatif (kecil), Grid_ID bila dipilih
    var modeLabel = opsi.label || (opsi.nomorGrid ? 'grid' : 'jadwal');
    var labelAngkaBulan = ukuranSel < 7.5;
    if (modeLabel !== 'tanpa') {
      var fN = Math.min(3.4, ukuranSel * 0.3), fB = Math.min(2.1, ukuranSel * 0.19), fG = Math.min(2.3, ukuranSel * 0.2);
      var lebarSel = ukuranSel * 0.9, pakaiNamaBulan = ukuranSel >= 7.5;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      Object.keys(opsi.sel).forEach(function (id) {
        var ring = D.grid[id], sel = opsi.sel[id]; if (!ring) return;
        var sx = 0, sy = 0; ring.slice(0, 4).forEach(function (c) { sx += c[0]; sy += c[1]; });
        var q = px(sx / 4, sy / 4);
        var jadwal = modeLabel !== 'grid' && sel.kode >= 1 && sel.kode <= 7, baris = [];
        if (modeLabel === 'grid' || (modeLabel === 'semua' && (!jadwal || ukuranSel >= 10))) {
          baris.push({ t: id, f: jadwal ? fB * 0.9 : fG, tebal: !jadwal });
        }
        if (jadwal) {
          baris.push({ t: String(sel.kode), f: fN, tebal: true });
          var tb = rentangBulan(sel.bulan, !pakaiNamaBulan), fb = fB;
          if (tb) {
            g.font = fb.toFixed(2) + 'px ' + FONT;
            if (g.measureText(tb).width > lebarSel && pakaiNamaBulan) { tb = rentangBulan(sel.bulan, true); }
            while (g.measureText(tb).width > lebarSel && fb > 0.7) { fb *= 0.9; g.font = fb.toFixed(2) + 'px ' + FONT; }
            baris.push({ t: tb, f: fb, tebal: false });
          }
        }
        baris = baris.filter(function (b) { return b.f >= 0.7; });
        if (!baris.length) return;
        var gelap = sel.kode && warnaGelap(TINDAKAN[sel.kode - 1].warna);
        var tinggi = baris.reduce(function (a, b) { return a + b.f * 1.12; }, 0), yb = q[1] - tinggi / 2;
        baris.forEach(function (b) {
          var yc = yb + b.f * 0.56; yb += b.f * 1.12;
          g.font = (b.tebal ? 'bold ' : '') + b.f.toFixed(2) + 'px ' + FONT;
          g.lineWidth = b.f * 0.26; g.lineJoin = 'round';
          g.strokeStyle = gelap ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.9)'; g.strokeText(b.t, q[0], yc);
          g.fillStyle = gelap ? '#ffffff' : '#111111'; g.fillText(b.t, q[0], yc);
        });
      });
    }
    // graticule
    var lebarDerajat = batasG.lon1 - batasG.lon0;
    var langkah = [30, 60, 120, 300, 600, 900, 1800, 3600].map(function (d) { return d / 3600; })
      .find(function (d) { return lebarDerajat / d <= 5; }) || 1;
    var garisLon = [], garisLat = [];
    for (var lo = Math.ceil(batasG.lon0 / langkah) * langkah; lo <= batasG.lon1; lo += langkah) garisLon.push(lo);
    for (var la = Math.ceil(batasG.lat0 / langkah) * langkah; la <= batasG.lat1; la += langkah) garisLat.push(la);
    g.strokeStyle = 'rgb(190,232,255)'; g.lineWidth = 0.25;
    garisLon.forEach(function (v) { var x = px(v, lat0)[0]; g.beginPath(); g.moveTo(x, F.y); g.lineTo(x, F.y + F.h); g.stroke(); });
    garisLat.forEach(function (v) { var y = px(lonDari(cx), v)[1]; g.beginPath(); g.moveTo(F.x, y); g.lineTo(F.x + F.w, y); g.stroke(); });
    g.restore();

    // bingkai dan angka koordinat
    g.strokeStyle = '#000'; g.lineWidth = 0.35; g.strokeRect(F.x, F.y, F.w, F.h);
    g.lineWidth = 0.35; g.strokeRect(FO.x, FO.y, FO.w, FO.h);
    huruf(6.5); g.fillStyle = '#000';
    garisLon.forEach(function (v) {
      var x = px(v, lat0)[0];
      g.lineWidth = 0.25; g.beginPath(); g.moveTo(x, F.y); g.lineTo(x, F.y - 1.2); g.moveTo(x, F.y + F.h); g.lineTo(x, F.y + F.h + 1.2); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(dms(v, 'x'), x, F.y - 1.5);
      g.textBaseline = 'top'; g.fillText(dms(v, 'x'), x, F.y + F.h + 1.5);
    });
    garisLat.forEach(function (v) {
      var y = px(lonDari(cx), v)[1];
      g.lineWidth = 0.25; g.beginPath(); g.moveTo(F.x, y); g.lineTo(F.x - 1.2, y); g.moveTo(F.x + F.w, y); g.lineTo(F.x + F.w + 1.2, y); g.stroke();
      g.save(); g.translate(F.x - 1.5, y); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(dms(v, 'y'), 0, 0); g.restore();
      g.save(); g.translate(F.x + F.w + 1.5, y); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(dms(v, 'y'), 0, 0); g.restore();
    });

    // ---------------------------------------------------------------- informasi tepi
    var PX = PANEL_X, PW = PANEL_W, pad = 3, iw = PW - 2 * pad;
    var y = M;
    function kotak(tinggi) { g.strokeStyle = '#000'; g.lineWidth = 0.35; g.strokeRect(PX, y, PW, tinggi); var y0 = y; y += tinggi + 1.6; return y0; }
    function teksBaris(lines, x, y0, jarak, rata) {
      g.textAlign = rata || 'left'; g.textBaseline = 'top';
      lines.forEach(function (l, n) { g.fillText(l, x, y0 + n * jarak); });
      return lines.length * jarak;
    }
    g.fillStyle = '#000';

    // 2 nomor surat (opsional)
    var surat = opsi.surat || {};
    if (surat.nomor || surat.lampiran) {
      huruf(6.5);
      var ls = bungkus(surat.lampiran || '', iw);
      var tS = ls.length * 2.9 + (surat.nomor ? 2.9 : 0) + (surat.tanggal ? 2.9 : 0) + 2 * pad - 0.6;
      var yS = kotak(tS), yy = yS + pad;
      yy += teksBaris(ls, PX + pad, yy, 2.9);
      if (surat.nomor) { g.fillText('Nomor', PX + pad, yy); g.fillText(': ' + surat.nomor, PX + pad + 16, yy); yy += 2.9; }
      if (surat.tanggal) { g.fillText('Tanggal', PX + pad, yy); g.fillText(': ' + surat.tanggal, PX + pad + 16, yy); }
    }

    // 4 logo + 5 judul
    var logo = await muatGambar(D.logo);
    huruf(10, true);
    var lj = bungkus(String(opsi.judul).toUpperCase(), iw - 4);
    var tLogo = 13, tJudul = lj.length * 4.4;
    var yJ = kotak(pad + tLogo + 2.5 + tJudul + pad);
    if (logo) { var lw = tLogo * logo.width / logo.height; g.drawImage(logo, PX + PW / 2 - lw / 2, yJ + pad, lw, tLogo); }
    huruf(10, true); teksBaris(lj, PX + PW / 2, yJ + pad + tLogo + 2.5, 4.4, 'center');

    // 7 luas, 8 skala, 9 arah utara, 10 catatan proyeksi
    var tInfo = 33.4;
    var yI = kotak(tInfo);
    huruf(7.5);
    var yy2 = yI + pad;
    var lebarLabel = 0;
    (opsi.luasTeks || []).forEach(function (r) { lebarLabel = Math.max(lebarLabel, g.measureText(r[0]).width); });
    (opsi.luasTeks || []).forEach(function (r) {
      g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText(r[0], PX + pad, yy2); g.fillText(': ' + r[1], PX + pad + lebarLabel + 1.5, yy2); yy2 += 3.4;
    });
    // skala angka + bar
    var xb = PX + pad, yb = yI + 17;
    huruf(9, true); g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText('Skala 1 : ' + angkaID(skala), xb, yb - 5.6);
    var pilihanKm = [0.25, 0.5, 1, 2, 2.5, 5, 10, 20], totalKm = 1;
    pilihanKm.forEach(function (km) { if (km * 1e6 / skala <= 72) totalKm = km; });
    var panjang = totalKm * 1e6 / skala, seg = 4;
    for (var n = 0; n < seg; n++) {
      g.fillStyle = n % 2 ? '#fff' : '#000';
      g.fillRect(xb + panjang * n / seg, yb + 1.2, panjang / seg, 1.6);
    }
    g.strokeStyle = '#000'; g.lineWidth = 0.2; g.strokeRect(xb, yb + 1.2, panjang, 1.6);
    huruf(6.5); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'top';
    [0, 0.5, 1].forEach(function (f) {
      var v = totalKm * f, t = (v < 1 && v > 0) ? angkaID(v * 1000) + ' m' : angkaID(v, v % 1 ? 1 : 0);
      if (f === 1) t = angkaID(totalKm, totalKm % 1 ? 1 : 0) + ' km';
      if (f === 0) t = '0';
      g.fillText(t, xb + panjang * f, yb + 3.6);
    });
    // arah utara
    var ax = PX + PW - pad - 9, ay = yI + 7;
    huruf(10, true); g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('U', ax, ay - 1);
    g.beginPath(); g.moveTo(ax, ay + 3.5); g.lineTo(ax - 3.2, ay + 15); g.lineTo(ax, ay + 12.5); g.closePath(); g.fillStyle = '#000'; g.fill();
    g.beginPath(); g.moveTo(ax, ay + 3.5); g.lineTo(ax + 3.2, ay + 15); g.lineTo(ax, ay + 12.5); g.closePath(); g.fillStyle = '#fff'; g.fill();
    g.lineWidth = 0.3; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(ax, ay + 3.5); g.lineTo(ax - 3.2, ay + 15); g.lineTo(ax, ay + 12.5); g.lineTo(ax + 3.2, ay + 15); g.closePath(); g.stroke();
    // catatan proyeksi
    huruf(7); g.fillStyle = '#000'; g.textAlign = 'left'; g.textBaseline = 'top';
    var yp = yI + 24.2;
    [['Sistem Proyeksi', 'Mercator'], ['Sistem Koordinat', 'Geografis (derajat, menit, detik)'], ['Datum', 'WGS 1984/SRGI']].forEach(function (r) {
      g.fillText(r[0], PX + pad, yp); g.fillText(': ' + r[1], PX + pad + 24, yp); yp += 3.0;
    });

    // 11 keterangan: tabel tindakan 2027 dengan bulan pelaksanaan indikatif, lalu simbol lain
    var hit = {}, grup = {};
    Object.keys(opsi.sel).forEach(function (id) {
      var sl = opsi.sel[id], c = sl.kode; if (!c) return;
      hit[c] = (hit[c] || 0) + 1;
      var kb = (sl.bulan || []).join(',');
      grup[c] = grup[c] || {};
      var gg = grup[c][kb] = grup[c][kb] || { bulan: sl.bulan || [], resor: [] };
      if (sl.resor && gg.resor.indexOf(sl.resor) < 0) gg.resor.push(sl.resor);
    });
    var FT = 6, tR = 2.6, tRr = 2.35, kolB = 2.7, lebarSel = 7;
    var xT = PX + pad, xNama = xT + 6.5, xBln = PX + pad + iw - lebarSel - 12 * kolB, lebarNama = xBln - xNama - 1.5;
    var baris = [];
    huruf(FT);
    for (var c = 1; c <= 8; c++) {
      if (!hit[c]) continue;
      var t = TINDAKAN[c - 1], gs = Object.keys(grup[c]).map(function (k) { return grup[c][k]; });
      var nl = bungkus(t.kode + '. ' + t.nama, lebarNama);
      var satu = gs.length === 1 && c <= 7;
      nl.forEach(function (l, j) {
        baris.push({ jenis: j ? 'lanjut' : 'tindakan', kode: c, teks: l, bulan: (j === 0 && satu) ? gs[0].bulan : null, n: j ? null : hit[c],
          catatan: (j === 0 && c === 8) ? 'saat patroli melewati sel' : null });
      });
      if (c <= 7 && gs.length > 1) {
        gs.sort(function (a, b) { return (a.bulan[0] || 0) - (b.bulan[0] || 0); });
        gs.forEach(function (gr) {
          huruf(FT - 0.6, false, true);
          bungkus(gr.resor.join(', '), lebarNama - 2).forEach(function (l, j) {
            baris.push({ jenis: 'resor', kode: c, teks: l, bulan: j ? null : gr.bulan });
          });
          huruf(FT);
        });
      }
    }
    var simbol = [];
    simbol.push({ jenis: 'garis', warna: WARNA_KAWASAN, lebar: 0.7, teks: 'Batas kawasan TN Tambora' });
    simbol.push({ jenis: 'garis', warna: WARNA_RESOR, lebar: 0.5, putus: [1.6, 0.9], teks: 'Batas resor 2026' });
    simbol.push({ jenis: 'kotak', teks: 'Grid 1 km × 1 km' });
    if (opsi.jalur) {
      var adaTipe = {};
      D.jalur.forEach(function (j) { adaTipe[j.tipe] = true; });
      Object.keys(JALUR).forEach(function (tp) { if (adaTipe[tp]) simbol.push({ jenis: 'garis', warna: JALUR[tp].warna, lebar: JALUR[tp].lebar, putus: JALUR[tp].putus, teks: tp }); });
    }
    if (opsi.zonasi) {
      var adaZona = {};
      D.zonasi.forEach(function (z) { adaZona[z.zona] = true; });
      Object.keys(ZONA).forEach(function (z) { if (adaZona[z]) simbol.push({ jenis: 'isi', warna: ZONA[z], alpha: 0.5, teks: z }); });
    }
    var nKolS = 3, nBarisS = Math.ceil(simbol.length / nKolS);
    var adaLabel = modeLabel === 'jadwal' || modeLabel === 'semua';
    var tKet = pad + 4.3 + tR + baris.reduce(function (a, b) { return a + (b.jenis === 'resor' ? tRr : tR); }, 0) + (adaLabel ? tR : 0) + 1.2 + nBarisS * tR + pad - 0.6;
    var yK = kotak(tKet);
    huruf(8, true); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('KETERANGAN', PX + PW / 2, yK + pad - 0.4);
    var yR = yK + pad + 4.3;
    // kepala tabel
    huruf(FT - 0.4, true); g.fillStyle = '#000'; g.textBaseline = 'top';
    g.textAlign = 'left'; g.fillText('Tindakan ' + (opsi.tahunRencana || 2027) + ' (warna sel)', xT, yR + 0.2);
    g.textAlign = 'center';
    BULAN1.forEach(function (b, m) { g.fillText(b, xBln + m * kolB + kolB / 2, yR + 0.2); });
    g.textAlign = 'right'; g.fillText('Sel', PX + pad + iw, yR + 0.2);
    yR += tR;
    function kotakBulan(y0, warna, bulan, tinggi) {
      for (var m = 0; m < 12; m++) {
        var bx = xBln + m * kolB + 0.2, aktif = bulan.indexOf(m + 1) >= 0;
        if (aktif) { g.globalAlpha = 0.9; g.fillStyle = warna; g.fillRect(bx, y0 + 0.3, kolB - 0.4, tinggi - 0.6); g.globalAlpha = 1; }
        g.strokeStyle = aktif ? '#333' : '#bbb'; g.lineWidth = 0.12; g.strokeRect(bx, y0 + 0.3, kolB - 0.4, tinggi - 0.6);
      }
    }
    baris.forEach(function (b) {
      var t = TINDAKAN[b.kode - 1];
      if (b.jenis === 'tindakan') {
        g.globalAlpha = 0.85; g.fillStyle = t.warna; g.fillRect(xT, yR + 0.25, 5, 2.1); g.globalAlpha = 1;
        g.strokeStyle = '#333'; g.lineWidth = 0.15; g.strokeRect(xT, yR + 0.25, 5, 2.1);
        huruf(FT - 0.8, true); g.fillStyle = warnaGelap(t.warna) ? '#fff' : '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(b.kode), xT + 2.5, yR + 1.35);
      }
      huruf(b.jenis === 'resor' ? FT - 0.6 : FT, false, b.jenis === 'resor');
      g.fillStyle = b.jenis === 'resor' ? '#444' : '#000'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText(b.teks, xNama + (b.jenis === 'resor' ? 2 : 0), yR + 0.25);
      var tb_ = b.jenis === 'resor' ? tRr : tR;
      if (b.bulan) kotakBulan(yR, t.warna, b.bulan, tb_);
      if (b.catatan) { huruf(FT - 0.8, false, true); g.fillStyle = '#555'; g.textAlign = 'center'; g.fillText(b.catatan, xBln + 6 * kolB, yR + 0.45); }
      if (b.n) { huruf(FT); g.fillStyle = '#000'; g.textAlign = 'right'; g.fillText(String(b.n), PX + pad + iw, yR + 0.25); }
      yR += tb_;
    });
    if (adaLabel) {
      huruf(FT - 0.6, false, true); g.fillStyle = '#333'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('Label di sel: angka besar = nomor tindakan, di bawahnya bulan pelaksanaan indikatif' +
        (labelAngkaBulan ? ' (1 = Januari, 12 = Desember).' : ' (kalender S3_Produk).'), xT, yR + 0.35);
      yR += tR;
    }
    // simbol lain dalam tiga kolom
    yR += 1.2;
    g.strokeStyle = '#999'; g.lineWidth = 0.12; g.beginPath(); g.moveTo(xT, yR - 0.6); g.lineTo(PX + pad + iw, yR - 0.6); g.stroke();
    var lebarS = iw / nKolS;
    huruf(FT);
    simbol.forEach(function (it, n) {
      var x0 = xT + Math.floor(n / nBarisS) * lebarS, y0 = yR + (n % nBarisS) * tR;
      if (it.jenis === 'isi') { g.globalAlpha = it.alpha || 0.85; g.fillStyle = it.warna; g.fillRect(x0, y0 + 0.3, 5, 2.3); g.globalAlpha = 1; g.strokeStyle = '#333'; g.lineWidth = 0.15; g.strokeRect(x0, y0 + 0.3, 5, 2.3); }
      if (it.jenis === 'kotak') { g.strokeStyle = '#555'; g.lineWidth = 0.2; g.strokeRect(x0, y0 + 0.3, 5, 2.3); }
      if (it.jenis === 'garis') { g.strokeStyle = it.warna; g.lineWidth = it.lebar; g.setLineDash(it.putus || []); g.beginPath(); g.moveTo(x0, y0 + 1.45); g.lineTo(x0 + 5, y0 + 1.45); g.stroke(); g.setLineDash([]); }
      g.fillStyle = '#000'; g.textAlign = 'left'; g.textBaseline = 'top';
      var tx = it.teks; while (g.measureText(tx).width > lebarS - 7.5 && tx.length > 4) tx = tx.slice(0, -2);
      if (tx !== it.teks) tx = tx.slice(0, -1) + '…';
      g.fillText(tx, x0 + 6.3, y0 + 0.25);
    });

    // 12 dasar dan sumber
    huruf(5.9);
    var baris = [];
    function tambahDaftar(judul, daftar) {
      if (!daftar || !daftar.length) return;
      baris.push({ t: judul, tebal: true });
      daftar.forEach(function (d, n) {
        bungkus((n + 1) + '. ' + d, iw - 1).forEach(function (l, j) { baris.push({ t: (j ? '    ' : '') + l }); });
      });
    }
    tambahDaftar('Dasar:', opsi.dasar);
    tambahDaftar('Sumber Data:', (opsi.sumber || []).concat(latarOk ? [latar.sumber + ', ' + new Date().getFullYear()] : []));
    var tSum = pad + baris.length * 2.45 + pad - 0.8;
    var yD = kotak(tSum);
    baris.forEach(function (b, n) { huruf(5.9, b.tebal); g.fillStyle = '#000'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(b.t, PX + pad, yD + pad + n * 2.45); });

    // 13 catatan
    if (opsi.catatan) {
      huruf(6.2, false, true);
      var lc = bungkus(opsi.catatan, iw - 1);
      var yC = kotak(pad + 2.9 + lc.length * 2.75 + pad - 0.8);
      g.fillStyle = '#000'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('Catatan :', PX + pad, yC + pad);
      lc.forEach(function (l, n) { g.fillText(l, PX + pad, yC + pad + 2.9 + n * 2.75); });
    }

    // 14 peta situasi, 17 tanda tangan para pihak (tepat di bawahnya), 16 instansi + tahun paling bawah
    // instansi
    huruf(7, true);
    var instBaris = [];
    (opsi.instansi || []).forEach(function (t) { bungkus(String(t).toUpperCase(), iw).forEach(function (l) { instBaris.push(l); }); });
    instBaris.push(String(opsi.tahun || ''));
    var jarakIn = 3.1, tInst = 2 * pad + instBaris.length * jarakIn - 0.6;
    // tanda tangan: tiga kolom
    var ttd = opsi.ttd || [], nK = Math.max(ttd.length, 1), lebarT = PW / nK;
    huruf(6.5, true);
    var jabL = ttd.map(function (t) { return bungkus(t.jabatan || '', lebarT - 3); });
    var nJab = Math.max.apply(null, jabL.map(function (l) { return l.length; }).concat([1]));
    huruf(6.8, true);
    var namaL = ttd.map(function (t) { return bungkus(t.nama || '(..............................)', lebarT - 3); });
    var nNama = Math.max.apply(null, namaL.map(function (l) { return l.length; }).concat([1]));
    var tTtd = pad + 3.2 + 3 + nJab * 2.8 + 12 + nNama * 2.9 + 3 + pad - 0.6;

    var tSit = ATAS - y - tTtd - 1.6 - tInst - 1.6;
    var ySit = kotak(tSit);
    if (tSit > 22) await petaSituasi(g, D, fokusResor, opsi.fokus.semua, batasM, { x: PX, y: ySit, w: PW, h: tSit }, huruf);

    var yT = kotak(tTtd);
    g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'top';
    if (opsi.tempatTanggal) { huruf(6.5); g.fillText(opsi.tempatTanggal, PX + lebarT * (nK - 0.5), yT + pad); }
    var yNama = yT + pad + 3.2 + 3 + nJab * 2.8 + 12;
    ttd.forEach(function (t, n) {
      var kol = nK - 1 - n;   // urutan dari kanan ke kiri: penyusun paling kanan
      var xc = PX + lebarT * (kol + 0.5);
      if (kol) { g.strokeStyle = '#999'; g.lineWidth = 0.15; g.beginPath(); g.moveTo(PX + lebarT * kol, yT + 2); g.lineTo(PX + lebarT * kol, yT + tTtd - 2); g.stroke(); }
      g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'top';
      huruf(6.5); g.fillText(t.peran || '', xc, yT + pad + 3.2);
      huruf(6.5, true); jabL[n].forEach(function (l, j) { g.fillText(l, xc, yT + pad + 6.2 + j * 2.8); });
      huruf(6.8, true);
      namaL[n].forEach(function (l, j) {
        var yl = yNama + (nNama - namaL[n].length + j) * 2.9;
        g.fillText(l, xc, yl);
        if (t.nama) { var wn = g.measureText(l).width; g.lineWidth = 0.2; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(xc - wn / 2, yl + 2.6); g.lineTo(xc + wn / 2, yl + 2.6); g.stroke(); }
      });
      huruf(6.3); g.fillText('NIP. ' + (t.nip || '.......................'), xc, yNama + nNama * 2.9 + 0.4);
    });

    var yIn = kotak(tInst);
    huruf(7, true); g.fillStyle = '#000';
    teksBaris(instBaris, PX + PW / 2, yIn + pad, jarakIn, 'center');

    // bingkai seluruh kertas
    g.strokeStyle = '#000'; g.lineWidth = 0.7; g.strokeRect(5, 5, W - 10, H - 10);
    g.lineWidth = 0.2; g.strokeRect(6.2, 6.2, W - 12.4, H - 12.4);

    return { kanvas: cv, skala: skala, latarOk: latarOk, lebarMm: W, tinggiMm: H, tinggiSituasi: tSit };
  }

  async function gambarCitra(g, bm, s, F, k, latar) {
    var lebarDunia = 2 * Math.PI * R;
    var pxPerMeter = s * k;                       // piksel kanvas per meter Mercator
    var z = Math.max(0, Math.min(latar.zMaks, Math.round(Math.log2(lebarDunia * pxPerMeter / 256)) + latar.geserZ));
    var n = Math.pow(2, z), ukuran = lebarDunia / n;
    var tx0 = Math.floor((bm.x0 + lebarDunia / 2) / ukuran), tx1 = Math.floor((bm.x1 + lebarDunia / 2) / ukuran);
    var ty0 = Math.floor((lebarDunia / 2 - bm.y1) / ukuran), ty1 = Math.floor((lebarDunia / 2 - bm.y0) / ukuran);
    var tugas = [];
    for (var tx = tx0; tx <= tx1; tx++) for (var ty = ty0; ty <= ty1; ty++) tugas.push([tx, ty]);
    if (tugas.length > 400) return false;
    var hasil = [], idx = 0, berhasil = 0;
    async function pekerja() {
      while (idx < tugas.length) {
        var t = tugas[idx++];
        var img = await muatGambar(latar.url.replace('{z}', z).replace('{x}', t[0]).replace('{y}', t[1]), 10000);
        hasil.push({ t: t, img: img });
      }
    }
    var pk = []; for (var w = 0; w < latar.pekerja; w++) pk.push(pekerja());
    await Promise.all(pk);
    var cx = (bm.x0 + bm.x1) / 2, cy = (bm.y0 + bm.y1) / 2, fx = F.x + F.w / 2, fy = F.y + F.h / 2;
    hasil.forEach(function (h) {
      if (!h.img) return;
      var X0 = h.t[0] * ukuran - lebarDunia / 2, Y0 = lebarDunia / 2 - h.t[1] * ukuran;
      var x = fx + (X0 - cx) * s, yy = fy - (Y0 - cy) * s, w = ukuran * s;
      g.drawImage(h.img, x, yy, w + 0.05, w + 0.05);
      berhasil++;
    });
    if (!berhasil) return false;
    try { g.getImageData(0, 0, 1, 1); } catch (e) { return false; }
    return true;
  }

  async function petaSituasi(g, D, fokusResor, semua, bm, kotak, huruf) {
    var pad = 3;
    huruf(8, true); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText('PETA SITUASI PROVINSI NUSA TENGGARA BARAT', kotak.x + kotak.w / 2, kotak.y + pad - 0.4);
    var area = { x: kotak.x + pad, y: kotak.y + pad + 4, w: kotak.w - 2 * pad, h: kotak.h - 2 * pad - 9 };
    var ntb = D.ntb || D.kawasan.poligon;
    var bb = poligonBbox(ntb, [Infinity, Infinity, -Infinity, -Infinity]);
    var mx = (bb[2] - bb[0]) * 0.04, my = (bb[3] - bb[1]) * 0.2;
    bb = [bb[0] - mx, bb[1] - my, bb[2] + mx, bb[3] + my];
    var s = Math.min(area.w / (bb[2] - bb[0]), area.h / (bb[3] - bb[1]));
    var cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2, fx = area.x + area.w / 2, fy = area.y + area.h / 2;
    function px(lon, lat) { var m = merc(lon, lat); return [fx + (m[0] - cx) * s, fy - (m[1] - cy) * s]; }
    function jalur(polys) {
      g.beginPath();
      polys.forEach(function (p) { p.forEach(function (ring) { ring.forEach(function (c, j) { var q = px(c[0], c[1]); if (j) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); }); });
    }
    g.save(); g.beginPath(); g.rect(area.x, area.y, area.w, area.h); g.clip();
    g.fillStyle = '#d6e9f5'; g.fillRect(area.x, area.y, area.w, area.h);
    jalur(ntb); g.fillStyle = '#f4f1e4'; g.fill('evenodd'); g.strokeStyle = '#555'; g.lineWidth = 0.15; g.stroke();
    jalur(D.kawasan.poligon); g.fillStyle = '#9ccc8a'; g.fill('evenodd');
    if (!semua) fokusResor.forEach(function (r) { jalur(r.poligon); g.fillStyle = '#e8743b'; g.fill('evenodd'); });
    jalur(D.kawasan.poligon); g.strokeStyle = WARNA_KAWASAN; g.lineWidth = 0.15; g.stroke();
    // nama pulau dan laut
    huruf(5.5); g.fillStyle = '#333'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [['P. Lombok', 116.33, -8.62], ['P. Sumbawa', 117.35, -8.72]].forEach(function (t) { var q = px(t[1], t[2]); g.fillText(t[0], q[0], q[1]); });
    huruf(5.5, false, true); g.fillStyle = '#3d6f99';
    [['LAUT FLORES', 116.6, -8.1], ['SAMUDERA HINDIA', 117.0, -9.12]].forEach(function (t) { var q = px(t[1], t[2]); g.fillText(t[0], q[0], q[1]); });
    // kotak merah menunjuk kawasan TN Tambora
    var bk = poligonBbox(D.kawasan.poligon, [Infinity, Infinity, -Infinity, -Infinity]);
    var a = [fx + (bk[0] - cx) * s - 1, fy - (bk[3] - cy) * s - 1], b = [fx + (bk[2] - cx) * s + 1, fy - (bk[1] - cy) * s + 1];
    g.strokeStyle = '#e00000'; g.lineWidth = 0.5; g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    huruf(5.5, true); g.fillStyle = '#b00000'; g.textAlign = 'left'; g.textBaseline = 'bottom';
    g.fillText('TN Tambora', b[0] + 0.8, a[1] + 2.2);
    g.restore();
    g.strokeStyle = '#000'; g.lineWidth = 0.2; g.strokeRect(area.x, area.y, area.w, area.h);
    // skala angka saja (aturan peta situasi), keterangan kotak merah, arah utara kecil
    var lat0 = latDari(cy), skalaSit = Math.round(Math.cos(lat0 * Math.PI / 180) * 1000 / s / 50000) * 50000;
    huruf(6.3); g.fillStyle = '#000'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText('Skala 1 : ' + angkaID(skalaSit), area.x, area.y + area.h + 1.2);
    g.textAlign = 'right';
    var ket = semua ? 'Kawasan TN Tambora' : 'Kawasan TN Tambora (jingga: wilayah dipetakan)';
    var wk = g.measureText(ket).width;
    g.strokeStyle = '#e00000'; g.lineWidth = 0.5; g.strokeRect(area.x + area.w - wk - 5.5, area.y + area.h + 1.5, 3.5, 2.2);
    g.fillText(ket, area.x + area.w, area.y + area.h + 1.2);
    var ux = area.x + 4, uy = area.y + 1.5;
    huruf(6, true); g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#000'; g.fillText('U', ux, uy);
    g.beginPath(); g.moveTo(ux, uy + 2.6); g.lineTo(ux - 1.3, uy + 7); g.lineTo(ux, uy + 6); g.lineTo(ux + 1.3, uy + 7); g.closePath(); g.fill();
  }

  window.PetaGrid = { gambar: gambar, TINDAKAN: TINDAKAN, TINDAKAN_LAMA: TINDAKAN_LAMA, SKALA: SKALA, rentangBulan: rentangBulan };
})();

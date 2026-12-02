/* Antarmuka Mesin Peta Rencana Grid: baca Excel Olah_Data, isi formulir, gambar, unduh PDF/JPEG. */
(function () {
  'use strict';

  var D = window.PETA_DATA, PG = window.PetaGrid;
  var $ = function (id) { return document.getElementById(id); };

  var SPTN = { I: 'SPTN Wilayah I Kore', II: 'SPTN Wilayah II Pekat' };
  var BALAI = 'Balai Taman Nasional Tambora';
  var LUAS_TN = '71.645,64';   // SK.111/Menlhk-II/2015, 7 April 2015 (perubahan fungsi menjadi TN Tambora)
  var ALIAS = { doroncaga: 'Doroncanga', oikatupa: 'Oi Katupa', kawindatoi: 'Kawinda Toi', dorotabe: 'Doro Tabe' };
  var INSTANSI = ['Kementerian Kehutanan', 'Direktorat Jenderal Konservasi Sumber Daya Alam dan Ekosistem', BALAI];

  var berkas = {};          // nama resor -> hasil baca
  var hasil = null;         // hasil gambar terakhir
  var namaUnduh = 'Peta_Rencana_Grid';

  // ------------------------------------------------------------------ penyimpanan ringan (nama penanda tangan)
  function simpan(k, v) { try { localStorage.setItem('mprg_' + k, JSON.stringify(v)); } catch (e) { /* abaikan */ } }
  function ambil(k) { try { return JSON.parse(localStorage.getItem('mprg_' + k)); } catch (e) { return null; } }

  function angka(n, d) { return Number(n).toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function kunci(s) { return String(s || '').toLowerCase().replace(/[^a-z]/g, ''); }
  function namaResor(s) {
    var k = kunci(String(s || '').replace(/^\s*resor[t]?\s+/i, ''));
    if (ALIAS[k]) return ALIAS[k];
    var r = D.resor.find(function (x) { return kunci(x.nama) === k; });
    return r ? r.nama : null;
  }
  function resorData(nama) { return D.resor.find(function (r) { return r.nama === nama; }); }
  function tingkat() { return document.querySelector('input[name=tingkat]:checked').value; }

  function kodeTindakan(teks, urut) {
    var t = kunci(teks);
    if (t) {
      var x = PG.TINDAKAN.find(function (a) { return kunci(a.nama) === t; });
      if (x) return x.kode;
      var lama = PG.TINDAKAN_LAMA.findIndex(function (a) { return kunci(a) === t; });
      if (lama >= 0) return lama + 1;
      var m = String(teks).match(/^\s*([1-8])\b/);
      if (m) return +m[1];
      x = PG.TINDAKAN.find(function (a) { return t.indexOf(kunci(a.nama)) >= 0 || kunci(a.nama).indexOf(t) >= 0; });
      if (x) return x.kode;
    }
    var u = parseInt(urut, 10);
    return u >= 1 && u <= 8 ? u : 0;
  }

  // ------------------------------------------------------------------ baca Excel
  // Bulan pelaksanaan tiap tindakan: kalender S3_Produk (tanda ●, sudah memuat puncak karhut dan temuan pelaku resor);
  // bila tidak ada, jadwal di lembar Ambang (kolom G-T, 1 = dikerjakan) untuk tindakan yang jadwalnya tetap.
  var BULAN3 = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
  function bacaJadwal(s3, amb) {
    function tabel(rows, isi) {
      var hasil = {};
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i]; if (!r) continue;
        var cU = r.indexOf('Urut'); if (cU < 0) continue;
        var cJ = -1;
        for (var c = cU + 1; c < r.length; c++) if (String(r[c] || '').trim().toLowerCase() === 'jan') { cJ = c; break; }
        if (cJ < 0) continue;
        for (var j = i + 1; j < rows.length && j <= i + 9; j++) {
          var b = rows[j]; if (!b) continue;
          var u = +b[cU]; if (!(u >= 1 && u <= 8)) continue;
          var bl = [];
          for (var m = 0; m < 12; m++) if (isi(b[cJ + m])) bl.push(m + 1);
          hasil[u] = bl;
        }
        if (Object.keys(hasil).length) return hasil;
      }
      return hasil;
    }
    var j3 = tabel(s3, function (v) { return v !== null && v !== '' && v !== 0 && String(v).trim() !== ''; });
    var ja = tabel(amb, function (v) { return +v === 1; });
    var out = {};
    for (var u = 1; u <= 8; u++) out[u] = (j3[u] && j3[u].length) ? j3[u] : (ja[u] || []);
    return out;
  }
  function bacaBuku(nama, buf) {
    var wb = XLSX.read(buf, { type: 'array', sheets: ['S2_Rencana_2027', 'Ambang', 'S3_Produk'] });
    var ws = wb.Sheets.S2_Rencana_2027;
    if (!ws) throw new Error('lembar S2_Rencana_2027 tidak ada');
    var rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
    var amb = wb.Sheets.Ambang ? XLSX.utils.sheet_to_json(wb.Sheets.Ambang, { header: 1, raw: true, defval: null }) : [];
    function nilaiAmbang(label) {
      var r = amb.find(function (b) { return b && String(b[0] || '').trim().toLowerCase() === label; });
      return r ? r[1] : null;
    }
    var jadwal = bacaJadwal(wb.Sheets.S3_Produk ? XLSX.utils.sheet_to_json(wb.Sheets.S3_Produk, { header: 1, raw: true, defval: null }) : [], amb);
    var resor = namaResor(nilaiAmbang('resor terpilih'));
    if (!resor) {
      var m = String((rows[0] || [])[0] || '').match(/Resor\s+(.+)$/i);
      resor = m ? namaResor(m[1]) : null;
    }
    if (!resor) throw new Error('nama resor tidak dikenali (Ambang B5)');
    var tahun = parseInt(nilaiAmbang('tahun rencana'), 10) || 2027;

    var hi = rows.findIndex(function (r) { return r && r.indexOf('Grid_ID') >= 0 && r.indexOf('Tindakan') >= 0; });
    if (hi < 0) throw new Error('kepala tabel Grid_ID/Tindakan tidak ditemukan');
    var h = rows[hi], cG = h.indexOf('Grid_ID'), cT = h.indexOf('Tindakan'), cU = h.indexOf('Urut (tim)'),
      cW = h.indexOf('Waktu'), cK = h.indexOf('Kunjungan per tahun'), cC = h.indexOf('Cek');
    var sel = {}, kosong = 0, luar = 0, total = 0, beda = 0;
    for (var i = hi + 1; i < rows.length; i++) {
      var r = rows[i]; if (!r) continue;
      var id = r[cG]; if (id === null || id === '' || isNaN(+id)) continue;
      id = String(Math.round(+id)); total++;
      if (!D.grid[id]) { luar++; continue; }
      var kode = kodeTindakan(r[cT], cU >= 0 ? r[cU] : null);
      if (!kode) { kosong++; continue; }
      if (cC >= 0 && String(r[cC] || '').trim().toLowerCase() === 'cek lagi') beda++;
      sel[id] = { kode: kode, waktu: cW >= 0 ? r[cW] : null, kunjungan: cK >= 0 ? +r[cK] || 0 : 0, resor: resor, bulan: jadwal[kode] || [] };
    }
    function ringkas(label) {
      for (var a = 0; a < rows.length; a++) {
        var b = rows[a]; if (!b) continue;
        for (var c = 0; c < b.length; c++) {
          var sv = String(b[c] || '').trim().toLowerCase();
          if (sv === label || (label === 'selisih' && sv.indexOf(label) === 0)) {
            for (var d = c + 1; d < b.length; d++) if (typeof b[d] === 'number') return b[d];
          }
        }
      }
      return null;
    }
    // Kebutuhan hari dihitung ulang dari tindakan yang dibaca (kolom Urut (tim) dan Kunjungan per tahun),
    // dengan rumus yang sama seperti H4_Resor: kunjungan sel tindakan 1-4 dibagi SEL_PER_HARI (dibulatkan ke atas)
    // ditambah HARI_EKSPLORASI untuk tiap sel tindakan 5. Ringkasan di S2 mengikuti hasil analisis (kunci),
    // jadi tidak ikut berubah bila tim mengganti urutan setelah diskusi resor.
    var sph = +nilaiAmbang('sel dikunjungi per hari patroli') || 5, hEks = +nilaiAmbang('hari per sel eksplorasi') || 2;
    var kunj = 0, eks = 0;
    Object.keys(sel).forEach(function (k) { var x = sel[k]; if (x.kode <= 4) kunj += x.kunjungan; else if (x.kode === 5) eks++; });
    var tersedia = ringkas('hari patroli tersedia'), kebutuhanS2 = ringkas('kebutuhan hari patroli');
    var kebutuhan = Object.keys(sel).length ? Math.ceil(kunj / sph) + eks * hEks : kebutuhanS2;
    return {
      file: nama, resor: resor, sptn: resorData(resor).sptn, tahun: tahun, sel: sel, total: total, kosong: kosong, luar: luar, jadwal: jadwal,
      beda: beda, tersedia: tersedia, kebutuhan: kebutuhan, kebutuhanS2: kebutuhanS2,
      selisih: typeof tersedia === 'number' && typeof kebutuhan === 'number' ? tersedia - kebutuhan : ringkas('selisih')
    };
  }

  $('berkas').addEventListener('change', async function (e) {
    var files = Array.prototype.slice.call(e.target.files || []);
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      try {
        var b = bacaBuku(f.name, await f.arrayBuffer());
        berkas[b.resor] = b;
      } catch (err) {
        berkas['!' + f.name] = { file: f.name, galat: err.message };
      }
    }
    e.target.value = '';
    tampilBerkas(); isiWilayah(true);
  });

  function tampilBerkas() {
    var el = $('daftarBerkas'); el.innerHTML = '';
    Object.keys(berkas).sort().forEach(function (k) {
      var b = berkas[k], d = document.createElement('div');
      if (b.galat) { d.className = 'warn'; d.textContent = b.file + ': tidak terbaca, ' + b.galat + '.'; }
      else {
        var n = Object.keys(b.sel).length;
        var t = 'Resor ' + b.resor + ' (' + SPTN[b.sptn] + '): ' + n + ' dari ' + b.total + ' sel bertindakan';
        if (b.kosong) { d.className = 'warn'; t += '. ' + b.kosong + ' sel belum punya Tindakan: isi kolom Urut (tim) di S2, simpan di Excel, lalu unggah ulang.'; }
        if (b.luar) t += '. ' + b.luar + ' Grid_ID di luar grid kawasan dilewati.';
        if (b.beda) t += '. ' + b.beda + ' sel berbeda dari hasil analisis (kolom Cek di S2 berbunyi Cek lagi)';
        if (typeof b.kebutuhan === 'number') t += '. Kebutuhan ' + b.kebutuhan + ' hari dari urutan tim' +
          (typeof b.kebutuhanS2 === 'number' && b.kebutuhanS2 !== b.kebutuhan ? ' (hasil analisis ' + b.kebutuhanS2 + ' hari)' : '');
        d.textContent = t + ' [' + b.file + ']';
      }
      el.appendChild(d);
    });
  }

  // ------------------------------------------------------------------ wilayah, penanda tangan, judul
  function isiWilayah(dariBerkas) {
    var t = tingkat(), sel = $('wilayah'), lama = sel.value, opsi = [];
    var ada = Object.keys(berkas).filter(function (k) { return !berkas[k].galat; });
    if (t === 'resor') {
      D.resor.forEach(function (r) { opsi.push({ v: r.nama, t: 'Resor ' + r.nama + (ada.indexOf(r.nama) < 0 ? ' (berkas belum diunggah)' : '') }); });
    } else if (t === 'sptn') {
      ['I', 'II'].forEach(function (s) { opsi.push({ v: s, t: SPTN[s] }); });
    } else opsi.push({ v: 'TN', t: BALAI });
    sel.innerHTML = opsi.map(function (o) { return '<option value="' + o.v + '">' + o.t + '</option>'; }).join('');
    if (opsi.some(function (o) { return o.v === lama; })) sel.value = lama;
    if (dariBerkas && ada.length) {
      var pertama = berkas[ada[ada.length - 1]];
      if (t === 'resor' && ada.indexOf(sel.value) < 0) sel.value = pertama.resor;
      if (t === 'sptn' && !ada.some(function (k) { return berkas[k].sptn === sel.value; })) sel.value = pertama.sptn;
    }
    gantiWilayah();
  }

  function cakupan() {
    var t = tingkat(), w = $('wilayah').value;
    var resor = t === 'resor' ? [w] : t === 'sptn' ? D.resor.filter(function (r) { return r.sptn === w; }).map(function (r) { return r.nama; }) : D.resor.map(function (r) { return r.nama; });
    return { tingkat: t, w: w, resor: resor, berkas: resor.map(function (n) { return berkas[n]; }).filter(Boolean) };
  }

  function pihak(c) {
    var sptnResor = c.tingkat === 'resor' ? SPTN[resorData(c.w).sptn] : SPTN[c.w];
    if (c.tingkat === 'resor') return [
      { peran: 'Disusun oleh', jabatan: 'Penyusun Peta' },
      { peran: 'Dinilai oleh', jabatan: 'Kepala Resor ' + c.w },
      { peran: 'Diketahui oleh', jabatan: 'Kepala ' + sptnResor }];
    if (c.tingkat === 'sptn') return [
      { peran: 'Disusun oleh', jabatan: 'Penyusun Peta' },
      { peran: 'Dinilai oleh', jabatan: 'Kepala ' + sptnResor },
      { peran: 'Diketahui oleh', jabatan: 'Kepala ' + BALAI }];
    return [
      { peran: 'Disusun oleh', jabatan: 'Operator SMART ' + BALAI },
      { peran: 'Dinilai oleh', jabatan: 'Kepala Subbagian Tata Usaha' },
      { peran: 'Disetujui oleh', jabatan: 'Kepala ' + BALAI }];
  }

  function kunciTtd(c, n) { return 'ttd_' + c.tingkat + '_' + (c.tingkat === 'balai' ? 'TN' : c.w) + '_' + n; }

  function tampilTtd() {
    var c = cakupan(), el = $('ttd'); el.innerHTML = '';
    pihak(c).forEach(function (p, n) {
      var s = ambil(kunciTtd(c, n)) || {};
      var d = document.createElement('div'); d.className = 'ttd';
      d.innerHTML = '<b>' + p.peran + ' ' + p.jabatan + '</b>' +
        '<div class="baris"><div><label>Nama lengkap dan gelar</label><input type="text" data-n="' + n + '" data-f="nama"></div>' +
        '<div style="max-width:180px"><label>NIP</label><input type="text" data-n="' + n + '" data-f="nip"></div></div>';
      el.appendChild(d);
      d.querySelector('[data-f=nama]').value = s.nama || '';
      d.querySelector('[data-f=nip]').value = s.nip || '';
    });
    el.querySelectorAll('input').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var n = +inp.dataset.n, s = ambil(kunciTtd(c, n)) || {};
        s[inp.dataset.f] = inp.value; simpan(kunciTtd(c, n), s);
      });
    });
  }

  function tahunRencana(c) { return (c.berkas[0] && c.berkas[0].tahun) || 2027; }

  function judulBawaan(c) {
    var di = c.tingkat === 'resor' ? 'RESOR ' + c.w + ' ' + SPTN[resorData(c.w).sptn] : c.tingkat === 'sptn' ? SPTN[c.w] : BALAI;
    return ('Peta Rencana Pelaksanaan Kegiatan Resort Based Management Berbasis SMART di ' + di + ' Tahun ' + tahunRencana(c)).toUpperCase();
  }

  function dasarBawaan() {
    return [
      'Keputusan Menteri Lingkungan Hidup dan Kehutanan Nomor SK.111/Menlhk-II/2015 tanggal 7 April 2015 tentang perubahan fungsi kawasan Cagar Alam, Suaka Margasatwa, dan Taman Buru di Gunung Tambora menjadi Taman Nasional Tambora seluas 71.645,64 Ha',
      'Kajian Wilayah Kerja Resor Balai Taman Nasional Tambora, 13 September 2026'
    ].join('\n');
  }

  function sumberBawaan(c) {
    return [
      'Grid 1 km dan Batas Resor 2026, skala 1:50.000, Balai TN Tambora, 2026',
      'Batas Kawasan TN Tambora, SK.2842/Menhut-VII/KUH/2014, Kementerian Kehutanan, 2014',
      'Zonasi TN Tambora, Balai TN Tambora',
      'Jalan dan Jalur Patroli, Balai TN Tambora, 2026',
      'Batas Provinsi Nusa Tenggara Barat (peta situasi), skala 1:10.000.000, Natural Earth',
      'Tindakan per sel: analisis skoring grid Olah_Data v4 dari Mesin Data (unduhan 30 November 2026): patroli SMART Mei 2025 sampai 2026, laporan kejadian 2016 sampai 2026, garapan pulbaket 2026, survei kehati 2020 sampai 2026, areal terbakar 2023 sampai 2026, titik panas 2026, Balai TN Tambora'
    ].join('\n');
  }

  function catatanBawaan(c) {
    var b = c.berkas, n = 0, ters = 0, butuh = 0, lengkap = b.length > 0;
    b.forEach(function (x) {
      n += Object.keys(x.sel).length;
      if (typeof x.tersedia === 'number' && typeof x.kebutuhan === 'number') { ters += x.tersedia; butuh += x.kebutuhan; } else lengkap = false;
    });
    var t = 'Satu sel grid 1 km satu tindakan utama tahun ' + tahunRencana(c) + ' (' + angka(n) + ' sel). ';
    if (lengkap) {
      var s = ters - butuh;
      t += 'Hari patroli tersedia ' + angka(ters) + ' hari, kebutuhan ' + angka(butuh) + ' hari, selisih ' + (s > 0 ? '+' : '') + angka(s) + ' hari' +
        (s < 0 ? ' (perlu tambahan hari atau perbantuan resor lain).' : '.');
    }
    var kurang = c.resor.filter(function (r) { return !berkas[r]; });
    if (c.tingkat !== 'resor' && kurang.length) t += ' Belum termasuk Resor ' + kurang.join(', ') + '.';
    return t.trim();
  }

  function isiTeksBawaan() {
    var c = cakupan();
    $('judul').value = judulBawaan(c);
    $('dasar').value = dasarBawaan();
    $('sumber').value = sumberBawaan(c);
    $('catatan').value = catatanBawaan(c);
  }

  function gantiWilayah() {
    var c = cakupan();
    tampilTtd(); isiTeksBawaan();
    var siap = c.berkas.some(function (b) { return Object.keys(b.sel).length; });
    $('buat').disabled = !siap;
    status(siap ? 'Siap. Tekan Buat peta.' :
      (c.berkas.length ? 'Berkas untuk wilayah ini belum punya sel bertindakan.' : 'Unggah berkas Excel resor untuk wilayah ini.'));
  }

  function status(t) { $('status').textContent = t; }

  // ------------------------------------------------------------------ gambar dan unduh
  async function buat() {
    var c = cakupan(); if (!c.berkas.length) return;
    $('buat').disabled = $('unduhPdf').disabled = $('unduhJpg').disabled = true;
    try {
      var sel = {}; c.berkas.forEach(function (b) { Object.keys(b.sel).forEach(function (id) { sel[id] = b.sel[id]; }); });
      var luas;
      if (c.tingkat === 'resor') luas = [['Luas Resor ' + c.w, angka(resorData(c.w).luas_ha, 2) + ' Ha']];
      else if (c.tingkat === 'sptn') luas = [['Luas ' + SPTN[c.w], angka(D.resor.filter(function (r) { return r.sptn === c.w; }).reduce(function (a, r) { return a + r.luas_ha; }, 0), 2) + ' Ha']];
      else luas = [['Luas Kawasan TN Tambora', LUAS_TN + ' Ha (SK.111/Menlhk-II/2015)']];
      luas.push(['Sel grid direncanakan', angka(Object.keys(sel).length) + ' sel (1 km × 1 km = 100 Ha)']);

      var tgl = $('tanggal').value ? new Date($('tanggal').value + 'T00:00:00') : null;
      var tglTeks = tgl ? tgl.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '..................... ' + new Date().getFullYear();
      var ttd = pihak(c).map(function (p, n) {
        var s = ambil(kunciTtd(c, n)) || {};
        return { peran: p.peran, jabatan: p.jabatan, nama: (s.nama || '').trim(), nip: (s.nip || '').trim() };
      });
      var baris = function (id) { return $(id).value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean); };

      hasil = await PG.gambar({
        data: D, sel: sel,
        fokus: c.tingkat === 'balai' ? { semua: true } : { resor: c.resor },
        dpi: +$('dpi').value,
        latar: $('latar').value, zonasi: $('zonasi').checked, label: $('labelSel').value, jalur: $('jalur').checked,
        judul: $('judul').value.trim(), luasTeks: luas, tahunRencana: tahunRencana(c),
        dasar: baris('dasar'), sumber: baris('sumber'), catatan: $('catatan').value.trim(),
        surat: { lampiran: $('lampiran').value.trim(), nomor: $('nomor').value.trim(), tanggal: $('tglSurat').value.trim() },
        ttd: ttd, tempatTanggal: ($('tempat').value.trim() || '..........') + ', ' + tglTeks,
        instansi: INSTANSI, tahun: tgl ? tgl.getFullYear() : new Date().getFullYear(),
        kemajuan: status
      });
      var bingkai = $('bingkai'); bingkai.innerHTML = ''; bingkai.appendChild(hasil.kanvas);
      namaUnduh = 'Peta_Rencana_Grid_' + tahunRencana(c) + '_' +
        (c.tingkat === 'resor' ? 'Resor_' + c.w : c.tingkat === 'sptn' ? SPTN[c.w] : 'Balai_TN_Tambora').replace(/\s+/g, '_');
      status('Selesai. Skala 1:' + angka(hasil.skala) + '. ' + (hasil.latarOk ? 'Peta dasar termuat.' :
        ($('latar').value ? 'Peta dasar tidak termuat (cek internet), peta memakai latar polos.' : 'Tanpa peta dasar.')));
      $('unduhPdf').disabled = $('unduhJpg').disabled = false;
    } catch (err) {
      console.error(err); status('Gagal membuat peta: ' + err.message);
    }
    $('buat').disabled = false;
  }

  function unduh(blob, nama) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  $('unduhJpg').addEventListener('click', function () {
    if (!hasil) return;
    hasil.kanvas.toBlob(function (b) { unduh(b, namaUnduh + '.jpg'); }, 'image/jpeg', 0.92);
  });
  $('unduhPdf').addEventListener('click', function () {
    if (!hasil) return;
    status('Menyusun PDF...');
    setTimeout(function () {
      var W = hasil.lebarMm, H = hasil.tinggiMm;
      var pdf = new window.jspdf.jsPDF({ orientation: W > H ? 'landscape' : 'portrait', unit: 'mm', format: [W, H], compress: true });
      pdf.setProperties({ title: $('judul').value.trim(), author: BALAI, creator: 'Mesin Peta Rencana Grid' });
      pdf.addImage(hasil.kanvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, W, H, undefined, 'FAST');
      unduh(pdf.output('blob'), namaUnduh + '.pdf');
      status('PDF diunduh.');
    }, 30);
  });

  $('buat').addEventListener('click', buat);
  $('isiUlang').addEventListener('click', isiTeksBawaan);
  document.querySelectorAll('input[name=tingkat]').forEach(function (r) { r.addEventListener('change', function () { isiWilayah(true); }); });
  $('wilayah').addEventListener('change', gantiWilayah);
  ['tempat'].forEach(function (id) {
    var v = ambil(id); if (v) $(id).value = v;
    $(id).addEventListener('input', function () { simpan(id, $(id).value); });
  });
  $('tanggal').value = new Date().toISOString().slice(0, 10);

  // uji otomatis memakai jalur yang sama
  window.MPRG = { bacaBuku: bacaBuku, berkas: berkas, tampilBerkas: tampilBerkas, isiWilayah: isiWilayah, buat: buat, hasil: function () { return hasil; } };

  isiWilayah(false);
})();

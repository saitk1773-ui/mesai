/**
 * MESAİ TAKİP SİSTEMİ — Google Apps Script arka ucu
 * ------------------------------------------------------------
 * DİKKAT (birden fazla sohbet/kişi bu dosyayı düzenliyor): değişiklik yapmadan önce
 * düzenleyiciyi YENİDEN YÜKLEYİN ve sunucudaki güncel hâlin üstüne ekleyin; eski bir
 * kopyadan kaydetmek başkasının eklediği kodu siler. Panel uçları (panelRapor, panelYaz)
 * ve gözlem/onay kodu bu dosyada birlikte yaşar.
 * Bu dosya Google E-Tablosuna bağlı Apps Script projesine yapıştırılır.
 * İlk kez: üstteki işlev listesinden "kurulum" seçip Çalıştır'a basın.
 * Sonra: Dağıt > Yeni dağıtım > Web uygulaması
 *        (Yürütme: Ben, Erişim: Herkes)
 *
 * Tüm saatler Türkiye saatine göre (Europe/Istanbul) sunucuda alınır;
 * çalışanın telefon saati hiçbir zaman kullanılmaz.
 */

var TZ = 'Europe/Istanbul';
var SURUM = '1.22';
/** Ağ doğrulama aracısının (Cloudflare Worker) paylaştığı sır. Boşsa ağ kontrolü devre dışıdır. */
// AG_SIRRI (ağ doğrulama aracısının sırrı) bu dosyada değil: aynı projedeki Gizli.gs dosyasında durur.
var SAYFA_ADRESI = 'https://mesai.sheltonapp.com/';

var SAYFA = {
  AYAR: 'Ayarlar',
  OFIS: 'Ofisler',
  CAL: 'Çalışanlar',
  KAYIT: 'Kayıtlar',
  GUN: 'Günlük Rapor',
  AY: 'Aylık Özet',
  TATIL: 'Tatiller',
  IZIN: 'İzinler',
  CIHAZ: 'Cihaz Kayıtları',
  YETKILI: 'İzin Yetkilileri'
};

var BASLIK = {
  AYAR: ['Anahtar (değiştirmeyin)', 'Ayar', 'Değer', 'Açıklama'],
  OFIS: ['Kod (QR’daki)', 'Ofis adı', 'Enlem', 'Boylam', 'Not', 'Mesai başlangıç (boşsa Ayarlar)', 'Mesai bitiş (boşsa Ayarlar)', 'Ofis ağları (otomatik — elle değiştirmeyin)'],
  CAL: ['Ad', 'Ofis kodu (birden fazlaysa virgülle)', 'Kişisel kod', 'Aktif (EVET / HAYIR / TEST)', 'Cihaz anahtarı (gizli)', 'Cihaz kimliği (gizli)', 'Cihaz kayıt zamanı', 'E-posta (hatırlatma için)', 'Cihaz izi (otomatik — gerekirse İZİN yazın)', 'Telefon izi (gizli)', 'Aynı model telefon onayı (otomatik — silerseniz onay kalkar)', 'İzinli telefon sistemi (iOS / Android — boşsa hepsi)'],
  KAYIT: ['Zaman damgası', 'Tarih', 'Saat', 'Çalışan', 'Çalışanın ofisi', 'Okutulan ofis', 'Tür', 'Konum durumu', 'Ofise uzaklık (m)', 'Konum doğruluğu (m)', 'Not', 'Ağ', 'Ağ bilgisi'],
  GUN: ['Tarih', 'Gün', 'Çalışan', 'Ofis', 'Giriş', 'Çıkış', 'Çalışma süresi', 'Geç kalma (dk)', 'Erken çıkış (dk)', 'Fazla mesai (dk)', 'Durum', 'Uyarılar'],
  AY: ['Ay', 'Çalışan', 'Ofis', 'İş günü', 'Geldiği gün', 'Gelmediği gün', 'İzinli gün', 'Toplam çalışma', 'Günlük ort. çalışma', 'Ort. giriş saati', 'Geç kalınan gün', 'Toplam geç kalma (dk)', 'Erken çıkılan gün', 'Toplam fazla mesai', 'Çıkış okutulmayan gün', 'Konum uyarılı gün', 'Sahada gün'],
  TATIL: ['Tarih (YYYY-AA-GG)', 'Açıklama', 'Tür (TAM / YARIM)'],
  IZIN: ['Çalışan', 'Başlangıç (YYYY-AA-GG)', 'Bitiş (YYYY-AA-GG)', 'İzin türü', 'Not', 'Giren (izin ekranı)', 'Kayıt no (otomatik)'],
  YETKILI: ['Ad', 'Anahtar (gizli — bağlantının parçası)', 'Aktif (EVET / HAYIR)', 'Not', 'Rol (YÖNETİCİ / İZİN)', 'Ofis kodu (boşsa tüm ofisler)', 'Giriş şifresi (uygulama için, en az 6 hane)'],
  CIHAZ: ['Zaman', 'Çalışan', 'Olay', 'Cihaz kimliği', 'Uyarı', 'Cihaz bilgisi']
};

/** Aynı cihaz izinden farklı çalışanların okutması bu kadar dakika içindeyse uyarı verilir */
var AYNI_CIHAZ_DK = 30;

var GUN_ADI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
var AY_ADI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

var TUR = { GIRIS: 'GİRİŞ', CIKIS: 'ÇIKIŞ', TEKRAR: 'TEKRAR' };
var KONUM = {
  OFISTE: 'OFİSTE',
  BELIRSIZ: 'BELİRSİZ (zayıf sinyal)',
  DISARIDA: 'OFİS DIŞI',
  IZIN_YOK: 'KONUM YOK (izin verilmedi)',
  ALINAMADI: 'KONUM YOK (alınamadı)',
  TANIMSIZ: 'OFİS KONUMU TANIMSIZ',
  DUZELTME: 'DÜZELTME (yönetici)'
};

/* =========================================================
 *  Yardımcılar
 * ========================================================= */

function simdi_() { return new Date(); }

var TABLO_ID = '1OU_ehx1G6MS1kxHl0T2LW1C5rb1l32fYCXz5jVQZQY8';
var _ss = null;
function ss_() {
  if (_ss) return _ss;
  try { _ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { _ss = null; }
  if (!_ss) _ss = SpreadsheetApp.openById(TABLO_ID);
  return _ss;
}

/** Satırı sayfanın sonuna METİN olarak ekler (Sheets'in tarih/saat çevirmesini önler). sayiSutunlari: sayı kalacak sütunlar (0'dan) */
function satirEkle_(sh, degerler, sayiSutunlari) {
  sayiSutunlari = sayiSutunlari || [];
  var r = sh.getLastRow() + 1;
  var rng = sh.getRange(r, 1, 1, degerler.length);
  rng.setNumberFormat('@');
  sayiSutunlari.forEach(function (c) { sh.getRange(r, c + 1).setNumberFormat('0'); });
  rng.setValues([degerler.map(function (x, i) {
    if (x === null || x === undefined) return '';
    if (sayiSutunlari.indexOf(i) >= 0 && typeof x === 'number') return x;
    return String(x);
  })]);
}

function sayfa_(ad) {
  var sh = ss_().getSheetByName(ad);
  if (!sh) throw new Error('"' + ad + '" sayfası bulunamadı. Menüden "Kurulum / onarım" çalıştırın.');
  return sh;
}

function fmt_(d, kalip) { return Utilities.formatDate(d, TZ, kalip); }

function bugunStr_(d) { return fmt_(d || simdi_(), 'yyyy-MM-dd'); }

function pad2_(n) { return (n < 10 ? '0' : '') + n; }

/** "yyyy-MM-dd" → gün ekle (saat diliminden bağımsız) */
function gunEkle_(tarih, n) {
  var p = tarih.split('-');
  var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}

/** 0=Pazar … 6=Cumartesi */
function haftaGunu_(tarih) {
  var p = tarih.split('-');
  return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
}

/** Tarihin bulunduğu haftanın Pazartesi'si (yyyy-MM-dd) */
function haftaBasi_(tarih) {
  return gunEkle_(tarih, -((haftaGunu_(tarih) + 6) % 7));
}

/** Bu hafta (Pazartesi'den dünkü güne kadar) gelinmeyen ve haftalık izin sayılan gün sayısı */
function haftalikIzinKullanilan_(ayar, ad, bugun, kayitlar, izin, tatil) {
  var gelinen = {};
  kayitlar.forEach(function (k) { if (k.ad === ad && (k.tur === TUR.GIRIS || k.tur === TUR.CIKIS)) gelinen[k.tarih] = true; });
  var n = 0;
  for (var t = haftaBasi_(bugun); t < bugun; t = gunEkle_(t, 1)) {
    if (ayar.sistemBaslangic && t < ayar.sistemBaslangic) continue;
    if (ayar.gunler.indexOf(haftaGunu_(t)) < 0) continue;
    if (tatil[t] && !tatil[t].yarim) continue;
    if (gelinen[t]) continue;
    if (izin.some(function (z) { return z.ad === metinNormal_(ad) && t >= z.bas && t <= z.bit; })) continue;
    n++;
  }
  return n;
}

/** Hücredeki tarihi "yyyy-MM-dd" yapar. Date, "2026-12-10", "10.12.2026" kabul eder. */
function tarihNormal_(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (isNaN(v.getTime())) return '';
    return Utilities.formatDate(v, ss_().getSpreadsheetTimeZone() || TZ, 'yyyy-MM-dd');
  }
  var s = String(v).trim();
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + pad2_(+m[2]) + '-' + pad2_(+m[3]);
  m = s.match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
  if (m) return m[3] + '-' + pad2_(+m[2]) + '-' + pad2_(+m[1]);
  return '';
}

/** Hücredeki saati dakikaya çevirir ("10:00", "9:5", Date). Geçersizse null. */
function saatDk_(v) {
  if (v === null || v === undefined || v === '') return null;
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (isNaN(v.getTime())) return null;
    var s = Utilities.formatDate(v, ss_().getSpreadsheetTimeZone() || TZ, 'HH:mm');
    return saatDk_(s);
  }
  var m = String(v).trim().match(/^(\d{1,2})[:.](\d{1,2})/);
  if (!m) return null;
  var h = +m[1], mi = +m[2];
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

function dkSaat_(dk) {
  if (dk === null || dk === undefined) return '';
  dk = Math.round(dk);
  return pad2_(Math.floor(dk / 60) % 24) + ':' + pad2_(dk % 60);
}

function sureYazi_(dk) {
  if (dk === null || dk === undefined || dk === '') return '';
  dk = Math.round(dk);
  var s = Math.floor(dk / 60), d = dk % 60;
  if (s === 0) return d + ' dk';
  return s + ' sa ' + pad2_(d) + ' dk';
}

function sayi_(v) {
  if (typeof v === 'number') return v;
  if (v === null || v === undefined) return NaN;
  var s = String(v).trim().replace(',', '.');
  if (s === '') return NaN;
  return Number(s);
}

function evet_(v) {
  var s = String(v === undefined || v === null ? '' : v).trim().toUpperCase();
  return s === 'EVET' || s === 'E' || s === 'TRUE' || s === 'DOĞRU' || s === '1' || s === 'YES';
}

function metinNormal_(s) {
  return String(s || '').trim().toLowerCase()
    .replace(/ç/g, 'c').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ö/g, 'o').replace(/ı/g, 'i').replace(/\u0307/g, '').replace(/İ/g, 'i');
}

/** İki nokta arası mesafe (metre) */
function mesafe_(lat1, lng1, lat2, lng2) {
  var R = 6371000, r = Math.PI / 180;
  var dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function rastgeleAnahtar_(uzunluk) {
  var harf = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var s = '';
  for (var i = 0; i < uzunluk; i++) s += harf.charAt(Math.floor(Math.random() * harf.length));
  return s;
}

/* =========================================================
 *  Ayarlar / veri okuma
 * ========================================================= */

var VARSAYILAN_AYAR = [
  ['mesai_baslangic', 'Mesai başlangıç saati', '10:00', 'SS:DD biçiminde. Ofisler sayfasında ofise ayrı saat yazılmışsa o geçerlidir'],
  ['mesai_bitis', 'Mesai bitiş saati', '18:30', 'SS:DD biçiminde. Ofisler sayfasında ofise ayrı saat yazılmışsa o geçerlidir'],
  ['tolerans_dk', 'Geç kalma toleransı (dk)', '5', 'Başlangıçtan sonra bu kadar dakikaya kadar "geç" sayılmaz'],
  ['yaricap_m', 'Konum yarıçapı (m)', '300', 'Okutma bu mesafe içindeyse "OFİSTE" sayılır'],
  ['tekrar_dk', 'Tekrar okutma aralığı (dk)', '30', 'Son okutmadan sonra bu süre içindeki okutmalar yok sayılır (yanlışlıkla çift okutma)'],
  ['calisma_gunleri', 'Çalışma günleri', 'Pzt,Sal,Çar,Per,Cum', 'Virgülle: Pzt,Sal,Çar,Per,Cum,Cmt,Paz'],
  ['haftalik_izin_gun', 'Haftalık izin hakkı (gün)', '1', 'Çalışanın bir haftada (Pzt–Paz) gelmediği ilk bu kadar gün "HAFTALIK İZİN" sayılır, sonrası "GELMEDİ". 0: kapalı'],
  ['sistem_baslangic', 'Takip başlangıç tarihi', '', 'Bu tarihten önce "GELMEDİ" yazılmaz (YYYY-AA-GG)'],
  ['rapor_email', 'Rapor e-posta adresi', '', 'Boşsa e-posta gönderilmez'],
  ['email_haftalik', 'Haftalık özet e-postası', 'EVET', 'Pazartesi sabahı geçen haftanın özeti'],
  ['email_aylik', 'Aylık özet e-postası', 'EVET', 'Ayın 1’inde geçen ayın özeti'],
  ['email_gunluk', 'Günlük durum e-postası', 'HAYIR', 'İş günleri 11:00 civarı: gelmeyenler ve geç kalanlar'],
  ['konumsuz_kayit', 'Konum alınamazsa yine de kaydet', 'EVET', 'EVET: kayıt alınır ama uyarılı görünür. HAYIR: konumsuz kayıt reddedilir'],
  ['yonetici_anahtari', 'Yönetici anahtarı', '', 'Ofis konumunu telefonla güncellemek için (gizli tutun)'],
  ['hatirlatma_giris', 'Giriş hatırlatma e-postası', 'EVET', 'Bu saatte girişi olmayan çalışana e-posta (Çalışanlar sayfasındaki e-posta adresine)'],
  ['hatirlatma_giris_dk', 'Giriş hatırlatması (mesai başlangıcından kaç dk sonra)', '15', 'Her ofiste kendi mesai başlangıcına göre'],
  ['hatirlatma_cikis', 'Çıkış hatırlatma e-postası', 'EVET', 'Bu saatte girişi olup çıkışı olmayan çalışana e-posta'],
  ['hatirlatma_cikis_dk', 'Çıkış hatırlatması (mesai bitişinden kaç dk sonra)', '15', 'Her ofiste kendi mesai bitişine göre'],
  ['ofis_disi_kayit', 'Ofis dışından kayıt', 'HAYIR', 'HAYIR: ofis yarıçapı dışındaki okutma reddedilir (denemeler Cihaz Kayıtları’na yazılır). EVET: uyarılı kaydedilir'],
  ['max_dogruluk_m', 'En fazla konum sapması (m)', '250', 'Telefonun bildirdiği konum hatası bundan büyükse okutma reddedilir (Hassas Konum kapalı olabilir)'],
  ['ag_kontrol', 'Ofis ağı kontrolü', 'HAYIR', 'EVET: her okutmada telefonun bağlı olduğu ağ kaydedilir; ofis ağı dışından yapılan okutmalar raporda işaretlenir'],
  ['ag_zorunlu', 'Ofis ağı zorunlu', 'HAYIR', 'EVET: ofis ağına (Wi-Fi) bağlı olmayan telefondan okutma reddedilir. Yalnızca ofis ağı öğrenildikten sonra açın'],
  ['ayni_cihaz_engelle', 'Bir telefon = bir çalışan', 'EVET', 'EVET: başka çalışana kayıtlı telefonla kayıt yapılamaz. Aynı model telefonu olan biri engellenirse Çalışanlar sayfasında o kişinin "Cihaz izi" hücresine İZİN yazın']
];

var _ayarBellek = null;
/** Her istekte/tetikleyicide ayarlar bir kez okunur (giriş noktaları belleği sıfırlar) */
function ayarBellekSifirla_() { _ayarBellek = null; }
function ayarlar_() {
  if (_ayarBellek) return _ayarBellek;
  _ayarBellek = ayarlarOku_();
  return _ayarBellek;
}
function ayarlarOku_() {
  var deger = {};
  var sh = sayfa_(SAYFA.AYAR);
  var son = sh.getLastRow();
  if (son >= 2) {
    var aralik = sh.getRange(2, 1, son - 1, 3);
    var v = aralik.getValues();
    var g = aralik.getDisplayValues();
    for (var i = 0; i < v.length; i++) {
      if (!v[i][0]) continue;
      var x = v[i][2];
      // Saat olarak girilmiş hücreler 1899 tarihli Date döner; ekranda görünen değeri kullan
      if (Object.prototype.toString.call(x) === '[object Date]' && x.getFullYear() < 1900) x = g[i][2];
      deger[String(v[i][0]).trim()] = x;
    }
  }
  function al(k) {
    if (deger[k] !== undefined && deger[k] !== '') return deger[k];
    for (var j = 0; j < VARSAYILAN_AYAR.length; j++) if (VARSAYILAN_AYAR[j][0] === k) return VARSAYILAN_AYAR[j][2];
    return '';
  }
  var gunMap = { paz: 0, pzt: 1, pts: 1, sal: 2, car: 3, per: 4, cum: 5, cmt: 6 };
  var gunler = [];
  String(al('calisma_gunleri')).split(/[,;\s]+/).forEach(function (g) {
    var n = metinNormal_(g);
    if (!n) return;
    var k = n.substring(0, 3);
    if (n.indexOf('cumartesi') === 0) k = 'cmt';
    if (n.indexOf('pazartesi') === 0) k = 'pzt';
    if (gunMap[k] !== undefined && gunler.indexOf(gunMap[k]) < 0) gunler.push(gunMap[k]);
  });
  if (!gunler.length) gunler = [1, 2, 3, 4, 5];

  var bas = saatDk_(al('mesai_baslangic')); if (bas === null) bas = 600;
  var bit = saatDk_(al('mesai_bitis')); if (bit === null) bit = 1110;
  var tol = sayi_(al('tolerans_dk')); if (isNaN(tol) || tol < 0) tol = 0;
  var yar = sayi_(al('yaricap_m')); if (isNaN(yar) || yar <= 0) yar = 300;
  var tek = sayi_(al('tekrar_dk')); if (isNaN(tek) || tek < 0) tek = 30;
  var hiz = sayi_(al('haftalik_izin_gun')); if (isNaN(hiz) || hiz < 0) hiz = 1;
  var hgd = sayi_(al('hatirlatma_giris_dk')); if (isNaN(hgd) || hgd < 0) hgd = 15;
  var hcd = sayi_(al('hatirlatma_cikis_dk')); if (isNaN(hcd) || hcd < 0) hcd = 15;

  return {
    baslangic: bas, bitis: bit, tolerans: tol, yaricap: yar, tekrarDk: tek,
    gunler: gunler,
    sistemBaslangic: tarihNormal_(al('sistem_baslangic')),
    email: String(al('rapor_email') || '').trim(),
    haftalik: evet_(al('email_haftalik')),
    aylik: evet_(al('email_aylik')),
    gunluk: evet_(al('email_gunluk')),
    konumsuzKayit: evet_(al('konumsuz_kayit')),
    yoneticiAnahtari: String(al('yonetici_anahtari') || '').trim(),
    hatirlatmaGiris: evet_(al('hatirlatma_giris')), hatirlatmaGirisDk: hgd,
    hatirlatmaCikis: evet_(al('hatirlatma_cikis')), hatirlatmaCikisDk: hcd,
    ayniCihazEngelle: evet_(al('ayni_cihaz_engelle')),
    agKontrol: !!AG_SIRRI && evet_(al('ag_kontrol')),
    agZorunlu: !!AG_SIRRI && evet_(al('ag_kontrol')) && evet_(al('ag_zorunlu')),
    haftalikIzin: Math.floor(hiz),
    ofisDisiKayit: evet_(al('ofis_disi_kayit')),
    maxDogruluk: (function () { var m = sayi_(al('max_dogruluk_m')); return isNaN(m) || m <= 0 ? 250 : m; })()
  };
}

function ofisler_() {
  var sh = sayfa_(SAYFA.OFIS);
  var son = sh.getLastRow(), liste = {};
  if (son < 2) return liste;
  var v = sh.getRange(2, 1, son - 1, 8).getValues();
  var g = sh.getRange(2, 1, son - 1, 8).getDisplayValues();
  for (var i = 0; i < v.length; i++) {
    var kod = metinNormal_(v[i][0]);
    if (!kod) continue;
    var lat = sayi_(v[i][2]), lng = sayi_(v[i][3]);
    var bas = saatDk_(String(g[i][5] || '').trim()), bit = saatDk_(String(g[i][6] || '').trim());
    if (bas !== null && bit !== null && bit <= bas) { bas = null; bit = null; }   // hatalı giriş: genel ayar kullanılır
    liste[kod] = { kod: kod, ad: String(v[i][1] || kod).trim(), lat: lat, lng: lng, satir: i + 2,
      konumVar: !isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0),
      bas: bas, bit: bit,
      aglar: String(g[i][7] || '').split(/[,\s]+/).filter(function (x) { return /^[0-9a-f]{8,32}$/.test(x); }) };
  }
  return liste;
}

/** Ofisin mesai saatleri (dakika): ofise özel yazılmışsa o, yoksa Ayarlar */
function mesaiSaati_(ayar, ofis) {
  return { bas: (ofis && ofis.bas !== null && ofis.bas !== undefined) ? ofis.bas : ayar.baslangic,
           bit: (ofis && ofis.bit !== null && ofis.bit !== undefined) ? ofis.bit : ayar.bitis };
}

/** "atakoy, atasehir" → ['atakoy', 'atasehir'] (ilki ana ofis) */
function ofisListesi_(v) {
  return String(v || '').split(/[,;\/]+/).map(metinNormal_).filter(function (x) { return !!x; });
}

function virgulListe_(v) {
  return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return !!x; });
}
/** İki çalışan için "aynı model telefon" onayı verilmiş mi? (yönetici İZİN ile onaylar) */
function onayliCift_(a, b) {
  return a.onayli.indexOf(metinNormal_(b.ad)) >= 0 || b.onayli.indexOf(metinNormal_(a.ad)) >= 0;
}

/** Çalışana özel telefon sistemi kuralı: 'ios', 'android' ya da '' (hepsi serbest) */
function sistemKurali_(x) {
  var t = metinNormal_(x).replace(/\s+/g, '');
  if (!t) return '';
  if (/^(ios|iphone|apple|ipados)/.test(t)) return 'ios';
  if (/^android/.test(t)) return 'android';
  return '';
}
/** Telefonun bildirdiği sistem bilgisinden aile: 'ios', 'android' ya da '' */
function sistemAilesi_(bilgi) {
  var t = String(bilgi || '').trim();
  if (/^(iOS|iPadOS)\b/.test(t)) return 'ios';
  if (/^Android\b/.test(t)) return 'android';
  return '';
}

function calisanlar_() {
  var sh = sayfa_(SAYFA.CAL);
  var son = sh.getLastRow(), liste = [];
  if (son < 2) return liste;
  var sut = Math.min(12, sh.getMaxColumns());
  var v = sh.getRange(2, 1, son - 1, sut).getValues();
  for (var i = 0; i < v.length; i++) {
    var ad = String(v[i][0] || '').trim();
    if (!ad) continue;
    var aktifStr = String(v[i][3] || '').trim().toUpperCase();
    liste.push({
      satir: i + 2, ad: ad, ofis: ofisListesi_(v[i][1])[0] || '', ofisListe: ofisListesi_(v[i][1]),
      kod: String(v[i][2] || '').replace(/\D/g, ''),
      aktif: evet_(aktifStr) || aktifStr === 'TEST',
      test: aktifStr === 'TEST',
      token: virgulListe_(v[i][4])[0] || '', tokenlar: virgulListe_(v[i][4]),
      cihaz: virgulListe_(v[i][5])[0] || '', cihazlar: virgulListe_(v[i][5]),
      onayli: virgulListe_(v[i][10]).map(metinNormal_),
      email: String(v[i][7] || '').trim(),
      iz: String(v[i][8] || '').trim(),
      izs: String(v[i][9] || '').trim(),
      sistem: sistemKurali_(v[i][11])
    });
  }
  return liste;
}

function tatiller_() {
  var sh = sayfa_(SAYFA.TATIL);
  var son = sh.getLastRow(), m = {};
  if (son < 2) return m;
  var v = sh.getRange(2, 1, son - 1, 3).getValues();
  for (var i = 0; i < v.length; i++) {
    var t = tarihNormal_(v[i][0]);
    if (!t) continue;
    m[t] = { ad: String(v[i][1] || 'Resmi tatil'), yarim: String(v[i][2] || '').trim().toUpperCase().indexOf('YARIM') === 0 };
  }
  return m;
}

function izinler_() {
  var sh = sayfa_(SAYFA.IZIN);
  var son = sh.getLastRow(), liste = [];
  if (son < 2) return liste;
  var v = sh.getRange(2, 1, son - 1, 4).getValues();
  for (var i = 0; i < v.length; i++) {
    var ad = String(v[i][0] || '').trim();
    var b = tarihNormal_(v[i][1]), e = tarihNormal_(v[i][2]) || b;
    if (!ad || !b) continue;
    liste.push({ ad: metinNormal_(ad), bas: b, bit: e, tur: String(v[i][3] || 'İzin').trim() || 'İzin' });
  }
  return liste;
}

/* =========================================================
 *  İzin ekranı (mesai.sheltonapp.com/izin) — yetkili kişi izin girer
 * ========================================================= */
var IZIN_TURLERI = ['Haftalık izin', 'Sahada (dış görev)', 'Yıllık izin', 'Rapor / hastalık', 'Mazeret / ücretsiz izin'];
function haftalikTur_(t) { return /^haftal/.test(metinNormal_(t)); }
/** Sahada (dış görev) — panelden girilen "Görevli" de aynı: izin değil, çalışılan gün — ofise gelmediği için "gelmedi" sayılmaz */
function sahaTur_(t) { return /^(saha|gorevli)/.test(metinNormal_(t)); }

function izinYetkili_(k) {
  // K7 (1.20): anahtarlar en az 16 karakterlik rastgele dizilerdir, tahminle bulunamaz. Eskiden 30 hatalı denemede
  // HERKES kilitleniyordu (biri bilerek Rabia'yı ve yöneticiyi dışarıda bırakabilirdi). Artık kilit yok; çok deneme olursa e-posta gider.
  var cache = CacheService.getScriptCache();
  var hata = Number(cache.get('iy_hata') || 0);
  k = String(k || '').trim();
  if (k.length >= 16) {
    var sh = ss_().getSheetByName(SAYFA.YETKILI) || sayfaHazirla_(SAYFA.YETKILI, BASLIK.YETKILI, [140, 320, 150, 260, 170, 190, 200]);
    var v = (sh && sh.getLastRow() >= 2) ? sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(6, sh.getMaxColumns())).getDisplayValues() : [];
    for (var i = 0; i < v.length; i++) {
      if (String(v[i][1]).trim() === k && evet_(v[i][2]) && String(v[i][0]).trim()) {
        var rol = /^y/.test(metinNormal_(v[i][4] || '')) ? 'yonetici' : 'izin';
        var kapsam = ofisListesi_(v[i][5] || '');
        return { ad: String(v[i][0]).trim(), rol: rol, ofisler: kapsam.length ? kapsam : null };
      }
    }
  }
  cache.put('iy_hata', String(hata + 1), 900);
  if (hata + 1 === 30) gundeBirEposta_('iy_deneme', 'Yönetim/izin ekranında çok sayıda geçersiz anahtar', ['Son 15 dakikada 30 kez geçersiz yönetim/izin anahtarı kullanıldı. Biri anahtar tahmin etmeye çalışıyor olabilir; anahtarlar uzun olduğu için tahminle bulunamaz, kimse kilitlenmedi.']);
  return null;
}
/** Yetkilinin görebileceği çalışan mı? (ofis kapsamı boşsa herkes) */
function kapsamda_(y, c) {
  if (!y.ofisler) return true;
  return c.ofisListe.some(function (k) { return y.ofisler.indexOf(k) >= 0; });
}
function izinYetkiHatasi_(y) {
  return { ok: false, kod: 'YETKI', hata: y && y.kilit ? 'Çok fazla hatalı deneme yapıldı. 15 dakika sonra tekrar deneyin.' : 'Bu bağlantı geçersiz ya da yetkisi kaldırılmış. Size verilen bağlantıyı kullanın.' };
}
/** İzinler sayfasının satırları (sayfa satır numarasıyla) */
function izinSatirlari_() {
  var sh = sayfa_(SAYFA.IZIN), son = sh.getLastRow(), out = [];
  if (son < 2) return out;
  var gen = Math.min(7, sh.getMaxColumns());
  var v = sh.getRange(2, 1, son - 1, gen).getValues();
  for (var i = 0; i < v.length; i++) {
    var ad = String(v[i][0] || '').trim(), b = tarihNormal_(v[i][1]), e = tarihNormal_(v[i][2]) || b;
    if (!ad || !b) continue;
    out.push({ satir: i + 2, ad: ad, bas: b, bit: e, tur: String(v[i][3] || 'İzin').trim() || 'İzin', not: String(v[i][4] || ''), giren: String(v[i][5] || ''), no: String(v[i][6] || '') });
  }
  return out;
}
function izinPanel_(istek) {
  var y = izinYetkili_(istek.k);
  if (!y || y.kilit) return izinYetkiHatasi_(y);
  var bugun = bugunStr_(), ofisler = ofisler_();
  var kapsamAd = {};
  var calisan = calisanlar_().filter(function (c) { return c.aktif && !c.test && kapsamda_(y, c); }).map(function (c) {
    kapsamAd[metinNormal_(c.ad)] = true;
    return { ad: c.ad, ofis: c.ofisListe.map(function (k) { return ofisler[k] ? ofisler[k].ad : k; }).join(' / ') };
  });
  var bas = gunEkle_(bugun, -14);
  var liste = izinSatirlari_().filter(function (z) { return z.bit >= bas && kapsamAd[metinNormal_(z.ad)]; }).sort(function (a, b) { return a.bas < b.bas ? -1 : (a.bas > b.bas ? 1 : 0); })
    .map(function (z) { return { no: z.no, ad: z.ad, bas: z.bas, bit: z.bit, tur: z.tur, not: z.not, giren: z.giren, silinebilir: !!z.no && z.bas >= gunEkle_(bugun, -1) }; });
  return { ok: true, yetkili: y.ad, rol: y.rol, bugun: bugun, enErken: gunEkle_(bugun, -1), turler: IZIN_TURLERI, calisanlar: calisan, izinler: liste,
    haftalikHak: ayarlar_().haftalikIzin };
}
function izinEkle_(istek) {
  var y = izinYetkili_(istek.k);
  if (!y || y.kilit) return izinYetkiHatasi_(y);
  var ayar = ayarlar_(), bugun = bugunStr_();
  var c = null;
  calisanlar_().forEach(function (x) { if (!c && x.aktif && !x.test && kapsamda_(y, x) && x.ad === String(istek.ad || '').trim()) c = x; });
  if (!c) return { ok: false, hata: 'Çalışan bulunamadı. Listeden seçin.' };
  var tur = String(istek.tur || '').trim();
  if (IZIN_TURLERI.indexOf(tur) < 0) return { ok: false, hata: 'İzin türünü seçin.' };
  var b = tarihNormal_(istek.bas), e = tarihNormal_(istek.bit) || b;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) return { ok: false, hata: 'Tarihleri seçin.' };
  if (haftalikTur_(tur)) e = b;
  if (e < b) return { ok: false, hata: 'Bitiş tarihi başlangıçtan önce olamaz.' };
  if (b < gunEkle_(bugun, -1)) return { ok: false, hata: 'En fazla 1 gün geriye izin girilebilir. Daha eski bir izin için yöneticinize başvurun.' };
  if (b > gunEkle_(bugun, 366)) return { ok: false, hata: 'En fazla 1 yıl sonrasına izin girilebilir.' };
  var gun = 0; for (var d = b; d <= e; d = gunEkle_(d, 1)) { gun++; if (gun > 60) return { ok: false, hata: 'Tek seferde en fazla 60 günlük izin girilebilir.' }; }
  var mevcut = izinSatirlari_().filter(function (z) { return metinNormal_(z.ad) === metinNormal_(c.ad); });
  var cakisan = mevcut.filter(function (z) { return z.bas <= e && z.bit >= b; })[0];
  if (cakisan) return { ok: false, hata: c.ad + ' için bu tarihlerde zaten kayıt var: ' + cakisan.tur + ' (' + cakisan.bas + (cakisan.bit !== cakisan.bas ? ' – ' + cakisan.bit : '') + ').' };
  if (haftalikTur_(tur) && ayar.haftalikIzin > 0) {
    var hb = haftaBasi_(b), he = gunEkle_(hb, 6);
    var ayni = mevcut.filter(function (z) { return haftalikTur_(z.tur) && z.bas >= hb && z.bas <= he; }).length;
    if (ayni >= ayar.haftalikIzin) return { ok: false, hata: c.ad + ' bu hafta haftalık izin hakkını (' + ayar.haftalikIzin + ' gün) zaten kullanmış.' };
  }
  var not = String(istek.not || '').replace(/[<>]/g, '').replace(/^[=+\-@]+/, '').trim().substring(0, 200);
  var zaman = fmt_(simdi_(), 'yyyy-MM-dd HH:mm');
  var no = 'IZ' + fmt_(simdi_(), 'yyyyMMddHHmmss') + Math.floor(Math.random() * 900 + 100);
  satirEkle_(sayfa_(SAYFA.IZIN), [c.ad, b, e, tur, not, y.ad + ' · ' + zaman, no]);
  return { ok: true, no: no, mesaj: c.ad + ' için ' + (sahaTur_(tur) ? 'saha günü' : tur.toLowerCase()) + ' kaydedildi.' };
}
/** Uygulamadan ad + şifre ile giriş: doğruysa kişinin anahtarını verir */
function yonetimGiris_(istek) {
  var cache = CacheService.getScriptCache();
  var ad = metinNormal_(istek.ad || ''), sifre = String(istek.sifre || '').trim();
  if (!ad || sifre.length < 6) return { ok: false, hata: 'Adınızı ve şifrenizi girin.' };
  var kAd = 'yg_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, ad)).substring(0, 16);
  // K7 (1.20): yalnızca o ada yapılan denemeler sayılır (30 dk'da 5, günde 15). Herkesi kilitleyen ortak sayaç kaldırıldı.
  var kGun = kAd + '_' + bugunStr_();
  var hataAd = Number(cache.get(kAd) || 0), hataGun = Number(cache.get(kGun) || 0), hataTum = Number(cache.get('yg_tum') || 0);
  if (hataAd >= 5) return { ok: false, hata: 'Çok fazla hatalı deneme yapıldı. 30 dakika sonra tekrar deneyin.' };
  if (hataGun >= 15) return { ok: false, hata: 'Bugün bu ad için çok fazla hatalı deneme yapıldı. Yarın tekrar deneyin ya da yöneticinize başvurun.' };
  var sh = ss_().getSheetByName(SAYFA.YETKILI);
  if (sh && sh.getLastRow() >= 2) {
    var gen = Math.min(7, sh.getMaxColumns());
    var v = sh.getRange(2, 1, sh.getLastRow() - 1, gen).getDisplayValues();
    for (var i = 0; i < v.length; i++) {
      var sf = String(v[i][6] || '').trim();
      if (metinNormal_(v[i][0]) === ad && evet_(v[i][2]) && sf.length >= 6 && sf === sifre && String(v[i][1]).trim().length >= 16) {
        cache.remove(kAd);
        return { ok: true, k: String(v[i][1]).trim(), ad: String(v[i][0]).trim() };
      }
    }
  }
  cache.put(kAd, String(hataAd + 1), 1800); cache.put(kGun, String(hataGun + 1), 86400); cache.put('yg_tum', String(hataTum + 1), 1800);
  if (hataTum + 1 === 40) gundeBirEposta_('yg_deneme', 'Yönetim girişinde çok sayıda hatalı şifre', ['Son 30 dakikada 40 kez hatalı yönetim şifresi girildi. Biri şifre tahmin etmeye çalışıyor olabilir.']);
  return { ok: false, hata: 'Ad ya da şifre hatalı.' };
}

/* ---- Yönetim ekranı verisi (mesai.sheltonapp.com/yonetim) ---- */
/* =========================================================
 *  Kayıt düzeltme (1.22) — yalnızca yönetici. Unutulan giriş/çıkış açıklamayla eklenir;
 *  satır "DÜZELTME (yönetici)" olarak işaretlenir, raporda "Elle düzeltildi" uyarısıyla görünür.
 * ========================================================= */
function kayitDuzelt_(istek) {
  var y = izinYetkili_(istek.k);
  if (!y || y.kilit) return izinYetkiHatasi_(y);
  if (y.rol !== 'yonetici') return { ok: false, hata: 'Kayıt düzeltme yalnızca yöneticiler içindir.' };
  var an = simdi_(), bugun = bugunStr_(an), simdiDk = saatDk_(fmt_(an, 'HH:mm'));
  var c = null;
  calisanlar_().forEach(function (x) { if (!c && !x.test && kapsamda_(y, x) && x.ad === String(istek.ad || '').trim()) c = x; });
  if (!c) return { ok: false, hata: 'Çalışan bulunamadı.' };
  var tarih = tarihNormal_(istek.tarih);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih || '')) return { ok: false, hata: 'Günü seçin.' };
  if (tarih > bugun) return { ok: false, hata: 'İleri bir tarih için kayıt girilemez.' };
  if (tarih < gunEkle_(bugun, -31)) return { ok: false, hata: 'En fazla 31 gün geriye düzeltme yapılabilir.' };
  var tur = istek.tur === 'cikis' ? TUR.CIKIS : (istek.tur === 'giris' ? TUR.GIRIS : '');
  if (!tur) return { ok: false, hata: 'Giriş mi çıkış mı olduğunu seçin.' };
  var saat = String(istek.saat || '').trim(), dk = /^\d{1,2}:\d{2}$/.test(saat) ? saatDk_(saat) : null;
  if (dk === null || dk < 0 || dk >= 24 * 60) return { ok: false, hata: 'Saati SS:DD biçiminde girin (ör. 19:00).' };
  if (tarih === bugun && dk > simdiDk) return { ok: false, hata: 'Bugün için henüz gelmemiş bir saat girilemez.' };
  var not = String(istek.not || '').replace(/[\r\n\t]+/g, ' ').trim().substring(0, 160);
  if (not.length < 3) return { ok: false, hata: 'Kısa bir açıklama yazın (ör. "çıkış okutmayı unuttu").' };

  var ks = tumKayitlar_().filter(function (k) { return k.ad === c.ad && k.tarih === tarih && (k.tur === TUR.GIRIS || k.tur === TUR.CIKIS); })
    .sort(function (a, b) { return a.dk - b.dk; });
  var girisK = null, cikisK = null;
  ks.forEach(function (k) { if (k.tur === TUR.GIRIS && !girisK) girisK = k; if (k.tur === TUR.CIKIS) cikisK = k; });
  if (!girisK && ks.length) girisK = ks[0];
  if (cikisK === girisK) cikisK = null;
  var ofisAd = function () { var o = ofisler_()[c.ofis]; return o ? o.ad : c.ofis; };
  var yaz = function (t, dakika) {
    satirEkle_(sayfa_(SAYFA.KAYIT), [fmt_(an, "yyyy-MM-dd'T'HH:mm:ss"), tarih, dkSaat_(dakika) + ':00', c.ad, ofisAd(), ofisAd(), t,
      KONUM.DUZELTME, '', '', 'Yönetici düzeltmesi (' + y.ad + '): ' + not, '', '']);
  };
  var ek = '';
  if (tur === TUR.CIKIS) {
    if (!girisK) return { ok: false, hata: 'Bu gün için giriş kaydı yok. Önce girişi ekleyin.' };
    if (cikisK) return { ok: false, hata: 'Bu gün için çıkış zaten var (' + dkSaat_(cikisK.dk) + ').' };
    if (dk <= girisK.dk) return { ok: false, hata: 'Çıkış saati girişten (' + dkSaat_(girisK.dk) + ') sonra olmalı.' };
    yaz(TUR.CIKIS, dk);
  } else {
    if (girisK && cikisK) return { ok: false, hata: 'Bu gün için giriş (' + dkSaat_(girisK.dk) + ') ve çıkış (' + dkSaat_(cikisK.dk) + ') zaten var.' };
    if (girisK) {
      // Tek okutma var: kişi girişi unutup akşam okuttuysa o okutma giriş sayılmıştır → o okutma çıkış olur
      if (dk >= girisK.dk) return { ok: false, hata: 'Giriş saati mevcut okutmadan (' + dkSaat_(girisK.dk) + ') önce olmalı.' };
      yaz(TUR.GIRIS, dk);
      yaz(TUR.CIKIS, girisK.dk);
      ek = ' ' + dkSaat_(girisK.dk) + ' okutması çıkış olarak sayılacak.';
    } else yaz(TUR.GIRIS, dk);
  }
  olayYaz_(c.ad, 'Kayıt düzeltildi: ' + (tur === TUR.GIRIS ? 'giriş' : 'çıkış') + ' ' + tarih + ' ' + dkSaat_(dk), '', 'Yapan: ' + y.ad + ' · ' + not, '');
  var tp = tarih.split('-'), tYazi = (+tp[2]) + ' ' + AY_ADI[+tp[1] - 1];
  return { ok: true, mesaj: c.ad + ' için ' + tYazi + ' ' + (tur === TUR.GIRIS ? 'giriş' : 'çıkış') + ' ' + dkSaat_(dk) + ' olarak eklendi.' + ek };
}
/** Yöneticinin eklediği düzeltme satırını geri alır (yalnızca düzeltme satırları silinebilir) */
function duzeltmeSil_(istek) {
  var y = izinYetkili_(istek.k);
  if (!y || y.kilit) return izinYetkiHatasi_(y);
  if (y.rol !== 'yonetici') return { ok: false, hata: 'Bu işlem yalnızca yöneticiler içindir.' };
  var ad = String(istek.ad || '').trim(), z = String(istek.z || ''), tarih = tarihNormal_(istek.tarih), dk = Number(istek.dk);
  var c = calisanlar_().filter(function (x) { return x.ad === ad; })[0];
  if (!c || !kapsamda_(y, c)) return { ok: false, hata: 'Çalışan bulunamadı.' };
  var sh = sayfa_(SAYFA.KAYIT), son = sh.getLastRow();
  if (son < 2) return { ok: false, hata: 'Kayıt bulunamadı.' };
  var v = sh.getRange(2, 1, son - 1, 11).getDisplayValues(), silinecek = [];
  for (var i = 0; i < v.length; i++) {
    if (String(v[i][0]) === z && String(v[i][3]) === ad && tarihNormal_(v[i][1]) === tarih && String(v[i][7]) === KONUM.DUZELTME) silinecek.push(i + 2);
  }
  // Aynı anda eklenen satırlar (giriş eklenince otomatik eklenen çıkış dahil) birlikte geri alınır
  if (!silinecek.length) return { ok: false, hata: 'Düzeltme kaydı bulunamadı (silinmiş olabilir). Sayfayı yenileyin.' };
  for (var j = silinecek.length - 1; j >= 0; j--) sh.deleteRow(silinecek[j]);
  olayYaz_(ad, 'Kayıt düzeltmesi geri alındı: ' + tarih + (isFinite(dk) ? ' ' + dkSaat_(dk) : ''), '', 'Yapan: ' + y.ad, '');
  return { ok: true, mesaj: 'Düzeltme geri alındı.' };
}

function yonetimVeri_(istek) {
  var y = izinYetkili_(istek.k);
  if (!y || y.kilit) return izinYetkiHatasi_(y);
  var an = simdi_(), bugun = bugunStr_(an), simdiDk = saatDk_(fmt_(an, 'HH:mm'));
  var bas = tarihNormal_(istek.bas) || haftaBasi_(bugun), bit = tarihNormal_(istek.bit) || bugun;
  if (bit > bugun) bit = bugun;
  if (bit < bas) { var x = bas; bas = bit; bit = x; }
  if (gunEkle_(bas, 92) < bit) bas = gunEkle_(bit, -92);
  if (y.rol !== 'yonetici') { bas = bugun; bit = bugun; }
  var anahtar = 'yv_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(istek.k) + '|' + bas + '|' + bit)).substring(0, 24);
  var cache = CacheService.getScriptCache();
  if (!istek.taze) { var c0 = cache.get(anahtar); if (c0) { try { return JSON.parse(c0); } catch (e) {} } }

  var ayar = ayarlar_();
  var ofisler = ofisler_(), cal = calisanlar_(), kayitlar = tumKayitlar_();
  var gorunur = {}, kisiler = [];
  cal.forEach(function (c) {
    if (c.test || !kapsamda_(y, c)) return;
    gorunur[c.ad] = true;
    kisiler.push({ ad: c.ad, aktif: c.aktif, ofisKod: c.ofisListe, ofis: c.ofisListe.map(function (k) { return ofisler[k] ? ofisler[k].ad : k; }).join(' / '),
      kayitli: !!c.token, sistem: c.sistem || '', eposta: epostaGecerli_(c.email) });
  });
  // İzin yetkilisi devam bilgisini (kim geldi, saatler) görmez: yalnızca izin ekranı için çalışan/ofis listesi
  if (y.rol !== 'yonetici') {
    var kisa = { ok: true, yetkili: y.ad, rol: y.rol, kapsam: y.ofisler, bugun: bugun, saat: fmt_(an, 'HH:mm'), bas: bugun, bit: bugun,
      ofisler: Object.keys(ofisler).filter(function (k) { return !y.ofisler || y.ofisler.indexOf(k) >= 0; }).map(function (k) { return { kod: k, ad: ofisler[k].ad }; }),
      kisiler: kisiler.map(function (p) { return { ad: p.ad, aktif: p.aktif, ofisKod: p.ofisKod, ofis: p.ofis }; }), satirlar: [], okutmalar: [] };
    try { cache.put(anahtar, JSON.stringify(kisa), 45); } catch (e) {}
    return kisa;
  }
  var satirlar = gunlukHesapla_(ayar, cal, ofisler, tatiller_(), izinler_(), kayitlar, bugun, simdiDk)
    .filter(function (r) { return gorunur[r.ad] && ((r.tarih >= bas && r.tarih <= bit) || r.tarih === bugun); })
    .map(function (r) { return { t: r.tarih, ad: r.ad, ofis: r.ofis, g: r.giris, c: r.cikis, sure: r.sure, gec: r.gec, erken: r.erken, fazla: r.fazla, durum: r.durum, uyari: r.uyari, isGunu: r.isGunu }; });
  var okutmalar = kayitlar.filter(function (k) { return k.tarih === bugun && gorunur[k.ad]; })
    .map(function (k) { return { dk: k.dk, ad: k.ad, tur: k.tur, ofis: k.ofis, konum: k.konum, mesafe: k.mesafe, ag: k.agBilgi, not: k.not }; })
    .sort(function (a, b) { return b.dk - a.dk; }).slice(0, 80);

  var sonuc = { ok: true, yetkili: y.ad, rol: y.rol, kapsam: y.ofisler, bugun: bugun, saat: fmt_(an, 'HH:mm'), simdiDk: simdiDk, bas: bas, bit: bit,
    tolerans: ayar.tolerans, haftalikHak: ayar.haftalikIzin,
    ofisler: Object.keys(ofisler).filter(function (k) { return !y.ofisler || y.ofisler.indexOf(k) >= 0; }).map(function (k) {
      var o = ofisler[k], ms = mesaiSaati_(ayar, o); return { kod: k, ad: o.ad, bas: ms.bas, bit: ms.bit, ag: o.aglar.length > 0 };
    }),
    kisiler: kisiler, satirlar: satirlar, okutmalar: okutmalar,
    duzeltmeler: kayitlar.filter(function (k) { return k.konum === KONUM.DUZELTME && gorunur[k.ad] && k.tarih >= gunEkle_(bugun, -31); })
      .map(function (k) { return { t: k.tarih, ad: k.ad, tur: k.tur, dk: k.dk, not: k.not, z: k.zaman }; }) };

  if (y.rol === 'yonetici') {
    var sh = sayfa_(SAYFA.CIHAZ), son = sh.getLastRow(), olaylar = [], sinir = fmt_(new Date(an.getTime() - 30 * 86400000), 'yyyy-MM-dd');
    if (son >= 2) {
      var ilk = Math.max(2, son - 600);
      var v = sh.getRange(ilk, 1, son - ilk + 1, 6).getDisplayValues();
      for (var i = v.length - 1; i >= 0 && olaylar.length < 250; i--) {
        if (String(v[i][0]).substring(0, 10) < sinir) break;
        if (y.ofisler && !gorunur[v[i][1]]) continue;
        var olay = String(v[i][2]);
        var tip = /REDDEDİLDİ|ENGELLENDİ|KOD DENEMESİ/.test(olay) ? 'red' : (/kayıt|tarayıcı|İZİN/i.test(olay) ? 'kayit' : 'diger');
        olaylar.push({ z: String(v[i][0]), ad: String(v[i][1]), olay: olay, uyari: String(v[i][4] || ''), bilgi: String(v[i][5] || ''), tip: tip });
      }
    }
    sonuc.olaylar = olaylar;
    // telefon bilgisi: son başarılı kayıt olayından
    var tel = {};
    olaylar.slice().reverse().forEach(function (o) { if (/İlk kayıt|yeniden kayıt|tarayıcıya geçti|Yeniden kayıt/.test(o.olay)) tel[o.ad] = o.bilgi.split(' · ').slice(0, 3).join(' · '); });
    kisiler.forEach(function (p) { if (tel[p.ad]) p.telefon = tel[p.ad]; });
  }
  try { var js = JSON.stringify(sonuc); if (js.length < 95000) cache.put(anahtar, js, 45); } catch (e) {}
  return sonuc;
}

function izinSil_(istek) {
  var y = izinYetkili_(istek.k);
  if (!y || y.kilit) return izinYetkiHatasi_(y);
  var no = String(istek.no || '').trim(), bugun = bugunStr_();
  if (!/^IZ\d{12,}$/.test(no)) return { ok: false, hata: 'Kayıt bulunamadı.' };
  var z = izinSatirlari_().filter(function (x) { return x.no === no; })[0];
  if (!z) return { ok: false, hata: 'Kayıt bulunamadı (silinmiş olabilir). Sayfayı yenileyin.' };
  var zc = calisanlar_().filter(function (x) { return metinNormal_(x.ad) === metinNormal_(z.ad); })[0];
  if (zc && !kapsamda_(y, zc)) return { ok: false, hata: 'Bu kaydı silme yetkiniz yok.' };
  if (z.bas < gunEkle_(bugun, -1)) return { ok: false, hata: 'Geçmişteki izinler silinemez. Yöneticinize başvurun.' };
  sayfa_(SAYFA.IZIN).deleteRow(z.satir);
  olayYaz_(z.ad, 'İzin kaydı silindi (' + z.tur + ' ' + z.bas + (z.bit !== z.bas ? '–' + z.bit : '') + ')', '', 'Silen: ' + y.ad, '');
  return { ok: true, mesaj: 'İzin kaydı silindi.' };
}

/* =========================================================
 *  Web uygulaması (çalışan sayfası buraya istek gönderir)
 * ========================================================= */

function doGet(e) {
  ayarBellekSifirla_();
  if (e && e.parameter && e.parameter.onay) return onayIsle_(e.parameter);
  if (e && e.parameter && e.parameter.konumOnay) return konumOnayIsle_(e.parameter);
  if (e && e.parameter && e.parameter.telOnay) return telOnayIsle_(e.parameter);
  return json_({ ok: true, servis: 'mesai-takip', surum: SURUM, zaman: fmt_(simdi_(), 'yyyy-MM-dd HH:mm:ss') });
}

function doPost(e) {
  ayarBellekSifirla_();
  var istek;
  try {
    istek = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, hata: 'Geçersiz istek.' });
  }
  try {
    var islem = String(istek.islem || '');
    istek._agD = agCoz_(istek);
    delete istek._ag;
    if (islem === 'panelRapor') return json_(panelRapor_(istek));
    if (islem === 'panelYaz') return json_(yonetimEkle_(kilitle_(function () { return panelYaz_(istek); })));
    if (islem === 'panelYonetim') return json_(panelYonetim_(istek));
    if (islem === 'durum') return json_(durum_(istek));
    if ((islem === 'kayit' || islem === 'okut') && istek.istemci !== 'tel') {
      return json_({ ok: false, kod: 'ISTEMCI', hata: 'Mesai giriş/çıkışı yalnızca telefondan yapılabilir. Telefonunuzdan QR kodu okutun (açık kalmış eski bir sayfadaysanız sayfayı yenileyin).' });
    }
    // K2 (1.20): kayıt ve okutma yalnızca ağ doğrulama aracısından (ag.sheltonapp.com) gelirse kabul edilir.
    // Sunucu adresine doğrudan gönderilen (sahte konumlu) istekler böylece reddedilir.
    if ((islem === 'kayit' || islem === 'okut') && !istek._agD.ok) {
      return json_({ ok: false, kod: 'AG_YOK', hata: 'Bağlantı doğrulanamadı. Sayfayı yenileyip tekrar deneyin; sorun sürerse Wi-Fi ya da mobil veriyi değiştirip deneyin.' });
    }
    if (islem === 'kayit') return json_(kilitle_(function () { return cihazKaydet_(istek); }));
    if (islem === 'okut') return json_(kilitle_(function () { return okut_(istek); }));
    if (islem === 'ofisKonum') return json_(kilitle_(function () { return ofisKonumKaydet_(istek); }));
    if (islem === 'ofisBilgi') return json_(ofisBilgi_(istek));
    if (islem === 'izinPanel') return json_(izinPanel_(istek));
    if (islem === 'yonetimVeri') return json_(yonetimVeri_(istek));
    if (islem === 'yonetimGiris') return json_(yonetimGiris_(istek));
    if (islem === 'kayitDuzelt') return json_(kilitle_(function () { return kayitDuzelt_(istek); }));
    if (islem === 'duzeltmeSil') return json_(kilitle_(function () { return duzeltmeSil_(istek); }));
    if (islem === 'izinEkle') return json_(izinListesiEkle_(kilitle_(function () { return izinEkle_(istek); }), istek));
    if (islem === 'izinSil') return json_(izinListesiEkle_(kilitle_(function () { return izinSil_(istek); }), istek));
    return json_({ ok: false, hata: 'Bilinmeyen işlem.' });
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    return json_({ ok: false, hata: 'Sunucuda bir sorun oluştu. Lütfen tekrar deneyin.' });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function kilitle_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return { ok: false, hata: 'Sistem şu an yoğun, lütfen birkaç saniye sonra tekrar deneyin.' };
  try { return fn(); } finally { lock.releaseLock(); }
}

function ofisBilgi_(istek) {
  var o = ofisler_()[metinNormal_(istek.ofis)];
  if (!o) return { ok: false, kod: 'OFIS', hata: 'Bu QR kod tanınmadı. Lütfen ofisteki güncel QR kodu okutun.' };
  return { ok: true, ofisAdi: o.ad };
}

function tokenBul_(token, liste) {
  token = String(token || '').trim();
  if (token.length < 20) return null;
  for (var i = 0; i < liste.length; i++) if (liste[i].tokenlar.indexOf(token) >= 0) return liste[i];
  return null;
}

/** Bir çalışanın bugünkü kayıtları (en yeni sonda) */
/** Tarayıcıdan bağımsız cihaz izi (Safari/Chrome aynı telefonda aynı çıkar). Yalnızca özet (hash) saklanır. */
function izTemiz_(v) {
  var s = String(v || '').toLowerCase();
  return /^[0-9a-f]{16,64}$/.test(s) ? s.substring(0, 32) : '';
}
function izAciklama_(v) {
  return String(v || '').replace(/[^\w\s.,:·x@\-\/()]/g, '').substring(0, 80);
}

// ---- Gözlem modu (deneme): telefonu daha iyi tanımak için ek bilgiler toplanır, karar vermede KULLANILMAZ.
//      "m:" model bilgileri (işlemci kuşağı, çentik, hız), "k:" telefon geneli ayarlar (yazı boyutu, görünüm).
var IZ_GOZLEM = 'İz Gözlem';
function iz2Temiz_(v) { return String(v || '').replace(/[^A-Za-z0-9=,:|._\-]/g, '').substring(0, 400); }
function iz2Parca_(s, bolum) {
  var p = {};
  String(s || '').split('|').forEach(function (b) {
    var i = b.indexOf(':');
    if (i < 0 || b.substring(0, i) !== bolum) return;
    b.substring(i + 1).split(',').forEach(function (kv) { var j = kv.indexOf('='); if (j > 0) p[kv.substring(0, j)] = kv.substring(j + 1); });
  });
  return p;
}
/** İki gözlem izi arasındaki farklar (boş liste = aynı görünüyor) */
function iz2Fark_(a, b) {
  var ma = iz2Parca_(a, 'm'), mb = iz2Parca_(b, 'm'), ka = iz2Parca_(a, 'k'), kb = iz2Parca_(b, 'k'), f = [];
  ['av1', 'hevc', 'sa', 'hdr', 'p3', 'depo'].forEach(function (k) { if (ma[k] !== undefined && mb[k] !== undefined && ma[k] !== mb[k]) f.push(k); });
  var ha = Number(ma.hiz), hb = Number(mb.hiz);
  if (ha > 0 && hb > 0 && Math.max(ha, hb) / Math.min(ha, hb) >= 2) f.push('hiz');
  ['yazi', 'koyu', 'hareket', 'kontrast', 'saydam', 'ters', 'saat', 'dil', 'diller', 'bolge', 'sayi', 'tarih', 'hafta'].forEach(function (k) { if (ka[k] !== undefined && kb[k] !== undefined && ka[k] !== kb[k]) f.push(k); });
  return f;
}
function izGozlemSayfa_() {
  var ss = ss_(), sh = ss.getSheetByName(IZ_GOZLEM);
  if (!sh) {
    sh = ss.insertSheet(IZ_GOZLEM);
    sh.getRange(1, 1, 1, 7).setValues([['Zaman', 'Çalışan', 'Olay', 'Tarayıcı', 'Cihaz kimliği', 'Gözlem izi', 'Yeni kural değerlendirmesi (deneme)']]);
    try { sh.setFrozenRows(1); } catch (e) {}
  }
  return sh;
}
/** Kişinin son gözlem izi; haricCihaz verilirse o tarayıcı dışındaki son kayıt */
function sonIz2_(ad, haricCihaz) {
  try {
    var sh = ss_().getSheetByName(IZ_GOZLEM);
    if (!sh || sh.getLastRow() < 2) return null;
    var v = sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues();
    for (var i = v.length - 1; i >= 0; i--) {
      if (String(v[i][1]) !== ad || !v[i][5] || String(v[i][5]) === '(yok)') continue;
      if (haricCihaz && String(v[i][4]) === haricCihaz) continue;
      return { iz2: String(v[i][5]), cihaz: String(v[i][4]), tarayici: String(v[i][3]) };
    }
  } catch (e) {}
  return null;
}
function izGozlemYaz_(ad, olay, cihaz, iz2, tarayici, karar) {
  try {
    satirEkle_(izGozlemSayfa_(), [fmt_(simdi_(), 'yyyy-MM-dd HH:mm:ss'), ad, olay, izAciklama_(tarayici), String(cihaz || ''), iz2 || '(yok)', karar || '']);
  } catch (e) {}
}
/** Karar için kullanılan alanlar: donanım (iki tarayıcıda aynı, değiştirilemez) + kalıcı telefon ayarları.
 *  Kullanılmayanlar: koyu mod (gün içinde otomatik değişebilir), HDR (düşük güç modundan etkilenebilir),
 *  hız (aynı telefonda 1,6 kat oynadı), çentik (tarayıcıda 0 dönüyor). Bunlar yalnızca kayda geçer. */
var IZ2_KARAR_M = ['av1', 'hevc', 'p3', 'depo'];
var IZ2_KARAR_K = ['yazi', 'hareket', 'kontrast', 'saydam', 'ters', 'saat', 'dil', 'diller', 'bolge', 'sayi', 'tarih', 'hafta'];
/** İki telefonu ayıran farklar. Bilgi eksikse null (karşılaştırılamaz) */
function iz2Ayirt_(a, b) {
  var ma = iz2Parca_(a, 'm'), mb = iz2Parca_(b, 'm'), ka = iz2Parca_(a, 'k'), kb = iz2Parca_(b, 'k');
  if (ma.av1 === undefined || mb.av1 === undefined) return null;
  var f = [];
  IZ2_KARAR_M.forEach(function (k) { if (ma[k] !== undefined && mb[k] !== undefined && ma[k] !== mb[k]) f.push(k); });
  IZ2_KARAR_K.forEach(function (k) { if (ka[k] !== undefined && kb[k] !== undefined && ka[k] !== kb[k]) f.push(k); });
  return f;
}
/** Telefon imzası: model izi + karar alanları. Aynı telefondaki tüm tarayıcılarda aynı çıkar */
function telImza_(izs, iz2) {
  var m = iz2Parca_(iz2, 'm'), k = iz2Parca_(iz2, 'k');
  if (m.av1 === undefined) return izs;
  return izs + '|' + IZ2_KARAR_M.map(function (x) { return m[x]; }).join(',') + '|' + IZ2_KARAR_K.map(function (x) { return k[x]; }).join(',');
}
var IZ2_ADLAR = { av1: 'işlemci kuşağı', hevc: 'video desteği', p3: 'ekran renk alanı', yazi: 'yazı boyutu', hareket: 'hareketi azalt', kontrast: 'kontrast', saydam: 'saydamlık', ters: 'renkleri tersine çevir', saat: '12/24 saat',
  dil: 'telefon dili', diller: 'dil listesi', bolge: 'bölge', sayi: 'sayı biçimi', tarih: 'tarih biçimi', hafta: 'haftanın ilk günü', depo: 'depolama kapasitesi' };
function iz2FarkYazi_(f) { return f.map(function (k) { return IZ2_ADLAR[k] || k; }).join(', '); }

/* ---- Yöneticiye tek tıkla onay bağlantısı (aynı model telefon) ---- */
function onaySirri_() {
  var pr = PropertiesService.getScriptProperties(), s = pr.getProperty('onay_sirri');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); pr.setProperty('onay_sirri', s); }
  return s;
}
function onayImza_(ad, son) {
  var b = Utilities.computeHmacSha256Signature(ad + '|' + son, onaySirri_());
  return b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('').substring(0, 32);
}
function onayLinki_(ad) {
  var son = fmt_(new Date(simdi_().getTime() + 3 * 86400000), 'yyyyMMddHHmm'), url = '';
  try { url = ScriptApp.getService().getUrl(); } catch (e) { url = ''; }
  if (!url) return '';
  return url + '?onay=' + encodeURIComponent(ad) + '&s=' + son + '&h=' + onayImza_(ad, son);
}
function onaySayfa_(baslik, metin, buton) {
  var esc = function (x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var h = '<div style="font-family:-apple-system,Arial,sans-serif;max-width:420px;margin:40px auto;padding:0 20px;color:#16241f">' +
    '<h2 style="color:#003d31;font-weight:500">' + esc(baslik) + '</h2><p style="line-height:1.55">' + esc(metin) + '</p>' +
    (buton ? '<p><a target="_top" href="' + esc(buton.url) + '" style="display:inline-block;background:#005746;color:#fff;padding:14px 22px;border-radius:4px;text-decoration:none;font-weight:600">' + esc(buton.yazi) + '</a></p>' : '') +
    '<p style="color:#4a5a54;font-size:13px">Shelton · Mesai Takip</p></div>';
  return HtmlService.createHtmlOutput(h).setTitle('Mesai Takip — onay').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
/** Bağlantı iki adımlı: önce onay ekranı, "Onayla" düğmesiyle kesinleşir (e-posta tarayıcılarının bağlantıyı kendiliğinden açması onay vermez) */
function onayIsle_(p) {
  var ad = String(p.onay || ''), son = String(p.s || ''), h = String(p.h || '');
  if (!/^\d{12}$/.test(son) || h !== onayImza_(ad, son)) return onaySayfa_('Bağlantı geçersiz', 'Bu onay bağlantısı geçerli değil.');
  if (fmt_(simdi_(), 'yyyyMMddHHmm') > son) return onaySayfa_('Bağlantının süresi doldu', 'Onay bağlantıları 3 gün geçerlidir. Gerekirse tabloda kişinin "Cihaz izi" hücresine İZİN yazın.');
  var liste = calisanlar_(), c = null;
  for (var i = 0; i < liste.length; i++) if (liste[i].ad === ad) { c = liste[i]; break; }
  if (!c) return onaySayfa_('Çalışan bulunamadı', ad + ' adlı çalışan artık listede yok.');
  if (String(p.kesin || '') !== '1') {
    var url = ''; try { url = ScriptApp.getService().getUrl(); } catch (e) {}
    return onaySayfa_('Aynı model telefon onayı', ad + ' kendi telefonuyla kaydolmaya çalıştı ancak telefonu başka bir çalışanınkiyle aynı görünüyor. İki ayrı telefon olduğundan eminseniz onaylayın; ' + ad + ' kodunu tekrar girdiğinde kaydolur.',
      { url: url + '?onay=' + encodeURIComponent(ad) + '&s=' + son + '&h=' + h + '&kesin=1', yazi: ad + ' için onayla' });
  }
  return kilitle_(function () {
    sayfa_(SAYFA.CAL).getRange(c.satir, 9).setNumberFormat('@').setValue('İZİN');
    olayYaz_(c.ad, 'Yönetici e-postadaki bağlantıyla onay verdi (aynı model telefon)', '', '', '');
    return onaySayfa_('Onaylandı', ad + ' kişisel kodunu tekrar girdiğinde telefonu kaydedilecek. Bu iki kişi bir daha aynı telefon sanılmaz.');
  });
}

/** Engellenen/şüpheli kayıtta: yeni kural bu kişiyi diğerinden ayırabilir miydi? */
function iz2Karar_(iz2, digerleri) {
  return digerleri.map(function (d) {
    var o = sonIz2_(d.ad);
    var f = (iz2 && o) ? iz2Ayirt_(iz2, o.iz2) : null;
    if (!f) return d.ad + ': karşılaştırılamadı (bilgi yok — aynı model olduğu için engellendi)';
    return d.ad + ': ' + (f.length ? 'farklı telefon (fark: ' + iz2FarkYazi_(f) + ')' : 'model, donanım ve ayarlar birebir aynı');
  }).join('; ');
}

/** Aynı cihaz izinden son AYNI_CIHAZ_DK dakikada okutan başka çalışanlar */
function ayniCihazKontrol_(iz, ad, an) {
  if (!iz) return [];
  var cache = CacheService.getScriptCache(), anahtar = 'iz_' + iz, liste = [];
  try { liste = JSON.parse(cache.get(anahtar) || '[]'); } catch (e) { liste = []; }
  var sinir = an.getTime() - AYNI_CIHAZ_DK * 60000;
  liste = liste.filter(function (x) { return x && x.t >= sinir; });
  var digerleri = [];
  liste.forEach(function (x) { if (x.ad !== ad && digerleri.indexOf(x.ad) < 0) digerleri.push(x.ad); });
  liste = liste.filter(function (x) { return x.ad !== ad; }).concat([{ ad: ad, t: an.getTime() }]).slice(-20);
  cache.put(anahtar, JSON.stringify(liste), 21600);
  return digerleri;
}

/** İstek ağ doğrulama aracısından mı geldi? Geldiyse ağ özeti (IP'nin kendisi saklanmaz) */
function agCoz_(istek) {
  var a = istek && istek._ag;
  if (AG_SIRRI && a && typeof a === 'object' && a.s === AG_SIRRI && /^[0-9a-f]{8,32}$/.test(String(a.tag || ''))) {
    return { ok: true, tag: String(a.tag), op: izAciklama_(a.op).substring(0, 40) };
  }
  return { ok: false, tag: '', op: '' };
}
/** Ofisin bilinen ağlarına ekler */
function agEkle_(o, tag) {
  if (o.aglar.indexOf(tag) >= 0) return;
  o.aglar.push(tag);
  if (o.aglar.length > 800) o.aglar = o.aglar.slice(-800);
  sayfa_(SAYFA.OFIS).getRange(o.satir, 8).setNumberFormat('@').setValue(o.aglar.join(', '));
}
/** Aynı gün aynı ağdan, ofis konumundayken okutan 2 farklı çalışan olursa o ağ "ofis ağı" olarak öğrenilir */
function agOgren_(o, tag, ad, bugun) {
  var cache = CacheService.getScriptCache(), anahtar = 'agn_' + bugun + '_' + o.kod + '_' + tag, adlar = [];
  try { adlar = JSON.parse(cache.get(anahtar) || '[]'); } catch (e) { adlar = []; }
  if (adlar.indexOf(ad) < 0) adlar.push(ad);
  cache.put(anahtar, JSON.stringify(adlar.slice(-10)), 21600);
  if (adlar.length >= 2) { agEkle_(o, tag); return true; }
  return false;
}

/** Sayfanın yaptığı ortam kontrolü (gizli sekme, taklit, tarayıcı) geçti mi? */
function ortamGecerli_(o) {
  return !!(o && typeof o === 'object' && Number(o.v) >= 1 && o.ok === true);
}
function ortamYazi_(o) {
  if (!o || typeof o !== 'object') return '';
  return izAciklama_([o.tarayici, o.gpu].filter(Boolean).join(' · '));
}
/** Reddedilen / şüpheli olayları Cihaz Kayıtları sayfasına yazar */
function olayYaz_(ad, olay, cihaz, uyari, bilgi) {
  try { satirEkle_(sayfa_(SAYFA.CIHAZ), [fmt_(simdi_(), 'yyyy-MM-dd HH:mm:ss'), ad, olay, cihaz || '', uyari || '', bilgi || '']); } catch (e) {}
}
/** Aynı olay için günde en fazla bir e-posta */
function gundeBirEposta_(anahtar, baslik, satirlar) {
  var pr = PropertiesService.getScriptProperties(), k = 'ep_' + bugunStr_() + '_' + anahtar;
  if (pr.getProperty(k)) return;
  pr.setProperty(k, '1');
  cihazUyariEposta_(baslik, satirlar);
}

function cihazUyariEposta_(baslik, satirlar) {
  try {
    var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    epostaGonder_('Mesai Takip — ' + baslik, '<div style="font-family:Arial;font-size:14px"><p><b>' + esc(baslik) + '</b></p><ul>' +
      satirlar.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<p style="color:#666">Not: Cihaz izi telefonun modeli, ekranı ve sistem sürümünden çıkarılır. Aynı model ve aynı sürümdeki iki farklı telefon da eşleşebilir; kesin hüküm vermeden önce kontrol edin.</p></div>');
  } catch (e) { console.log('Uyarı e-postası gönderilemedi: ' + e); }
}

function bugunKayitlari_(ad, bugun) {
  var sh = sayfa_(SAYFA.KAYIT);
  var son = sh.getLastRow();
  var sonuc = [];
  if (son < 2) return sonuc;
  var adet = Math.min(son - 1, 2000);
  // Görünen değerler: Sheets tarih/saati kendi biçimine çevirmiş olsa bile doğru okunur
  var v = sh.getRange(son - adet + 1, 1, adet, 8).getDisplayValues();
  for (var i = v.length - 1; i >= 0; i--) {
    var t = tarihNormal_(v[i][1]);
    if (t === bugun && String(v[i][3]) === ad) {
      sonuc.unshift({ zaman: String(v[i][0]), saat: String(v[i][2]), tur: String(v[i][6]) });
    }
  }
  // Kayıtlar sayfası elle sıralanmış olsa bile doğru sıra: saate göre
  sonuc.sort(function (a, b) { return a.saat < b.saat ? -1 : (a.saat > b.saat ? 1 : 0); });
  return sonuc;
}

function bugunOzet_(kayitlar) {
  var giris = '', cikis = '';
  for (var i = 0; i < kayitlar.length; i++) {
    if (kayitlar[i].tur === TUR.GIRIS && !giris) giris = kayitlar[i].saat.substring(0, 5);
    if (kayitlar[i].tur === TUR.CIKIS) cikis = kayitlar[i].saat.substring(0, 5);
  }
  return { giris: giris, cikis: cikis, sonraki: giris ? TUR.CIKIS : TUR.GIRIS };
}

function durum_(istek) {
  var c = tokenBul_(istek.token, calisanlar_());
  if (!c || !c.aktif) return { ok: false, kod: 'TOKEN', hata: 'Bu telefon kayıtlı değil. Kişisel kodunuzla yeniden kaydolun.' };
  var ofisler = ofisler_();
  var o = ofisler[metinNormal_(istek.ofis)];
  var oz = bugunOzet_(bugunKayitlari_(c.ad, bugunStr_()));
  return {
    ok: true, ad: c.ad, ofisAdi: o ? o.ad : '', ofisGecerli: !!o,
    giris: oz.giris, cikis: oz.cikis, sonraki: oz.sonraki,
    sunucuSaati: fmt_(simdi_(), 'HH:mm')
  };
}

function cihazKaydet_(istek) {
  var cache = CacheService.getScriptCache();
  var cihaz = String(istek.cihaz || '').replace(/[^\w\-]/g, '').substring(0, 64);
  // Hatalı kod sınırı: telefon başına 5, sistem genelinde 60 (15 dakikada)
  var hataSay = Number(cache.get('kayit_hata') || 0);
  var tAnahtar = 'kh_' + (cihaz || izTemiz_(istek.iz) || 'x').substring(0, 40);
  var tHata = Number(cache.get(tAnahtar) || 0);
  // K3 (1.20): cihaz kimliğini sayfa kendisi gönderdiği için değiştirilebilir; asıl sınır bağlantı (ağ) başına:
  // 15 dakikada 5, günde 15 hatalı kod.
  var agTag = (istek._agD && istek._agD.ok) ? istek._agD.tag : 'yok';
  var aAnahtar = 'kha_' + agTag, aGun = 'khg_' + bugunStr_() + '_' + agTag;
  var aHata = Number(cache.get(aAnahtar) || 0), aHataGun = Number(cache.get(aGun) || 0);
  if (aHata >= 5 || aHataGun >= 15) return { ok: false, hata: 'Bu bağlantıdan çok fazla hatalı kod girildi. Lütfen daha sonra tekrar deneyin.' };
  if (hataSay >= 60) {
    gundeBirEposta_('kod_kilit', 'Çok sayıda hatalı kod denemesi', ['Son 15 dakikada 60 kez yanlış kişisel kod girildi; kayıt 15 dakika kilitlendi. Biri kod tahmin etmeye çalışıyor olabilir.']);
    return { ok: false, hata: 'Çok fazla hatalı deneme yapıldı. Lütfen 15 dakika sonra tekrar deneyin.' };
  }
  if (tHata >= 5) return { ok: false, hata: 'Bu telefondan çok fazla hatalı kod girildi. Lütfen 15 dakika sonra tekrar deneyin.' };

  var kod = String(istek.kod || '').replace(/\D/g, '');
  if (kod.length !== 6) return { ok: false, hata: 'Kişisel kod 6 haneli olmalı.' };

  var liste = calisanlar_();
  var c = null;
  for (var i = 0; i < liste.length; i++) if (liste[i].kod === kod && liste[i].aktif) { c = liste[i]; break; }
  if (!c) {
    cache.put('kayit_hata', String(hataSay + 1), 900);
    cache.put(tAnahtar, String(tHata + 1), 900);
    cache.put(aAnahtar, String(aHata + 1), 900);
    cache.put(aGun, String(aHataGun + 1), 86400);
    if (aHataGun + 1 === 15) olayYaz_('(bilinmiyor)', 'KOD DENEMESİ: aynı bağlantıdan bugün 15 kez yanlış kod girildi', cihaz, 'Ağ: ' + ((istek._agD && istek._agD.op) || agTag), izAciklama_(istek.izBilgi));
    if (tHata + 1 >= 5) olayYaz_('(bilinmiyor)', 'KOD DENEMESİ: bir telefondan 5 kez yanlış kod girildi', cihaz, '', izAciklama_(istek.izBilgi));
    return { ok: false, hata: 'Kod hatalı. Lütfen kodunuzu kontrol edin.' };
  }

  var iz = izTemiz_(istek.iz), izs = izTemiz_(istek.izs), izBilgi = izAciklama_([istek.izBilgi, ortamYazi_(istek.ortam)].filter(Boolean).join(' · '));
  if (iz && izs && !ortamGecerli_(istek.ortam)) {
    olayYaz_(c.ad, 'KAYIT REDDEDİLDİ (uygun olmayan tarayıcı/ortam)', cihaz, String((istek.ortam && istek.ortam.kod) || 'ortam yok'), izBilgi);
    return { ok: false, kod: 'ORTAM', hata: 'Bu tarayıcıdan kayıt yapılamaz. Telefonunuzda Safari veya Chrome’u normal (gizli olmayan) sekmede kullanın.' };
  }
  if (!iz || !izs) return { ok: false, kod: 'SURUM', hata: 'Sayfa güncel değil. Lütfen sayfayı yenileyin (ya da QR kodu yeniden okutun) ve tekrar deneyin. Sorun sürerse Safari veya Chrome kullanın.' };
  // Çalışana özel sistem kuralı (ör. yalnızca iPhone): bilinmeyen sistem de reddedilir
  var gpuK = String((istek.ortam && istek.ortam.gpu) || '');
  var sistemUymaz = c.sistem && (sistemAilesi_(istek.izBilgi) !== c.sistem ||
    // iPhone'da tarayıcının ekran kartı her zaman "Apple GPU" görünür; başka telefon iPhone gibi görünmeye çalışırsa yakalanır
    (c.sistem === 'ios' && !/Apple/i.test(gpuK)) ||
    (c.sistem === 'android' && /Apple/i.test(gpuK)));
  if (sistemUymaz) {
    var gerekli = c.sistem === 'ios' ? 'iPhone' : 'Android telefon';
    olayYaz_(c.ad, 'KAYIT REDDEDİLDİ (izin verilmeyen telefon sistemi)', cihaz, 'Yalnızca ' + gerekli + ' kabul ediliyor', izBilgi);
    gundeBirEposta_('sistem_' + metinNormal_(c.ad), c.ad + ': izin verilmeyen telefonla kayıt denemesi',
      [c.ad + ' yalnızca ' + gerekli + ' ile kayıt olabilir; farklı bir telefonla denedi ve reddedildi.', 'Telefon: ' + (izBilgi || 'bilinmiyor')]);
    return { ok: false, hata: 'Bu hesap yalnızca ' + gerekli + ' ile kullanılabilir. Lütfen kendi ' + (c.sistem === 'ios' ? 'iPhone’unuzdan' : 'Android telefonunuzdan') + ' kaydolun.' };
  }
  var izinli = /^[İI]Z[İI]N/i.test(String(c.iz || '').trim());
  // benzer: engel sebebi olan çalışanlar · modelEs: yalnızca cihaz izi aynı olanlar · onayliEs: daha önce "aynı model" onayı verilenler
  var uyarilar = [], benzer = [], modelEs = [], onayliEs = [], ayriTel = [];
  var iz2K = iz2Temiz_(istek.iz2), tarK = String(istek.tar || '');
  for (var j = 0; j < liste.length; j++) {
    var d = liste[j];
    if (d.ad === c.ad || !d.aktif || !d.token) continue;
    if (cihaz && d.cihazlar.indexOf(cihaz) >= 0) {
      uyarilar.push('Bu telefon ' + d.ad + ' adına da kayıtlı (aynı tarayıcı — kesin)');
      if (benzer.indexOf(d.ad) < 0) benzer.push(d.ad);
    } else if (izs && /^[0-9a-f]{16,}$/.test(d.izs) && d.izs === izs) {
      // Aynı model (iOS sürümü hariç: Safari ve Chrome farklı sürüm bildiriyor). Donanım ve telefon ayarlarına bak.
      var dIz2 = sonIz2_(d.ad), fark = (iz2K && dIz2) ? iz2Ayirt_(iz2K, dIz2.iz2) : null;
      if (fark && fark.length) { ayriTel.push(d.ad + ' (fark: ' + iz2FarkYazi_(fark) + ')'); continue; }
      if (onayliCift_(c, d)) { onayliEs.push(d.ad); continue; }
      uyarilar.push('Aynı telefon şüphesi: ' + d.ad + (fark ? ' ile model, donanım ve telefon ayarları birebir aynı (başka tarayıcıdan kayıt olabilir)' : ' ile aynı model telefon (ayrıntılı karşılaştırma bilgisi yok)'));
      if (benzer.indexOf(d.ad) < 0) benzer.push(d.ad);
      modelEs.push(d);
    }
  }
  var zamanE = fmt_(simdi_(), 'yyyy-MM-dd HH:mm:ss');
  var iz2Deger = modelEs.length ? iz2Karar_(iz2K, modelEs) : (ayriTel.length ? 'Aynı model ama farklı telefon: ' + ayriTel.join('; ') : '');
  if (benzer.length && !izinli && ayarlar_().ayniCihazEngelle) {
    izGozlemYaz_(c.ad, 'Kayıt engellendi', cihaz, iz2K, tarK, iz2Deger);
    satirEkle_(sayfa_(SAYFA.CIHAZ), [zamanE, c.ad, 'KAYIT ENGELLENDİ (telefon başka çalışana kayıtlı)', cihaz, uyarilar.join('; '), izBilgi]);
    cihazUyariEposta_('Kayıt engellendi: ' + c.ad, [
      zamanE + ' — ' + c.ad + ' kişisel koduyla bir telefona kaydolmaya çalıştı, ancak bu telefon ' + benzer.join(', ') + ' adına kayıtlı görünüyor. Kayıt yapılmadı.',
      'Cihaz: ' + (izBilgi || 'bilinmiyor'),
      'Bu gerçekten ' + c.ad + ' kişisinin kendi telefonuysa (aynı model telefon olabilir), şu bağlantıyla onaylayın (3 gün geçerli): ' + (onayLinki_(c.ad) || '(bağlantı oluşturulamadı)'),
      'Ya da Çalışanlar sayfasında ' + c.ad + ' satırındaki "Cihaz izi" hücresine İZİN yazın. Onay bir kez verilir; sistem bu iki kişinin aynı model telefon kullandığını hatırlar.'
    ].concat(uyarilar));
    return { ok: false, kod: 'AYNI_CIHAZ', hata: 'Bu telefon başka bir çalışan adına kayıtlı. Her çalışan mesai kaydını kendi telefonundan yapmalıdır. Bir yanlışlık olduğunu düşünüyorsanız yöneticinize başvurun.' };
  }

  // Kişi başına tek kayıt (tek telefon, tek tarayıcı): yeni kayıt önceki tarayıcı/telefon kaydını iptal eder
  var token = Utilities.getUuid() + '-' + Utilities.getUuid();
  var ayniTel = c.tokenlar.length > 0 && /^[0-9a-f]{16,}$/.test(c.izs) && c.izs === izs;
  // K3 (1.20): kodu bilen biri, zaten kayıtlı bir çalışanın kaydını kendi telefonuna alamasın.
  // Yeniden kayıt yalnızca (a) aynı telefon ve telefon ayarları son görülenle birebir aynıysa, ya da (b) yönetici e-postadaki
  // bağlantıyla telefon değişikliğini onayladıysa (24 saat geçerli, bir kez) yapılır.
  if (c.token) {
    var sonIz = sonIz2_(c.ad), fk = (iz2K && sonIz) ? iz2Ayirt_(iz2K, sonIz.iz2) : null;
    var kendiTel = ayniTel && !onayliEs.length && fk !== null && fk.length === 0;
    if (!kendiTel && !izinli && !telOnayVar_(c.ad)) {
      olayYaz_(c.ad, 'YENİDEN KAYIT BEKLETİLDİ (yönetici onayı gerekiyor)', cihaz, ayniTel ? 'Aynı model telefon, ayarlar farklı ya da karşılaştırılamadı' : 'Farklı telefon', izBilgi);
      gundeBirEposta_('telOnay_' + metinNormal_(c.ad), 'Telefon değişikliği onayınızı bekliyor: ' + c.ad, [
        zamanE + ' — ' + c.ad + ' kişisel koduyla ' + (ayniTel ? 'aynı model ama ayarları farklı bir telefona/tarayıcıya' : 'farklı bir telefona') + ' kaydolmak istedi. Mevcut kaydı değiştirilmedi.',
        'Cihaz: ' + (izBilgi || 'bilinmiyor'),
        'Bu gerçekten ' + c.ad + ' ise (telefonunu değiştirdi ya da tarayıcı verisi silindi) şu bağlantıyla onaylayın (3 gün geçerli; onaydan sonra 24 saat içinde kodunu tekrar girmesi gerekir): ' + (telOnayLinki_(c.ad) || '(bağlantı oluşturulamadı)'),
        'Bunu ' + c.ad + ' yapmadıysa onaylamayın: kişisel kodu başkasının elinde olabilir; Çalışanlar sayfasından yeni kod verin.'
      ]);
      calisanaBildir_(c, 'Mesai kaydınız için yeni telefon isteği', 'Kişisel kodunuzla yeni bir telefona ya da tarayıcıya kayıt yapılmak istendi. Mevcut kaydınız değişmedi; yöneticiniz onaylarsa yeni telefon kaydedilecek. Bunu siz yapmadıysanız hemen yöneticinize bildirin.');
      return { ok: false, kod: 'TEL_ONAY', hata: 'Kodunuz daha önce başka bir telefonda ya da tarayıcıda kaydedilmiş. Telefon değişikliği yönetici onayıyla yapılır; onay isteği yöneticinize gönderildi. Onaylandıktan sonra kodunuzu tekrar girin.' };
    }
  }
  var telOnayKullanildi = c.token && telOnayVar_(c.ad);
  var tokenlar = [token], cihazlar = [cihaz];
  var ayniTarayici = !!cihaz && c.cihazlar.indexOf(cihaz) >= 0;
  var olay = !c.token ? 'İlk kayıt'
    : (ayniTel ? (ayniTarayici ? 'Aynı telefonda yeniden kayıt' : 'Aynı telefonda başka tarayıcıya geçti (önceki tarayıcı iptal)') : 'Yeniden kayıt (telefon değişti)');
  if (izinli && benzer.length) olay += ' — yönetici İZİN verdi';

  var zaman = fmt_(simdi_(), 'yyyy-MM-dd HH:mm:ss');
  var shCal = sayfa_(SAYFA.CAL);
  shCal.getRange(c.satir, 5, 1, 3).setNumberFormat('@').setValues([[tokenlar.join(','), cihazlar.join(','), zaman]]);
  shCal.getRange(c.satir, 9, 1, 2).setNumberFormat('@').setValues([[iz, izs]]);
  if (izinli && modelEs.length) {
    // Onay kalıcıdır: bu çiftler bir daha engellenmez ve birlikte okutunca "aynı cihaz" alarmı üretmez
    var benim = virgulListe_(shCal.getRange(c.satir, 11).getDisplayValue());
    modelEs.forEach(function (m) {
      if (benim.map(metinNormal_).indexOf(metinNormal_(m.ad)) < 0) benim.push(m.ad);
      var onun = virgulListe_(shCal.getRange(m.satir, 11).getDisplayValue());
      if (onun.map(metinNormal_).indexOf(metinNormal_(c.ad)) < 0) { onun.push(c.ad); shCal.getRange(m.satir, 11).setNumberFormat('@').setValue(onun.join(', ')); }
    });
    shCal.getRange(c.satir, 11).setNumberFormat('@').setValue(benim.join(', '));
  }
  satirEkle_(sayfa_(SAYFA.CIHAZ), [zaman, c.ad, olay, cihaz, uyarilar.concat(ayriTel.length ? ['Aynı model ama farklı telefon: ' + ayriTel.join('; ')] : []).join('; '), izBilgi]);
  izGozlemYaz_(c.ad, olay, cihaz, iz2K, tarK, iz2Deger);
  cache.remove(tAnahtar);
  if (telOnayKullanildi) { telOnaySil_(c.ad); olayYaz_(c.ad, 'Yönetici onayıyla telefon değişti', cihaz, '', izBilgi); }
  if (c.token && !ayniTel && !uyarilar.length) {
    cihazUyariEposta_('Telefon yeniden kaydedildi: ' + c.ad, [
      zaman + ' — ' + c.ad + ' kişisel koduyla farklı bir telefona kayıt yaptı; önceki telefon kaydı iptal edildi.',
      'Yeni cihaz: ' + (izBilgi || 'bilinmiyor'),
      'Kişi telefon değiştirmediyse kodunu başkasıyla paylaşmış olabilir.'
    ]);
  }
  if (c.token && ayniTel && onayliEs.length) {
    cihazUyariEposta_('Ek tarayıcı kaydı: ' + c.ad, [
      zaman + ' — ' + c.ad + ' kendi telefon imzasıyla başka bir tarayıcıya kayıt yaptı (önceki tarayıcı iptal edildi).',
      c.ad + ', ' + onayliEs.join(', ') + ' ile aynı model telefon kullandığı için sistem bu kaydın kendi telefonundan mı yoksa diğer kişinin telefonundan mı yapıldığını ayırt edemez. Şüpheniz varsa kişiye sorun.',
      'Cihaz: ' + (izBilgi || 'bilinmiyor')
    ]);
  }
  if (uyarilar.length) {
    cihazUyariEposta_('Aynı cihaz uyarısı: ' + c.ad, [
      zaman + ' — ' + c.ad + ' için telefon kaydı yapıldı (' + olay + ').',
      'Bu cihaz daha önce şu çalışan(lar) tarafından kullanılmış görünüyor: ' + benzer.join(', ') + '.',
      'Cihaz: ' + (izBilgi || 'bilinmiyor')
    ].concat(uyarilar));
  }

  var o = ofisler_()[metinNormal_(istek.ofis)];
  var oz = bugunOzet_(bugunKayitlari_(c.ad, bugunStr_()));
  return { ok: true, token: token, ad: c.ad, ofisAdi: o ? o.ad : '', giris: oz.giris, cikis: oz.cikis, sonraki: oz.sonraki,
    cihazUyari: benzer.length ? 'Bu telefon daha önce başka bir çalışan adına kullanılmış görünüyor. Durum yöneticinize bildirildi.' : '' };
}
function konumDegerlendir_(istek, ofis, ayar) {
  var r = { durum: '', mesafe: '', dogruluk: '' };
  if (!ofis.konumVar) { r.durum = KONUM.TANIMSIZ; return r; }
  var lat = sayi_(istek.lat), lng = sayi_(istek.lng), acc = sayi_(istek.dogruluk);
  if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    r.durum = String(istek.konumHata || '') === 'izin' ? KONUM.IZIN_YOK : KONUM.ALINAMADI;
    return r;
  }
  if (isNaN(acc) || acc < 0) acc = 0;
  var d = mesafe_(lat, lng, ofis.lat, ofis.lng);
  r.mesafe = Math.round(d);
  r.dogruluk = Math.round(acc);
  if (d <= ayar.yaricap) r.durum = KONUM.OFISTE;
  else if (d - acc <= ayar.yaricap) r.durum = KONUM.BELIRSIZ;
  else r.durum = KONUM.DISARIDA;
  return r;
}

function okut_(istek) {
  var liste = calisanlar_();
  var c = tokenBul_(istek.token, liste);
  if (!c || !c.aktif) return { ok: false, kod: 'TOKEN', hata: 'Bu telefon kayıtlı değil. Kişisel kodunuzla yeniden kaydolun.' };

  var ofisler = ofisler_();
  var o = ofisler[metinNormal_(istek.ofis)];
  if (!o) return { ok: false, kod: 'OFIS', hata: 'Bu QR kod tanınmadı. Lütfen ofisteki QR kodu okutun.' };

  var izO = izTemiz_(istek.iz), izsO = izTemiz_(istek.izs);
  if (!izO || !izsO) return { ok: false, kod: 'SURUM', hata: 'Sayfa güncel değil. Lütfen sayfayı yenileyip tekrar deneyin.' };
  var bilgiO = ortamYazi_(istek.ortam);
  if (!ortamGecerli_(istek.ortam)) {
    olayYaz_(c.ad, 'OKUTMA REDDEDİLDİ (uygun olmayan tarayıcı/ortam)', istek.cihaz, String((istek.ortam && istek.ortam.kod) || 'ortam yok'), bilgiO);
    return { ok: false, kod: 'ORTAM', hata: 'Bu tarayıcıdan kayıt yapılamaz. Telefonunuzda Safari veya Chrome’u normal (gizli olmayan) sekmede kullanın.' };
  }
  // Anahtar (token) başka bir telefona taşınmışsa: kabul etme, kodla yeniden kayıt iste (kayıt tüm kontrollerden geçer)
  if (c.izs && /^[0-9a-f]{16,}$/.test(c.izs) && izsO !== c.izs) {
    olayYaz_(c.ad, 'OKUTMA REDDEDİLDİ (kayıtlı telefondan farklı telefon)', istek.cihaz, 'Kayıtlı telefon izi farklı', bilgiO);
    return { ok: false, kod: 'TOKEN', hata: 'Bu telefon kayıtlı telefonunuzla eşleşmiyor. Kişisel kodunuzla yeniden kaydolun.' };
  }
  // Gözlem: aynı kişinin başka tarayıcıdaki son izi ile tutarlı mı (Safari/Chrome aynı sonucu vermeli)
  (function () {
    var iz2O = iz2Temiz_(istek.iz2), onceki = sonIz2_(c.ad, istek.cihaz), not = '';
    if (iz2O && onceki) {
      var f = iz2Fark_(iz2O, onceki.iz2);
      not = 'Kendi diğer tarayıcısı (' + (onceki.tarayici || '?') + ') ile ' + (f.length ? 'FARKLI: ' + f.join(', ') : 'tutarlı');
    }
    izGozlemYaz_(c.ad, 'Okutma', istek.cihaz, iz2O, String(istek.tar || ''), not);
  })();

  var ayar = ayarlar_();
  var konum = konumDegerlendir_(istek, o, ayar);
  var konumsuz = konum.durum === KONUM.IZIN_YOK || konum.durum === KONUM.ALINAMADI;
  // K1 (1.20): konum gelmezse kayıt yalnızca telefon bu ofisin bilinen (öğrenilmiş) ağındaysa alınır.
  // Eskiden "konum alınamadı" deyip her yerden giriş yapılabiliyordu (konum izni kapatmak yetiyordu).
  var agOn = istek._agD || { ok: false };
  var ofisAginda = agOn.ok && o.aglar.indexOf(agOn.tag) >= 0;
  if (konumsuz && !(ayar.konumsuzKayit && ofisAginda)) {
    olayYaz_(c.ad, 'OKUTMA REDDEDİLDİ (konum alınamadı' + (ofisAginda ? '' : ', ofis ağında değil') + ')', istek.cihaz, o.ad, bilgiO);
    return { ok: false, kod: 'KONUM', hata: 'Kayıt için konum gerekli. Telefonun ayarlarında bu tarayıcı için konum iznini (Hassas Konum) açıp tekrar deneyin.' };
  }
  if (!konumsuz && konum.durum !== KONUM.TANIMSIZ && konum.dogruluk !== '' && konum.dogruluk > ayar.maxDogruluk) {
    olayYaz_(c.ad, 'OKUTMA REDDEDİLDİ (konum hassas değil ±' + konum.dogruluk + ' m)', istek.cihaz, o.ad, bilgiO);
    return { ok: false, kod: 'DOGRULUK', hata: 'Konumunuz yeterince hassas alınamadı (±' + konum.dogruluk + ' m). Telefonun ayarlarında bu tarayıcı için “Hassas Konum” açık olsun, Wi-Fi’yi açın ve tekrar deneyin.' };
  }
  var yanlisQr = false;
  if (konum.durum === KONUM.DISARIDA) {
    // Yanlış ofisin QR'ı açıldıysa: kişinin kendi ofis(ler)inden birindeyse oraya kaydet
    for (var oi = 0; oi < c.ofisListe.length; oi++) {
      var ko = ofisler[c.ofisListe[oi]];
      if (!ko || ko.kod === o.kod || !ko.konumVar) continue;
      var kendi = konumDegerlendir_(istek, ko, ayar);
      if (kendi.durum === KONUM.OFISTE || kendi.durum === KONUM.BELIRSIZ) { o = ko; konum = kendi; yanlisQr = true; break; }
    }
  }
  if (konum.durum === KONUM.DISARIDA && !ayar.ofisDisiKayit) {
    var mY = konum.mesafe >= 1000 ? (Math.round(konum.mesafe / 100) / 10).toString().replace('.', ',') + ' km' : konum.mesafe + ' m';
    olayYaz_(c.ad, 'OKUTMA REDDEDİLDİ (ofis dışında, ' + mY + ')', istek.cihaz, o.ad, bilgiO);
    return { ok: false, kod: 'OFIS_DISI', hata: 'Kayıt yapılmadı: konumunuz ' + o.ad + ' dışında görünüyor (' + mY + ' uzakta). Giriş/çıkış yalnızca ofisteyken yapılabilir.' };
  }

  var an = simdi_();
  var bugun = bugunStr_(an);
  var saat = fmt_(an, 'HH:mm:ss');
  var anDk = saatDk_(saat);
  // Ofis ağı kontrolü: istek ağ doğrulama aracısından geldiyse ağ özeti kaydedilir
  var agYaz = '', agBilgi = '';
  if (ayar.agKontrol) {
    var agD = istek._agD || { ok: false }, agBilinen = false;
    if (agD.ok) {
      agYaz = agD.tag; agBilgi = agD.op;
      agBilinen = o.aglar.indexOf(agD.tag) >= 0;
      if (!agBilinen && konum.durum === KONUM.OFISTE && !c.test) agBilinen = agOgren_(o, agD.tag, c.ad, bugun);
    } else agYaz = 'YOK';
    if (ayar.agZorunlu && o.aglar.length && !agBilinen) {
      olayYaz_(c.ad, 'OKUTMA REDDEDİLDİ (ofis ağında değil)', istek.cihaz, o.ad + (agBilgi ? ' — ' + agBilgi : (agD.ok ? '' : ' — ağ doğrulanamadı')), bilgiO);
      return { ok: false, kod: 'AG', hata: 'Kayıt yapılmadı: telefonunuz ofisin Wi-Fi ağına bağlı görünmüyor. Ofis Wi-Fi’ına bağlanıp tekrar deneyin.' };
    }
  }

  var kayitlar = bugunKayitlari_(c.ad, bugun);
  var oz = bugunOzet_(kayitlar);

  // Son geçerli okutma (GİRİŞ/ÇIKIŞ) ne zamandı?
  var sonGecerliDk = null, sonGecerliTur = '';
  for (var i = kayitlar.length - 1; i >= 0; i--) {
    if (kayitlar[i].tur === TUR.GIRIS || kayitlar[i].tur === TUR.CIKIS) {
      sonGecerliDk = saatDk_(kayitlar[i].saat); sonGecerliTur = kayitlar[i].tur; break;
    }
  }

  var tur;
  if (!oz.giris) tur = TUR.GIRIS;
  else if (sonGecerliDk !== null && anDk - sonGecerliDk < ayar.tekrarDk) tur = TUR.TEKRAR;
  else tur = TUR.CIKIS;

  var iz = izO;
  // Eskiden kalan birden fazla tarayıcı kaydı varsa: yalnızca şu an kullanılan tarayıcı kalır
  if (c.tokenlar.length > 1) {
    var ti = c.tokenlar.indexOf(String(istek.token || '').trim());
    if (ti >= 0) sayfa_(SAYFA.CAL).getRange(c.satir, 5, 1, 2).setNumberFormat('@').setValues([[c.tokenlar[ti], c.cihazlar[ti] || '']]);
  }
  if (iz !== c.iz || izsO !== c.izs) {
    sayfa_(SAYFA.CAL).getRange(c.satir, 9, 1, 2).setNumberFormat('@').setValues([[iz, izsO]]);
  }
  var ayniCihaz = ayniCihazKontrol_(telImza_(izsO, iz2Temiz_(istek.iz2)), c.ad, an).filter(function (ad) {
    // "Aynı model telefon" onayı verilmiş çiftler alarm üretmez
    for (var q = 0; q < liste.length; q++) if (liste[q].ad === ad) return !onayliCift_(c, liste[q]);
    return true;
  });

  var notlar = [];
  if (ayniCihaz.length) notlar.push('Aynı cihaz şüphesi: ' + AYNI_CIHAZ_DK + ' dk içinde aynı cihazdan ' + ayniCihaz.join(', ') + ' de okuttu');
  if (yanlisQr) notlar.push('Başka ofisin QR’ı okutuldu — kendi ofisinde sayıldı');
  else if (c.ofis && c.ofisListe.indexOf(o.kod) < 0) notlar.push('Başka ofiste okutuldu');
  if (c.cihazlar.length && istek.cihaz && c.cihazlar.indexOf(String(istek.cihaz)) < 0) notlar.push('Kayıtlı cihazdan farklı cihaz');
  if (c.test) notlar.push('TEST');
  if (tur === TUR.TEKRAR) notlar.push('Çift okutma — yok sayıldı');

  satirEkle_(sayfa_(SAYFA.KAYIT), [
    fmt_(an, "yyyy-MM-dd'T'HH:mm:ss"), bugun, saat, c.ad,
    (ofisler[c.ofis] ? ofisler[c.ofis].ad : c.ofis), o.ad, tur,
    konum.durum, konum.mesafe, konum.dogruluk, notlar.join('; '), agYaz, agBilgi
  ], [8, 9]);

  if (ayniCihaz.length) {
    var ek = 'ayc_' + bugun + '_' + iz + '_' + c.ad, pr = PropertiesService.getScriptProperties();
    if (!pr.getProperty(ek)) {
      pr.setProperty(ek, '1');
      cihazUyariEposta_('Aynı cihaz uyarısı: ' + c.ad, [
        bugun + ' ' + saat.substring(0, 5) + ' — ' + c.ad + ' ' + o.ad + ' için ' + tur + ' okuttu.',
        'Son ' + AYNI_CIHAZ_DK + ' dakika içinde aynı cihaz izinden şu çalışan(lar) da okuttu: ' + ayniCihaz.join(', ') + '.',
        'Bu, bir çalışanın başka biri adına okutma yaptığını gösterebilir.'
      ]);
    }
  }

  var yeni = bugunOzet_(kayitlar.concat([{ saat: saat, tur: tur }]));
  var mesaj;
  if (tur === TUR.GIRIS) mesaj = 'Girişiniz kaydedildi.';
  else if (tur === TUR.CIKIS) mesaj = 'Çıkışınız kaydedildi.';
  else mesaj = (sonGecerliTur === TUR.GIRIS ? 'Girişiniz zaten ' + oz.giris : 'Çıkışınız zaten ' + oz.cikis) + ' saatinde kaydedilmişti. Bu okutma sayılmadı.';

  var konumUyari = '';
  if (konum.durum === KONUM.DISARIDA) {
    var mYazi = konum.mesafe >= 1000 ? (Math.round(konum.mesafe / 100) / 10).toString().replace('.', ',') + ' km' : konum.mesafe + ' m';
    konumUyari = 'Konumunuz ofisin dışında görünüyor (' + mYazi + ' uzakta). Kayıt uyarılı olarak alındı.';
  }
  else if (konumsuz) konumUyari = 'Konum alınamadı; ofis ağından bağlandığınız için kayıt uyarılı alındı. Bir dahaki sefere konum iznini açın.';
  else if (konum.durum === KONUM.BELIRSIZ) konumUyari = 'Konum sinyali zayıf. Kayıt alındı.';

  return {
    ok: true, ad: c.ad, ofisAdi: o.ad, tur: tur, saat: saat.substring(0, 5),
    mesaj: mesaj, konumDurumu: konum.durum, konumUyari: konumUyari,
    cihazUyari: ayniCihaz.length ? 'Bu telefondan kısa süre önce başka bir çalışan adına da okutma yapıldı. Kayıt uyarılı alındı ve yöneticinize bildirildi.' : '',
    giris: yeni.giris, cikis: yeni.cikis, sonraki: yeni.sonraki
  };
}

function ofisKonumKaydet_(istek) {
  var cache = CacheService.getScriptCache();
  var hataSay = Number(cache.get('yonetici_hata') || 0);
  if (hataSay >= 10) {
    gundeBirEposta_('yonetici_kilit', 'Yönetici anahtarı deneniyor', ['Ofis konumu ayarlama ekranında 10 kez yanlış yönetici anahtarı girildi. Biri ofis konumunu değiştirmeye çalışıyor olabilir.']);
    return { ok: false, hata: 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.' };
  }
  var ayar = ayarlar_();
  if (!ayar.yoneticiAnahtari || String(istek.anahtar || '').trim().toUpperCase() !== ayar.yoneticiAnahtari.toUpperCase()) {
    cache.put('yonetici_hata', String(hataSay + 1), 900);
    return { ok: false, hata: 'Yönetici anahtarı hatalı.' };
  }
  var o = ofisler_()[metinNormal_(istek.ofis)];
  if (!o) return { ok: false, hata: 'Ofis kodu tanınmadı.' };
  var lat = sayi_(istek.lat), lng = sayi_(istek.lng), acc = Math.round(sayi_(istek.dogruluk) || 0);
  if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return { ok: false, hata: 'Konum alınamadı.' };
  var agD = istek._agD || { ok: false };
  // Ofisin bilinen Wi-Fi'ındayken: hemen geçerli. Değilse (anahtar sızmış olabilir): e-postayla onay beklenir.
  if (agD.ok && o.aglar.indexOf(agD.tag) >= 0) {
    konumUygula_(o, lat, lng, acc, agD.tag, 'ofis ağından, yönetici anahtarıyla');
    return { ok: true, ofisAdi: o.ad, dogruluk: acc };
  }
  var son = fmt_(new Date(simdi_().getTime() + 86400000), 'yyyyMMddHHmm');
  PropertiesService.getScriptProperties().setProperty('konum_bekleyen_' + o.kod, JSON.stringify({ lat: lat, lng: lng, acc: acc, tag: agD.ok ? agD.tag : '', op: agD.ok ? agD.op : '', son: son, zaman: fmt_(simdi_(), 'yyyy-MM-dd HH:mm') }));
  var url = ''; try { url = ScriptApp.getService().getUrl(); } catch (e) {}
  var link = url ? url + '?konumOnay=' + encodeURIComponent(o.kod) + '&s=' + son + '&h=' + onayImza_('konum|' + o.kod + '|' + lat + '|' + lng, son) : '';
  var uzak = o.konumVar ? Math.round(mesafe_(o.lat, o.lng, lat, lng)) : null;
  olayYaz_('(yönetici)', 'Ofis konumu değişikliği onay bekliyor: ' + o.ad, '', 'Önerilen: ' + lat + ', ' + lng + ' (±' + acc + ' m)' + (uzak !== null ? ' — mevcut noktaya ' + uzak + ' m' : ''), agD.ok ? 'Ağ: ' + (agD.op || agD.tag) + ' (ofis ağı olarak bilinmiyor)' : 'Ağ doğrulanamadı');
  var esc = function (x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  try {
    epostaGonder_('Mesai Takip — ofis konumu değişikliği onayınızı bekliyor: ' + o.ad,
      '<div style="font-family:Arial;font-size:14px;line-height:1.5"><p><b>' + esc(o.ad) + ' konumu değiştirilmek isteniyor.</b></p><ul>' +
      '<li>Zaman: ' + esc(fmt_(simdi_(), 'yyyy-MM-dd HH:mm')) + ' (yönetici anahtarıyla)</li>' +
      '<li>Mevcut konum: ' + esc(o.lat + ', ' + o.lng) + '</li><li>Önerilen konum: ' + esc(lat + ', ' + lng) + ' (±' + acc + ' m)' + (uzak !== null ? ' — mevcut noktaya ' + uzak + ' m' : '') + '</li>' +
      '<li>Bağlantı: ' + esc(agD.ok ? (agD.op || 'bilinmeyen ağ') + ' — ofisin bilinen Wi-Fi ağı değil' : 'doğrulanamadı') + '</li></ul>' +
      (link ? '<p><a href="' + esc(link) + '" style="display:inline-block;background:#005746;color:#fff;padding:12px 18px;border-radius:4px;text-decoration:none;font-weight:bold">Konumu görüp onayla</a></p>' : '') +
      '<p>Bağlantı 24 saat geçerlidir. <b>Bunu siz yapmadıysanız onaylamayın</b> ve Ayarlar sayfasındaki yönetici anahtarını değiştirin; aksi hâlde biri ofisi kendi bulunduğu yere taşıyıp oradan giriş yapabilir.</p></div>');
  } catch (e) { console.log('Konum onay e-postası gönderilemedi: ' + e); }
  return { ok: true, bekliyor: true, ofisAdi: o.ad, dogruluk: acc,
    mesaj: 'Konum alındı (±' + acc + ' m). Telefon ofisin bilinen Wi-Fi ağına bağlı olmadığı için değişiklik henüz geçerli değil: yöneticinin e-postasına gönderilen bağlantıyla onaylanınca geçerli olur.' };
}

/** Konumu Ofisler sayfasına yazar; ağ verilmişse o ağı ofis ağı olarak öğrenir */
function konumUygula_(o, lat, lng, acc, tag, kaynak) {
  sayfa_(SAYFA.OFIS).getRange(o.satir, 3, 1, 3).setValues([[lat, lng,
    'Telefonla güncellendi ' + fmt_(simdi_(), 'yyyy-MM-dd HH:mm') + ' (doğruluk ±' + Math.round(acc || 0) + ' m)']]);
  if (tag) agEkle_(o, tag);
  olayYaz_('(yönetici)', 'Ofis konumu güncellendi: ' + o.ad, '', 'Eski: ' + o.lat + ', ' + o.lng + ' → Yeni: ' + lat + ', ' + lng + ' (' + kaynak + ')', '');
  cihazUyariEposta_('Ofis konumu değiştirildi: ' + o.ad, [
    fmt_(simdi_(), 'yyyy-MM-dd HH:mm') + ' — ' + o.ad + ' konumu güncellendi (' + kaynak + ').',
    'Eski konum: ' + o.lat + ', ' + o.lng + ' — Yeni konum: ' + lat + ', ' + lng + ' (±' + Math.round(acc || 0) + ' m)',
    'Bunu siz yapmadıysanız yönetici anahtarını Ayarlar sayfasından hemen değiştirin.'
  ]);
}

/** E-postadaki "Konumu görüp onayla" bağlantısı: önce harita/özet ekranı, düğmeyle kesinleşir */
function konumOnayIsle_(p) {
  var kod = metinNormal_(p.konumOnay), son = String(p.s || ''), h = String(p.h || '');
  var pr = PropertiesService.getScriptProperties(), b = null;
  try { b = JSON.parse(pr.getProperty('konum_bekleyen_' + kod) || 'null'); } catch (e) { b = null; }
  if (!b || b.son !== son || !/^\d{12}$/.test(son) || h !== onayImza_('konum|' + kod + '|' + b.lat + '|' + b.lng, son))
    return onaySayfa_('Bağlantı geçersiz', 'Bu onay bağlantısı geçerli değil ya da yerine daha yeni bir konum isteği geldi (yalnızca en son istek onaylanabilir).');
  if (fmt_(simdi_(), 'yyyyMMddHHmm') > son) return onaySayfa_('Bağlantının süresi doldu', 'Konumu ofisteyken yeniden kaydedin.');
  var o = ofisler_()[kod];
  if (!o) return onaySayfa_('Ofis bulunamadı', 'Bu ofis artık listede yok.');
  var harita = 'https://www.google.com/maps?q=' + b.lat + ',' + b.lng;
  if (String(p.kesin || '') !== '1') {
    var url = ''; try { url = ScriptApp.getService().getUrl(); } catch (e) {}
    return onaySayfa_(o.ad + ' — yeni konum', 'Önerilen konum: ' + b.lat + ', ' + b.lng + ' (±' + b.acc + ' m), ' + b.zaman + '. Haritada kontrol edin: ' + harita + ' — Doğruysa onaylayın; bu ofisin QR okutmaları bundan sonra bu noktaya göre değerlendirilir.',
      { url: url + '?konumOnay=' + encodeURIComponent(kod) + '&s=' + son + '&h=' + h + '&kesin=1', yazi: 'Konumu onayla' });
  }
  return kilitle_(function () {
    konumUygula_(o, b.lat, b.lng, b.acc, b.tag, 'e-postadaki bağlantıyla onaylandı');
    pr.deleteProperty('konum_bekleyen_' + kod);
    return onaySayfa_('Konum onaylandı', o.ad + ' konumu güncellendi.' + (b.tag ? ' Kayıt sırasında bağlı olunan ağ da ofis ağı olarak öğrenildi.' : ''));
  });
}

/* =========================================================
 *  Raporlar
 * ========================================================= */

function tumKayitlar_() {
  var sh = sayfa_(SAYFA.KAYIT);
  var son = sh.getLastRow();
  if (son < 2) return [];
  var v = sh.getRange(2, 1, son - 1, Math.min(13, sh.getMaxColumns())).getDisplayValues();
  var liste = [];
  for (var i = 0; i < v.length; i++) {
    var t = tarihNormal_(v[i][1]);
    var dk = saatDk_(v[i][2]);
    if (!t || dk === null || !v[i][3]) continue;
    liste.push({ tarih: t, dk: dk, ad: String(v[i][3]), ofis: String(v[i][5]), tur: String(v[i][6]), zaman: String(v[i][0]),
      konum: String(v[i][7] || ''), mesafe: String(v[i][8] || ''), dogruluk: String(v[i][9] || ''), not: String(v[i][10] || ''),
      ag: String(v[i][11] || '').trim(), agBilgi: String(v[i][12] || '').trim() });
  }
  return liste;
}

/** Günlük satırları hesaplar (saf fonksiyon: sayfaya yazmaz) */
function gunlukHesapla_(ayar, calisanlar, ofisler, tatil, izin, kayitlar, bugun, simdiDk) {
  var testAdlar = {};
  calisanlar.forEach(function (c) { if (c.test) testAdlar[c.ad] = true; });

  // kayıtları çalışan+tarih bazında grupla
  var grup = {}, ilkTarih = null;
  kayitlar.forEach(function (k) {
    if (testAdlar[k.ad]) return;
    if (k.tur !== TUR.GIRIS && k.tur !== TUR.CIKIS) return;
    var key = k.ad + '|' + k.tarih;
    (grup[key] = grup[key] || []).push(k);
    if (!ilkTarih || k.tarih < ilkTarih) ilkTarih = k.tarih;
  });

  var baslangic = ayar.sistemBaslangic || ilkTarih || bugun;
  if (ilkTarih && ilkTarih < baslangic) baslangic = ilkTarih;
  if (baslangic > bugun) baslangic = bugun;

  // Raporlanacak kişiler: aktif (test hariç) + kaydı olan pasifler
  var kisiler = [], gorulen = {};
  calisanlar.forEach(function (c) {
    if (c.test || gorulen[c.ad]) return;
    gorulen[c.ad] = true;
    kisiler.push({ ad: c.ad, ofis: c.ofisListe.map(function (k) { return ofisler[k] ? ofisler[k].ad : k; }).join(' / '), aktif: c.aktif, saat: mesaiSaati_(ayar, ofisler[c.ofis]) });
  });
  Object.keys(grup).forEach(function (key) {
    var ad = key.split('|')[0];
    if (!gorulen[ad]) {
      gorulen[ad] = true;
      var ofisB = null;
      Object.keys(ofisler).forEach(function (k) { if (ofisler[k].ad === grup[key][0].ofis) ofisB = ofisler[k]; });
      kisiler.push({ ad: ad, ofis: grup[key][0].ofis, aktif: false, saat: mesaiSaati_(ayar, ofisB) });
    }
  });

  var satirlar = [];
  var ofisAdla = {};
  Object.keys(ofisler).forEach(function (k) { ofisAdla[ofisler[k].ad] = ofisler[k]; });
  var haftaIzin = {};   // ad|hafta → kullanılan haftalık izin günü
  // İzin ekranından girilen "Haftalık izin" günleri o haftanın hakkını kullanır (otomatik haftalık izin ikinci kez verilmez)
  kisiler.forEach(function (p) {
    izin.forEach(function (z) {
      if (z.ad !== metinNormal_(p.ad) || !haftalikTur_(z.tur)) return;
      for (var d = z.bas, n = 0; d <= z.bit && n < 62; d = gunEkle_(d, 1), n++) {
        if (ayar.gunler.indexOf(haftaGunu_(d)) < 0 || (tatil[d] && !tatil[d].yarim)) continue;
        var hk = p.ad + '|' + haftaBasi_(d);
        haftaIzin[hk] = (haftaIzin[hk] || 0) + 1;
      }
    });
  });
  for (var t = baslangic; t <= bugun; t = gunEkle_(t, 1)) {
    var hg = haftaGunu_(t);
    var isGunuMu = ayar.gunler.indexOf(hg) >= 0;
    var tt = tatil[t];
    var tamTatil = tt && !tt.yarim;

    kisiler.forEach(function (p) {
      var basla = p.saat.bas;
      var bitis = (tt && tt.yarim) ? Math.min(p.saat.bit, 13 * 60) : p.saat.bit;
      var ks = (grup[p.ad + '|' + t] || []).slice().sort(function (a, b) { return a.dk - b.dk; });
      var izinKaydi = null;
      for (var i = 0; i < izin.length; i++) {
        if (izin[i].ad === metinNormal_(p.ad) && t >= izin[i].bas && t <= izin[i].bit) { izinKaydi = izin[i]; break; }
      }
      var r = { tarih: t, gun: GUN_ADI[hg], ad: p.ad, ofis: p.ofis, giris: null, cikis: null, sure: null,
        gec: 0, erken: 0, fazla: 0, durum: '', uyari: [], isGunu: isGunuMu && !tamTatil };

      if (!ks.length) {
        if (!p.aktif) return;
        if (!isGunuMu || tamTatil) return;              // hafta sonu / tatil: satır yazma
        if (izinKaydi && haftalikTur_(izinKaydi.tur)) { r.durum = 'HAFTALIK İZİN'; r.isGunu = false; satirlar.push(r); return; }
        if (izinKaydi && sahaTur_(izinKaydi.tur)) { r.durum = 'SAHADA'; satirlar.push(r); return; }
        if (izinKaydi) { r.durum = 'İZİNLİ (' + izinKaydi.tur + ')'; satirlar.push(r); return; }
        if (ayar.sistemBaslangic && t < ayar.sistemBaslangic) return;
        var hKey = p.ad + '|' + haftaBasi_(t);
        var hakVar = (haftaIzin[hKey] || 0) < ayar.haftalikIzin;
        if (t === bugun) {
          r.durum = simdiDk < basla + ayar.tolerans ? 'Bekleniyor' : (hakVar ? 'HENÜZ GELMEDİ (haftalık izni olabilir)' : 'HENÜZ GELMEDİ');
        } else if (hakVar) {
          haftaIzin[hKey] = (haftaIzin[hKey] || 0) + 1;
          r.durum = 'HAFTALIK İZİN'; r.isGunu = false;
        } else r.durum = 'GELMEDİ';
        satirlar.push(r);
        return;
      }

      var girisK = null, cikisK = null, ofisSet = {};
      ks.forEach(function (k) {
        if (k.tur === TUR.GIRIS && !girisK) girisK = k;
        if (k.tur === TUR.CIKIS) cikisK = k;
        if (k.ofis) ofisSet[k.ofis] = true;
        if (k.konum === KONUM.DUZELTME) {
          var ud = 'Elle düzeltildi: ' + (k.tur === TUR.GIRIS ? 'giriş' : 'çıkış') + ' ' + dkSaat_(k.dk);
          if (r.uyari.indexOf(ud) < 0) r.uyari.push(ud);
        } else if (k.konum && k.konum !== KONUM.OFISTE && k.konum !== KONUM.TANIMSIZ) {
          var u = 'Konum: ' + k.konum + ' (' + (k.tur === TUR.GIRIS ? 'giriş' : 'çıkış') + ' ' + dkSaat_(k.dk) + ')';
          if (r.uyari.indexOf(u) < 0) r.uyari.push(u);
        }
        if (ayar.agKontrol && k.ag) {
          var ko = ofisAdla[k.ofis], ua = '';
          if (k.ag === 'YOK') ua = 'Ağ: doğrulanamadı';
          else if (ko && ko.aglar && ko.aglar.length && ko.aglar.indexOf(k.ag) < 0) ua = 'Ağ: ofis ağı değil' + (k.agBilgi ? ' (' + k.agBilgi + ')' : '');
          if (ua && r.uyari.indexOf(ua) < 0) r.uyari.push(ua);
        }
        if (k.not && k.not.indexOf('Başka ofiste') >= 0 && r.uyari.indexOf('Başka ofiste okuttu') < 0) r.uyari.push('Başka ofiste okuttu');
        if (k.not && k.not.indexOf('farklı cihaz') >= 0 && r.uyari.indexOf('Farklı cihazdan okutma') < 0) r.uyari.push('Farklı cihazdan okutma');
        if (k.not && k.not.indexOf('Aynı cihaz şüphesi') >= 0) {
          var m = k.not.match(/aynı cihazdan (.+?) de okuttu/);
          var u2 = 'Aynı cihaz şüphesi' + (m ? ' (' + m[1] + ')' : '');
          if (r.uyari.indexOf(u2) < 0) r.uyari.push(u2);
        }
      });
      if (!girisK) girisK = ks[0];   // olağan dışı: sadece çıkış varsa ilkini giriş say
      if (cikisK === girisK) cikisK = null;
      var ofisler2 = Object.keys(ofisSet);
      if (ofisler2.length) r.ofis = ofisler2.join(' / ');

      // O gün hangi ofiste giriş yaptıysa o ofisin mesai saati geçerli
      var gOfis = ofisAdla[girisK.ofis];
      if (gOfis) {
        var ms2 = mesaiSaati_(ayar, gOfis);
        basla = ms2.bas; bitis = (tt && tt.yarim) ? Math.min(ms2.bit, 13 * 60) : ms2.bit;
      }
      r.giris = girisK.dk;
      if (cikisK) { r.cikis = cikisK.dk; r.sure = r.cikis - r.giris; }

      var durumlar = [];
      if (!isGunuMu || tamTatil) {
        durumlar.push(tamTatil ? 'TATİL ÇALIŞMASI' : 'HAFTA SONU ÇALIŞMASI');
      } else {
        var sahaGunu = !!(izinKaydi && sahaTur_(izinKaydi.tur));
        if (sahaGunu) {
          // Saha günü ofise uğradıysa: geç/erken sayılmaz, çıkışsız kalması da sorun değildir (sahaya dönmüş olabilir)
          durumlar.push('SAHADA');
          if (r.cikis !== null && r.cikis > bitis) r.fazla = r.cikis - bitis;
        } else {
          if (r.giris > basla + ayar.tolerans) { r.gec = r.giris - basla; durumlar.push('GEÇ GELDİ'); }
          if (r.cikis !== null) {
            if (r.cikis < bitis) { r.erken = bitis - r.cikis; durumlar.push('ERKEN ÇIKTI'); }
            if (r.cikis > bitis) r.fazla = r.cikis - bitis;
          }
          if (izinKaydi) durumlar.push('İzinli gününde geldi');
        }
      }
      if (r.cikis === null) {
        if (t === bugun) durumlar.push('İÇERİDE');
        else if (durumlar.indexOf('SAHADA') < 0) durumlar.push('ÇIKIŞ OKUTULMADI');
        r.erken = 0;
      }
      if (!durumlar.length) durumlar.push('TAMAM');
      r.durum = durumlar.join(' + ');
      satirlar.push(r);
    });
  }
  return satirlar;
}

function aylikHesapla_(satirlar) {
  var m = {}, sira = [];
  satirlar.forEach(function (r) {
    var ay = r.tarih.substring(0, 7);
    var key = ay + '|' + r.ad;
    if (!m[key]) {
      m[key] = { ay: ay, ad: r.ad, ofis: r.ofis, isGunu: 0, geldi: 0, gelmedi: 0, izinli: 0, sure: 0, sureGun: 0,
        girisTop: 0, girisSay: 0, gecGun: 0, gecDk: 0, erkenGun: 0, fazla: 0, eksikCikis: 0, konumUyari: 0, sahada: 0 };
      sira.push(key);
    }
    var a = m[key];
    var izinli = r.durum.indexOf('İZİNLİ') === 0;
    if (r.isGunu && r.durum !== 'Bekleniyor' && r.durum.indexOf('HENÜZ GELMEDİ') !== 0) a.isGunu++;
    if (r.giris !== null) {
      a.geldi++;
      if (r.isGunu) { a.girisTop += r.giris; a.girisSay++; }
      if (r.sure !== null) { a.sure += r.sure; a.sureGun++; }
      if (r.gec > 0) { a.gecGun++; a.gecDk += r.gec; }
      if (r.erken > 0) a.erkenGun++;
      a.fazla += r.fazla;
      if (r.durum.indexOf('ÇIKIŞ OKUTULMADI') >= 0) a.eksikCikis++;
      if (r.uyari.some(function (u) { return u.indexOf('Konum:') === 0; })) a.konumUyari++;
    } else if (izinli) a.izinli++;
    else if (r.durum === 'GELMEDİ') a.gelmedi++;
    if (r.durum.indexOf('SAHADA') === 0) a.sahada++;
    if (r.ofis && a.ofis.indexOf(r.ofis) < 0 && r.giris !== null) a.ofis = r.ofis;
  });
  return sira.map(function (k) { return m[k]; });
}

function ayYazi_(ay) {
  var p = ay.split('-');
  return AY_ADI[+p[1] - 1] + ' ' + p[0];
}

function raporlariGuncelle() {
  ayarBellekSifirla_();
  var ayar = ayarlar_();
  var an = simdi_();
  var bugun = bugunStr_(an);
  var simdiDk = saatDk_(fmt_(an, 'HH:mm'));
  var satirlar = gunlukHesapla_(ayar, calisanlar_(), ofisler_(), tatiller_(), izinler_(), tumKayitlar_(), bugun, simdiDk);

  // ---- Günlük Rapor (en yeni üstte)
  var gun = satirlar.slice().sort(function (a, b) {
    if (a.tarih !== b.tarih) return a.tarih < b.tarih ? 1 : -1;
    if (a.ofis !== b.ofis) return a.ofis < b.ofis ? -1 : 1;
    return a.ad.localeCompare(b.ad, 'tr');
  });
  var shG = sayfa_(SAYFA.GUN);
  var degerler = gun.map(function (r) {
    return [r.tarih, r.gun, r.ad, r.ofis, r.giris === null ? '' : dkSaat_(r.giris), r.cikis === null ? '' : dkSaat_(r.cikis),
      r.sure === null ? '' : sureYazi_(r.sure), r.gec || '', r.erken || '', r.fazla || '', r.durum, r.uyari.join('; ')];
  });
  var renk = gun.map(function (r) {
    var c = '#ffffff';
    if (r.durum === 'GELMEDİ' || r.durum === 'HENÜZ GELMEDİ') c = '#f8d7da';
    else if (r.durum.indexOf('İZİNLİ') === 0 || r.durum === 'HAFTALIK İZİN' || r.durum.indexOf('haftalık izni olabilir') >= 0) c = '#e2e3e5';
    else if (r.durum.indexOf('GEÇ') >= 0 || r.durum.indexOf('ERKEN') >= 0 || r.durum.indexOf('OKUTULMADI') >= 0) c = '#fff3cd';
    else if (r.durum === 'TAMAM' || r.durum === 'İÇERİDE') c = '#d4edda';
    else if (r.durum.indexOf('ÇALIŞMASI') >= 0 || r.durum.indexOf('SAHADA') === 0) c = '#d1ecf1';
    var satir = [];
    for (var i = 0; i < BASLIK.GUN.length; i++) satir.push(c);
    if (r.uyari.length) satir[11] = '#ffe0b2';
    return satir;
  });
  sayfaYaz_(shG, BASLIK.GUN, degerler, renk, [7, 8, 9]);

  // ---- Aylık Özet (en yeni ay üstte)
  var aylik = aylikHesapla_(satirlar).sort(function (a, b) {
    if (a.ay !== b.ay) return a.ay < b.ay ? 1 : -1;
    if (a.ofis !== b.ofis) return a.ofis < b.ofis ? -1 : 1;
    return a.ad.localeCompare(b.ad, 'tr');
  });
  var aDeg = aylik.map(function (a) {
    return [ayYazi_(a.ay), a.ad, a.ofis, a.isGunu, a.geldi, a.gelmedi, a.izinli, sureYazi_(a.sure),
      a.sureGun ? sureYazi_(a.sure / a.sureGun) : '', a.girisSay ? dkSaat_(a.girisTop / a.girisSay) : '',
      a.gecGun, a.gecDk, a.erkenGun, sureYazi_(a.fazla), a.eksikCikis, a.konumUyari, a.sahada];
  });
  var shAy = sayfa_(SAYFA.AY);
  if (shAy.getMaxColumns() < BASLIK.AY.length) shAy.insertColumnsAfter(shAy.getMaxColumns(), BASLIK.AY.length - shAy.getMaxColumns());
  var ayBas = shAy.getRange(1, BASLIK.AY.length, 1, 1);
  if (String(ayBas.getValues()[0][0]) !== BASLIK.AY[BASLIK.AY.length - 1]) ayBas.setValues([[BASLIK.AY[BASLIK.AY.length - 1]]]).setFontWeight('bold');
  sayfaYaz_(shAy, BASLIK.AY, aDeg, null, [3, 4, 5, 6, 10, 11, 12, 14, 15, 16]);

  PropertiesService.getScriptProperties().setProperty('son_guncelleme', fmt_(an, 'yyyy-MM-dd HH:mm'));
  return { gun: gun, aylik: aylik, bugun: bugun };
}

/** sayiSutunlari: sayı olarak yazılacak sütun indeksleri (0'dan başlar); diğerleri metin */
function sayfaYaz_(sh, baslik, degerler, renkler, sayiSutunlari) {
  sayiSutunlari = sayiSutunlari || [];
  var eskiSon = sh.getLastRow();
  if (eskiSon > 1) {
    var r = sh.getRange(2, 1, eskiSon - 1, baslik.length);
    r.clearContent(); r.setBackground(null);
  }
  if (!degerler.length) return;
  var hedef = sh.getRange(2, 1, degerler.length, baslik.length);
  hedef.setNumberFormat('@');
  sayiSutunlari.forEach(function (c) { sh.getRange(2, c + 1, degerler.length, 1).setNumberFormat('0'); });
  hedef.setValues(degerler.map(function (s) {
    return s.map(function (x, i) {
      if (x === null || x === undefined || x === '') return '';
      if (sayiSutunlari.indexOf(i) >= 0 && typeof x === 'number') return x;
      return String(x);
    });
  }));
  if (renkler) hedef.setBackgrounds(renkler);
}

/* =========================================================
 *  E-postalar ve saatlik iş
 * ========================================================= */

function saatlikIs() {
  ayarBellekSifirla_();
  raporlariGuncelle();
  var ayar = ayarlar_();
  if (!ayar.email) return;
  var an = simdi_();
  var bugun = bugunStr_(an);
  var saat = +fmt_(an, 'H');
  var props = PropertiesService.getScriptProperties();
  var hg = haftaGunu_(bugun);

  if (ayar.haftalik && hg === 1 && saat >= 9) {
    var hafta = 'haftalik_' + bugun;
    if (!props.getProperty(hafta)) { haftalikEposta_(); props.setProperty(hafta, '1'); }
  }
  if (ayar.aylik && bugun.substring(8) === '01' && saat >= 9) {
    var ayKey = 'aylik_' + bugun.substring(0, 7);
    if (!props.getProperty(ayKey)) { aylikEposta_(); props.setProperty(ayKey, '1'); }
  }
  if (ayar.gunluk && saat >= 11 && ayar.gunler.indexOf(hg) >= 0) {
    var tt = tatiller_()[bugun];
    var gKey = 'gunluk_' + bugun;
    if (!(tt && !tt.yarim) && !props.getProperty(gKey)) { gunlukEposta_(); props.setProperty(gKey, '1'); }
  }
}

function tabloHtml_(baslik, satirlar) {
  var esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var h = '<table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:13px">';
  h += '<tr>' + baslik.map(function (b) { return '<th style="border:1px solid #ccc;padding:6px;background:#f1f3f5;text-align:left">' + esc(b) + '</th>'; }).join('') + '</tr>';
  satirlar.forEach(function (s) {
    h += '<tr>' + s.map(function (x) { return '<td style="border:1px solid #ddd;padding:6px">' + esc(x) + '</td>'; }).join('') + '</tr>';
  });
  return h + '</table>';
}

function donemOzet_(gunSatirlari) {
  var a = aylikHesapla_(gunSatirlari.map(function (r) { var k = Object.assign({}, r); k.tarih = '0000-00' + r.tarih.substring(7); return k; }));
  return a.sort(function (x, y) { return x.ofis === y.ofis ? x.ad.localeCompare(y.ad, 'tr') : (x.ofis < y.ofis ? -1 : 1); })
    .map(function (s) {
      return [s.ad, s.ofis, s.geldi + ' / ' + s.isGunu, s.gelmedi, s.izinli, sureYazi_(s.sure),
        s.girisSay ? dkSaat_(s.girisTop / s.girisSay) : '', s.gecGun + ' gün (' + s.gecDk + ' dk)', s.erkenGun, sureYazi_(s.fazla), s.eksikCikis, s.konumUyari, s.sahada];
    });
}

var DONEM_BASLIK = ['Çalışan', 'Ofis', 'Geldiği / iş günü', 'Gelmedi', 'İzinli', 'Toplam çalışma', 'Ort. giriş', 'Geç kalma', 'Erken çıkış (gün)', 'Fazla mesai', 'Çıkış okutulmayan', 'Konum uyarılı', 'Sahada'];

function epostaGonder_(konu, govde) {
  var ayar = ayarlar_();
  if (!ayar.email) throw new Error('Ayarlar sayfasında "Rapor e-posta adresi" boş.');
  MailApp.sendEmail({ to: ayar.email, subject: konu, htmlBody: govde + '<p style="color:#888;font-size:12px">Ayrıntılar: <a href="' + ss_().getUrl() + '">Mesai Takip tablosu</a></p>' });
}

/** Haftalık e-postanın güvenlik bölümü: reddedilen denemeler, cihaz olayları, şüpheli konum kalıpları */
function guvenlikOzeti_(bas, bit) {
  var html = '';
  var sh = sayfa_(SAYFA.CIHAZ), son = sh.getLastRow();
  if (son >= 2) {
    var v = sh.getRange(2, 1, son - 1, 5).getDisplayValues(), grup = {}, sira = [];
    v.forEach(function (r) {
      var t = String(r[0]).substring(0, 10);
      if (t < bas || t > bit) return;
      var olay = String(r[2]);
      if (!/REDDEDİLDİ|ENGELLENDİ|eniden kayıt|ek tarayıcı|tarayıcıya geçti|Ofis konumu|KOD DENEMESİ|İZİN verdi/.test(olay)) return;
      var tur = olay.replace(/\(ofis dışında, [^)]*\)/, '(ofis dışında)').replace(/\(konum hassas değil[^)]*\)/, '(konum hassas değil)');
      var key = r[1] + '|' + tur;
      if (!grup[key]) { grup[key] = { ad: r[1], tur: tur, n: 0, ilk: r[0], son: r[0], ornek: olay }; sira.push(key); }
      grup[key].n++; grup[key].son = r[0];
    });
    if (sira.length) {
      html += '<h3 style="font-family:Arial">Güvenlik olayları (reddedilen denemeler, cihaz değişiklikleri)</h3>' +
        tabloHtml_(['Çalışan', 'Olay', 'Kaç kez', 'İlk', 'Son'], sira.map(function (k) {
          var g = grup[k]; return [g.ad, g.n === 1 ? g.ornek : g.tur, g.n, String(g.ilk).substring(5, 16), String(g.son).substring(5, 16)];
        }));
    }
  }
  // Konumu her okutmada birebir aynı olanlar (sahte konum uygulamaları her seferinde aynı noktayı verir)
  var kisi = {};
  tumKayitlar_().forEach(function (k) {
    if (k.tarih < bas || k.tarih > bit || (k.tur !== TUR.GIRIS && k.tur !== TUR.CIKIS) || k.mesafe === '' || k.dogruluk === '') return;
    (kisi[k.ad] = kisi[k.ad] || []).push(k.mesafe + '|' + k.dogruluk);
  });
  var ayni = [];
  Object.keys(kisi).forEach(function (ad) {
    var l = kisi[ad];
    if (l.length >= 6 && l.every(function (x) { return x === l[0]; })) ayni.push([ad, l.length, l[0].split('|')[0] + ' m', '±' + l[0].split('|')[1] + ' m']);
  });
  if (ayni.length) {
    html += '<h3 style="font-family:Arial">Konumu her okutmada birebir aynı olanlar</h3>' +
      '<p style="font-family:Arial;font-size:13px;color:#555">Gerçek konum her seferinde birkaç metre oynar. Tüm okutmalarda uzaklık ve doğruluk birebir aynıysa sahte konum uygulaması kullanılıyor olabilir; kesin kanıt değildir, kontrol edin.</p>' +
      tabloHtml_(['Çalışan', 'Okutma sayısı', 'Ofise uzaklık', 'Doğruluk'], ayni);
  }
  return html;
}

/** Haftalık özet e-postası (1.22): önce öne çıkanlar, sonra kişi kişi tablo, gün gün ayrıntı ve güvenlik */
function haftalikEposta_(basP, bitP, deneme) {
  var sonuc = raporlariGuncelle();
  var bugun = sonuc.bugun;
  var bas = basP || gunEkle_(bugun, -7), bit = bitP || gunEkle_(bugun, -1);   // varsayılan: geçen Pazartesi–Pazar
  var ayar = ayarlar_();
  var hafta = sonuc.gun.filter(function (r) { return r.tarih >= bas && r.tarih <= bit && (!ayar.sistemBaslangic || r.tarih >= ayar.sistemBaslangic); })
    .sort(function (a, b) { return a.tarih < b.tarih ? -1 : (a.tarih > b.tarih ? 1 : 0); });
  var esc = function (x) { return String(x === null || x === undefined ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var trT = function (t) { var p = t.split('-'); return (+p[2]) + ' ' + AY_ADI[+p[1] - 1]; };
  var GK = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  var gunK = function (r) { return trT(r.tarih) + ' ' + GK[haftaGunu_(r.tarih)]; };
  var YESIL = '#005745', F = 'font-family:Arial,Helvetica,sans-serif;';

  // kişi bazında özet
  var kisi = {}, sira = [];
  hafta.forEach(function (r) {
    var x = kisi[r.ad];
    if (!x) { x = kisi[r.ad] = { ad: r.ad, ofis: r.ofis, geldi: 0, gec: [], gecDk: 0, gelmedi: [], cikisYok: [], erken: [], saha: 0, izin: 0, haftalik: 0, sure: 0, duzeltme: 0 }; sira.push(r.ad); }
    if (r.giris !== null) {
      x.geldi++; if (r.sure) x.sure += r.sure;
      if (r.gec > 0) { x.gec.push(gunK(r) + ' (' + sureYazi_(r.gec) + ')'); x.gecDk += r.gec; }
      if (r.erken > 0) x.erken.push(gunK(r) + ' (' + sureYazi_(r.erken) + ')');
      if (r.durum.indexOf('ÇIKIŞ OKUTULMADI') >= 0) x.cikisYok.push(gunK(r));
      if (r.ofis && x.ofis.indexOf(r.ofis) < 0) x.ofis = r.ofis;
    } else if (r.durum === 'GELMEDİ') x.gelmedi.push(gunK(r));
    if (r.durum === 'HAFTALIK İZİN') x.haftalik++;
    else if (r.durum.indexOf('İZİNLİ') === 0) x.izin++;
    if (r.durum.indexOf('SAHADA') === 0) x.saha++;
    if (r.uyari.some(function (u) { return u.indexOf('Elle düzeltildi') === 0; })) x.duzeltme++;
  });
  var liste = sira.map(function (k) { return kisi[k]; }).sort(function (a, b) { return a.ofis === b.ofis ? a.ad.localeCompare(b.ad, 'tr') : (a.ofis < b.ofis ? -1 : 1); });
  var top = { gec: 0, gecDk: 0, gelmedi: 0, cikisYok: 0, erken: 0, saha: 0, izin: 0 };
  liste.forEach(function (x) { top.gec += x.gec.length; top.gecDk += x.gecDk; top.gelmedi += x.gelmedi.length; top.cikisYok += x.cikisYok.length; top.erken += x.erken.length; top.saha += x.saha; top.izin += x.izin + x.haftalik; });

  var kutu = function (ad, n, renk) {
    return '<td style="' + F + 'padding:10px 14px;border:1px solid #e3e0d8;background:#fff;text-align:left;width:16%"><div style="font-size:12px;color:#6b6b6b">' + ad + '</div><div style="font-size:22px;font-weight:bold;color:' + renk + '">' + n + '</div></td>';
  };
  var h = '<div style="' + F + 'max-width:760px;color:#1d1d1b">';
  h += '<div style="background:' + YESIL + ';color:#fff;padding:18px 20px;border-radius:6px 6px 0 0"><div style="font-size:13px;opacity:.85">Shelton · Mesai takip' + (deneme ? ' · DENEME' : '') + '</div>' +
    '<div style="font-size:21px;font-weight:bold;margin-top:4px">Haftalık özet: ' + trT(bas) + ' – ' + trT(bit) + '</div></div>';
  h += '<table style="border-collapse:collapse;width:100%;margin:0 0 18px"><tr>' +
    kutu('Geç kalma', top.gec + ' kez', top.gec ? '#9a6a00' : '#1d1d1b') + kutu('Gelmedi', top.gelmedi + ' gün', top.gelmedi ? '#a3271d' : '#1d1d1b') +
    kutu('Çıkış okutulmadı', top.cikisYok + ' gün', top.cikisYok ? '#a3271d' : '#1d1d1b') + kutu('Erken çıkış', top.erken + ' kez', '#1d1d1b') +
    kutu('Sahada', top.saha + ' gün', '#1f4e79') + kutu('İzinli', top.izin + ' gün', '#4b3a66') + '</tr></table>';

  // öne çıkanlar
  var one = [];
  liste.filter(function (x) { return x.gec.length; }).sort(function (a, b) { return b.gecDk - a.gecDk; }).slice(0, 5).forEach(function (x) {
    one.push('<b>' + esc(x.ad) + '</b> ' + x.gec.length + ' gün geç kaldı (toplam ' + sureYazi_(x.gecDk) + '): ' + esc(x.gec.join(', ')));
  });
  liste.filter(function (x) { return x.gelmedi.length; }).forEach(function (x) { one.push('<b>' + esc(x.ad) + '</b> gelmedi: ' + esc(x.gelmedi.join(', '))); });
  liste.filter(function (x) { return x.cikisYok.length; }).forEach(function (x) { one.push('<b>' + esc(x.ad) + '</b> çıkış okutmadı: ' + esc(x.cikisYok.join(', '))); });
  h += '<h3 style="' + F + 'font-size:16px;margin:0 0 8px;color:' + YESIL + '">Öne çıkanlar</h3>';
  h += one.length ? '<ul style="' + F + 'font-size:14px;line-height:1.6;margin:0 0 18px;padding-left:20px">' + one.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'
    : '<p style="' + F + 'font-size:14px;margin:0 0 18px">Bu hafta geç kalan, gelmeyen ya da çıkış okutmayan yok.</p>';

  // kişi kişi tablo
  var th = function (x, sag) { return '<th style="' + F + 'font-size:12px;padding:7px 8px;border-bottom:2px solid ' + YESIL + ';text-align:' + (sag ? 'right' : 'left') + ';color:#444">' + x + '</th>'; };
  var td = function (x, sag, renk) { return '<td style="' + F + 'font-size:13px;padding:6px 8px;border-bottom:1px solid #eee;text-align:' + (sag ? 'right' : 'left') + (renk ? ';color:' + renk + ';font-weight:bold' : '') + '">' + x + '</td>'; };
  h += '<h3 style="' + F + 'font-size:16px;margin:0 0 8px;color:' + YESIL + '">Kişi kişi</h3>';
  h += '<table style="border-collapse:collapse;width:100%;margin:0 0 18px"><tr>' + th('Çalışan') + th('Ofis') + th('Geldi', 1) + th('Geç', 1) + th('Gelmedi', 1) + th('Çıkış yok', 1) + th('Erken', 1) + th('Sahada', 1) + th('İzin', 1) + th('Toplam', 1) + '</tr>' +
    liste.map(function (x) {
      return '<tr>' + td(esc(x.ad) + (x.duzeltme ? ' <span style="color:#888;font-weight:normal;font-size:11px">(' + x.duzeltme + ' düzeltme)</span>' : '')) + td(esc(x.ofis)) + td(x.geldi, 1) +
        td(x.gec.length ? x.gec.length + ' (' + sureYazi_(x.gecDk) + ')' : '—', 1, x.gec.length ? '#9a6a00' : '') + td(x.gelmedi.length || '—', 1, x.gelmedi.length ? '#a3271d' : '') +
        td(x.cikisYok.length || '—', 1, x.cikisYok.length ? '#a3271d' : '') + td(x.erken.length || '—', 1) + td(x.saha || '—', 1) + td((x.izin + x.haftalik) || '—', 1) + td(x.sure ? sureYazi_(x.sure) : '—', 1) + '</tr>';
    }).join('') + '</table>';

  var panel = 'https://mesai.sheltonapp.com/yonetim/#b=rapor';
  h += '<p style="margin:0 0 22px"><a href="' + panel + '" style="' + F + 'display:inline-block;background:' + YESIL + ';color:#fff;text-decoration:none;padding:10px 18px;border-radius:5px;font-size:14px">Ayrıntıları panelde aç</a></p>';
  var guv = guvenlikOzeti_(bas, bit);
  if (guv) h += '<div style="border-top:1px solid #ddd;padding-top:10px">' + guv + '</div>';
  h += '<p style="' + F + 'font-size:12px;color:#888;margin-top:18px">Bu e-posta her pazartesi sabahı otomatik gönderilir. Haftalık izin günleri ve saha günleri "gelmedi" sayılmaz.</p></div>';
  epostaGonder_((deneme ? '[Deneme] ' : '') + 'Haftalık mesai özeti · ' + trT(bas) + ' – ' + trT(bit), h);
  return { bas: bas, bit: bit, kisi: liste.length };
}

/** Menü/editör: bu haftanın (Pazartesi–dün) özetini deneme olarak hemen gönderir */
function haftalikOzetDene() {
  var bugun = bugunStr_(), bas = haftaBasi_(bugun), bit = gunEkle_(bugun, -1);
  if (bit < bas) { bas = gunEkle_(bas, -7); bit = gunEkle_(bas, 6); }
  return haftalikEposta_(bas, bit, true);
}

function aylikEposta_() {
  var sonuc = raporlariGuncelle();
  var gecenAyBit = gunEkle_(sonuc.bugun.substring(0, 8) + '01', -1);
  var ay = gecenAyBit.substring(0, 7);
  var satir = sonuc.gun.filter(function (r) { return r.tarih.substring(0, 7) === ay; });
  var html = '<h2 style="font-family:Arial">Aylık mesai özeti: ' + ayYazi_(ay) + '</h2>' + tabloHtml_(DONEM_BASLIK, donemOzet_(satir));
  epostaGonder_('Aylık mesai özeti — ' + ayYazi_(ay), html);
}

function gunlukEposta_() {
  var sonuc = raporlariGuncelle();
  var bugunkuler = sonuc.gun.filter(function (r) { return r.tarih === sonuc.bugun; });
  var satir = bugunkuler.map(function (r) { return [r.ad, r.ofis, r.giris === null ? '—' : dkSaat_(r.giris), r.durum, r.uyari.join('; ')]; });
  var gelmeyen = bugunkuler.filter(function (r) { return r.giris === null && (r.durum === 'GELMEDİ' || r.durum.indexOf('HENÜZ GELMEDİ') === 0); }).length;
  var gec = bugunkuler.filter(function (r) { return r.gec > 0; }).length;
  epostaGonder_('Bugün (' + sonuc.bugun + '): ' + gelmeyen + ' kişi gelmedi, ' + gec + ' kişi geç',
    '<h2 style="font-family:Arial">Bugünün durumu</h2>' + tabloHtml_(['Çalışan', 'Ofis', 'Giriş', 'Durum', 'Uyarı'], satir));
}

/* =========================================================
 *  Çalışana hatırlatma e-postaları (15 dakikada bir kontrol)
 * ========================================================= */

function epostaGecerli_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim()); }

function hatirlatmaKontrol() {
  ayarBellekSifirla_();
  var ayar = ayarlar_();
  if (!ayar.hatirlatmaGiris && !ayar.hatirlatmaCikis) return 0;
  var an = simdi_();
  var bugun = bugunStr_(an);
  var dk = saatDk_(fmt_(an, 'HH:mm'));
  if (ayar.sistemBaslangic && bugun < ayar.sistemBaslangic) return 0;
  if (ayar.gunler.indexOf(haftaGunu_(bugun)) < 0) return 0;
  var tt = tatiller_()[bugun];
  if (tt && !tt.yarim) return 0;

  var ofisler = ofisler_();
  var props = PropertiesService.getScriptProperties();
  // Her ofis kendi mesai saatine göre: giriş = başlangıç + X dk, çıkış = bitiş + Y dk (arife: 13:00 + Y)
  var plan = {};
  function ofisPlani(kod) {
    if (plan[kod]) return plan[kod];
    var ms = mesaiSaati_(ayar, ofisler[kod]);
    var gS = ms.bas + ayar.hatirlatmaGirisDk;
    var cS = ((tt && tt.yarim) ? Math.min(ms.bit, 13 * 60) : ms.bit) + ayar.hatirlatmaCikisDk;
    var gKey = 'hat_g_' + bugun + '_' + kod, cKey = 'hat_c_' + bugun + '_' + kod;
    // Sadece saatinden sonraki birkaç saat içinde (tetikleyici gecikirse bile geç saatte gönderme)
    var p = {
      giris: ayar.hatirlatmaGiris && dk >= gS && dk < gS + 180 && !props.getProperty(gKey),
      cikis: ayar.hatirlatmaCikis && dk >= cS && dk < cS + 240 && !props.getProperty(cKey)
    };
    // Önce işaretle: bir hata olursa aynı gün ikinci kez gönderilmesin
    if (p.giris) props.setProperty(gKey, '1');
    if (p.cikis) props.setProperty(cKey, '1');
    plan[kod] = p;
    return p;
  }

  var izin = izinler_();
  var tumK = null, bugunKayit = null, tatilListe = tatiller_();
  var gonderilen = 0;
  calisanlar_().forEach(function (c) {
    if (!c.aktif || c.test || !epostaGecerli_(c.email)) return;
    var p = ofisPlani(c.ofis || '-');
    if (!p.giris && !p.cikis) return;
    var izinli = izin.some(function (z) { return z.ad === metinNormal_(c.ad) && bugun >= z.bas && bugun <= z.bit; });
    if (izinli) return;
    if (!tumK) { tumK = tumKayitlar_(); bugunKayit = tumK.filter(function (k) { return k.tarih === bugun; }); }
    var ks = bugunKayit.filter(function (k) { return k.ad === c.ad; });
    var girisVar = ks.some(function (k) { return k.tur === TUR.GIRIS; });
    var cikisVar = ks.some(function (k) { return k.tur === TUR.CIKIS; });
    try {
      // Mesai başlangıcından sonra girişi yoksa her gün hatırlatılır (e-postada "izinliyseniz dikkate almayın" yazar).
      // İzinler sayfasına yazılmış izinlerde zaten gönderilmez.
      if (p.giris && !girisVar) { hatirlatmaGonder_(c, 'giris'); gonderilen++; }
      if (p.cikis && girisVar && !cikisVar) { hatirlatmaGonder_(c, 'cikis'); gonderilen++; }
    } catch (e) { console.error('Hatırlatma gönderilemedi: ' + c.ad + ' — ' + e); }
  });
  return gonderilen;
}

function hatirlatmaGonder_(c, tur) {
  var link = SAYFA_ADRESI + '?o=' + encodeURIComponent(c.ofis);
  var giris = tur === 'giris';
  var konu = giris ? 'Hatırlatma: mesai girişinizi okutmadınız' : 'Hatırlatma: çıkarken mesai çıkışınızı okutun';
  var metin = giris
    ? 'Bugün henüz mesai girişiniz görünmüyor. Ofisteyseniz lütfen QR kodu okutun ya da aşağıdaki bağlantıdan giriş yapın.'
    : 'Bugün girişiniz var ama çıkışınız görünmüyor. Ofisten çıkarken lütfen QR kodu okutun ya da aşağıdaki bağlantıdan çıkış yapın.';
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#202124;line-height:1.5">' +
    '<p>Merhaba ' + esc(c.ad) + ',</p><p>' + esc(metin) + '</p>' +
    '<p><a href="' + link + '" style="display:inline-block;background:#1f3a5f;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">' +
    (giris ? 'Giriş yap' : 'Çıkış yap') + '</a></p>' +
    '<p style="color:#5f6368;font-size:13px">Bağlantı yalnızca telefondan ve ofisteyken çalışır. Bugün izinliyseniz bu mesajı dikkate almayın.</p>' +
    '<p style="color:#5f6368;font-size:12px">Shelton · Mesai Takip (otomatik mesaj)</p></div>';
  MailApp.sendEmail({ to: c.email, subject: konu, htmlBody: html, name: 'Shelton Mesai' });
}

/* =========================================================
 *  Menü ve kurulum
 * ========================================================= */

function onOpen() {
  try { menuEkle_(); } catch (e) { console.log('Menü eklenemedi: ' + e); }
}

function menuEkle_() {
  SpreadsheetApp.getUi().createMenu('Mesai Takip')
    .addItem('Raporları şimdi güncelle', 'menuRaporGuncelle')
    .addItem('Haftalık özeti şimdi e-postayla gönder', 'menuHaftalikTest')
    .addItem('Boş kişisel kodları üret', 'menuKodUret')
    .addItem('Panel anahtarını yenile', 'menuPanelSirriYenile')
    .addSeparator()
    .addItem('Kurulum / onarım', 'kurulum')
    .addToUi();
}

function menuRaporGuncelle() {
  raporlariGuncelle();
  uiMesaj_('Raporlar güncellendi.');
}

function menuHaftalikTest() {
  haftalikOzetDene();
  uiMesaj_('Haftalık özet ' + ayarlar_().email + ' adresine gönderildi.');
}

function menuKodUret() {
  var n = kodlariTamamla_();
  uiMesaj_(n ? n + ' çalışana yeni kişisel kod verildi.' : 'Kodu boş çalışan yok.');
}

function uiMesaj_(m) {
  try { SpreadsheetApp.getUi().alert(m); } catch (e) { console.log(m); }
}

function kodlariTamamla_() {
  var sh = sayfa_(SAYFA.CAL);
  var son = sh.getLastRow();
  if (son < 2) return 0;
  var v = sh.getRange(2, 1, son - 1, 4).getValues();
  var kullanilan = {}, n = 0;
  v.forEach(function (r) { var k = String(r[2] || '').replace(/\D/g, ''); if (k) kullanilan[k] = true; });
  for (var i = 0; i < v.length; i++) {
    if (!String(v[i][0] || '').trim()) continue;
    var mevcut = String(v[i][2] || '').replace(/\D/g, '');
    if (mevcut.length === 6) continue;
    var kod;
    do { kod = String(100000 + Math.floor(Math.random() * 900000)); } while (kullanilan[kod]);
    kullanilan[kod] = true;
    sh.getRange(i + 2, 3).setNumberFormat('@').setValue(kod);
    if (!String(v[i][3] || '').trim()) sh.getRange(i + 2, 4).setValue('EVET');
    n++;
  }
  return n;
}

function sayfaHazirla_(ad, baslik, genislikler) {
  var ss = ss_();
  var sh = ss.getSheetByName(ad);
  if (!sh) sh = ss.insertSheet(ad);
  sh.getRange(1, 1, 1, baslik.length).setValues([baslik])
    .setFontWeight('bold').setBackground('#1f3a5f').setFontColor('#ffffff').setWrap(true);
  sh.setFrozenRows(1);
  if (genislikler) for (var i = 0; i < genislikler.length; i++) sh.setColumnWidth(i + 1, genislikler[i]);
  return sh;
}

function kurulum() {
  ayarBellekSifirla_();
  var ss = ss_();
  ss.setSpreadsheetTimeZone(TZ);

  var shAyar = sayfaHazirla_(SAYFA.AYAR, BASLIK.AYAR, [170, 230, 200, 460]);
  var shOfis = sayfaHazirla_(SAYFA.OFIS, BASLIK.OFIS, [120, 160, 110, 110, 320, 150, 150, 200]);
  var shCal = sayfaHazirla_(SAYFA.CAL, BASLIK.CAL, [140, 100, 110, 170, 200, 200, 150, 230, 160, 120, 220, 170]);
  var shKayit = sayfaHazirla_(SAYFA.KAYIT, BASLIK.KAYIT, [160, 95, 75, 110, 120, 120, 80, 190, 110, 120, 220, 120, 160]);
  sayfaHazirla_(SAYFA.GUN, BASLIK.GUN, [95, 90, 110, 130, 60, 60, 105, 95, 105, 105, 200, 380]);
  sayfaHazirla_(SAYFA.AY, BASLIK.AY, [110, 110, 120, 70, 85, 100, 80, 115, 130, 110, 110, 140, 120, 125, 140, 125]);
  var shTatil = sayfaHazirla_(SAYFA.TATIL, BASLIK.TATIL, [140, 320, 130]);
  var shIzin = sayfaHazirla_(SAYFA.IZIN, BASLIK.IZIN, [130, 160, 160, 130, 260, 200, 150]);
  sayfaHazirla_(SAYFA.YETKILI, BASLIK.YETKILI, [140, 320, 150, 260, 170, 190, 200]);
  var shCihaz = sayfaHazirla_(SAYFA.CIHAZ, BASLIK.CIHAZ, [150, 120, 330, 260, 300, 220]);

  // Metin olarak kalması gereken sütunlar (Sheets otomatik tarih/saat çevirmesin)
  shAyar.getRange('C:C').setNumberFormat('@');
  shCal.getRange('B:C').setNumberFormat('@');
  shKayit.getRange('A:C').setNumberFormat('@');
  shTatil.getRange('A:A').setNumberFormat('@');
  shIzin.getRange('B:C').setNumberFormat('@');
  shCihaz.getRange('A:A').setNumberFormat('@');

  // Ayarlar: eksik anahtarları ekle, mevcut değerlere dokunma
  var mevcut = {};
  if (shAyar.getLastRow() >= 2) {
    shAyar.getRange(2, 1, shAyar.getLastRow() - 1, 3).getValues().forEach(function (r, i) { if (r[0]) mevcut[r[0]] = { satir: i + 2, deger: r[2] }; });
  }
  var yarin = gunEkle_(bugunStr_(), 1);
  while (ayarlar_GunuMu_(yarin) === false) yarin = gunEkle_(yarin, 1);
  var eposta = '';
  try { eposta = Session.getEffectiveUser().getEmail() || ''; } catch (e) { }
  VARSAYILAN_AYAR.forEach(function (a) {
    var deger = a[2];
    if (a[0] === 'sistem_baslangic') deger = yarin;
    if (a[0] === 'rapor_email') deger = eposta;
    if (a[0] === 'yonetici_anahtari') deger = rastgeleAnahtar_(8);
    if (!mevcut[a[0]]) satirEkle_(shAyar, [a[0], a[1], deger, a[3]]);
    else if (mevcut[a[0]].deger === '' && deger !== '') shAyar.getRange(mevcut[a[0]].satir, 3).setValue(deger);
  });
  ayarBellekSifirla_();

  if (shOfis.getLastRow() < 2) {
    shOfis.getRange(2, 1, 2, 5).setValues([
      ['atakoy', 'Ataköy Ofis', 40.99162, 28.835237, 'Nef 22 Ataköy — yaklaşık konum; telefonla kesinleştirilebilir'],
      ['atasehir', 'Ataşehir Ofis', 40.993975, 29.122676, 'Metropol İstanbul — yaklaşık konum; telefonla kesinleştirilebilir']
    ]);
  }

  if (shCal.getLastRow() < 2) {
    var ilk = [['Ozan', 'atakoy'], ['Kübra', 'atakoy'], ['Şilan', 'atakoy'], ['Can', 'atakoy'],
      ['Barış', 'atasehir'], ['Tayfun', 'atasehir'], ['Beyza', 'atasehir']];
    shCal.getRange(2, 1, ilk.length, 4).setValues(ilk.map(function (r) { return [r[0], r[1], '', 'EVET']; }));
    shCal.getRange(2 + ilk.length, 1, 1, 4).setValues([['Test Kullanıcısı', 'atakoy', '', 'TEST']]);
  }
  kodlariTamamla_();
  shCal.hideColumns(5, 2);
  shCal.showColumns(9);
  shCal.hideColumns(10);

  if (shTatil.getLastRow() < 2) {
    var tatil = [
      ['2027-03-09', 'Ramazan Bayramı 1. gün', 'TAM'],
      ['2027-03-10', 'Ramazan Bayramı 2. gün', 'TAM'],
      ['2027-03-11', 'Ramazan Bayramı 3. gün', 'TAM'],
      ['2027-04-23', 'Ulusal Egemenlik ve Çocuk Bayramı', 'TAM'],
      ['2027-05-01', 'Emek ve Dayanışma Günü', 'TAM'],
      ['2027-05-16', 'Kurban Bayramı 1. gün', 'TAM'],
      ['2027-05-17', 'Kurban Bayramı 2. gün', 'TAM'],
      ['2027-05-18', 'Kurban Bayramı 3. gün', 'TAM'],
      ['2027-05-19', 'Kurban Bayramı 4. gün / 19 Mayıs', 'TAM'],
      ['2027-07-15', 'Demokrasi ve Millî Birlik Günü', 'TAM'],
      ['2027-08-30', 'Zafer Bayramı', 'TAM'],
      ['2027-10-29', 'Cumhuriyet Bayramı', 'TAM']
    ];
    shTatil.getRange(2, 1, tatil.length, 3).setValues(tatil);
  }

  // Varsayılan boş sayfayı kaldır
  ['Sayfa1', 'Sheet1'].forEach(function (ad) {
    var s = ss.getSheetByName(ad);
    if (s && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });

  // Sayfa sırası
  [SAYFA.GUN, SAYFA.AY, SAYFA.KAYIT, SAYFA.CAL, SAYFA.IZIN, SAYFA.TATIL, SAYFA.OFIS, SAYFA.AYAR, SAYFA.CIHAZ].forEach(function (ad, i) {
    var s = ss.getSheetByName(ad);
    if (s) { ss.setActiveSheet(s); ss.moveActiveSheet(i + 1); }
  });

  // Saatlik tetikleyici (tekrar kurulumda çoğalmasın)
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'saatlikIs') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('saatlikIs').timeBased().everyHours(1).create();

  // Hatırlatma e-postaları için 15 dakikalık kontrol
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'hatirlatmaKontrol') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('hatirlatmaKontrol').timeBased().everyMinutes(15).create();

  // Tablo açılınca "Mesai Takip" menüsü (bağımsız proje olduğu için kurulabilir tetikleyici)
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'onOpen') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('onOpen').forSpreadsheet(ss.getId()).onOpen().create();

  raporlariGuncelle();
  ss.setActiveSheet(ss.getSheetByName(SAYFA.CAL));
  uiMesaj_('Kurulum tamamlandı. Sıradaki adım: Dağıt > Yeni dağıtım > Web uygulaması.');
  return 'ok';
}

/** Kurulum sırasında, ayarlar henüz okunamıyorsa varsayılan çalışma günleriyle kontrol */
function ayarlar_GunuMu_(tarih) {
  var g = [1, 2, 3, 4, 5];
  try { g = ayarlar_().gunler; } catch (e) { }
  return g.indexOf(haftaGunu_(tarih)) >= 0;
}


/* ==== PANEL İÇİN SALT OKUNUR RAPOR UCU (panel.sheltonapp.com) ====
 * Tabloya hiçbir şey yazmaz; yalnızca hesaplanmış günlük satırları döndürür.
 * Burada anahtarın kendisi değil, yalnızca SHA-256 özeti durur.
 */
var PANEL_SIRRI_OZET = 'a2e71f26ddb6c930c77b6fe485e738620d532b9fa886c2a2f4d2dce2bd01eb2e';

// K4 (1.20): eski anahtar panelin GitHub deposunda açık durduğu için artık GEÇERSİZ. Yeni anahtarın özeti
// Komut Dosyası Özellikleri'nde ('panel_sirri_ozet') durur; menüden "Panel anahtarını yenile" ile üretilir.
function panelYetkili_(sir) {
  sir = String(sir || '');
  if (sir.length < 32) return false;
  var ozet = PropertiesService.getScriptProperties().getProperty('panel_sirri_ozet');
  if (!ozet || ozet === PANEL_SIRRI_OZET) return false;
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sir, Utilities.Charset.UTF_8);
  var h = b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
  return h === ozet;
}
/** Menü: yeni panel anahtarı üretir, özetini saklar ve anahtarı YALNIZCA BİR KEZ ekranda gösterir (Cloudflare'e girilecek). */
function menuPanelSirriYenile() {
  var ui = SpreadsheetApp.getUi();
  var cevap = ui.alert('Panel anahtarını yenile', 'Yeni anahtar üretilecek; eski anahtar hemen geçersiz olur ve panel.sheltonapp.com yeni anahtar Cloudflare\'e girilene kadar mesai verisini göremez. Devam edilsin mi?', ui.ButtonSet.YES_NO);
  if (cevap !== ui.Button.YES) return;
  var sir = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sir, Utilities.Charset.UTF_8);
  var h = b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
  PropertiesService.getScriptProperties().setProperty('panel_sirri_ozet', h);
  olayYaz_('(yönetici)', 'Panel anahtarı yenilendi', '', '', '');
  var html = HtmlService.createHtmlOutput('<div style="font-family:Arial;font-size:14px;line-height:1.5"><p>Bu anahtarı kopyalayıp Cloudflare\'de <b>shelton-panel</b> → Settings → Variables and Secrets bölümüne <b>MESAI_PANEL_SIRRI</b> adıyla <b>Secret</b> olarak girin. Bu pencere kapanınca anahtar bir daha gösterilmez.</p>' +
    '<p><input style="width:100%;font-family:monospace;font-size:13px;padding:6px" readonly value="' + sir + '" onclick="this.select()"></p></div>').setWidth(520).setHeight(200);
  ui.showModalDialog(html, 'Yeni panel anahtarı');
}

function panelRapor_(istek) {
  if (!panelYetkili_(istek.sir)) return { ok: false, hata: 'Yetkisiz.' };
  var ayar = ayarlar_(), an = simdi_(), bugun = bugunStr_(an), simdiDk = saatDk_(fmt_(an, 'HH:mm'));
  var bas = tarihNormal_(istek.bas) || bugun, bit = tarihNormal_(istek.bit) || bugun;
  if (bit < bas) { var x = bas; bas = bit; bit = x; }
  if (gunEkle_(bas, 62) < bit) bas = gunEkle_(bit, -62);
  var ofisler = ofisler_(), cal = calisanlar_();
  var satirlar = gunlukHesapla_(ayar, cal, ofisler, tatiller_(), izinler_(), tumKayitlar_(), bugun, simdiDk)
    .filter(function (r) { return r.tarih >= bas && r.tarih <= bit; })
    .map(function (r) {
      return { tarih: r.tarih, gun: r.gun, ad: r.ad, ofis: r.ofis, giris: r.giris, cikis: r.cikis, sure: r.sure,
        gec: r.gec, erken: r.erken, fazla: r.fazla, durum: r.durum, uyari: r.uyari };
    });
  var calisanlar = cal.filter(function (c) { return !c.test; }).map(function (c) {
    return { ad: c.ad, aktif: c.aktif, ofis: c.ofisListe.map(function (k) { return ofisler[k] ? ofisler[k].ad : k; }).join(' / ') };
  });
  return { ok: true, bugun: bugun, guncelleme: fmt_(an, 'dd.MM.yyyy HH:mm'), calisanlar: calisanlar, satirlar: satirlar, yonetim: istek.yonetim ? panelYonetimVerisi_() : undefined };
}

/* =========================================================
 *  Panel (panel.sheltonapp.com) yönetim işlemleri — panelYaz
 *  Kimlik: panelRapor ile aynı gizli anahtar (PANEL_SIRRI_OZET).
 *  QR giriş/çıkış (kayit, okut) akışına dokunmaz; yalnızca Çalışanlar, İzinler, Ofisler sayfalarına yazar.
 *  doPost'a eklenecek satır (panelRapor satırının hemen altına):
 *    if (islem === 'panelYaz') return json_(kilitle_(function () { return panelYaz_(istek); }));
 * ========================================================= */
function panelYaz_(istek) {
  if (!panelYetkili_(istek.sir)) return { ok: false, hata: 'Yetkisiz.' };
  var v = istek.veri || {}, tur = String(istek.tur || '');
  var temiz = function (s, n) { return String(s === null || s === undefined ? '' : s).replace(/[\r\n\t]+/g, ' ').trim().substring(0, n || 80); };
  var cal = calisanlar_();
  var calBul = function (ad) { var n = metinNormal_(ad); for (var i = 0; i < cal.length; i++) if (metinNormal_(cal[i].ad) === n) return cal[i]; return null; };
  var ofisler = ofisler_();
  var ofisGecerli = function (liste) { return liste.length > 0 && liste.every(function (k) { return !!ofisler[k]; }); };

  // K5 (1.20): panelden yapılan her değişiklik kimin yaptığıyla Cihaz Kayıtları'na yazılır; izinler izin ekranıyla aynı kurallardan geçer.
  var yapan = temiz(v.yapan, 60) || 'Panel';
  if (tur === 'izinEkle') {
    var c = calBul(v.ad); if (!c) return { ok: false, hata: 'Çalışan bulunamadı.' };
    var bugunP = bugunStr_(), ayarP = ayarlar_();
    var b = tarihNormal_(v.bas), e = tarihNormal_(v.bit) || b;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) return { ok: false, hata: 'Tarihler geçersiz.' };
    var turP = temiz(v.tur, 40) || 'İzin';
    if (PANEL_IZIN_TURLERI.indexOf(turP) < 0 && IZIN_TURLERI.indexOf(turP) < 0) return { ok: false, hata: 'İzin türü geçersiz.' };
    if (haftalikTur_(turP)) e = b;
    if (e < b) return { ok: false, hata: 'Bitiş tarihi başlangıçtan önce olamaz.' };
    if (b < gunEkle_(bugunP, -31)) return { ok: false, hata: 'Panelden en fazla 31 gün geriye izin girilebilir.' };
    if (b > gunEkle_(bugunP, 366)) return { ok: false, hata: 'En fazla 1 yıl sonrasına izin girilebilir.' };
    var gunP = 0; for (var dP = b; dP <= e; dP = gunEkle_(dP, 1)) { gunP++; if (gunP > 60) return { ok: false, hata: 'Tek seferde en fazla 60 günlük izin girilebilir.' }; }
    var mevcutP = izinSatirlari_().filter(function (z) { return metinNormal_(z.ad) === metinNormal_(c.ad); });
    var cakP = mevcutP.filter(function (z) { return z.bas <= e && z.bit >= b; })[0];
    if (cakP) return { ok: false, hata: c.ad + ' için bu tarihlerde zaten kayıt var: ' + cakP.tur + ' (' + cakP.bas + (cakP.bit !== cakP.bas ? ' – ' + cakP.bit : '') + ').' };
    if (haftalikTur_(turP) && ayarP.haftalikIzin > 0) {
      var hbP = haftaBasi_(b), heP = gunEkle_(hbP, 6);
      if (mevcutP.filter(function (z) { return haftalikTur_(z.tur) && z.bas >= hbP && z.bas <= heP; }).length >= ayarP.haftalikIzin)
        return { ok: false, hata: c.ad + ' bu hafta haftalık izin hakkını (' + ayarP.haftalikIzin + ' gün) zaten kullanmış.' };
    }
    var noP = 'IZ' + fmt_(simdi_(), 'yyyyMMddHHmmss') + Math.floor(Math.random() * 900 + 100);
    satirEkle_(sayfa_(SAYFA.IZIN), [c.ad, b, e, turP, '', 'Panel: ' + yapan + ' · ' + fmt_(simdi_(), 'yyyy-MM-dd HH:mm'), noP]);
    olayYaz_(c.ad, 'İzin eklendi (panel): ' + turP + ' ' + b + (e !== b ? '–' + e : ''), '', 'Ekleyen: ' + yapan, '');
    return { ok: true, no: noP };
  }
  if (tur === 'izinSil') {
    var sh = sayfa_(SAYFA.IZIN), satir = parseInt(v.satir, 10);
    if (!(satir >= 2) || satir > sh.getLastRow()) return { ok: false, hata: 'İzin satırı bulunamadı.' };
    var r = sh.getRange(satir, 1, 1, 4).getValues()[0];
    if (metinNormal_(r[0]) !== metinNormal_(v.ad) || tarihNormal_(r[1]) !== tarihNormal_(v.bas)) return { ok: false, hata: 'İzin kaydı değişmiş; sayfayı yenileyip tekrar deneyin.' };
    sh.deleteRow(satir);
    olayYaz_(String(r[0]).trim(), 'İzin kaydı silindi (panel): ' + String(r[3] || 'İzin') + ' ' + tarihNormal_(r[1]) + (tarihNormal_(r[2]) && tarihNormal_(r[2]) !== tarihNormal_(r[1]) ? '–' + tarihNormal_(r[2]) : ''), '', 'Silen: ' + yapan, '');
    return { ok: true };
  }
  if (tur === 'calisanEkle') {
    var ad = temiz(v.ad, 60), ofisListe = ofisListesi_(v.ofis);
    if (!ad) return { ok: false, hata: 'Ad zorunlu.' };
    if (calBul(ad)) return { ok: false, hata: 'Bu adla bir çalışan zaten var.' };
    if (!ofisGecerli(ofisListe)) return { ok: false, hata: 'Ofis seçin.' };
    var kodlar = cal.map(function (x) { return x.kod; }), kod;
    do { kod = guvenliKod_(); } while (kodlar.indexOf(kod) >= 0);
    satirEkle_(sayfa_(SAYFA.CAL), [ad, ofisListe.join(', '), kod, 'EVET']);
    olayYaz_(ad, 'Çalışan eklendi (panel)', '', 'Ekleyen: ' + yapan, '');
    return { ok: true, kod: kod };
  }
  if (tur === 'calisanGuncelle') {
    var sh2 = sayfa_(SAYFA.CAL), s2 = parseInt(v.satir, 10);
    if (!(s2 >= 2) || s2 > sh2.getLastRow()) return { ok: false, hata: 'Çalışan satırı bulunamadı.' };
    if (metinNormal_(sh2.getRange(s2, 1).getValue()) !== metinNormal_(v.ad)) return { ok: false, hata: 'Çalışan listesi değişmiş; sayfayı yenileyip tekrar deneyin.' };
    var ol = ofisListesi_(v.ofis);
    if (!ofisGecerli(ol)) return { ok: false, hata: 'Ofis seçin.' };
    var eskiOfis = String(sh2.getRange(s2, 2).getDisplayValue()), eskiAktif = String(sh2.getRange(s2, 4).getDisplayValue());
    sh2.getRange(s2, 2).setNumberFormat('@').setValue(ol.join(', '));
    sh2.getRange(s2, 4).setNumberFormat('@').setValue(v.aktif ? 'EVET' : 'HAYIR');
    olayYaz_(String(v.ad), 'Çalışan güncellendi (panel)', '', 'Ofis: ' + eskiOfis + ' → ' + ol.join(', ') + ' · Aktif: ' + eskiAktif + ' → ' + (v.aktif ? 'EVET' : 'HAYIR') + ' · Yapan: ' + yapan, '');
    return { ok: true };
  }
  if (tur === 'ofisSaat') {
    var o = ofisler[metinNormal_(v.kod)]; if (!o) return { ok: false, hata: 'Ofis bulunamadı.' };
    var bas = saatDk_(v.bas), bit = saatDk_(v.bit);
    if (bas === null || bit === null || bit <= bas) return { ok: false, hata: 'Saatler geçersiz (başlangıç bitişten önce olmalı).' };
    var sh3 = sayfa_(SAYFA.OFIS);
    sh3.getRange(o.satir, 6, 1, 2).setNumberFormat('@').setValues([[dkSaat_(bas), dkSaat_(bit)]]);
    olayYaz_('(yönetici)', 'Ofis saatleri değişti (panel): ' + o.ad, '', dkSaat_(bas) + '–' + dkSaat_(bit) + ' · Yapan: ' + yapan, '');
    return { ok: true };
  }
  return { ok: false, hata: 'Bilinmeyen işlem.' };
}

/** panelRapor_ yanıtına eklenecek yönetim verisi (satır numaralarıyla). */
function panelYonetimVerisi_() {
  var sh = sayfa_(SAYFA.IZIN), son = sh.getLastRow(), izin = [];
  if (son >= 2) {
    var v = sh.getRange(2, 1, son - 1, 4).getValues();
    for (var i = 0; i < v.length; i++) {
      var b = tarihNormal_(v[i][1]); if (!v[i][0] || !b) continue;
      izin.push({ satir: i + 2, ad: String(v[i][0]).trim(), bas: b, bit: tarihNormal_(v[i][2]) || b, tur: String(v[i][3] || 'İzin') });
    }
  }
  var ofisler = ofisler_(), ayar = ayarlar_();
  return {
    izinler: izin,
    calisanSatirlari: calisanlar_().filter(function (c) { return !c.test; }).map(function (c) { return { satir: c.satir, ad: c.ad, ofisKod: c.ofisListe.join(', '), aktif: c.aktif, kod: c.kod }; }),
    ofisler: Object.keys(ofisler).map(function (k) { var s = mesaiSaati_(ayar, ofisler[k]); return { kod: k, ad: ofisler[k].ad, bas: dkSaat_(s.bas), bit: dkSaat_(s.bit) }; })
  };
}

/* =========================================================
 *  1.20 yardımcıları
 * ========================================================= */
var PANEL_IZIN_TURLERI = ['Haftalık izin', 'Yıllık izin', 'Rapor', 'Mazeret izni', 'Ücretsiz izin', 'Görevli'];

/** Tahmin edilemeyen 6 haneli kod (Math.random yerine) */
function guvenliKod_() {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  var n = 0;
  for (var i = 0; i < 6; i++) n = (n * 256 + ((b[i] + 256) % 256)) % 900000;
  return String(100000 + n);
}

/* ---- K3: telefon değişikliği için yönetici onayı ---- */
function telOnayAnahtar_(ad) {
  return 'telOnay_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, metinNormal_(ad))).substring(0, 20);
}
function telOnayVar_(ad) {
  var son = PropertiesService.getScriptProperties().getProperty(telOnayAnahtar_(ad));
  return !!son && fmt_(simdi_(), 'yyyyMMddHHmm') <= son;
}
function telOnaySil_(ad) { PropertiesService.getScriptProperties().deleteProperty(telOnayAnahtar_(ad)); }
function telOnayLinki_(ad) {
  var son = fmt_(new Date(simdi_().getTime() + 3 * 86400000), 'yyyyMMddHHmm'), url = '';
  try { url = ScriptApp.getService().getUrl(); } catch (e) { url = ''; }
  if (!url) return '';
  return url + '?telOnay=' + encodeURIComponent(ad) + '&s=' + son + '&h=' + onayImza_('tel|' + ad, son);
}
/** İki adımlı: önce açıklama, "Onayla" düğmesiyle kesinleşir */
function telOnayIsle_(p) {
  var ad = String(p.telOnay || ''), son = String(p.s || ''), h = String(p.h || '');
  if (!/^\d{12}$/.test(son) || h !== onayImza_('tel|' + ad, son)) return onaySayfa_('Bağlantı geçersiz', 'Bu onay bağlantısı geçerli değil.');
  if (fmt_(simdi_(), 'yyyyMMddHHmm') > son) return onaySayfa_('Bağlantının süresi doldu', 'Onay bağlantıları 3 gün geçerlidir. Kişi kodunu tekrar girerse yeni bir onay e-postası gelir.');
  var c = calisanlar_().filter(function (x) { return x.ad === ad; })[0];
  if (!c) return onaySayfa_('Çalışan bulunamadı', ad + ' adlı çalışan artık listede yok.');
  if (String(p.kesin || '') !== '1') {
    var url = ''; try { url = ScriptApp.getService().getUrl(); } catch (e) {}
    return onaySayfa_('Telefon değişikliği onayı', ad + ' kişisel koduyla yeni bir telefona ya da tarayıcıya kaydolmak istedi. Bunu gerçekten ' + ad + ' yaptıysa onaylayın; 24 saat içinde kodunu tekrar girdiğinde yeni telefonu kaydedilir ve eski kayıt iptal olur.',
      { url: url + '?telOnay=' + encodeURIComponent(ad) + '&s=' + son + '&h=' + h + '&kesin=1', yazi: ad + ' için onayla' });
  }
  return kilitle_(function () {
    PropertiesService.getScriptProperties().setProperty(telOnayAnahtar_(ad), fmt_(new Date(simdi_().getTime() + 86400000), 'yyyyMMddHHmm'));
    olayYaz_(ad, 'Yönetici telefon değişikliğini onayladı (24 saat geçerli)', '', '', '');
    return onaySayfa_('Onaylandı', ad + ' 24 saat içinde kişisel kodunu tekrar girdiğinde yeni telefonu kaydedilecek.');
  });
}
/** Çalışanın kendi e-postasına bilgi (Çalışanlar sayfasında e-posta varsa) */
function calisanaBildir_(c, konu, metin) {
  if (!c || !epostaGecerli_(c.email)) return;
  try {
    var esc = function (x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    MailApp.sendEmail({ to: c.email, subject: konu, name: 'Shelton Mesai',
      htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5"><p>Merhaba ' + esc(c.ad) + ',</p><p>' + esc(metin) + '</p><p style="color:#5f6368;font-size:12px">Shelton · Mesai Takip (otomatik mesaj)</p></div>' });
  } catch (e) { console.log('Çalışana e-posta gönderilemedi: ' + e); }
}

/* ---- Hız (1.20): yazma yanıtı güncel listeyi de taşır, sayfa ikinci bir istek beklemez ---- */
/** İzin ekleme/silme başarılıysa güncel izin listesini aynı yanıta ekler (yönetim sayfası izinPanel'i ayrıca çağırmaz). */
function izinListesiEkle_(r, istek) {
  if (r && r.ok) { try { var p = izinPanel_(istek); if (p && p.ok) r.izin = p; } catch (e) {} }
  return r;
}
/** Panelden yazma başarılıysa güncel yönetim verisini aynı yanıta ekler. */
function yonetimEkle_(r) {
  if (r && r.ok) { try { r.yonetim = panelYonetimVerisi_(); } catch (e) {} }
  return r;
}
/** Panel yönetim sayfası için hafif okuma: günlük mesai hesabı yapılmaz (panelRapor + yonetim yerine). */
function panelYonetim_(istek) {
  if (!panelYetkili_(istek.sir)) return { ok: false, hata: 'Yetkisiz.' };
  return { ok: true, yonetim: panelYonetimVerisi_() };
}

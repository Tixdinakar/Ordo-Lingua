# Ordo Lingua: bakım notları (Claude için)

Buğra'nın dil öğrenme uygulaması (24 Ara 2026, "MedLock/Duolingo vari bir sistem"). İlk dil Latince; sonra Rusça (2027 yazı) ve İtalyanca (2028 yazı). İngilizce için şimdilik ders planı yok. Uzun vadeli plan Claude belgesinde: "Dil Planı 2026–2029".
Depo: `Tixdinakar/Ordo-Lingua` (25 Ara 2026'da Buğra açtı; önce `Astronomican/dil/` altındaydı, eski geçmiş orada). Uygulamanın adı depodan: "Ordo Lingua". Kayıt yerlerinin adı (`dil`, `dil.`, `dil-`, "Dil senkron") değişmez, ilerleme onlara bağlı.
Logo Buğra'nın seçtiği resim (`arac/logo.png`); simgeler `python3 arac/simge.py` ile.

Cihazlar: Android telefon ve tablet, PC (Chrome tabanlı). Arayüz dili Türkçe, sen diliyle, kısa.

## Kesin kurallar
- Depo herkese açık. Anahtar, şifre, kişisel kayıt, başkasının metni **girmez**. Senkron anahtarı yalnız kullanıcının cihazında durur.
- **Latincenin doğruluğu Claude'un işidir, Buğra'nın değil** (24 Ara, Buğra: "ben dili bilmeden yanlışı nasıl bilicem"). Her kelime ve cümle `dogrula.py`den temiz çıkmadan yayımlanmaz; ondan Latince hatası bulması istenmez, uygulama da istemez ("Benimki de doğru" yalnız Türkçe çeviride çıkar). Ayrıntı: "Doğruluk denetimi".
- **İçerik özgündür.** Perek'in grameri ve Çevik'in videoları yalnız **konu sırası** için örnek alınır; cümle, örnek, açıklama ve tablo onlardan (Familia Romana, Duolingo vb. dahil) kopyalanmaz. Antik metinler serbest, modern baskıların notları ve çevirileri değil.
- **Kimlikler kalıcıdır**, ilerleme onlara bağlı: ders `la02-3` (ünite no + dersin `id`'si), kelime (`slug` ya da `id:`), gramer noktası (`f1-praes`), metin `la05-m`. Araya ders girerse `id: 2b` gibi yeni kimlik; var olan yeniden numaralanmaz. Silinen kimlik başka şeye verilmez.
- Aynı adreste (tixdinakar.github.io) MedLock ve atlas da var: yalnız `dil-` önbelleklerine, IndexedDB `dil`'e ve `dil.` anahtarlarına yazılır. (Tek okuma: Ayarlar'da anahtar kutusu boş bırakılıp "Senkronu aç"a basılırsa MedLock'un senkron anahtarı `ml.st` okunur.) MedLock'a ve atlasa dokunma; ortak kurallar `Tixdinakar/Astronomican` deposunda `UYUM.md`.
- Her değişiklikten sonra denetimler (aşağıda), sonra commit.

## Yapı
```
icerik/            elle yazılan kaynak (YAML)
  diller.yaml        diller: acik | plan | bekler
  la/kurs.yaml       iskelet: bölümler, üniteler, duraklar; dosyası olmayan ünite yolda "Sırada bekleyenler"de görünür
  la/oku/            uzun (antik) metinler: <id>.yaml (Latince + çeviri), sozluk.tsv, elle.yml; <id>.json'u oku.py yazar
  la/NN-ad.yaml      ünite: kaynak, noktalar, not, kelimeler, dersler, metin
  la/NNkM-ad.yaml    kelime paketi: NN. üniteden sonraki M. paket (aşağıda)
veri/              derlenmiş JSON (elle düzenlenmez)
denetim/           doğruluk denetimi: la.json (temiz çıkanlar, betik yazar), la-elle.yaml (gerekçeli istisnalar),
                   anlam.tsv (Türkçe anlam = sözlükteki İngilizcesi), familia-romana.tsv (kitabın dizinindeki yazım ve yer)
arac/              kur.py (derleyici), latince.py (çekim), turkce.py (Türkçe karşılıkların çekimi),
                   dogrula.py (doğruluk denetimi), kaynak.py (onun kaynaklarını indirir),
                   etiket.py (belirsiz biçimin etiketini bulur), aday.py (kelime paketleri için sıklık listesi),
                   birim.mjs, dene.mjs (denemeler), simge.py (uygulama simgeleri, logo.png'den), simge-yazi.py (metin madalyonlarının şekilleri)
js/cekirdek/       saf işlevler (ekran, ağ, kayıt bilmez; node'da denenir): tekrar (FSRS-6), metin (cevap denetimi),
                   latince (hece, vurgu, okunuş), alistirma (soru üreteci), oturum (ders, tekrar, sınav kurucu),
                   profil (birleştirme), puan (seri, puan), turkce (ekler), diller (dile özel ayarlar)
                   mors (Mors kodu: tablo, zamanlama, dersler, sorular)
js/                guncelle (yeni sürüm), manipl (Mors sesi, ışığı, basma düğmesi), ana (açılış, sekmeler), yon (gezinme, geri tuşu), depo (kayıt), senkron, ses, kurs (içerik yükleme),
                   durum (yoldaki adımlar), aciklama ("neden" metinleri), tas (yol döşemesi), yardim (arayüz araçları)
js/ekran/          yol, ders (soru ekranı + sonuç), not, okuma, tekrar, sozluk, ben (ilerleme + ayarlar), dil (dil seçimi),
                   mors (ders, tekrar, serbest: üç ekran bir dosyada),
                   denetim ("nasıl denetleniyor?" penceresi; dogrula.py değişirse oradaki sözler de)
```
Çatı ya da paket yok; ES modülleri olduğu gibi çalışır.

## Komutlar
```
python3 arac/kur.py            # içerik + kabuk damgası (sw.js › SURUM ve dosya listesi). Hata varsa hiçbir şey yazmaz
python3 arac/kaynak.py /home/claude/kaynak                        # denetimin kaynakları (oturum başına bir kez, ~1 dk)
KAYNAK=/home/claude/kaynak python3 arac/dogrula.py [-v]           # doğruluk denetimi (~20 sn); içerik değişince kur.py'den sonra
KAYNAK=/home/claude/kaynak python3 arac/dogrula.py sina           # denetimi dener: bilerek hata koyup kaçını yakaladığını sayar
KAYNAK=/home/claude/kaynak python3 arac/oku.py [-v]               # uzun metinlerin denetimi; sonra kur.py ve dogrula.py
python3 arac/kur.py denetle    # yalnız içerik denetimi
python3 arac/etiket.py [-y]    # belirsiz biçimlerin etiketini bulur, -y ile dosyaya işler
KAYNAK=/home/claude/kaynak python3 arac/aday.py [kaç]             # kursta olmayan sık kelimeler, çekimine göre
python3 arac/kur.py damga      # yalnız js/css/html değiştiyse
python3 arac/kur.py sayfa <boş klasör>     # claude.ai kopyasının dosyaları (denetlenmemiş içerik varsa hazırlamaz)
node arac/birim.mjs            # ~15 deneme; npm i ts-fsrs varsa (TSFSRS=<yol>) zamanlayıcıyı onunla karşılaştırır
PW=<playwright/index.js> CHROME=/usr/bin/google-chrome node arac/dene.mjs [foto klasörü] [senaryo]
```
`dene.mjs` uygulamayı gerçek tarayıcıda baştan sona kullanır (~5 dk): bütün dersler ve sınavlar, yanlış cevaplar, okuma, tekrar, geri tuşu, internetsiz, iki cihaz senkronu (taklit gist ve taklit claude.ai), ses, beş ekran boyutu, koyu tema. Sonda "sorun yok" yazmalı. Yeni soru türü eklersen `cevapla()`ya da ekle.

## Ünite yazmak
Yol bitti: Brundisium 369 (XX). XXI ve sonrası için yeni bir yol gerekiyor (aşağıda, 3. aşama). Bir ünite = bir gramer konusu; sıra `kurs.yaml`'da (XII'den sonra Perek'ten ayrılır, neden: Yol haritası). Önce o konuda ne öğretileceğini, sonra kelimeleri, sonra cümleleri yaz. Örnek kalıp: `icerik/la/05-birinci-cekim-isimler.yaml`.

```yaml
no: 6
kaynak: {perek: "konu adı", cevik: [{no: 6, ad: ..., url: ...}], familia: "15. bölüm (şahıs ekleri)"}
noktalar:                         # tekrar listesinde kelimelerden ayrı izlenen gramer konuları
  - {id: f2-praes, ad: "İkinci çekim, praesens", tur: fiil, sinif: "2", zaman: praes}
  - {id: i2-nom, ad: "...", tur: isim, sinif: "2", cins: mf, hal: [nom]}      # cins isteğe bağlı: m, f, n harfleri
not: |                            # ünite notu, küçük markdown: ## başlık · - liste · | tablo | · > LA = TR · ! uyarı
  *latince [vurgulu ek]* · **kalın** · {{fiil moneō praes}} · {{isim dominus}} · {{zamir ego tū}} · {{sifat bonus s}}
kelimeler:
  - {k: "moneō, monēre, monuī, monitum", a: [uyarmak], iz: "tanıdık kelime"}
  - {k: "dominus, dominī", c: m, a: [efendi]}     # c: m|f|n; ty: çekilecek Türkçe taban; ozel: true (öğretilmeyen özel ad); tek: true yalnız çoğulu olan ama Türkçesi tekil (castra, kamp)
  - {k: "bonus, bona, bonum", t: s, a: [iyi], ile: [puella, poeta, donum]}   # sıfat (sınıf 12, -er'liler 12r; fortis, forte · ingēns, ingentis · celer, celeris, celere: sınıf 3); ile: yanına yakışan isimler, uydurma soruları yalnız bunlarla
  - {k: "meus, mea, meum", t: s, a: [benim], iye: 1s}   # sahiplik: Türkçede ek isme biner (atım) · multus'ta say: true (Türkçede isim tekil kalır)
  - {k: in, t: e, a: [...], y: abl}               # t: z zarf, b bağlaç, e edat (y: istediği hâl), s sıfat
  - {k: "timeō, ...", a: [korkmak], yh: abl}      # yh: Latincedeki -i hâli Türkçede hangisi (abl: ormandan korkuyor, dat: kızlara ders veriyor)
  - {k: hīc, t: z, y: yer, a: [burada]}           # y: yer "burada·yım" gibi ek alabilen zarf (mēcum da) · y: sonra önceki kelimeden ayrılmaz (quoque)
  - {k: ego, t: i, a: [ben]}                      # zamirler latince.ZAMIR tablosundan; yalnız çoğulu olan: "arma, armōrum"
  - {k: diū, t: z, a: [uzun süre], tani: true}   # yalnız tanınacak kelime: tanıtılır, Latinceden Türkçeye sorulur, yazdırılmaz; geçtiği cümle de Latinceye çevirtilmez
  - {k: "is, ea, id", t: s, a: [o, bu], ile: [...]}   # işaret zamiri (latince.ISARET, turkce.ISARET); voc: false seslenmesi tanıklı olmayan isim (socius)
dersler:
  - id: 1
    ad: "Kısa ad"
    alt: "tek satır açıklama"
    yeni: [moneo, ...]            # en çok 4 kelime
    noktalar: [f2-praes]
    sahis: [1s, 2s, 3s]           # isteğe bağlı: çekim soruları bu kişilerden
    cumleler:                     # 6–8 cümle, kolaydan zora
      - "Rēgīna puellam monet. = Kraliçe kızı uyarıyor. | Kraliçe kızı uyarır."
      - "Puellae cantant. = Kızlar şarkı söylüyor. {puellae=nom.p}"     # aynı yazılan biçim belirsizse etiketi yaz
metin: {ad, alt, giris, cumleler, sorular: [{s, d, y: [4 yanlış]}], son}     # açıklamalı okuma, la05-m
hikaye: {aynısı}                  # yardımsız hikâye, la05-h: 60–150 kelime, 4 soru
okuma: {aynısı}                   # okuma sınavı, la10-o: üç ünitede bir (X, XIII, XVI, XIX), 85–160 kelime, 6 soru
```
Hazır soru (okunuş gibi, cümleden üretilemeyen): `sorular: [{n: nokta, s: soru, d: doğru, y: [4 yanlış], a: neden}]`; vurgu dersi: `vurgular: [{k: puella, a: kız}]`.

**Sıfatlar.** Etiketi `acc.sf` (hâl, sayı, cins); biçimleri isim gibi tek kat: `f: {sm, pm, sf, pf, sn, pn}`. Nokta `tur: sifat, sinif: "12" | "12r"`. Hangi isme bağlı olduğunu derleyici bulur (`baglar`), cümlede `s: [[sıfat, isim | -1, yüklem mi]]` diye durur; yanındaki sıfat ismin belirsizliğini de giderir, etiketi yine isme yaz. Sıfatla ismi bir öbektir: önde de arkada da olur, edat ve et öbeğin iki ucuna da gelebilir (`metin.js` › `obekler`). *Laetus sum* için *laeta* da kabul edilir (`ya`). Soruları: `uyumSor` (poētae ___ : bonī), `sifatTablo`. Yalnız kursta öğretilen: çoğul multus, atfedilen ve yüklem sıfat; isimleşmiş sıfat (*bonī* iyiler) yok.

**İşaret zamirleri** (*is, ea, id*; sınıf `is`). Yanında uyduğu isim varsa sıfattır (*eum virum*, `s`), yoksa zamir: `yerini()` önceki isimlerden cinsi ve sayısı uyan tek ismi bulur, cümlede `z: [[zamir, isim]]` diye durur. Ders cümlesinde zamirin ismi aynı cümlede ve tek olmalı (derleyici uyarır): “onu” tek başına üç türlü çevrilebilir. Türkçesi `turkce.isaret` (edata göre onda, onunla, onsuz). hic (bu) ile ille (şu; “o” da olur) aynı tablolarda; hic'in kimliği `hicz`, çünkü `hic` hīc zarfının.

**İlgi cümlesi** (XIX; `quī`, sınıf `quī`, kimlik `qui`). Hep iki virgül arasında yazılır: *Puer, quī currit, fīlius meus est*. `kurallar()` virgülden sonra quī (ya da edat + quī) görünce ayrı cümlecik açar, sonraki parça ana cümleye döner. `ilgiler()` ismini bulur: hemen önündeki isim, değilse cinsi ve sayısı uyan tek isim; bulamazsa hata. Cümlede `z` (zamir → isim) ve `k: ["r", ilk kelime, isim, cümlecik, serbest]` (`siraUygun`: bölünmez, isminin arkasında; başka uyan isim yoksa sona da gidebilir). Türkçesi `turkce.ilgi`: özneyse koşan, değilse gördüğüm; `dogrula.ilgi_fiil` fiilin ekini, ismin önünde durduğunu, öznenin -in aldığını (kralın gönderdiği), cuius'un iyeliğini (oğlu hasta olan) tutar. İsim yoksa *is, quī* (kaçanlar); eril yaz, dişili Türkçeden geri dönülemez. Türkçe zamanı ayırmadığı için praes, impf, perf, plup birbirinin yerine doğru sayılır (`ya`). *quōcum* yazılırsa *cum quō* sayılır. Edatlı quī'nin Türkçede söylenebilecek sözleri `ILGI_SOZ`. Bir cümlede iki ilgi cümleciği olabilir, iç içe olamaz; “ve”yle ilgi cümleciğine bağlanan ikinci isim yazma. Tek başına biçim sorusu yok, öğrenilmiş cümlede boşluk sorulur (`ilgiSor`).

**Edatlar.** Türkçesi ek ya da ayrı kelime olabilir: `turkce.EDAT` (in + acc: “ormanın içine” ya da “ormana”; contrā: “-e karşı”). Yeni edat önce oraya, sonra `dogrula.SERBEST`e yazılır; iki hâl alan edatta `y: "abl|acc"`. *ab* için `k: "ab, ā"`: ünlü ve h önünde ab, m p b f v önünde ā (derleyici tutar).

**suus** (XIII): `iye: 3s`; çevirinin ilkinde “kendi” yazılır (kendi atını), eius “onun”. Aynı cümlede özneye dönüyorsa eius yazma.

**Edilgen** (XV, XVI). Hangi fiilin edilgeni sorulur, ünite dosyasındaki `edilgen` listesinde: `hep`, `o` (yalnız üçüncü kişi: mektup yazılır), `bitmis` (faciō: factus est var, *facitur* yok). Etiketler `epraes, eimpf, efut`; Türkçesi `turkce.edilgen` (düzensizler orada). İşi yapan kişi `ab` ile, araç yalın ablativusla: kişi sayılan kelimeler `dogrula.KISI` kümesinde, yeni insan/hayvan ismi oraya eklenir. saldırmak, korkmak gibi Türkçesi -i almayan fiillerle edilgen cümle kurma; *vidērī* “görünmek”tir.
Bitmiş edilgen iki kelimedir: ortacın etiketi `epp.sf`, yanındaki sum kendi etiketini taşır; `kur.ortaclar()` ikisini bağlar, karşılık ikisine birden yazılır. Gramer noktası bütün çekimlerde ortak: `sinif: hep, zaman: eperf | eplup | efutp`. Ortaç yalnız böyle kullanılır; sıfat gibi (*urbs capta*) ve ablativus absolutus 3. aşamada.

**Cümleli derste hazır soru:** `sorular` cümlelerin yanında da yazılabilir (suus mu eius mu, ab'li mi ab'siz mi); derste iki tanesi araya girer.

**Çözümleme soruları** (`cozumle`, soru türü `bul`; V. üniteden sonra): cümlede özneye, nesneye, sıfatın ismine, zamirin yerini tuttuğu isme, quī'li cümlede ana cümlenin fiiline (`anafiil`) dokunma. Cümlelerden kendiliğinden çıkar; her derste en çok iki, sınavda iki, tekrarda ara sıra.

Seslenme virgülle ayrılır (*Amīce, semper rogās*); cevapta yeri serbesttir. sum ve habeō'nun imperfectum'u ile perfectum'u Türkçede aynı yazılıyorsa (“şehirdeydim”) öbür biçim de kendiliğinden doğru sayılır (`ya`); “bulundum” diye çevrilmişse sayılmaz. Bir kelimenin cümledeki karşılığı tablodakinden ayrılıyorsa (silvam timet: ormandan) derleyici beşinci göze yazar.

Derleyicinin tuttukları: sözlükte olmayan ya da o derste henüz öğretilmemiş kelime, yanlış uzunluk işareti, belirsiz biçim, iki kez yazılmış cümle, hiçbir derste öğretilmeyen kelime, 5 şık olmaması. Uyarı: ikiden az cümlede geçen kelime, öbürlerinden belirgin uzun doğru şık.

Yazarken:
- Çekim tabloları, boşluk doldurma, şıklar ve Türkçe karşılıklar kendiliğinden üretilir; ünitede yalnız kelime ve cümle yazılır. Yeni kelimeyle birlikte `denetim/anlam.tsv`ye Türkçe = İngilizce anlamı, kitabın dizininde varsa `familia-romana.tsv`ye yazımı eklenir. `latince.py` dört çekimi, -iō'luları, sum'u, edilgeni, beş isim çekimini ve sıfatları üretir; kip ve sıfat-fiil yok (Perek'in II. bölümü).
- Türkçesi doğal olsun; geçerli öteki çevirileri `|` ile ekle (geniş zaman, "hep/her zaman", -ler'li yüklem). İlki ekranda gösterilen.
- Ekranda gösterilen (ilk) çeviriden Latinceye tek yolla dönülebilsin: Latincedeki çoğul Türkçede de çoğul (*cultrōs* bıçaklar).
- Cümle bir şey söylesin; saçma örnek yok. Konular Roma'dan, mitolojiden, günlük hayattan. Yeni kelime sonraki derslerde de geçsin.
- Not ne yüzeysel ne boğucu: kural, tek tablo, Türkçeyle karşılaştırma, bir uyarı. Birkaç ekranı geçmesin. Tıpta geçen kelimelerde `iz` ile tıp bağlantısı ver (Buğra tıp öğrencisi).
- Şıklarda doğru cevap uzunluğuyla ya da ayrıntısıyla belli olmasın.
- Hikâye: önce olay örgüsü, sonra Latincesi. Yeni kelime en çok 2 ve hikâyeden önce gösterilir. Çeviri açılmadan okunacağı için kimin konuştuğu belli olsun; sorular genel kültürle bilinmesin, metinde yazan sorulsun. Okuma sınavı metni önceki hiçbir cümleyi almaz (derleyici tutar), üç aşağı beş yukarı aynı uzunlukta olur.
- Durak bilgisi (`bilgi`) sınav geçilince okunur: tek cümle, kaynağı belli olsun (Horatius, Sermōnēs 1.5; Cicero, mektuplar). Miller Itinerarium Antonini 107–108.

**Yalnız tanınan zaman.** Noktada `tani: true` (futurum perfectum, etken ve edilgen): çekim tablosu doldurtulmaz, yazdırılmaz, geçtiği cümle Latinceye çevirtilmez. Neden: De bello Gallico'da çekimli bildirme fiillerinin binde ikisi, bütün klasik metinlerde yüzde ikisi. Futurum da Gallia'da neredeyse yok ama öteki metinlerde %8; plusquamperfectum Gallia'da %10: ikisi olduğu gibi kalır.

## Kelime paketleri (26 Ara 2026)
Buğra: “bir dili öğrenmek için 400 kelime az değil mi”, sonra “uygulamanın içine bölüm bölüm ekle, kalanı sana kalmış”. Haklıydı: ünitelerin 382 kelimesi De bello Gallico'nun %49'una yetiyor. Hedef Caesar'dan önce toplam ~1200 kelime (~%93). Ünite gramer öğretir, paket yalnız kelime.
- Dosya `icerik/la/05k1-evde.yaml`: `no: 5`, `paket: 1`, `ad`, 10 kelime, iki ders (5 + 5 kelime, 7–10 cümle), 30–80 kelimelik `hikaye` (2–3 soru). `not`, `noktalar`, `edilgen` olmaz. Kimlik `la05k1`, dersleri `la05k1-1`, sınavı `la05k1-s`; uygulamada `u.pk`, sıra numarası 5.01 (bir kelimenin ünitesi tam sayı değilse paketindir).
- Yolda üniteden hemen sonra gelir. “Sonraya bırak” (`ayar("birak")`) paketi atlar, üniteler bitince yol ona döner. Bu yüzden **ünitelerin cümlelerinde paket kelimesi kullanılmaz** (derleyici tutar), ünite dersi ve sınavı da onları sormaz; paket önceki bütün üniteleri ve paketleri kullanabilir. Paketin cümlesi o üniteye kadarki grameri aşmaz: bunu derleyici tutmaz, yazarken bak.
- Kelimeyi `aday.py` listesinden seç (çekimi o ana kadar öğretilmiş olsun), arada somut günlük kelime de olsun. Aynı Türkçe karşılığı olan iki kelimeden kaçın.
- Belirsiz biçimlerin etiketini elle yazma: `python3 arac/etiket.py -y` bütün okunuşları dener, dilbilgisi ve çeviriyle uyuşan tek okunuşu dosyaya işler. “Uyan okunuş yok” derse çoğu zaman çeviri ya da cümle yanlıştır.
- Yazılan: V 2, VI 2, VII 3, VIII 2, IX 2, X 3, XI 3 paket (17 paket, 170 kelime; toplam 552 kelime, De bello Gallico'nun %55'i). Kör denetim: kesin hata yok, 19 garipten 15'i düzeltildi.
- Sırada: XIII'ten sonra dördüncü çekim ve -iō'lular, XIV'ten sonra üçüncü çekim isimler (en kalabalık grup: multitūdō, ōrdō, regiō, genus…), XVII'den sonra sıfatlar, XX'den sonra dördüncü çekim isimler ve kalan sık fiiller; ~65 paket. iubeō, dēbeō, coepī, soleō, putō mastar ister, ut, sī, quam, quod bağlaçları gramer: bunlar 3. aşamanın üniteleriyle gelir. Buğra XI'e yaklaşmadan ya da kendisi istemeden de yazılabilir; 3. aşamanın üniteleri için verilen durak paketleri kapsamaz.

## Doğruluk denetimi
Amaç: Latincede hiçbir şey yalnız benim bildiğimle kalmasın. `dogrula.py` derlenmiş veriyi okur, temiz çıkanı parmak iziyle `denetim/la.json`a yazar; `kur.py` parmak izi tutmayanı (kelime, cümle, ünitenin not ve soruları, duraklar) "DENETLENMEDİ" diye bildirir ve `sayfa`yı hazırlamaz. Sıra: `kur.py` → `dogrula.py` → denemeler → commit.

| Ne | Neyle |
|---|---|
| Uzunluk çizgisi | Collatinus, Lewis & Short, Familia Romana'nın dizini (en az ikisi) |
| Çekim tabloları | Collatinus'un kendi çekim motoru, biçim biçim |
| Cins, çekim numarası, anlam | Lewis & Short (`anlam.tsv` köprüsüyle) |
| Fiil + hâl kalıbı | altı elle çözümlenmiş metin (UD: Caesar, Cicero, Vergilius, Seneca, Tacitus…; en az 3 örnek) |
| Özne–yüklem, edat, seslenme, iki özne/nesne | `uyum()` kuralları |
| Türkçe çeviri | `turkce_denet()`: her Latince kelimenin karşılığı var mı, fazladan kelime var mı, ek doğru mu |
| Sıfat | uyduğu isim var mı (cins, sayı, hâl), yüklemse fiille uyumu; Türkçede kendi isminin hemen önünde mi |
| Notlar, sorular, durak adları | içlerindeki her Latince kelime (Latince şıklar dahil) |
| Notlardaki `> Latince = Türkçe` örnekleri | ders cümleleriyle aynı denetim |
| Kural anlatımı | **elle**: Allen & Greenough (1903; kaynak klasöründe `ag.txt`, § numarasıyla ara). Yeni not yazınca her kural cümlesi tek tek |
| Hikâye ve okuma sınavı | **kör denetim**: yeni metinler toplanınca, çevirisini görmeyen ayrı bir modele yalnız Latincesi verilir (kendi çevirisi, çözümlemesi, HATA/GARİP); ayrıldığı her nokta sözlük, gramer ve antik metinle karara bağlanır. Önerileri olduğu gibi alma: öğretilmemiş kelime önerir |
| Uzun metnin kendisi | `oku.py`: Perseus'taki baskıyla harfi harfine; ayrılan cümle `baski.ayri` listesinde, okura `baski.fark` |
| Özgünlük | Familia Romana'da aynı cümle geçmiyor (fr.txt varsa) |

- Tutmayan nokta önce **içerik hatası** sayılır. Denetim yanılıyorsa denetim düzeltilir; kaynaklar birbirini tutmuyorsa `la-elle.yaml`a gerekçe kaynağıyla yazılır. Gerekçesiz istisna yok; gerekçeyi yazmadan kaynağı aç (26 Ara'da Curius'a “Lewis & Short: Cūrĭus” diye yanlış gerekçe yazılmıştı, kör denetim yakaladı: sözlükte Cŭrĭus). Uzunluk farkı ancak gerekçe uzunluktan söz ediyorsa örtülür.
- `sina`: ilk 17 kelime paketinden sonra bilerek konan 18298 hatadan 18181'i yakalandı (ilgi zamirinin cinsi ya da sayısı 87'de 87); kaçanların çoğu işlev kelimelerinin anlamı (et, in, ad), gerisi iki türlü de okunabilen cümleler. Yeni bir kural ya da kelime türü eklenince yeniden çalıştır.
- `-v` üç çözümleyicinin tanımadığı biçimleri ve antik metinlerde yan yana hiç geçmeyen fiil–tümleçleri de yazar; ikisi hata değil, gözle bakılacak yerdir.
- Kör denetimde sık çıkan (yazarken bak): rīpa ırmak kıyısıdır (deniz: lītus) · kılıçla öldürmek occīdere, necāre değil · gemiyle yalın ablativus (nāvibus) · pōnere in + ablativus ister · konuşanın ve zamirin kim olduğu belli olsun.
- Ölçemediği: cümlenin doğallığı, kural anlatımı, hikâyelerin olguları. Kuralı gramerden, olguyu antik metinden (kaynak klasöründe `metin.json`), kelimenin kullanımını sözlükten elle doğrula (ör. necāre silahsız öldürmektir, “gladiō necāre” yazma).
- 24 Ara'da bulunanlar: herī (heri yazılmıştı), seyrediyor (seyretiyor üretiliyordu), Familia Romana'yla aynı çıkan bir cümle. Gramerle karşılaştırınca fazla kestirme çıkan kurallar: ünsüz I yalnız kelime başında (*fīlia*'da ünlü), her ünlü çifti çift sesli değil, *in* accusativus da alır, vocativus yalnız tekilde ayrılır, evet–hayır sorusunda asıl yol -ne. Kural yazarken "her zaman, bütün, hep" dediğin yere bir daha bak.
- Okunuş kuralları Allen'ın Vox Latina'sıyla karşılaştırılır (24 Ara'da gn yanlıştı: g genizden n'dir, *mañ·nus*; İtalyancadaki ny değil, ses motoruna `ngh` yazılır). Tek biçimlik gerekçeli istisna `la-elle.yaml` › `bicim` (meus'un seslenmesi mī).
- Yeni kelimeler Dickinson'ın sık kullanılanlar listesinden seçilir (dcc.dickinson.edu/latin-core-list1).
- Buğra'nın attığı PDF'ler (Familia Romana, Perek, Traupman, Vox Latina) telifli: yalnız karşılaştırma için; metni, cümlesi ve sayfası depoya, uygulamaya girmez.

## Uzun metinler (25 Ara, Okuma › Antik metinler)
Romalıların kendi metinleri, bölüm bölüm: `karga` (Phaedrus 1.13), `gallia` (Caesar, De bello Gallico 1.1–5). Ekran `okuma.js` › `uzunEkrani`: kısa metinlerle aynı okuyucu; karşılık ve biçim metnin kendi sözlüğünden, + ile kendi kelimelerine ekleme, kalınan yer = açılan cümle sayısı (`dil.la.oku` {id: {b, c, m biten bölüm, at}}, senkrona girer), biten her bölüm 5 puan.
Yeni metin ya da bölüm:
1. Yalnız elle çözümlenmiş metin seç (UD_Latin-PROIEL: De bello Gallico'nun çoğu, Cicero'nun mektupları, İncil; UD_Latin-Perseus: Phaedrus'un bir kısmı, Ovidius, Sallustius…). Cümle numaraları `ud`.
2. `la` satırını uzunluk çizgileriyle yaz, `tr`yi kendin çevir (yayımlanmış çeviriden alma). Dize sonu " / ".
3. `sozluk.tsv`ye yeni kelimeler: anlamın yanına Lewis & Short'ta aranacak İngilizcesi (`§` maddenin bütününde arar). Kurstaki kelime yazılmaz, kendiliğinden bağlanır.
4. `oku.py`: çözümleme, sıfat–isim uyumu, uzunluk (Morpheus + Collatinus), anlam ve çeviride karşılığı olmayan kelime. `-v` çıktısını baştan sona gözle oku: betiğin tutmadığı yanlışlar oradan çıktı (hī "burada" diye bağlanmıştı). Çeviride başka türlü söylenen kelime `ser`, çözümlenmiş metnin yanlışı `duzelt` (gerekçesiyle), sözlüklerin tutmadığı biçim `elle.yml`.
Çözümleme CC BY-NC-SA lisanslı: ekranın altındaki kaynak satırı kalkmaz, uygulama ticari olmaz. Çevirinin doğruluğunu betik ancak kelime kelime ölçer; anlamı Claude'un sorumluluğu.

## Yeni dil
1. `icerik/diller.yaml`: `durum: acik`. 2. `js/cekirdek/diller.js`: hâller, zamanlar, tuş satırı, ses, söz dizimi serbest mi (`serbest`). 3. `icerik/<kod>/kurs.yaml` ve üniteler; yolun kendi hikâyesi olsun (Latince Via Appia; ör. Rusça Trans-Sibirya). 4. `arac/<dil>.py` çekim üreteci; `kur.py` şu an yalnız `latince.py` çağırır (`L.`), dile göre seçtir; `KEL` ve `kisalt` Kiril'e uymalı. 5. `kurallar()` Latinceye göredir (edat+isim, nōn, et, tamlayan), dile göre ayır. 6. Doğruluk denetimi o dil için de kurulmadan içerik yayımlanmaz (`dogrula.py` Latinceye göre). 7. Okunuş satırı `aciklama.js` › `okunusSatir`. Yazı yüzleri Kiril'i içeriyor. Kayıtta her dil ayrıdır (`P.dil[kod]`), başka bir şey gerekmez.

## Mors kodu (26 Ara 2026, Buğra istedi)
Dil değil: `diller.yaml`da yok, derleyiciden geçmez; içeriği `js/cekirdek/mors.js`te. Diller penceresinin altından açılır, tekrarı bekliyorsa Tekrar sekmesinde de görünür. Kaydı `P.dil.mo` (`og` `m:A`, `ders` `mo01`…`mo12`; kimlikler kalıcı), puanı ve dakikası ortak güne yazılır, senkron olduğu gibi taşır.
- Kulakla öğretilir: harfin hızı hep 18 kelime/dk, yalnız araları açılır (`HIZ`). Soru türleri `tanit`, `duy` (duyduğunu seç), `bas` (maniple ile gönder, harf ya da kelime), `yaz` (kelimeyi dinleyip yaz). Her cevap hemen kaydedilir, yarım ders saklanmaz. Ses kapalıysa aynı sorular ışıktan okunur.
- Kodlar ITU-R M.1677-1; `birim.mjs` tabloyu ayrıca yazılmış kopyayla karşılaştırır. Ç Ğ Ö Ş Ü o standartta yok ve Türkçe kaynaklar ayrılıyor (Ş için `.--..` de `----` de yazan var): Türkçe Vikipedi'deki tablo alındı, 8. dersin başında bu söyleniyor. ı ile i aynı kod.
- Ders kelimeleri yalnız o ana kadarki harflerle yazılır (`birim.mjs` tutar). Maniple eşikleri `manipl.js` başında: 190 ms'den uzun basış çizgi, 750 ms ara harfi bitirir.
- 26 Ara akşam (Buğra: “hata var mı ya da yeterli mi”): on iki ders dokunmatik benzetimle baştan sona çözüldü. Düzeltilenler: şıklarda henüz tanıtılmamış harf yok; tekrarda vadesi gelen her harf dinletilir (eskiden yarısı yalnız gönderiliyordu), en çok beşi ayrıca gönderilir; atlanan harf yanlışa yazılır; yedi ve fazla nokta hata işareti sayılır; ses açılmazsa ışık yine çalışır; çıkınca ses kanalı bırakılır.
- Eksik (Buğra'ya söylendi, onay bekliyor): birkaç kelimelik mesaj dinleme ve gönderme, aralıkların başarıya göre kendiliğinden kısalması, telsiz görüşmesi kalıpları (CQ, DE, K, 73).

## Öğrenme mantığı
- **Öğe** = kelime (`w:amo`) ya da gramer noktası (`g:i1-acc`). Her soru hangi öğeleri ölçtüğünü taşır (`og`). Not: 3 doğru, 2 zorlandı (küçük yazım, ipucuna bakma), 1 yanlış. Cümlede yalnız yanlış kelimenin notu düşer; kelimenin başka biçimi yazıldıysa kelime değil **ek** (nokta) yanlış sayılır.
- Zamanlama FSRS-6, varsayılan ağırlıklar, hedef hatırlama 0,90. Gün içinde kaç kez sorulursa sorulsun kayıt güne girerkenki hâlden hesaplanır ve günün en düşük notu geçer.
- Ders: tanıtım → seçme → tablo → cümleler (diz, boşluk, yaz) iç içe; hedef okumak olduğu için Latinceden Türkçeye olanlar çoğunlukta. Eşleştirme 25 Ara'da kalktı, dinleyip dizme yalnız serbest alıştırmada. Yanlış soru dersin sonunda yeniden gelir. Tekrar: unutmaya en yakın olandan başlar, bir cümlede birkaç öğeyi birden sorar. Sınav: ipucu ve anında sonuç yok, yüzde 80; geçince ünite tamamlanır (dersler çözülmemişse de).
- Cevap denetimi: uzunluk işareti, büyük harf, noktalama, u/v, i/j sayılmaz. Latincede sıra serbest (yan yana kalması gerekenler `c` ve `k` alanlarında). Ek hatası her zaman hatadır; bir harflik yazım kayması yalnız uzun kelimenin gövdesinde bağışlanır. Kelimeler doğru, sıra yanlışsa ceza yok.
- **Tahmin ettim** (25 Ara; doğru cevaptan sonra şeritte): not `TAHMIN` (1,5), kalıcılık artmaz, öğeler ertesi gün gelir. Sınavda yok.
- **Yardımsız okuma** (25 Ara; `hikaye`, `okuma`): metin kapalı açılır (kelimeye dokunma ve Türkçe yok; soru ekranında "Metne bak" yalnız Latincesini gösterir), sorular bitince açılır. İlk okuyuşun yüzdesi `ders[id].i` (`ia` zamanı) bir kez yazılır; "açıklamaları şimdi aç" denirse yazılmaz. İlerleme › "Okuduğunu anlama" bunların ortalaması (`okumaBasari`): tek okuma ölçüsü budur, ikincisini ekleme. Ortalama üçüncü metinden sonra yazılır, öncesinde yalnız metinlerin kendi yüzdesi.
- **Konu seç** (Tekrar › Serbest alıştırma; `ekran/konu.js`, `konuKur`): bitmiş derslerin üniteleri, karışık ya da yalnız yanlışlar (`yanlisMi`), 10/20/40 soru; aynı soru iki kez gelmez.
- **Kendi kelimeleri** (Sözlük › Kendi eklediğin; `ekran/kendi.js`): `dil.<kod>.kel` {id: {l, a, n nereden, ilk, at} | {sil, at}}, id `kendi-…`, tekrar kaydı `w:kendi-…`. `kendiKoy` oturum açılırken kelime dizinine koyar (`t: "x"`, `u: 1e9`: derslere şık olmaz), yalnız kelime sorusu çıkar. Silinen birleştirmede geri gelmez; sıfırlama kelimeleri silmez. **Denetlenmez** (uygulama söylüyor); Buğra isterse listesini denetle.
- **Günlük hedef dakikayla** (26 Ara, tasarım değerlendirmesinden sonra; `ayar("dakika")`, varsayılan 30; eski `hedef` ayarı kullanılmıyor). Ders ve tekrarda cevap arası en çok 60 sn, not ve okumada `depo.js` › `sureTut` (dokunma ya da kaydırma arası en çok 90 sn) sayılır. İlerleme'de okuma başarısı en üstte, seri hafta kutularının altında küçük bir satır; Buğra seriyi istiyor ("Seri kalabilir"), kaldırma. Puan yalnız seriyi belirler, ders sonunda ve haftalık toplamda yazar.
- Seri: günde en az 10 puan; haftada bir gün ara serbest; **sınav modu**nda (Ayarlar) günler ne sayılır ne bozar. Gün gece 04.00'te döner. Bildirim, can, elmas, lig yok; eklemeden önce Buğra'ya sor.

- **Aradan sonra** (25 Ara; `depo.js` › `donus`): en az üç tam gün hiç çalışılmadıysa Yol'da tek düğme, "Kısa tekrar": 10 kolay soru (`tekrarKur` `kolay`: en iyi hatırlananlardan, yalnız tanıma), günü saydırır. O gün sayı ve bozulan seri görünmez. Biriken 45'i geçerse (`YIGIN`) sayı hiçbir yerde yazılmaz. Sınav modundaki "Kısa tekrar" da aynısı.

## Kayıt ve senkron
Profil: `{v, ayar: {ad: {v, at}}, gun: {günNo: {cihaz: {x puan, s sn, d, y, o}}}, rap: {id: bildirim}, dil: {la: {og, ders: {id: {n, b en iyi %, at}}, kel, oku, sifir}}}`. IndexedDB `dil` › `kv` › `p`; yoksa localStorage, o da yoksa bellek. `birlestir(a, b)` sırası önemsiz ve tekrarı zararsızdır; yeni alan eklerken bunu koru (`birim.mjs` dener). İki sekme birbirini ezmez (`pz` damgası); kapanışta yetişmeyen yazı `dil.son`'dan alınır. Yalnız cihazda duranlar: `yarim` (yarım ders), `cihaz` (kimlik), `senkron` (gist anahtarı).
Senkron (`senkron.js`): claude.ai'de sayfanın kendi veritabanı (`data/users/<kişi>/…`, yalnız sahibi görür), GitHub Pages'te kullanıcının gizli gist'i ("Dil senkron", `<ad>~<parça>.json`). Parçalar: `genel`, `la`, `la-0…3`. İki yer birbirini görmez; geçiş Ayarlar › Yedek ile (geri yükleme birleştirir).

## Arayüz
- Geri tuşu MedLock'taki gibi en hassas yer: ekranlar `yon.js`'teki yığında, tarayıcı geçmişi aynı derinlikte. Yeni ekran `git()`, yerine geçme `degistir()`, pencere `pencere()` (geri tuşu önce onu kapatır); `history`'ye doğrudan dokunma. Yarım derste geri tuşu onay istemez: ders ve sınav her cevaptan sonra cihazda saklanır (`YARIM`), yolda "Devam et, N soru kaldı" çıkar, uygulama kapansa da sürer (üç gün; ünitenin içeriği değişirse baştan).
- Biçim: Türkçe metin Commissioner, öğrenilen dil Piazzolla (`.yb`, `lang` etiketi). Renkler `stil.css` başında (porfir, giallo antico, bazalt, mermer); koyu tema iki yerde birden (`prefers-color-scheme` ve `data-theme`). En küçük yazı 13 px. Büyük harfli etiket, gölgeli kart, gradyan yok.
- Yol: Via Appia döşemesi (`tas.js`, güç diyagramı). Biten adım taşlarını oturtur, sınav mil taşıdır. Geçilen üniteler tek satırda toplanır, sıradaki ünite üstte kalır.
- Metinler Buğra'ya konuşur; kod terimi ve övgü şişirme yok.
- **Görünüş (27 Ara, Buğra: "biraz MedLock 3.0 biraz Duolingo'dan özensek, özellikle okuma çok karışık"; taslağı görüp "Koy" dedi).** MedLock 3.0'dan: ekranda tek büyük düğme, az yazı, ≥1100 px'te iki sütun (tablet ve PC ana ortam). Duolingo'dan: madalyonlar, cümle cümle ilerleme, altı kalın düğme (`--k` alt rengi; gölge, yer oynatmaz). Can, lig, bildirim yine yok; renkler, yazı yüzleri ve Via Appia yolu aynı. **Görünüşü değişecek ekranı önce resimle göster, onaysız yayına koyma.** Taslak ayrı dalda durur, yayın yalnız `main`den çıkar.
- Okuma listesi: üstte sıradaki metin (`.okh`), altta madalyonlar (`.miz`; altın = okudun, soluk = ünitesi gelmedi), antik metinler ayrı bölmede. Şekiller `okuma.js` › `SEKIL`; yeni metne şekil yaz (yoksa `birim.mjs` düşer), sonra `arac/simge-yazi.py`.
- Okuyucu (`okuyucu()`): cümleler "Devam"la açılır, etkin cümle koyu; Dinle, Türkçesi, Devam ve kelime kartı tek yerde (altta, geniş ekranda sağda). Okunmuş metin bütünüyle açık gelir.
- Sırada (Buğra'ya söylendi): Tekrar ve İlerleme ekranları, önce taslak.

## Durum dökümü (26 Ara, Buğra onayladı; MedLock'taki kopyala–yapıştır yolu)
Ayarlar › Durumun › "Durumumu kopyala": `cekirdek/durumozet.js` › `durumMetni` düz metin üretir (sıradaki adım, sınavlar, son 7 ve 30 gün, kelime güçleri, okumaların ilk yüzdesi, en çok zorlanılan konu ve kelimeler), sonuna bildirimler eklenir. Ad, anahtar, cihaz kimliği ve kendi eklediği kelimeler yazılmaz. Buğra yapıştırınca: önce zorlanılan konunun notuna, cümlelerine ve sorularına bak, sonra yeni ünite kararını ver (Yol haritası › Durak).
Sınavdan ve ilk yardımsız okumadan sonra "Nasıldı? Kolay / Uygun / Zor" (MedLock'taki "Test nasıldı?"): `rap` içinde `k: "yorum"`, istemezse dokunmaz.
Buğra MedLock'tan özellik alınabileceğini söyledi (26 Ara); MedLock'un kendisine yine dokunulmaz. 25 Ara'da seçmedikleri (widget, notlara not, yazı boyutu, düello) sorulmadan eklenmez.

## Bildirimler
Soruda bayrak → "Nesine bakılsın?" (cevabım neden yanlış, açıklamayı anlamadım, Türkçesi garip, ses yanlış); yanlış sayılan **Türkçe** çeviride "Benimki de doğru". İkisi Ayarlar › Bildirimlerin'de birikir, Buğra kopyalayıp yapıştırır ("Dil uygulaması bildirimleri"). Satırda cümle, kimliği ve onun cevabı yazar. Çevirisi gerçekten doğruysa o cümleye `|` ile ekle; değilse nedenini kısaca söyle. "Cevabım neden yanlış" gelirse önce Latince cevabının gerçekten yanlış olup olmadığını denetle: doğruysa kural (`kurallar`, `degisik`) eksiktir. Sonra `kur.py`, denemeler, yayın; "Temizle"ye basabileceğini söyle.

## Yayın
- **claude.ai kopyası** (özel): `kur.py sayfa` çıktısı Artifact'in çoklu dosya yayımıyla gider; yetenekler `db`, `user`, `downloads`, `tts`, `ui`. Sayfanın kimliği (slug) en altta. İlerleme orada durur: **yeni sayfa açma, aynısını güncelle.**
- **GitHub Pages**: `main` dalının kökü, adres tixdinakar.github.io/Ordo-Lingua/; telefona "Ana ekrana ekle" ya da Ayarlar › Cihaza kur (`js/kur.js`, `beforeinstallprompt`) ile kurulur, internetsiz çalışır (`sw.js`: kabuk sürüm sürüm topluca, içerik özetli). Güncelleme `js/guncelle.js` (26 Ara gece, Buğra: “güncellemeler neden bana düşmüyor”; uygulama yalnız baştan açılırken bakıyordu, Android onu günlerce arkada tutuyor): açılışta, her geri dönüşte (en sık dakikada bir), internet gelince ve 20 dakikada bir sorar; iner inmez ekrana dokunulmamışsa kendisi yeniler, dokunulmuşsa “Yeni sürüm hazır · Yenile” sekmelerde kalır, derse karışmaz. Ayarlar › Güncelleme › “Şimdi bak”. Yayın sorusu gelince önce Actions'taki “pages build and deployment” ve canlı `sw.js`teki SURUM'a bak (kabuktan site kapalı, bulut tarayıcı açar).

## Yol haritası
- [x] 25 Ara 2026: eski kopya `Astronomican/dil/` silindi, oradaki notlar güncellendi
- [x] 24 Ara 2026: altyapı; Latince I–V
- [x] 24 Ara 2026: doğruluk denetimi; I–V düzeltildi; VI–IX (ikinci çekim fiil ve isim, sum, zamirler) her biri bir okumayla: Laestrygon'lar, Marius, Horatius ile Vergilius, Spartacus. I. bölüm bitti: 106 kelime, 260 cümle, 5 metin
- [x] 25 Ara 2026: MedLock'tan alınanlar (Buğra seçti): kurma düğmesi, konu seçerek alıştırma, kendi kelimeleri, "Tahmin ettim". Önerilip seçilmeyenler: widget, notlara not ekleme, yazı boyutu, düello; Plan ve Saat gereksiz bulundu
- [x] 25 Ara 2026: gn okunuşu; X. ünite (sıfatlar, benim/senin, okuma: Caudium)
- [ ] Çevik'in VI. videodan sonraki bağlantıları (`kaynak.cevik.url`; oynatma listesi `kurs.yaml` › `liste`)
- [x] 25 Ara 2026, 1. aşama (GPT ile tartışılıp Buğra'nın onayladığı yol haritası): V–X'a yardımsız hikâye, X'da ilk okuma sınavı (Cloelia), İlerleme'de okuma başarısı, eşleştirme kalktı, dinleme derslerden çıktı, antik metinlerin baskısı yazıldı, kör denetim (76 cümlede 1 hata, 15 garip dedi; çoğu düzeltildi)
- [x] 26 Ara 2026: XI. ünite (üçüncü çekim fiiller; okuma Pyrrhus et Fābricius, hikâye Rēgulus; durak Beneventum); kör denetimden geçti
- [x] 26 Ara 2026: GPT ile üçüncü turdan sonra Buğra'nın onayladıkları: çözümleme soruları, yalnız tanınacak kelimeler (ünite başına ~20 + ~10); XII. ünite (is, ea, id; okuma Brennus, hikâye Curius; durak Equus Tuticus)
- [x] 26 Ara 2026: XIII–XVIII (Buğra: “gidebildiğin yere kadar git”): dördüncü çekim, capiō türü, in + acc, suus/eius (Mucius; Tarpeia; okuma sınavı Arion) · üçüncü çekim isimler (Caesar ve korsanlar; Androclus) · edilgen (kazlar; Midas) · bitmiş edilgen (Romulus; Archimedes; okuma sınavı Troya atı) · üçüncü çekim sıfatlar (Damocles; Cornelia) · hic, ille (karın ile beden; yaşlı adam ile Ölüm). Altısı da kör denetimden geçti; düzeltilen cümleler ikinci kez kör denetime girmedi
- [x] 26 Ara 2026: XIX. ünite (quī, quae, quod; okuma Herculēs et Cācus, hikâye Vulpēs et leō, okuma sınavı Ānulus Polycratis; durak Spēluncae); kör denetimde hata çıkmadı, 9 garipten 8'i düzeltildi (düzeltilenler yeniden kör denetime girmedi). *vestīgia dūcunt* kaldı: Livius 1.7 “vestigia … deductura erant”
- [x] 26 Ara 2026: XX. ünite (dördüncü ve beşinci çekim, paucī, süre accusativusu, sub, propter; okuma Cocles, hikâye Cervus et cornua; durak Brundisium); kör denetim bir yazım hatası buldu (Coclēs → Cocles), 10 garipten 8'i düzeltildi (*trādere* “vermek” ve *līberāre* kaldı). *cornū*'nun dativusu antik metinde yok, sorulmaz. Süre bildiren diēs, annus nesne sayılmaz (`dogrula.SURE`); nesnesiz fiille yazma, çözümleme sorusu süreyi nesne sanar
- [x] 2. aşama, XI–XX: bitti. Her ünitede yaklaşık 20 yeni kelime ve bir hikâye. Neden bu sıra: De bello Gallico'nun çözümlenmiş 1446 cümlesinin yaklaşık %58'inde is/hic/ille türü zamir, %57'sinde edilgen biçim, %44'ünde quī var; eski planda zamirlerin ünitesi yoktu
- [ ] **Durak, 26 Ara 2026** (GPT ile beşinci tur; Buğra kararı bize bıraktı): XX'den sonra yeni ünite **yazılmıyor**. İçerik, Buğra'nın kullanımından aylarca önde. Yeniden başlama koşulu: Buğra XV. üniteye yaklaşınca ya da kendisi isteyince. O zamana kadar bildirimler, okuma sonuçları ve hata düzeltme
- [x] 26 Ara 2026: GPT'ye bütün program verildi (altıncı tur). Doğru çıkıp yapılanlar: Rēgulus'un gerekçesi, “sıra serbesttir”, rēgēs örneği, volō uyarısı, tanıma zamanı, ana fiil sorusu, üç metin koşulu, birkaç Türkçe çeviri. Yanlış ya da yersiz bulunanlar: “urbs'un gövdesi iki ünsüzle bitmez” (urb-: r ve b), “kapsama belirsiz” (ölçü metindeki kelime geçişleri, sözlük maddesi değil), “cümle çözümleme yok” (V. üniteden beri var), Mox Rōmae est (locativus öğretilmedi). 36 ünite metninin hepsi yeniden kör denetime girdi (düzeltilmiş cümleler dahil): kesin hata yok, 14 garipten 3'ü düzeltildi, gerisini Türkçe giriş açıklıyor ya da kelime henüz öğretilmedi. Açık kalan: bir Latinist'e örneklem okutmak
- [ ] 3. aşama, Caesar. Sıra, De bello Gallico'nun çözümlenmiş 1446 cümlesindeki sıklığa göre (sıfat-fiil %47, mastar %46, subjunctivus %42, deponens %29, karşılaştırma %25, ablativus absolutus %24, AcI en az %20, gerundium/gerundivum %14, possum %12, ferō %10, si %8, eō %7, dō %4, volō %3, emir kipi %0):
  XXI karşılaştırma ve üstünlük, -que, atque, ipse, “çünkü” quod (hemen ardından uygulamadaki 1.1: mastar, deponens, subjunctivus istemiyor) · XXII mastar, possum, dō · XXIII AcI · XXIV eō, ferō, volō · XXV sıfat-fiil · XXVI deponens (önce tanıma) · XXVII ablativus absolutus · XXVIII ut / nē · XXIX cum ve dolaylı soru (ardından 1.2–1.5) · XXX gerundium ve gerundivum. Koşul cümleleri ve emir kipi sonra
  Kelime: ünite başına 12–15, De bello Gallico'nun tamamındaki sıklığa göre. Bugünkü kelimeler metnin %49'unu karşılıyor (özel ad ve sayı hariç); en sık 100 eksik kelimeyle %72, 150 ile %75, 250 ile %81. En sık eksikler: -que, atque, ut, nē, quod, possum, locus, sī, reliquus, ipse, causa, cīvitās, cōpia
  Yol: Galya'nın halkları ve yerleri. Her durakta Caesar'ın dediği ile arkeolojinin ve başka kaynakların dediği ayrı ayrı yazılır; Caesar tek taraflı anlatır
  Geçiş ölçüsü: görülmemiş kısa bir Caesar parçasında ana fiili, özneyi, nesneyi ve zamirin kimi gösterdiğini bulmak (`cozumle` soruları bunu ölçebilir). Özgün metin baştan destekli, ikinci okuyuşta destek azalır; sadeleştirilmiş Caesar yok
- [ ] 4. aşama, Horatius (Caesar'ın devamı değil, ayrı bir köprü: şiirin söz dizimi, vezin, şiir kelimeleri): birkaç Phaedrus masalı, Sermōnēs 1.5'in kelimeleri, sonra şiir, kelime desteğiyle (klasik metinlerde %80 kapsama ~1300, %95 ~4300 madde: Keeline ve Kirby 2023). Buğra günde 30 dakika ayırıyor, tarih hedefi yok
- [ ] Buğra kullandıkça: bildirimlere göre çeviri seçenekleri, ders uzunluğu, günlük hedef
- [x] 25 Ara 2026: aradan sonra kısa dönüş; uzun metin okuyucusu (Karga ile tilki, Gallia Savaşı 1.1–5)
- [ ] Yeni antik metin: hedef Horatius, Sermōnēs 1.5 (çözümlenmiş metni yok; önce dayanağı bulunmalı)
- [ ] 2027 yazı: Rusça (önce Kiril alfabesi, `arac/rusca.py`)

## Sayfa kimliği
**Buğra her değişiklikte bu sayfanın sohbete atılmasını istemiyor (25 Ara): iş bitince yalnız depoya gönder, telefonundaki uygulama GitHub Pages'ten yenilenir. claude.ai kopyası ancak o isteyince güncellenir. Sıradaki üniteye geçmek için de her seferinde sorma.**
claude.ai kopyası (özel, 24 Ara 2026): slug `dc744bdd-022a-49b0-924d-f5998cee8965`, claude.ai/artifact/UDuwhF6MV56xYbyEqYRUWQ.
Güncelleme: `kur.py sayfa /home/claude/dil-sayfa` (yayım aracı /tmp altını kabul etmez) → `list_files` → değişen dosyaları `publish_files` ile aynı slug'a, `base_version` canlı sürüm; silinen dosya `remove` ile. Yetenek bildirimi değişmezse dokunma. Kullanıcı kaydı `data/users/<kişi>` altında durur, yayım onu silmez.

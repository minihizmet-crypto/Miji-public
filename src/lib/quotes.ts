// Mini AI – en üstte 10 saniyede bir sessizce & rastgele dönen motivasyon sözleri.
const RAW = `
derdim kendime dert.. vurma gönüllerin tahtını elbet bir gün oyar tahtını
Sessizce yeniden doğdum.
Kendimi yeniden kurdum.
Yıkıldım, devam ettim.
Yalnızlığımı güce çevirdim.
İçimde savaş bitmedi.
Kimse inanmadı, ben.
Düştüm ama kalmadım.
Acım beni büyüttü.
Susarak çok şey yaşadım.
Kırıldım, yine yürüdüm.
Hayallerim hâlâ yaşıyor.
Pes etmeyi unuttum.
Karanlıktan kendim çıktım.
İçimde çocuk ağlıyor.
Gülüşüm savaş saklıyor.
Yaralarımla yol aldım.
Kendime söz verdim.
Hiçbir şey bitmedi.
Beni acılar yetiştirdi.
Sessizliğimde büyüdüm.
Kimse görmeden savaştım.
Hayalim beni taşıdı.
Yoruldum, vazgeçmedim.
İçimde hâlâ umut.
Dünümle savaşmadım, büyüdüm.
Küllerimden kendim çıktım.
Beni yalnızlık büyüttü.
Her düşüşüm başlangıçtı.
Kendime yeniden inandım.
Hikâyem daha bitmedi.
Acıya rağmen ürettim.
Sessizliğimde dünya kurdum.
Kimse bilmeden başardım.
Yoktan var etmeye.
Bir gün başaracağım.
Hayalimden vazgeçmedim.
Kırıldım, güçlendim, kaldım.
İçimde milyon savaş.
Ben hâlâ buradayım.
Gece beni değiştirdi.
Yalnızken kendimi buldum.
Acılarımı sanata çevirdim.
Sustum, sonra ürettim.
Düştükçe yükseldim ben.
Beni zaman değil, yaşadıklarım.
Kendimi pes ettirmedim.
Hayallerim beni bekliyor.
Bir pes ediş.
Devam etmek zorundayım.
Ben daha bitmedim.
Sessizce küllerimden doğdum.
Yaram yolumu çizdi.
Kendime sığınmayı öğrendim.
Düştüğüm yerde büyüdüm.
Yalnızlık beni eğitti.
İçimde savaş büyüdü.
Geceler beni yetiştirdi.
Kimse görmedi mücadelemi.
Kendimi kendim kurtardım.
Suskunluğum çok şeydir.
Acılarım kalemim oldu.
Yıkıntımdan hayat kurdum.
Hayallerim beni bekliyor.
Pes etmek yakışmadı.
Kırıldım, yine ürettim.
İçimde fırtına taşıdım.
Gülüşüm gerçeği saklıyor.
Yoruldum, yine başladım.
Karanlığımı ışık yaptım.
Geçmişim beni yazdı.
Geleceğimi ben yazacağım.
Kimseye borcum yok.
Kendimle savaşıyorum hâlâ.
Hayallerime ihanet etmedim.
Sessizliğim beni korudu.
Acım bana yetti.
İçimde umut direndi.
Yokluktan yol çıkardım.
Kendi yolumu açtım.
Dün beni yıktı.
Bugün beni kuruyor.
Yarın benim olacak.
Beni hafife almayın.
Henüz görmediniz beni.
Daha yeni başlıyorum.
Sonumu kendim yazacağım.
Korktum, yine yürüdüm.
Geri dönmeyi unuttum.
İçimdeki ses susturulmadı.
Hayalim hâlâ nefesli.
Kaderime boyun eğmedim.
Yalnızlığım bana kaldı.
Kırıklarım beni tamamladı.
Acılarım sessiz öğretmenim.
Ben vazgeçmedim hâlâ.
Kendime sözüm var.
Düştüm, yeniden başladım.
Hikâyem yarından ibaret.
İçimde hâlâ kaptan.
Rotam hâlâ belli.
Gülüşün içimde kaldı.
Baharıma kış bıraktın.
Kalbimde sessizliğin.
Gözlerin yarım kaldı.
Bir yanım eksildi.
Sözlerin içime battı.
Kırgınlığım sana sustu.
Adın yarama dönüştü.
Gidişin iz bıraktı.
Gözlerim senden kaçtı.
İçimde sana kırgınlık.
Sevdam küle döndü.
Bir hayal kırıldı.
Kalbim sende yoruldu.
Sesin uzaklarda kaldı.
Geceme gölge düştü.
Sana bahar, bana.
Gözlerinde kayboldum, sustum.
İçimde yarım kaldın.
Kırık bir hatıra.
Senden kalan sessizlik.
Kalbim biraz küskün.
Gülüşün artık uzak.
Bir bakışın yetti.
Sonbahar gibi gittin.
İçimde yaprak döküldü.
Sözlerin gece oldu.
Gözlerin sustu, kaldım.
Bir ihtimal öldü.
Kalbimde izin kaldı.
Sen geçtin, kaldım.
Kırgınlığım sessiz büyüdü.
İçimde çiçekler soldu.
Gidişin ağır geldi.
Adın geceme düştü.
Sana dair sustum.
Bir gülüşe yenildim.
Kalbim biraz üşüdü.
Gözlerin uzak bir.
Senden sonra sustum.
İçimde ince sızı.
Bir bakışın kaldı.
Kalbim senden kırık.
Geceler seni anımsattı.
Bir mevsim eksildi.
Sana kırıldım, sustum.
İçimde yağmur dinmedi.
Gülüşün yarım kaldı.
Senden kalan burukluk.
Kalbim sana küskün.`;

export const QUOTES: string[] = RAW
  .split(/\n/)
  .map((s) => s.replace(/\s+/g, " ").trim())
  .filter(Boolean);

export const QUOTE_INTERVAL_MS = 10000; // 10 saniye

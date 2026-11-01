// Görüntü / müzik üretim ekranlarının ortak ayarları (Gemini tarzı galeri ve seçenek listeleri).
export type ImageStyle = { id: string; label: string; prompt: string; from: string; to: string };
export const IMAGE_STYLES: ImageStyle[] = [
  { id: "eskiz", label: "Eskiz", prompt: "pencil sketch drawing, graphite on paper, hand-drawn lines", from: "#d9d2c3", to: "#8b8374" },
  { id: "kasvetli", label: "Kasvetli", prompt: "moody dark atmosphere, low-key lighting, melancholic mood", from: "#2b2f3a", to: "#0b0d12" },
  { id: "olcek", label: "Ölçek", prompt: "tilt-shift miniature scale effect, tiny object held in a hand, soft window light", from: "#c8b79a", to: "#6f8f78" },
  { id: "isik", label: "Işık huzmeleri", prompt: "dramatic god rays, light beams through haze, volumetric light, dark silhouette", from: "#1c2a44", to: "#05070d" },
  { id: "gotikkil", label: "Gotik kil", prompt: "gothic claymation stop-motion style, dark whimsical characters, handmade clay texture", from: "#5b4a72", to: "#1d1727" },
  { id: "renkblogu", label: "Renk bloğu", prompt: "color-blocking, bold flat color planes, modern editorial photography", from: "#2cc3b3", to: "#f06fa0" },
  { id: "gundogumu", label: "Gün doğumu", prompt: "golden hour sunrise landscape, warm glow, lens flare, lone figure", from: "#f6b042", to: "#2a5d8f" },
  { id: "yasam", label: "Yaşam tarzı çekimi", prompt: "lifestyle photography, natural window light, cozy candid moment", from: "#d8c3a5", to: "#8a6f55" },
  { id: "temizle", label: "Temizle", prompt: "clean product shot, minimal, soft shadows, pastel background", from: "#e9eee9", to: "#9db5a2" },
  { id: "duzzemin", label: "Düz zemin", prompt: "flat lay top-down composition, neatly arranged objects on textured surface", from: "#c9b8a0", to: "#6e7f5e" },
  { id: "gercekustu", label: "Gerçeküstü", prompt: "surrealism, dreamlike desert scene, Dali-inspired, melting details", from: "#e0b97a", to: "#5a7a9a" },
  { id: "dinamit", label: "Dinamit", prompt: "explosive action, fireball and flying debris behind the subject, cinematic blast", from: "#ff8a1f", to: "#2b1208" },
  { id: "dizilis", label: "Diziliş", prompt: "product lineup arrangement, studio lighting, neatly aligned bottles, warm neutral tones", from: "#e8dccb", to: "#b98c6b" },
  { id: "dovuscu", label: "Efsanevi dövüşçü", prompt: "epic fantasy warriors clashing, dramatic snowy mountains, sparks, cinematic", from: "#4c6f9c", to: "#0f1624" },
  { id: "sinematik", label: "Sinematik", prompt: "cinematic film still, shallow depth of field, teal and orange grading, moody interior", from: "#2f6d7a", to: "#141a1f" },
  { id: "tekrenkli", label: "Tek renkli", prompt: "black and white monochrome portrait, high contrast, dramatic shadows", from: "#8d8d8d", to: "#101010" },
  { id: "yumusak", label: "Yumuşak tonlu portre", prompt: "soft-toned portrait, muted pastel colors, gentle diffused light", from: "#c9c2b6", to: "#7d7568" },
  { id: "steampunk", label: "Steampunk", prompt: "steampunk, brass gears, Victorian machinery, warm lamplight", from: "#a9793f", to: "#2b1d10" },
  { id: "technicolor", label: "Technicolor", prompt: "vintage Technicolor look, saturated vivid colors, bold shapes", from: "#2d7fe0", to: "#ff8a3d" },
  { id: "eskicizgi", label: "Eski çizgi film", prompt: "1930s rubber hose vintage cartoon, black and white, jazz age street scene", from: "#e7e7e7", to: "#6a6a6a" },
  { id: "malzemeler", label: "Malzemeler", prompt: "ingredients flat lay on dark slate, rustic food photography, herbs and salt", from: "#44524a", to: "#151a17" },
  { id: "yagliboya", label: "Yağlı boya resim", prompt: "oil painting, visible brush strokes, classical portrait, rich warm tones", from: "#8a5a2e", to: "#1d1209" },
  { id: "anaurun", label: "Ana ürün çekimi", prompt: "hero product shot, amber glass dropper bottle, natural sunlight and green foliage", from: "#b98b4e", to: "#4d5f3a" },
  { id: "enamel", label: "Enamel rozet", prompt: "enamel pin design, glossy flat vector, thick outline, soft gradient background", from: "#cfcfd2", to: "#8c8c93" },
];

export type Ratio = { id: string; label: string };
export const IMAGE_RATIOS: Ratio[] = [
  { id: "1:1", label: "Kare" },
  { id: "16:9", label: "Yatay geniş" },
  { id: "9:16", label: "Dikey" },
  { id: "3:2", label: "Yatay" },
  { id: "3:4", label: "Portre" },
];

export type MusicLength = "short" | "standard";
export type MusicVocal = "auto" | "vocal" | "instrumental";
export const MUSIC_LENGTHS: { id: MusicLength; label: string; seconds: number }[] = [
  { id: "short", label: "Kısa", seconds: 30 },
  { id: "standard", label: "Standart", seconds: 90 },
];
export const MUSIC_VOCALS: { id: MusicVocal; label: string; sub?: string }[] = [
  { id: "auto", label: "Özel", sub: "İsteminize göre" },
  { id: "vocal", label: "Vokalli" },
  { id: "instrumental", label: "Enstrümantal" },
];
export const MUSIC_GENRES: string[] = [
  "Pop", "Hip hop ve rap", "Rock", "K-pop", "Latin", "Elektronik", "R&B", "Country", "Afrika ritimleri",
  "Reggae", "Caz ve blues", "Klasik", "Folk", "Lo-fi", "Akustik", "Sinematik", "Ambiyans",
];
export const MUSIC_EXAMPLES: { id: string; cat: "Kutlama" | "İçerik üreticiler"; title: string; prompt: string; thumb: string; from: string; to: string }[] = [
  { id: "marka", thumb: "vintage studio microphone on a purple velvet stage, green neon prism", cat: "İçerik üreticiler", title: "Marka reklamı", prompt: "Yeni bir kahve markası için enerjik, akılda kalan 30 saniyelik reklam müziği", from: "#7a1fa2", to: "#1a0828" },
  { id: "parti", thumb: "elegant white party invitation card on a silver tray, deep green velvet curtain", cat: "Kutlama", title: "Parti daveti", prompt: "Cumartesi akşamı ev partisine davet eden neşeli dans şarkısı", from: "#0f6b4a", to: "#06231a" },
  { id: "giris", thumb: "teal blue vinyl record close-up on a blue background", cat: "İçerik üreticiler", title: "Giriş müziği", prompt: "YouTube videosu için kısa, havalı bir giriş jeneriği", from: "#1b7fb5", to: "#0a2a45" },
  { id: "evcil", thumb: "cute hamster wearing sunglasses and headphones DJing on a turntable, red party cup", cat: "Kutlama", title: "Evcil hayvan şarkısı", prompt: "Kedimiz Pamuk için komik ve tatlı bir doğum günü şarkısı", from: "#b5651d", to: "#3a1e08" },
  { id: "dogumgunu", thumb: "pink birthday cake with candles, colorful confetti, warm light", cat: "Kutlama", title: "Doğum günü", prompt: "Annem için duygusal ama neşeli bir doğum günü şarkısı", from: "#d6477c", to: "#4a1228" },
  { id: "podcast", thumb: "podcast microphone and headphones on a desk, soft blue light", cat: "İçerik üreticiler", title: "Podcast jeneriği", prompt: "Teknoloji podcastim için sakin, modern, sözsüz jenerik müziği", from: "#3b4a8c", to: "#12172e" },
  { id: "oyun", thumb: "retro 8-bit pixel art game console, neon green glow", cat: "İçerik üreticiler", title: "Oyun müziği", prompt: "8-bit macera oyunu için tempolu, retro bir ana tema", from: "#2f9e44", to: "#0c2a14" },
  { id: "uyku", thumb: "rainy window at night, cozy lamp and notebook, lo-fi mood", cat: "Kutlama", title: "Uyku lo-fi", prompt: "Yağmurlu bir gece için rahatlatıcı lo-fi", from: "#4b5d7a", to: "#141a26" },
];

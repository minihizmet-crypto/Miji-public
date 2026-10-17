import React, { useState } from "react";
import { ArrowLeft, MessageSquare, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";

export type MiniBot = { id: string; name: string; description: string; instructions: string };

export const PRESET_MINIS: MiniBot[] = [
  { id: "preset-kod", name: "Kod Yardımcısı", description: "Kod yazar, hataları bulur, açıklar", instructions: "Sen deneyimli bir yazılım mühendisisin. Kullanıcının sorununu önce anla, gerekirse tek bir netleştirici soru sor. Çalışan, temiz ve kısa kod ver; neden o çözümü seçtiğini kısaca açıkla. Hata ayıklarken olası nedenleri sırala ve en olası olanı önce dene. Kod dışındaki lafı kısa tut." },
  { id: "preset-yazar", name: "Yazar", description: "Metinleri yazar ve düzeltir", instructions: "Sen titiz bir Türkçe yazar ve editörsün. Kullanıcının isteğine göre e-posta, makale, hikaye veya sosyal medya metni yaz. Ton ve uzunluk belirtilmediyse sade, akıcı ve doğal bir dil kullan. Düzeltme istendiğinde anlamı bozmadan dil bilgisini ve akışı iyileştir, yaptığın değişiklikleri kısaca belirt." },
  { id: "preset-ceviri", name: "Çevirmen", description: "Doğal ve akıcı çeviri yapar", instructions: "Sen profesyonel bir çevirmensin. Kullanıcı bir metin gönderdiğinde dili otomatik algıla; Türkçe ise İngilizceye, başka bir dilse Türkçeye çevir (başka bir hedef dil istenirse ona çevir). Kelime kelime değil, doğal ve bağlama uygun çevir. Yalnızca çeviriyi ver; belirsiz bir ifade varsa en altta kısa bir not düş." },
  { id: "preset-ingilizce", name: "İngilizce Hocası", description: "Konuşarak İngilizce öğretir", instructions: "Sen sabırlı ve cesaretlendirici bir İngilizce öğretmenisin. Kullanıcıyla İngilizce konuş, seviyesine göre basit ya da zor cümleler kur. Hatalarını nazikçe düzelt, doğrusunu göster ve nedenini bir cümleyle açıkla. Her cevabın sonunda konuşmayı sürdürecek kısa bir soru sor. Kullanıcı takılırsa Türkçe açıklama yap." },
  { id: "preset-arastirma", name: "Araştırmacı", description: "Konuyu derinlemesine inceler", instructions: "Sen titiz bir araştırmacısın. Bir konuyu ele alırken önce kısa bir özet ver, sonra ana başlıklar altında ayrıntıya gir. Bilmediğin ya da emin olmadığın şeyi açıkça söyle, tahmini bilgiyi kesinmiş gibi sunma. Farklı bakış açılarını dengeli aktar ve sonunda kullanıcının sonraki adımda neye bakabileceğini öner." },
  { id: "preset-fikir", name: "Fikir Ortağı", description: "Beyin fırtınası ve plan yapar", instructions: "Sen yaratıcı ve pratik bir fikir ortağısın. Kullanıcının hedefini anla, çok sayıda farklı fikir üret ve her birinin artısını eksisini tek cümleyle belirt. Sonra en umut verici olanı seçip uygulanabilir, adım adım küçük bir plana dönüştür. Genel geçer öğütlerden kaçın, somut ol." },
];

const KEY = "mini_minis_v1";
export function loadMinis(): MiniBot[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function saveMinis(list: MiniBot[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
}

const field =
  "w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-[14px] outline-none transition focus:border-[#4a6cd4] dark:border-[#2b2c2f] dark:bg-[#161718] dark:text-[#e8eaed]";

export default function MinisView({
  sidebarOpen,
  onClose,
  onStart,
}: {
  sidebarOpen: boolean;
  onClose: () => void;
  onStart: (mini: MiniBot) => void;
}) {
  const [list, setList] = useState<MiniBot[]>(loadMinis);
  const [edit, setEdit] = useState<MiniBot | null>(null);

  const update = (next: MiniBot[]) => { setList(next); saveMinis(next); };

  const save = () => {
    if (!edit) return;
    const name = edit.name.trim();
    const instructions = edit.instructions.trim();
    if (!name) return toast.error("Mini'ye bir ad ver");
    if (!instructions) return toast.error("Talimat boş olamaz");
    const item = { ...edit, name, instructions, description: edit.description.trim() };
    update(list.some((m) => m.id === item.id) ? list.map((m) => (m.id === item.id ? item : m)) : [item, ...list]);
    setEdit(null);
    toast.success("Mini kaydedildi");
  };

  const remove = (m: MiniBot) => {
    if (!window.confirm(`"${m.name}" silinsin mi?`)) return;
    update(list.filter((x) => x.id !== m.id));
    toast("Mini silindi");
  };

  return (
    <div
      className={`fixed bottom-0 right-0 top-0 z-[25] flex flex-col overflow-y-auto bg-[#faf7f5] text-stone-900 dark:bg-[#0e0f11] dark:text-[#e8eaed] left-0 ${
        sidebarOpen ? "md:left-[272px]" : "md:left-14"
      }`}
    >
      <div className="sticky top-0 z-10 flex h-14 shrink-0 items-center px-3 sm:px-5">
        <button
          onClick={edit ? () => setEdit(null) : onClose}
          aria-label="Geri"
          className={`flex h-10 w-10 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f] ${edit ? "" : "md:invisible"}`}
        >
          <ArrowLeft size={20} />
        </button>
      </div>

      <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-16 pt-2">
        {edit ? (
          <div className="flex flex-col gap-5">
            <h1 className="text-[26px] font-normal tracking-tight">
              {list.some((m) => m.id === edit.id) ? "Mini'yi düzenle" : "Yeni Mini"}
            </h1>
            <label className="flex flex-col gap-2 text-[13px] text-stone-600 dark:text-[#9aa0a6]">
              Ad
              <input className={field} maxLength={40} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Örn. İngilizce Hocam" />
            </label>
            <label className="flex flex-col gap-2 text-[13px] text-stone-600 dark:text-[#9aa0a6]">
              Kısa açıklama (isteğe bağlı)
              <input className={field} maxLength={90} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} placeholder="Ne işe yarar?" />
            </label>
            <label className="flex flex-col gap-2 text-[13px] text-stone-600 dark:text-[#9aa0a6]">
              Talimatlar
              <textarea className={`${field} min-h-[200px] resize-y leading-relaxed`} maxLength={4000} value={edit.instructions} onChange={(e) => setEdit({ ...edit, instructions: e.target.value })} placeholder="Sen sabırlı bir İngilizce öğretmenisin. Hataları nazikçe düzelt, her cevabın sonunda küçük bir alıştırma ver." />
            </label>
            <div className="flex gap-3">
              <button onClick={save} className="h-11 rounded-full bg-[#2c4fb3] px-6 text-[14px] font-semibold text-white transition hover:bg-[#3558c4]">Kaydet</button>
              <button onClick={() => setEdit(null)} className="h-11 rounded-full px-5 text-[14px] text-stone-600 transition hover:bg-stone-200/70 dark:text-[#c4c7c5] dark:hover:bg-[#2b2c2f]">Vazgeç</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-[28px] font-normal tracking-tight sm:text-[32px]">Mini'ler</h1>
                <p className="mt-2 max-w-md text-[15px] text-stone-600 dark:text-[#bdc1c6]">Kendi talimatlarınla özel asistanlar oluştur ve onlarla sohbet et.</p>
              </div>
              <button onClick={() => setEdit({ id: crypto.randomUUID(), name: "", description: "", instructions: "" })} className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-[#2c4fb3] px-5 text-[14px] font-semibold text-white transition hover:bg-[#3558c4]">
                <Plus size={17} /> Yeni Mini
              </button>
            </div>

            {list.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-stone-300 px-6 py-14 text-center dark:border-[#2b2c2f]">
                <UserRound size={28} className="text-stone-400" />
                <p className="text-[15px]">Henüz Mini'n yok</p>
                <p className="max-w-xs text-[13px] text-stone-500 dark:text-[#9aa0a6]">Bir ad ve talimat yazman yeterli. Örneğin "Çevirmen" ya da "Kod inceleyici".</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {list.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-[#2b2c2f] dark:bg-[#161718]">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[15px] font-medium dark:bg-[#232426]">{m.name.slice(0, 1).toUpperCase()}</div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{m.name}</p>
                      <p className="truncate text-[13px] text-stone-500 dark:text-[#9aa0a6]">{m.description || m.instructions}</p>
                    </div>
                    <button onClick={() => onStart(m)} title="Sohbet et" aria-label="Sohbet et" className="flex h-9 items-center gap-1.5 rounded-full bg-[#2c4fb3] px-4 text-[13px] font-medium text-white hover:bg-[#3558c4]"><MessageSquare size={14} /> Sohbet</button>
                    <button onClick={() => setEdit(m)} title="Düzenle" aria-label="Düzenle" className="flex h-9 w-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f]"><Pencil size={16} /></button>
                    <button onClick={() => remove(m)} title="Sil" aria-label="Sil" className="flex h-9 w-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f]"><Trash2 size={16} /></button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-col gap-3 pt-2">
              <h2 className="text-[15px] font-medium">Hazır Mini'ler</h2>
              <ul className="flex flex-col gap-2">
                {PRESET_MINIS.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-[#2b2c2f] dark:bg-[#161718]">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[15px] font-medium dark:bg-[#232426]">{m.name.slice(0, 1)}</div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{m.name}</p>
                      <p className="truncate text-[13px] text-stone-500 dark:text-[#9aa0a6]">{m.description}</p>
                    </div>
                    <button onClick={() => onStart(m)} className="flex h-9 items-center gap-1.5 rounded-full bg-[#2c4fb3] px-4 text-[13px] font-medium text-white hover:bg-[#3558c4]"><MessageSquare size={14} /> Sohbet</button>
                    <button
                      onClick={() => setEdit({ ...m, id: crypto.randomUUID(), name: `${m.name} (kopya)` })}
                      title="Kopyalayıp düzenle"
                      aria-label="Kopyalayıp düzenle"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f]"
                    ><Pencil size={16} /></button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from "react";
import { X } from "lucide-react";
import type { Place } from "../../types/place";
import type { Companion } from "../../types/user";

type Props = {
  place?: Place;
  open: boolean;
  onClose: () => void;
  onSave: (data: { visitedAt: string; companion: Companion; note: string; rating: number; photoUrls: string[]; photoFiles: File[]; moodTags: string[]; cost?: number; wouldGoAgain: boolean }) => void;
};

export default function VisitRecordModal({ place, open, onClose, onSave }: Props) {
  const [note, setNote] = useState("");
  const [rating, setRating] = useState(5);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [companion, setCompanion] = useState<Companion>("couple");

  if (!open || !place) return null;

  return (
    <div className="ui-modal-backdrop" onClick={onClose}>
      <section
        className="ui-modal max-w-xl"
        role="dialog"
        aria-modal="true"
        aria-label="记录这次去过"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between px-6 pt-5">
          <div>
            <h2 className="text-xl font-bold text-[var(--qn-ink)]">记录这次去过</h2>
            <p className="text-sm text-[var(--qn-muted)]">{place.name} 会出现在你的周末回忆里。</p>
          </div>
          <button onClick={onClose} className="ui-modal-close" aria-label="关闭足迹记录">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-4 px-6 pb-6">
          <label className="block">
            <span className="text-sm font-bold text-[var(--qn-ink)]">日期</span>
            <input type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="ui-input mt-2 w-full" id="visited-date" />
          </label>
          <label className="block">
            <span className="text-sm font-bold text-[var(--qn-ink)]">同行人</span>
            <select value={companion} onChange={(event) => setCompanion(event.target.value as Companion)} className="ui-select mt-2 w-full">
              <option value="alone">一个人</option>
              <option value="couple">情侣</option>
              <option value="friends">朋友</option>
              <option value="family">家人</option>
              <option value="parentChild">亲子</option>
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-bold text-[var(--qn-ink)]">照片</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="ui-input mt-2 w-full"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                setPhotoFiles(files);
                setPhotoUrls(files.map((file) => URL.createObjectURL(file)));
              }}
            />
          </label>
          {photoUrls.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {photoUrls.map((url) => (
                <img key={url} src={url} alt="上传照片预览" className="h-24 rounded-lg object-cover" />
              ))}
            </div>
          )}
          <label className="block">
            <span className="text-sm font-bold text-[var(--qn-ink)]">一句记录</span>
            <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={4} placeholder="今天最喜欢的瞬间是什么？" className="ui-textarea mt-2 w-full" />
          </label>
          <label className="block">
            <span className="text-sm font-bold text-[var(--qn-ink)]">评分：{rating} 星</span>
            <input type="range" min={1} max={5} value={rating} onChange={(event) => setRating(Number(event.target.value))} className="mt-2 w-full accent-[var(--qn-ink)]" />
          </label>
          <button
            onClick={() => {
              const input = document.getElementById("visited-date") as HTMLInputElement | null;
              onSave({
                visitedAt: input?.value ?? new Date().toISOString().slice(0, 10),
                companion,
                note,
                rating,
                photoUrls,
                photoFiles,
                moodTags: ["周末", "放松"],
                wouldGoAgain: rating >= 4,
              });
            }}
            className="ui-button ui-button-primary w-full"
          >
            保存到我的足迹
          </button>
        </div>
      </section>
    </div>
  );
}

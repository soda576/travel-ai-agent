import { useState } from "react";
import { ArrowRight, ImagePlus, Link2 } from "lucide-react";
import type { ParsedInspiration } from "../../types/inspiration";
import { inspirationImportService } from "../../services/inspirationImportService";
import Button from "../ui/Button";
import Panel from "../ui/Panel";

export default function InspirationImportPanel({ onUsePlace }: { onUsePlace?: (placeName: string) => void }) {
  const [content, setContent] = useState("");
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ParsedInspiration>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const parse = async () => {
    const value = content.trim();
    if (!value) {
      setError("请粘贴分享链接、分享文本或你有权使用的攻略正文。");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const isUrl = /^https?:\/\/\S+$/.test(value);
      setParsed(isUrl ? await inspirationImportService.parseUrl(value) : await inspirationImportService.parseText(value));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "整理失败，请稍后再试。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Panel className="inspiration-import">
      <div className="inspiration-import-heading">
        <span className="inspiration-import-icon"><Link2 size={21} /></span>
        <div>
          <h2>导入攻略</h2>
          <p>支持链接或正文；系统只保存摘要、链接和结构化候选。</p>
        </div>
      </div>
      <textarea
        value={content}
        onChange={(event) => {
          setContent(event.target.value);
          setError("");
        }}
        rows={6}
        placeholder="粘贴分享链接，或复制一段你有权使用的攻略文字..."
      />
      <div className="inspiration-import-actions">
        <label className="ui-button ui-button-secondary">
          <ImagePlus size={17} />
          <span>{fileName || "上传图片"}</span>
          <input type="file" accept="image/*" className="sr-only" onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")} />
        </label>
        <Button variant="primary" onClick={parse} disabled={loading}>
          {loading ? "正在整理..." : "整理灵感"}
        </Button>
      </div>
      {error && <p className="planning-message" role="alert">{error}</p>}

      {parsed && (
        <div className="inspiration-results">
          {parsed.userNote && <p className="inspiration-note">{parsed.userNote}</p>}
          <div className="inspiration-result-grid">
            <Result title="提取地点" items={parsed.places.length ? parsed.places : ["暂未识别到具体地点"]} />
            <Result title="关键词" items={parsed.tags.length ? parsed.tags : ["轻松", "周末"]} />
            <Result title="可能路线" items={parsed.possibleRoute} />
          </div>
          {parsed.places[0] && onUsePlace && (
            <Button variant="ghost" icon={<ArrowRight size={16} />} onClick={() => onUsePlace(parsed.places[0])}>
              使用“{parsed.places[0]}”生成攻略
            </Button>
          )}
        </div>
      )}
    </Panel>
  );
}

function Result({ title, items }: { title: string; items: string[] }) {
  return (
    <article className="inspiration-result">
      <h3>{title}</h3>
      {items.map((item) => <p key={item}>{item}</p>)}
    </article>
  );
}

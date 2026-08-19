import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUp, Plus } from "lucide-react";
import Panel from "../ui/Panel";
import SegmentedControl from "../ui/SegmentedControl";
import { useAppContext } from "../../appContext";
import { planningIntentService } from "../../services/planningIntentService";

type PlanningMode = "parse" | "search";

type PlanningComposerProps = {
  initialMode?: PlanningMode;
  initialQuery?: string;
  variant?: "default" | "chatHome";
  /**
   * Where a successful submission navigates.
   * - "planner": resolve intent and open the rule/AI planner (default).
   * - "agent": open the Agent conversation with the raw text as destination.
   */
  submitAction?: "planner" | "agent";
};

const quickChips = ["北京", "上海", "南京", "苏州", "广州", "咖啡", "展览", "公园", "亲子", "雨天"];

export default function PlanningComposer({
  initialMode = "parse",
  initialQuery = "",
  variant = "default",
  submitAction = "planner",
}: PlanningComposerProps) {
  const navigate = useNavigate();
  const { city } = useAppContext();
  const [mode, setMode] = useState<PlanningMode>(initialMode);
  const [query, setQuery] = useState(initialQuery);
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [message, setMessage] = useState("");
  const [isResolving, setIsResolving] = useState(false);

  const submit = async () => {
    if (isResolving) return;
    const value = query.trim();
    if (!value && !uploadedFileName) {
      setMessage(mode === "parse" ? "请先粘贴攻略文本、链接或选择图片。" : "请先输入城市、景点或出行意图。");
      return;
    }
    setMessage("");
    const payload = value || uploadedFileName;
    if (submitAction === "agent") {
      navigate(`/app?destination=${encodeURIComponent(payload)}`);
      return;
    }
    setIsResolving(true);
    try {
      const intent = await planningIntentService.resolve(payload, city.id);
      planningIntentService.savePending(intent);
      navigate(`/planner?destination=${encodeURIComponent(intent.destinationQuery)}${mode === "parse" ? "&import=1" : ""}`);
    } finally {
      setIsResolving(false);
    }
  };

  const applyChip = (chip: string) => {
    setQuery(chip);
    if (["咖啡", "展览", "公园", "亲子", "雨天"].includes(chip)) setMode("search");
    setMessage("");
  };

  const isChatHome = variant === "chatHome";

  return (
    <Panel className={`planning-composer ${isChatHome ? "planning-composer-home" : ""}`}>
      {!isChatHome && (
        <SegmentedControl
          value={mode}
          onChange={(next) => {
            setMode(next);
            setMessage("");
          }}
          ariaLabel="规划入口"
          options={[
            { value: "parse", label: "解析攻略" },
            { value: "search", label: "搜索目的地" },
          ]}
        />
      )}

      <div className="planning-composer-box">
        <label className="sr-only" htmlFor="planning-query">
          {mode === "parse" ? "攻略内容" : "目的地或出行意图"}
        </label>
        <textarea
          id="planning-query"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setMessage("");
          }}
          placeholder={
            isChatHome ? "问问今天去哪玩..." : mode === "parse"
                ? "粘贴攻略链接、攻略文字，或描述想去的地方..."
                : "搜索城市、景点、商圈，或输入：北京 雨天 亲子 / 咖啡 书店..."
          }
        />
        <div className="planning-toolbar">
          <label className="planning-tool-button" aria-label="上传图片或文件">
            <Plus size={22} />
            <input
              type="file"
              accept="image/*,.pdf,.txt,.md"
              className="sr-only"
              onChange={(event) => {
                setUploadedFileName(event.target.files?.[0]?.name ?? "");
                setMessage("");
              }}
            />
          </label>
          {uploadedFileName && <span className="planning-file-name">{uploadedFileName}</span>}
          <button type="button" className="planning-send-button" onClick={submit} aria-label={isResolving ? "正在理解需求" : "开始规划"} disabled={isResolving}>
            <ArrowUp size={21} />
          </button>
        </div>
      </div>
      {!isChatHome && <div className="planning-chips">
        {quickChips.map((chip) => (
          <button key={chip} type="button" className="chip" onClick={() => applyChip(chip)}>
            {chip}
          </button>
        ))}
      </div>}
      {message && <p className="planning-message" role="alert">{message}</p>}
    </Panel>
  );
}

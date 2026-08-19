import { Mail, ShieldCheck } from "lucide-react";

const sections = {
  privacy: {
    title: "隐私政策",
    kicker: "Privacy",
    body: [
      "我们会保存你主动创建的账号、想去清单、足迹记录、照片和偏好，用于同步你的周末计划。",
      "定位、出发地、导入文本等信息只用于生成推荐和攻略；生产环境应通过后端代理调用地图、天气和模型服务。",
      "你可以通过反馈入口请求删除账号和个人数据。",
    ],
  },
  terms: {
    title: "用户协议",
    kicker: "Terms",
    body: [
      "「去哪玩？」提供本地玩乐推荐和路线辅助，实际营业时间、票价、交通和天气请以官方与现场信息为准。",
      "用户上传照片、笔记和导入内容时，应确保拥有相应权利或授权。",
      "平台会尽量减少错误推荐，但不对第三方服务变动造成的信息偏差承担承诺性保证。",
    ],
  },
  sources: {
    title: "内容来源声明",
    kicker: "Sources",
    body: [
      "地点基础数据来自人工精选库、高德 POI 补全、OpenStreetMap 公开地图候选、用户主动导入和公开官方信息复核。",
      "OpenStreetMap 数据署名：© OpenStreetMap contributors，依据 Open Database License 使用；OSM 候选点上线推荐前仍需人工复核。",
      "不抓取小红书、公众号等平台原文，不批量搬运未授权图片。",
      "外部攻略只展示摘要、来源链接和可授权图片；如发现侵权内容，请通过反馈入口联系处理。",
    ],
  },
  feedback: {
    title: "反馈与联系",
    kicker: "Feedback",
    body: [
      "发现地点信息错误、图片版权问题、攻略不准确，欢迎反馈。",
      "可先使用邮箱：feedback@qunawan.example。",
      "站内反馈表单和问题工单接入后，会与账号数据删除流程打通。",
    ],
  },
};

export default function LegalPage({ type }: { type: keyof typeof sections }) {
  const section = sections[type];
  return (
    <main className="mx-auto max-w-4xl space-y-6">
      <section className="editorial-section p-6 sm:p-8">
        <span className="editorial-kicker">{section.kicker}</span>
        <h1 className="mt-4 text-4xl font-black tracking-tight">{section.title}</h1>
      </section>
      <section className="editorial-section p-6">
        <ShieldCheck className="mb-4 text-[var(--qn-body)]" />
        <div className="space-y-4 text-base leading-8 text-[var(--qn-body)]">
          {section.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </section>
      {type === "feedback" && (
        <a href="mailto:feedback@qunawan.example" className="editorial-button inline-flex items-center gap-2">
          <Mail size={18} />
          发送反馈
        </a>
      )}
    </main>
  );
}

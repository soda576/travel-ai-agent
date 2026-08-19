import { ShieldCheck } from "lucide-react";
import { useAppContext } from "../appContext";
import AuthForm from "../components/auth/AuthForm";
import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";

export default function LoginPage() {
  const { city, session, onAuthChange } = useAppContext();

  return (
    <div className="content-container auth-page">
      <PageHeader
        eyebrow="Account & Sync"
        title="继续你的周末计划。"
        description="注册或登录后，同步想去、足迹和保存的攻略。未登录仍可先体验一次基础规划。"
      />
      <div className="auth-page-grid">
        <Panel className="auth-page-note">
          <ShieldCheck size={26} />
          <h2>你的数据由你决定。</h2>
          <p>游客数据保存在当前浏览器；配置 Supabase 后，账号数据会切换到云端同步。私密服务密钥不会写入前端。</p>
        </Panel>
        <Panel className="auth-page-form">
          <AuthForm cityId={city.id} session={session} onAuthChange={onAuthChange} />
        </Panel>
      </div>
    </div>
  );
}

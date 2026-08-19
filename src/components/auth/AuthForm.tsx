import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { LogOut, UserPlus } from "lucide-react";
import type { AuthSession } from "../../types/auth";
import { authService } from "../../services/authService";
import Button from "../ui/Button";
import SegmentedControl from "../ui/SegmentedControl";

export type AuthMode = "register" | "login";

type AuthFormProps = {
  cityId: string;
  session?: AuthSession;
  onAuthChange: () => void;
  onSuccess?: () => void;
  compact?: boolean;
};

export default function AuthForm({ cityId, session, onAuthChange, onSuccess, compact = false }: AuthFormProps) {
  const [mode, setMode] = useState<AuthMode>("register");
  const [nickname, setNickname] = useState("周末玩家");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanEmail = email.trim();
    setMessage("");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setMessage("请输入有效邮箱。");
      return;
    }
    if (password.length < 6) {
      setMessage("密码至少 6 位。");
      return;
    }
    if (mode === "register" && !accepted) {
      setMessage("注册前请先勾选协议和隐私政策。");
      return;
    }

    setLoading(true);
    try {
      if (mode === "register") {
        await authService.register({ nickname: nickname.trim() || "周末玩家", email: cleanEmail, password, cityId });
        setMessage("账号已创建，可以继续规划。");
      } else {
        await authService.login({ email: cleanEmail, password });
        setMessage("登录成功，欢迎回来。");
      }
      onAuthChange();
      onSuccess?.();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "账号操作失败，请稍后再试。");
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await authService.logout();
      onAuthChange();
      setMessage("已退出登录。");
    } finally {
      setLoading(false);
    }
  };

  if (session) {
    return (
      <div className="auth-session">
        <div className="auth-avatar" style={{ background: session.user.avatarColor }}>
          {session.user.nickname.slice(0, 1)}
        </div>
        <div className="min-w-0">
          <strong>{session.user.nickname}</strong>
          <span>{session.user.email}</span>
        </div>
        <Button variant="secondary" icon={<LogOut size={16} />} onClick={logout} disabled={loading}>
          退出登录
        </Button>
        {message && <p className="auth-message">{message}</p>}
      </div>
    );
  }

  return (
    <form className={`auth-form ${compact ? "compact" : ""}`} onSubmit={submit}>
      <SegmentedControl
        value={mode}
        onChange={setMode}
        ariaLabel="账号操作"
        options={[
          { value: "register", label: "注册" },
          { value: "login", label: "登录" },
        ]}
      />
      {mode === "register" && (
        <label className="ui-field">
          <span>昵称</span>
          <input value={nickname} onChange={(event) => setNickname(event.target.value)} placeholder="周末玩家" autoComplete="nickname" />
        </label>
      )}
      <label className="ui-field">
        <span>邮箱</span>
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" autoComplete="email" />
      </label>
      <label className="ui-field">
        <span>密码</span>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="至少 6 位"
          autoComplete={mode === "register" ? "new-password" : "current-password"}
        />
      </label>
      {mode === "register" && (
        <label className="auth-agreement">
          <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
          <span>
            同意 <Link to="/terms">用户协议</Link>、<Link to="/privacy">隐私政策</Link> 和 <Link to="/sources">内容来源说明</Link>。
          </span>
        </label>
      )}
      <Button type="submit" variant="primary" icon={<UserPlus size={16} />} fullWidth disabled={loading}>
        {loading ? "处理中..." : mode === "register" ? "创建账号" : "登录"}
      </Button>
      {message && <p className="auth-message" role="status">{message}</p>}
    </form>
  );
}

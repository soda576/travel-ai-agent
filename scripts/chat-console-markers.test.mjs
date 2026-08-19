import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const root = process.cwd();

it("implements chat console UI components with safety trace and save markers", () => {
  const homePath = resolve(root, "src/pages/ConsoleHomePage.tsx");
  const chatPath = resolve(root, "src/components/agent/TravelChat.tsx");
  const composerPath = resolve(root, "src/components/agent/ChatComposer.tsx");
  const historyPath = resolve(root, "src/components/agent/ConversationHistory.tsx");
  const sidebarPath = resolve(root, "src/components/layout/ConsoleSidebar.tsx");
  const tracePath = resolve(root, "src/components/agent/AgentRunTrace.tsx");
  const cardPath = resolve(root, "src/components/agent/GuideMessageCard.tsx");

  expect(existsSync(homePath), "ConsoleHomePage.tsx must exist").toBe(true);
  expect(existsSync(chatPath), "TravelChat.tsx must exist").toBe(true);
  expect(existsSync(composerPath), "ChatComposer.tsx must exist").toBe(true);
  expect(existsSync(historyPath), "ConversationHistory.tsx must exist").toBe(true);
  expect(existsSync(sidebarPath), "ConsoleSidebar.tsx must exist").toBe(true);
  expect(existsSync(tracePath), "AgentRunTrace.tsx must exist").toBe(true);
  expect(existsSync(cardPath), "GuideMessageCard.tsx must exist").toBe(true);

  const homeSource = readFileSync(homePath, "utf8");
  const chatSource = readFileSync(chatPath, "utf8");
  const historySource = readFileSync(historyPath, "utf8");
  const sidebarSource = readFileSync(sidebarPath, "utf8");
  const traceSource = readFileSync(tracePath, "utf8");
  const cardSource = readFileSync(cardPath, "utf8");

  // Check new conversation, history, send/stop, trace, save. The "new
  // conversation" action lives in the workspace sidebar (SidebarWorkspace),
  // which embeds ConversationHistory.
  expect(sidebarSource, "Workspace sidebar must offer creating new conversation").toContain("新建对话");
  expect(traceSource, "Trace must render stage and status markers").toContain("stage");
  expect(cardSource, "GuideMessageCard must offer save to trip action").toContain("保存到行程单");

  // Ensure no hidden thinking chain promises in user-facing code
  const combined = homeSource + chatSource + traceSource + cardSource;
  expect(combined, "UI must not promise hidden chain-of-thought").not.toContain("完整思维链");
  expect(combined, "UI must not promise hidden reasoning").not.toContain("隐藏推理");

  expect(homeSource, "ConsoleHomePage must provide mobile history toggle or drawer").toContain("History");
});

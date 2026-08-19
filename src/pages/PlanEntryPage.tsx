import PlanningComposer from "../components/planning/PlanningComposer";

export default function PlanEntryPage() {
  return (
    <div className="chat-home-page">
      <section className="chat-home-surface">
        <h1>今天想去哪玩？</h1>
        <PlanningComposer variant="chatHome" initialMode="search" />
      </section>
    </div>
  );
}

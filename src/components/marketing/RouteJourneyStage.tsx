import { Check, MapPin, Route, SearchCheck } from "lucide-react";

export default function RouteJourneyStage() {
  return (
    <div
      className="route-journey-stage"
      data-testid="route-journey-stage"
      aria-hidden="true"
    >
      <div className="route-journey-aurora route-journey-aurora-start" />
      <div className="route-journey-aurora route-journey-aurora-end" />

      <svg
        className="route-journey-canvas"
        viewBox="0 0 1200 620"
        preserveAspectRatio="xMidYMid meet"
        focusable="false"
      >
        <defs>
          <linearGradient id="route-journey-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--qn-ink)" stopOpacity="0.16" />
            <stop offset="46%" stopColor="var(--qn-ink)" stopOpacity="0.85" />
            <stop offset="100%" stopColor="var(--qn-muted)" stopOpacity="0.5" />
          </linearGradient>
          <filter id="route-journey-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <path
          className="route-journey-guide"
          d="M74 446 C246 204 356 542 552 324 S875 115 1122 264"
        />
        <path
          className="route-journey-path"
          data-testid="route-journey-path"
          d="M74 446 C246 204 356 542 552 324 S875 115 1122 264"
          stroke="url(#route-journey-gradient)"
          filter="url(#route-journey-glow)"
        />

        <g className="route-journey-node route-journey-node-one" transform="translate(76 444)">
          <circle className="route-journey-node-ring" r="24" />
          <circle className="route-journey-node-core" r="8" />
        </g>
        <g className="route-journey-node route-journey-node-two" transform="translate(552 324)">
          <circle className="route-journey-node-ring" r="28" />
          <circle className="route-journey-node-core" r="9" />
        </g>
        <g className="route-journey-node route-journey-node-three" transform="translate(1120 264)">
          <circle className="route-journey-node-ring" r="24" />
          <circle className="route-journey-node-core" r="8" />
        </g>
      </svg>

      <div className="route-journey-marker route-journey-marker-start">
        <MapPin size={16} />
      </div>
      <div className="route-journey-marker route-journey-marker-middle">
        <SearchCheck size={17} />
      </div>
      <div className="route-journey-marker route-journey-marker-end">
        <Check size={16} />
      </div>

      <div className="route-journey-card route-journey-card-verify">
        <span className="route-journey-card-icon"><SearchCheck size={16} /></span>
        <span>
          <small>候选来源</small>
          <strong>地点已核验</strong>
        </span>
      </div>

      <div className="route-journey-card route-journey-card-plan">
        <span className="route-journey-card-icon"><Route size={16} /></span>
        <span>
          <small>规划结果</small>
          <strong>行程可执行</strong>
        </span>
      </div>
    </div>
  );
}

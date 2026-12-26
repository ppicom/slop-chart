import { useTeam } from "../context";
import { cadenceLabel } from "../../shared/types.ts";
import { dateRange } from "../time";
import { Icon } from "../art/Icon";

export function Scenery() {
  return (
    <div className="scenery" aria-hidden="true">
      <div className="hills" />
      <img className="king" src="/king.svg" alt="" />
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <svg key={n} className={"spark spark-" + n} viewBox="0 0 11 13" shapeRendering="crispEdges">
          <path
            fill="#302044"
            d="M5 0h1v3h1v1h1v1h2v1h1v1h-1v1H8v1H7v1H6v3H5v-3H4V9H3V8H1V7H0V6h1V5h2V4h1V3h1z"
          />
          <path fill="#ffe44b" d="M5 3h1v2h1v1h2v1H7v1H6v2H5V8H4V7H2V6h2V5h1z" />
        </svg>
      ))}
    </div>
  );
}

export function GameButtons() {
  const {
    open,
    board: { standings },
  } = useTeam();
  return (
    <div className="game-actions">
      {standings.length > 1 && (
        <button className="btn primary" onClick={() => open({ type: "flag" })}>
          <Icon name="flag" size={23} />
          Flag Slop
        </button>
      )}
      <button
        className={"btn " + (standings.length === 1 ? "yellow" : "paper")}
        onClick={() => open({ type: "invite" })}
      >
        <Icon name="invite" size={22} />
        Invite
      </button>
    </div>
  );
}

export function Hero() {
  const {
    board: { round, team },
  } = useTeam();
  return (
    <section className="panel hero" aria-label="Current round">
      <Scenery />
      <div className="hero-content">
        <div className="round-meta">
          <span className="round-badge">
            <i />
            Round {round.number}
          </span>
          <span className="round-date">{dateRange(round, team.timeZone)}</span>
        </div>
        <h1 className="hero-title">{cadenceLabel(round)} Showdown</h1>
        <GameButtons />
      </div>
    </section>
  );
}

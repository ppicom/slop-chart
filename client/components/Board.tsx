import { useState, useEffect, useRef } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { inTheLead, type Flag, type Page, type Result, type Score } from "../../shared/types.ts";
import { useTeam } from "../context";
import { api } from "../api";
import { demoHistory } from "../demo";
import { ago, dateRange, exactTime, timeLeft } from "../time";
import { Avatar } from "../art/Avatar";
import { Icon } from "../art/Icon";
import { Medal } from "../art/Medal";
import { Empty, ErrorBox, Popover } from "./UI";
import { Hero } from "./Hero";
import { TreatNotice } from "./Treats";

const colors = ["#ff678f", "#ff9c54", "#ffcf3b", "#87dc65", "#4fd6bf", "#65bcff", "#a995ff", "#e591ea"];

function PointCount({ points }: { points: number }) {
  const last = useRef(points);
  const number = useRef<HTMLElement>(null);
  useEffect(() => {
    if (points > last.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      number.current?.animate(
        [
          { transform: "translateY(0)", color: "var(--ink)" },
          { transform: "translateY(-7px) scale(1.35)", color: "#bc1958" },
          { transform: "translateY(0)", color: "var(--ink)" },
        ],
        { duration: 500, easing: "steps(8)" },
      );
    }
    last.current = points;
  }, [points]);
  return <strong ref={number}>{points}</strong>;
}

export function Rankings({ standings, previous = false }: { standings: Score[]; previous?: boolean }) {
  const { me, open, base, board } = useTeam();
  const members = new Set(board.standings.map((p) => p.id));
  const max = Math.max(8, standings[0]?.points || 0);
  const segments = Math.min(20, max);
  return (
    <table className={"ranking " + (previous ? "previous" : "")}>
      <thead>
        <tr>
          <th className="rank-col" scope="col">
            Rank
          </th>
          <th className="player-col" scope="col">
            Player
          </th>
          <th className="points-col" scope="col">
            Slop points
          </th>
          {!previous && (
            <th className="action-col" scope="col">
              <span className="sr-only">Action</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {standings.map((p, i) => {
          const isMe = p.id === me.id;
          const onTeam = members.has(p.id);
          const player = (
            <>
              <Avatar name={p.avatar} size={42} />
              <span className="ellipsis">{p.name}</span>
              {isMe && <span className="you">You</span>}
            </>
          );
          return (
            <tr key={p.id} className={isMe ? "mine" : ""}>
              <td className="rank-col">
                {p.rank <= 3 && p.points > 0 ? (
                  <>
                    <Medal rank={p.rank} />
                    <span className="sr-only">{p.rank}</span>
                  </>
                ) : (
                  <span className="digit">{p.rank}</span>
                )}
              </td>
              <th scope="row">
                {onTeam ? (
                  <button
                    className="player"
                    type="button"
                    onClick={() => open({ type: "player", player: p })}
                  >
                    {player}
                  </button>
                ) : (
                  <span className="player">{player}</span>
                )}
              </th>
              <td>
                <div className="points">
                  <div
                    className="meter"
                    style={
                      {
                        "--segments": segments,
                        "--mobile-segments": Math.min(10, max % 2 ? max : max / 2),
                      } as React.CSSProperties
                    }
                    aria-hidden="true"
                  >
                    <div
                      style={{
                        backgroundColor: colors[i % colors.length],
                        width: (p.points / max) * 100 + "%",
                      }}
                    />
                  </div>
                  <PointCount points={p.points} />
                </div>
              </td>
              {!previous && (
                <td className="action-col">
                  {!isMe ? (
                    <button
                      className="quick-flag"
                      onClick={() => open({ type: "flag", playerId: p.id })}
                      aria-label={"Flag " + p.name}
                      title={"Flag " + p.name}
                    >
                      <Icon name="flag" size={18} />
                    </button>
                  ) : (
                    <Link
                      className="quick-flag my-flags"
                      to={base + "/activity?player=" + p.id}
                      aria-label="View my flags"
                      title="View my flags"
                    >
                      <Icon name="activity" size={18} />
                    </Link>
                  )}
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Leaderboard() {
  const { board, apiPath, demo, base, open, me } = useTeam();
  const [picked, setPicked] = useState<number | null>(null);
  const [hasOpened, setHasOpened] = useState(false);
  const history = useQuery({
    queryKey: ["history-list", apiPath, me.id],
    enabled: hasOpened && board.round.number > 1,
    queryFn: () => (demo ? demoHistory() : api<Page<Result>>(apiPath + "/history")),
  });
  const result = history.data?.items.find((s) => s.number === picked);
  return (
    <section className="panel leaderboard">
      <div className="panel-title">
        <h2>
          <Icon name="trophy" size={30} />
          Leaderboard
        </h2>
        <div onPointerDown={() => setHasOpened(true)} onFocus={() => setHasOpened(true)}>
          <Popover
            label={(result ? "Round " + result.number : "This round") + " · Select round"}
            className="round-select"
            trigger={
              <>
                <Icon name="calendar" size={17} />
                {result ? "Round " + result.number : "This round"}
                <Icon name="down" size={15} />
              </>
            }
          >
            <div className="menu-caption">Scoreboard by round</div>
            <button onClick={() => setPicked(null)}>
              This round {!result && <Icon name="check" />}
            </button>
            {history.isFetching && <span className="menu-info">Loading…</span>}
            <ErrorBox error={history.error} />
            {history.data?.items.slice(0, 4).map((r) => (
              <button key={r.number} onClick={() => setPicked(r.number)}>
                Round {r.number}
                <small>{dateRange(r, board.team.timeZone, false)}</small>
              </button>
            ))}
            <hr />
            <Link to={base + "/history"}>
              Round history <Icon name="arrow" />
            </Link>
          </Popover>
        </div>
      </div>
      {result && (
        <div className="past-band">
          Final scores · {dateRange(result, board.team.timeZone)}
          <button className="link" onClick={() => setPicked(null)}>
            Back to live
          </button>
        </div>
      )}
      <Rankings
        key={result?.number ?? board.round.number}
        previous={!!result}
        standings={result?.standings ?? board.standings}
      />
      {board.standings.length === 1 && !result && (
        <Empty icon="team" title="Bring in the team">
          <p>Share an invite link to start flagging slop.</p>
          <button className="btn yellow" onClick={() => open({ type: "invite" })}>
            <Icon name="invite" />
            Invite teammates
          </button>
        </Empty>
      )}
    </section>
  );
}

export function Countdown() {
  const {
    board: { round, team },
  } = useTeam();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time dateTime={round.endsAt} title={exactTime(round.endsAt, team.timeZone) + " · " + team.timeZone}>
      {timeLeft(round.endsAt, now)}
    </time>
  );
}

function Stakes() {
  const {
    board: { round, standings },
    open,
  } = useTeam();
  const { penance, topCount } = round;
  const art = /\b(coffee|tea|latte|cappuccino|caffeine|espresso|drinks?)\b/i.test(penance)
    ? "coffee"
    : /\b(pizza|lunch|dinner|takeout|meal|food|party|brunch)\b/i.test(penance)
      ? "pizza"
      : "gift";
  const hosts = inTheLead(standings, topCount);
  const names =
    hosts
      .slice(0, 2)
      .map((p) => p.name.split(" ")[0])
      .join(" & ") + (hosts.length > 2 ? " +" + (hosts.length - 2) : "");
  return (
    <section className="panel stakes">
      <div className="stakes-top">
        <div>
          <h2>The stakes</h2>
          <p>
            <b>{topCount === 1 ? "The leader" : "The top " + topCount + " players"}</b> must{" "}
            {penance[0]!.toLowerCase() + penance.slice(1)}
            {/[.!?]$/.test(penance) ? "" : "."}
          </p>
        </div>
        <img width={100} height={100} src={"/" + art + ".svg"} alt="" />
      </div>
      {hosts.length > 0 && (
        <button className="hook" type="button" onClick={() => open({ type: "rules" })}>
          <span>On the hook</span>
          <span className="stacked-avatars">
            {hosts.slice(0, 2).map((host) => (
              <Avatar key={host.id} name={host.avatar} size={29} />
            ))}
          </span>
          <b className="ellipsis">{names}</b>
          <Icon name="right" size={14} />
        </button>
      )}
      <div className="stakes-bottom">
        <Icon name="hourglass" size={21} />
        <span>Ends in</span> <Countdown />
        <button
          aria-label="How this round works"
          className="info-btn"
          onClick={() => open({ type: "rules" })}
        >
          ?
        </button>
      </div>
    </section>
  );
}

export function FlagSummary({ flag }: { flag: Flag }) {
  const { me } = useTeam();
  return (
    <div className="summary">
      <Avatar name={flag.sender.avatar} size={36} />
      <div className="summary-body">
        <div className="who">
          <b>{flag.sender.id === me.id ? "You" : flag.sender.name.split(" ")[0]}</b> flagged{" "}
          <b>{flag.target.id === me.id ? "you" : flag.target.name.split(" ")[0]}</b>
        </div>
        <span className="summary-note ellipsis">{flag.note || flag.category}</span>
      </div>
      <time dateTime={flag.createdAt} title={exactTime(flag.createdAt)}>
        {ago(flag.createdAt)}
      </time>
    </div>
  );
}

function RecentFlags() {
  const {
    board: { latest },
    base,
  } = useTeam();
  return (
    <section className="panel recent">
      <div className="panel-title">
        <h2>
          <Icon name="bolt" size={25} />
          Recent flags
        </h2>
        <Link to={base + "/activity"} className="view-all">
          View all <Icon name="arrow" size={15} />
        </Link>
      </div>
      {latest.length > 0 ? (
        <div className="summary-list">
          {latest.map((f) => (
            <Link className="summary-link" key={f.id} to={base + "/activity#flag-" + f.id}>
              <FlagSummary flag={f} />
            </Link>
          ))}
        </div>
      ) : (
        <Empty icon="flag" title="All clear">
          <p>No slop spotted this round.</p>
        </Empty>
      )}
    </section>
  );
}

export function Scoreboard() {
  const {
    board: { pending },
  } = useTeam();
  return (
    <>
      <Hero />
      {pending && <TreatNotice result={pending} />}
      <div className="board-grid">
        <Leaderboard />
        <aside className="board-right">
          <Stakes />
          <RecentFlags />
        </aside>
      </div>
    </>
  );
}

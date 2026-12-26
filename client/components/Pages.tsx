import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { inTheLead, type Flag, type Page, type Result } from "../../shared/types.ts";
import { useTeam } from "../context";
import { api } from "../api";
import { demoFeed, demoHistory, undoDemoFlag } from "../demo";
import { ago, dateRange, exactTime } from "../time";
import { Icon } from "../art/Icon";
import { Avatar } from "../art/Avatar";
import { Empty, ErrorBox, Loading, useAction, useToast } from "./UI";
import { GameButtons } from "./Hero";
import { Rankings } from "./Board";
import { hostNames } from "./Treats";
export { TeamMembers } from "./TeamMembers";

function ActivityRow({ flag }: { flag: Flag }) {
  const { board, demo, me, apiPath, refresh, open } = useTeam();
  const { busy, run, error } = useAction();
  const toast = useToast();
  const canUndo = flag.sender.id === me.id && flag.round === board.round.number;
  return (
    <article className="activity-row" id={"flag-" + flag.id}>
      <Avatar name={flag.sender.avatar} size={44} />
      <div>
        <p className="flag-line">
          <b>{flag.sender.id === me.id ? "You" : flag.sender.name}</b> flagged{" "}
          <button className="link" onClick={() => open({ type: "player", player: flag.target })}>
            {flag.target.id === me.id ? "you" : flag.target.name}
          </button>
          <span className="flag-value">+1</span>
        </p>
        {flag.note && <p className="flag-note">{flag.note}</p>}
        <div className="flag-meta">
          <span>{flag.category}</span> Round {flag.round} ·{" "}
          <time title={exactTime(flag.createdAt)} dateTime={flag.createdAt}>
            {ago(flag.createdAt)}
          </time>
        </div>
        <ErrorBox error={error} />
      </div>
      {canUndo && (
        <button
          type="button"
          disabled={busy}
          className="undo"
          aria-label={"Undo flag for " + flag.target.name}
          onClick={() =>
            void run(async () => {
              if (demo) undoDemoFlag(flag.id);
              else await api(apiPath + "/flags/" + flag.id, "DELETE");
              await refresh();
              toast("Flag removed");
            })
          }
        >
          <Icon name="undo" size={17} />
          Undo
        </button>
      )}
    </article>
  );
}

export function Activity() {
  const {
    board: { standings, round },
    apiPath,
    demo,
    me,
  } = useTeam();
  const [params, setParams] = useSearchParams();
  const selected = params.get("player") || "";
  const requested = Number(params.get("round"));
  const roundNumber =
    Number.isInteger(requested) && requested > 0 && requested <= round.number ? requested : round.number;
  const setFilter = (key: string, value: string) => {
    const copy = new URLSearchParams(params);
    if (value) copy.set(key, value);
    else copy.delete(key);
    setParams(copy);
  };
  const feed = useInfiniteQuery({
    queryKey: ["feed", apiPath, me.id, selected, roundNumber],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      if (demo) return demoFeed(selected, roundNumber, pageParam ?? undefined);
      const query = new URLSearchParams({ round: String(roundNumber) });
      if (selected) query.set("player", selected);
      if (pageParam) query.set("before", pageParam);
      return api<Page<Flag>>(apiPath + "/flags?" + query);
    },
    getNextPageParam: (page) => page.next,
    refetchInterval: 15_000,
  });
  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const { hash } = useLocation();
  useEffect(() => {
    if (!feed.isLoading && hash.startsWith("#flag-")) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: "center" });
    }
  }, [hash, feed.isLoading]);
  return (
    <>
      <div className="page-heading">
        <h1>Activity</h1>
        <GameButtons />
      </div>
      <section className="panel feed">
        <div className="panel-title">
          <h2>
            <Icon name="bolt" size={27} />
            Flag feed
          </h2>
          <div className="filters">
            <select
              aria-label="Filter by recipient"
              value={selected}
              onChange={(e) => setFilter("player", e.target.value)}
            >
              <option value="">All players</option>
              {standings.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by round"
              value={roundNumber}
              onChange={(e) => setFilter("round", e.target.value)}
            >
              {Array.from({ length: round.number }, (_, i) => (
                <option key={i} value={round.number - i}>
                  {i ? "Round " + (round.number - i) : "This round"}
                </option>
              ))}
            </select>
          </div>
        </div>
        <ErrorBox error={feed.error} />
        {feed.isLoading ? (
          <Loading />
        ) : items.length === 0 && !feed.error ? (
          <Empty icon="flag" title="No flags here">
            <p>There are no flags for these filters.</p>
          </Empty>
        ) : (
          items.map((f) => <ActivityRow key={f.id} flag={f} />)
        )}
        {feed.hasNextPage && (
          <button
            className="btn paper load-more"
            disabled={feed.isFetchingNextPage}
            onClick={() => void feed.fetchNextPage()}
          >
            More flags <Icon name="down" />
          </button>
        )}
      </section>
    </>
  );
}

function ResultCard({ result }: { result: Result }) {
  const {
    board: { team },
    base,
    open,
  } = useTeam();
  const [expanded, setExpanded] = useState(false);
  const hosts = inTheLead(result.standings, result.topCount);
  return (
    <article className="panel past-round">
      <div className="panel-title">
        <h2>Round {result.number}</h2>
        <span className="round-date">{dateRange(result, team.timeZone)}</span>
        <span className={"status " + (result.settledAt ? "settled" : "")}>
          {result.settledAt
            ? "Settled"
            : !hosts.length
              ? "All clear"
              : result.plan
                ? "Planned"
                : "Pending"}
        </span>
      </div>
      <div className="result-body">
        <div className="hosts">
          <div className="stacked-avatars">
            {hosts.slice(0, 4).map((p) => (
              <Avatar key={p.id} name={p.avatar} size={46} />
            ))}
          </div>
          <div>
            <h3>{hosts.length ? hostNames(result) : "No flags this round"}</h3>
            <p>{hosts.length ? result.penance : "Nobody owes a treat."}</p>
          </div>
        </div>
        <div className="result-actions">
          {hosts.length > 0 && (
            <button
              className={"btn small " + (result.settledAt ? "paper" : "yellow")}
              onClick={() => open({ type: "treat", result })}
            >
              {result.plan ? "View invitation" : "View treat"}
            </button>
          )}
          <button
            className="btn small paper"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Hide scores" : "Final scores"}
            <Icon name={expanded ? "minus" : "plus"} size={16} />
          </button>
        </div>
      </div>
      {expanded && (
        <>
          <Rankings previous standings={result.standings} />
          <Link className="past-link" to={base + "/activity?round=" + result.number}>
            See round flags <Icon name="arrow" size={16} />
          </Link>
        </>
      )}
    </article>
  );
}

export function History() {
  const { apiPath, demo, me } = useTeam();
  const history = useInfiniteQuery({
    queryKey: ["history", apiPath, me.id],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      demo
        ? demoHistory()
        : api<Page<Result>>(apiPath + "/history" + (pageParam ? "?before=" + pageParam : "")),
    getNextPageParam: (page) => page.next,
    refetchInterval: 30_000,
  });
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <>
      <div className="page-heading">
        <h1>Round history</h1>
        <GameButtons />
      </div>
      <ErrorBox error={history.error} />
      {history.isLoading ? (
        <Loading />
      ) : items.length === 0 && !history.error ? (
        <section className="panel">
          <Empty title="No past rounds yet" icon="trophy">
            <p>Final scores and treat invitations will appear here after the first round ends.</p>
          </Empty>
        </section>
      ) : (
        items.map((r) => <ResultCard key={r.number} result={r} />)
      )}
      {history.hasNextPage && (
        <button
          className="btn paper load-more"
          disabled={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        >
          Older rounds <Icon name="down" />
        </button>
      )}
    </>
  );
}

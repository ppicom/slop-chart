import { StrictMode, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation, useParams } from "react-router";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import type { Board, Session } from "../shared/types.ts";
import { api, ApiError, queries } from "./api";
import { lastTeamKey, readLocal, writeLocal } from "./storage";
import { SessionContext, TeamContext, useSession, type TeamDialog } from "./context";
import { demoBoard, demoPlayer } from "./demo";
import { Loading, Brand, ErrorBox, ToastProvider } from "./components/UI";
import { Header } from "./components/Header";
import { Scoreboard } from "./components/Board";
import { Activity, History, TeamMembers } from "./components/Pages";
import { Dialogs } from "./components/Dialogs";
import { JoinPage, Welcome } from "./components/Teams";
import { AuthPage } from "./components/Auth";
import "@fontsource-variable/dm-sans";
import "@fontsource/jersey-10/latin.css";
import "./styles/base.css";
import "./styles/chart.css";
import "./styles/pages.css";
import "./styles/mobile.css";

function Failure({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="center loading">
      <Brand />
      <ErrorBox error={error} />
      <div className="row">
        <button className="btn yellow" onClick={retry}>
          Try again
        </button>
        <Link className="btn paper" to="/">
          Home
        </Link>
      </div>
    </main>
  );
}

function TeamPage({ demo = false }: { demo?: boolean }) {
  const { teamId = "demo", view = "" } = useParams();
  const { user } = useSession();
  const base = demo ? "/demo" : "/teams/" + teamId;
  const apiPath = "/teams/" + teamId;
  const [dialog, open] = useState<TeamDialog | null>(null);
  const {
    data: board,
    error,
    refetch,
  } = useQuery({
    queryKey: ["board", apiPath, user?.id],
    queryFn: () => (demo ? demoBoard() : api<Board>(apiPath)),
    refetchInterval: 30_000,
    enabled: demo || !!user,
  });
  const refresh = useCallback(async () => {
    await Promise.all(
      ["board", "feed", "history", "history-list"].map((key) =>
        queries.invalidateQueries({ queryKey: [key, apiPath] }),
      ),
    );
  }, [apiPath]);
  const endsAt = board?.round.endsAt;
  useEffect(() => {
    // A month can outlast the browser’s maximum timer delay. Reschedule long waits.
    if (!endsAt) return;
    let timer: number;
    function schedule(end: string) {
      const remaining = Date.parse(end) - Date.now();
      timer = window.setTimeout(
        () => {
          if (remaining > 2_000_000_000) schedule(end);
          else void refresh();
        },
        Math.min(2_000_000_000, Math.max(500, remaining + 500)),
      );
    }
    schedule(endsAt);
    return () => window.clearTimeout(timer);
  }, [endsAt, refresh]);
  const inaccessible = error instanceof ApiError && [401, 403, 404].includes(error.status);
  const canSubscribe = !demo && !!user && !!board && !inaccessible;
  useEffect(() => {
    if (inaccessible) void queries.invalidateQueries({ queryKey: ["session"] });
    if (!canSubscribe || !window.EventSource) return;
    const source = new EventSource("/api" + apiPath + "/events");
    let timer: number | undefined;
    source.onmessage = () => {
      if (timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        void refresh();
      }, 120);
    };
    return () => {
      source.close();
      window.clearTimeout(timer);
    };
  }, [apiPath, canSubscribe, inaccessible, refresh]);
  useEffect(() => {
    if (user && board && !demo) writeLocal(lastTeamKey(user.id), teamId);
  }, [user, board, demo, teamId]);
  useEffect(() => {
    open(null);
    window.scrollTo(0, 0);
  }, [view, teamId]);
  useEffect(() => {
    document.title = board ? board.team.name + " · Slop Chart" : "Slop Chart";
  }, [board]);
  if (!demo && !user) return <AuthPage mode="signin" />;
  if (!board || inaccessible) return error ? <Failure error={error} retry={refetch} /> : <Loading />;
  return (
    <TeamContext.Provider value={{ board, demo, me: user ?? demoPlayer, base, apiPath, open, refresh }}>
      <Header view={view} />
      <main className="shell main" key={teamId}>
        {error && (
          <div className="error-box" role="alert">
            Couldn’t update the board.{" "}
            <button className="link" onClick={() => void refetch()}>
              Retry
            </button>
          </div>
        )}
        {view === "" ? (
          <Scoreboard />
        ) : view === "activity" ? (
          <Activity />
        ) : view === "history" ? (
          <History />
        ) : view === "team" ? (
          <TeamMembers />
        ) : (
          <Navigate to={base} replace />
        )}
      </main>
      <footer className="shell page-footer">
        {demo && (
          <span>
            Demo team · Flags stay on this device.{" "}
            <Link className="link" to="/signup">
              Create an account
            </Link>
          </span>
        )}
        <button className="link" onClick={() => open({ type: "rules" })}>
          How to play
        </button>
      </footer>
      {dialog && <Dialogs key={dialog.type} dialog={dialog} />}
    </TeamContext.Provider>
  );
}

function Home() {
  const { user, teams } = useSession();
  if (!user) return <TeamPage demo />;
  const last = readLocal(lastTeamKey(user.id));
  const team = teams.find((t) => t.id === last) ?? teams[0];
  return team ? <Navigate to={"/teams/" + team.id} replace /> : <Welcome />;
}

function App() {
  const { data, error, refetch } = useQuery({
    queryKey: ["session"],
    queryFn: () => api<Session>("/session"),
    refetchInterval: 60_000,
  });
  const location = useLocation();
  if (!data) return error ? <Failure error={error} retry={refetch} /> : <Loading />;
  return (
    <SessionContext.Provider key={data.user?.id ?? "guest"} value={data}>
      <Routes>
        <Route
          path="/"
          element={
            new URLSearchParams(location.search).has("error") ? <AuthPage mode="signin" /> : <Home />
          }
        />
        <Route
          path="/demo/:view?"
          element={data.user ? <Navigate to="/" replace /> : <TeamPage demo />}
        />
        <Route path="/teams/:teamId/:view?" element={<TeamPage />} />
        <Route path="/join/:code" element={<JoinPage />} />
        <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
        <Route path="/signin" element={<AuthPage key="signin" mode="signin" />} />
        <Route path="/forgot" element={<AuthPage key="forgot" mode="forgot" />} />
        <Route path="/reset" element={<AuthPage key="reset" mode="reset" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SessionContext.Provider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queries}>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);

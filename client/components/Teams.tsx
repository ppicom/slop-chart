import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import type { Cadence, Team, TeamInfo } from "../../shared/types.ts";
import { useSession, useTeam } from "../context";
import { api, queries } from "../api";
import { Icon } from "../art/Icon";
import { Avatar } from "../art/Avatar";
import { Profile } from "./Profile";
import { AccountLayout } from "./Auth";
import { Brand, ErrorBox, Modal, useAction, useToast } from "./UI";
import { signOut } from "./Header";

function gotoTeam(team: TeamInfo) {
  window.location.assign("/teams/" + team.id);
}

export function TeamForm({ team, done }: { team?: Team; done?: (team: Team) => void | Promise<void> }) {
  const { busy, run, error, setError } = useAction();
  const [cadence, changeCadence] = useState<Cadence>(team?.cadence ?? "weekly");
  const [timeZone, changeTimeZone] = useState(
    team?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const data = {
          name: String(form.get("name")).trim(),
          cadence,
          days: Number(form.get("days") ?? team?.days ?? 14),
          topCount: Number(form.get("topCount")),
          penance: String(form.get("penance")).trim(),
          timeZone,
        };
        if (!data.name || !data.penance) return setError("Enter both a name and a treat.");
        void run(async () => {
          if (!team) return gotoTeam(await api<Team>("/teams", "POST", data));
          await api("/teams/" + team.id, "PATCH", data);
          await done?.({ ...team, ...data });
        });
      }}
    >
      <label>
        Team name
        <input
          name="name"
          required
          maxLength={48}
          defaultValue={team?.name}
          placeholder="e.g. Prompt Pirates"
          data-first
        />
      </label>
      <div className="form-grid">
        <label>
          Round length
          <select
            name="cadence"
            value={cadence}
            onChange={(e) => changeCadence(e.target.value as Cadence)}
          >
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <label>
          Top players who treat
          <input
            type="number"
            required
            name="topCount"
            min={1}
            max={100}
            defaultValue={team?.topCount ?? 1}
          />
        </label>
        {cadence === "custom" && (
          <label>
            Days per round
            <input
              type="number"
              name="days"
              required
              min={1}
              max={365}
              defaultValue={team?.days ?? 14}
            />
          </label>
        )}
      </div>
      <label>
        What should they do?
        <input
          name="penance"
          required
          maxLength={120}
          defaultValue={team?.penance ?? "Host a virtual team lunch"}
          placeholder="Buy everyone a coffee"
        />
      </label>
      {!team && (
        <label>
          Team time zone
          <select value={timeZone} onChange={(e) => changeTimeZone(e.target.value)}>
            {[...new Set([timeZone, "UTC", ...Intl.supportedValuesOf("timeZone")])].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )}
      <small>
        {cadence === "weekly"
          ? "Weeks reset at midnight every Monday."
          : cadence === "monthly"
            ? "Months reset at midnight on the first day."
            : "Each round resets at midnight after the selected number of calendar days."}{" "}
        {team
          ? "Length changes start next round. Other settings apply now."
          : "The team time zone stays fixed."}
      </small>
      <ErrorBox error={error} />
      <button className="btn yellow" type="submit" disabled={busy}>
        {busy ? "Saving…" : team ? "Save changes" : "Create team"}
      </button>
    </form>
  );
}

export function JoinForm() {
  const navigate = useNavigate();
  const [invalid, setInvalid] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const code = String(new FormData(e.currentTarget).get("invite") || "")
          .trim()
          .split(/[?#]/)[0]
          ?.replace(/\/$/, "")
          .split("/")
          .at(-1);
        if (!code || !/^[a-zA-Z0-9_-]{22}$/.test(code)) return setInvalid(true);
        navigate("/join/" + code);
      }}
    >
      <label>
        Invite link or code
        <input name="invite" placeholder="Paste an invite from a teammate" required data-first />
      </label>
      {invalid && <ErrorBox error="That doesn’t look like an invite link or code." />}
      <button className="btn yellow" type="submit">
        Find team <Icon name="arrow" />
      </button>
    </form>
  );
}

export function JoinPage() {
  const { code } = useParams();
  const session = useSession();
  const {
    data: team,
    isPending,
    error,
  } = useQuery({ queryKey: ["invite", code], queryFn: () => api<TeamInfo>("/invites/" + code) });
  const { busy, run, error: joinError } = useAction();
  const next = "?next=" + encodeURIComponent("/join/" + code);
  const existing = session.teams.some((t) => t.id === team?.id);
  return (
    <AccountLayout
      title={isPending ? "Checking invite…" : team ? "Team invitation" : "Invite unavailable"}
    >
      <ErrorBox error={error || joinError} />
      {team && (
        <>
          <div className="invite-preview">
            <Icon name="alien" size={40} />
            <h2>{team.name}</h2>
          </div>
          {existing ? (
            <>
              <p>You’re already on this team.</p>
              <Link to={"/teams/" + team.id} className="btn yellow">
                Go to scoreboard
              </Link>
            </>
          ) : !session.user ? (
            <>
              <p>
                You’re invited to join this team on Slop Chart. Create an account or sign in to accept.
              </p>
              <Link to={"/signup" + next} className="btn primary">
                Create account
              </Link>
              <Link to={"/signin" + next} className="btn paper">
                Sign in
              </Link>
            </>
          ) : (
            <>
              <p>
                Join as <strong>{session.user.name}</strong>? Your teammates will see your display name,
                avatar, and flags.
              </p>
              <button
                className="btn primary"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    gotoTeam(await api<Team>("/invites/" + code + "/join", "POST"));
                  })
                }
              >
                Join team <Icon name="arrow" />
              </button>
            </>
          )}
        </>
      )}
      <Link to="/" className="link">
        Back to Slop Chart
      </Link>
    </AccountLayout>
  );
}

export function Welcome() {
  const { user } = useSession();
  const { error, run } = useAction();
  const [view, setView] = useState<"create" | "join" | "profile" | null>(null);
  return (
    <div className="welcome">
      <header className="top-bar">
        <div className="shell top-inner">
          <Brand />
          <button className="link" onClick={() => void run(signOut)}>
            Sign out
          </button>
        </div>
      </header>
      <main className="welcome-body panel">
        <button className="welcome-avatar" onClick={() => setView("profile")}>
          <Avatar size={68} name={user!.avatar} />
          <span className="link">Edit profile</span>
        </button>
        <h1>Hi, {user!.name}!</h1>
        <p>Start a scoreboard for your team or join one with an invite.</p>
        <ErrorBox error={error} />
        <div className="row">
          <button className="btn primary" onClick={() => setView("create")}>
            <Icon name="plus" />
            Create a team
          </button>
          <button className="btn paper" onClick={() => setView("join")}>
            <Icon name="link" />
            Join a team
          </button>
        </div>
        {view === "profile" ? (
          <Profile close={() => setView(null)} />
        ) : (
          view && (
            <Modal
              title={view === "join" ? "Join a team" : "Create a team"}
              icon="alien"
              onClose={() => setView(null)}
            >
              {view === "join" ? <JoinForm /> : <TeamForm />}
            </Modal>
          )
        )}
      </main>
    </div>
  );
}

export function Settings() {
  const {
    board: { team },
    open,
    refresh,
  } = useTeam();
  const toast = useToast();
  return (
    <Modal title="Team settings" icon="alien" onClose={() => open(null)}>
      <TeamForm
        team={team}
        done={async () => {
          await Promise.all([queries.invalidateQueries({ queryKey: ["session"] }), refresh()]);
          open(null);
          toast("Team settings saved");
        }}
      />
    </Modal>
  );
}

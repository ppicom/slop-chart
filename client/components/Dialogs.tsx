import { useState } from "react";
import { Link } from "react-router";
import { inTheLead, categories, type FlagInput, type Invite, type Player } from "../../shared/types.ts";
import { addDemoFlag } from "../demo";
import { useTeam, type TeamDialog } from "../context";
import { api } from "../api";
import { exactTime } from "../time";
import { Icon } from "../art/Icon";
import { Avatar } from "../art/Avatar";
import { CopyField, ErrorBox, Modal, useAction, useToast } from "./UI";
import { Profile } from "./Profile";
import { Settings, JoinForm, TeamForm } from "./Teams";
import { TreatDialog, PlanDialog } from "./Treats";

function FlagDialog({ playerId }: { playerId?: string }) {
  const {
    board: { standings, round },
    open,
    me,
    demo,
    apiPath,
    refresh,
  } = useTeam();
  const [targetId, setTarget] = useState(playerId ?? "");
  const [id] = useState(() => crypto.randomUUID());
  const [startRound] = useState(round.number);
  const { busy, run, error } = useAction();
  const toast = useToast();
  const team = standings.filter((p) => p.id !== me.id);
  const target = team.find((p) => p.id === targetId);
  return (
    <Modal title="Flag Slop" icon="flag" onClose={() => open(null)} busy={busy}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!target) return;
          const data = new FormData(e.currentTarget);
          const flag: FlagInput = {
            id,
            round: startRound,
            targetId: target.id,
            category: data.get("category") as FlagInput["category"],
            note: String(data.get("note") || "").trim(),
          };
          void run(async () => {
            if (demo) addDemoFlag(flag);
            else await api(apiPath + "/flags", "POST", flag);
            await refresh();
            open(null);
            toast(target.name + " got +1 slop point!");
          });
        }}
      >
        <label>
          Who delivered the slop?
          <div className="player-select">
            {target ? <Avatar name={target.avatar} size={36} /> : <Icon name="team" size={30} />}
            <select
              name="player"
              aria-label="Teammate"
              required
              value={targetId}
              data-first={!target || undefined}
              onChange={(e) => setTarget(e.target.value)}
            >
              <option value="" disabled>
                Choose a teammate
              </option>
              {team.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.points} pts
                </option>
              ))}
            </select>
          </div>
        </label>
        <fieldset className="category-options">
          <legend>What kind of slop?</legend>
          <div className="chips">
            {categories.map((category, i) => (
              <label key={category}>
                <input type="radio" name="category" value={category} defaultChecked={i === 0} />
                <span>{category}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          Note <span className="optional">(optional)</span>
          <textarea
            name="note"
            rows={3}
            maxLength={240}
            placeholder="What gave it away?"
            data-first={!!playerId || undefined}
          />
        </label>
        <small>
          Keep it friendly.{" "}
          {demo
            ? "This flag stays in the demo."
            : "Everyone on the team can see who flagged whom and why."}
        </small>
        <ErrorBox error={error} />
        {startRound !== round.number && (
          <ErrorBox error="This round ended. Reopen the form to flag in the new round." />
        )}
        <button
          className="btn primary"
          type="submit"
          disabled={!target || busy || startRound !== round.number}
        >
          <Icon name="flag" />
          {busy ? "Flagging…" : "Flag for +1 point"}
        </button>
      </form>
    </Modal>
  );
}

function InviteDialog() {
  const {
    open,
    apiPath,
    board: { team },
  } = useTeam();
  const { run, busy, error } = useAction();
  const [invite, setInvite] = useState<Invite | null>(null);
  const url = invite ? window.location.origin + "/join/" + invite.code : "";
  return (
    <Modal title="Invite teammates" icon="invite" onClose={() => open(null)} busy={busy}>
      <p>
        Anyone with this link can join <b>{team.name}</b> for the next seven days. Only share it with
        teammates.
      </p>
      {!invite ? (
        <button
          className="btn yellow"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              setInvite(await api<Invite>(apiPath + "/invites", "POST"));
            })
          }
        >
          <Icon name="link" />
          {busy ? "Creating…" : "Create invite link"}
        </button>
      ) : (
        <>
          <CopyField value={url} label="Invite link" />
          <small>Expires {exactTime(invite.expiresAt)}. You can also share the code.</small>
          <code className="invite-code">{invite.code}</code>
          <a
            className="btn paper"
            href={
              "mailto:?subject=" +
              encodeURIComponent("Join " + team.name + " on Slop Chart") +
              "&body=" +
              encodeURIComponent("Join our team on Slop Chart!\n\n" + url)
            }
          >
            Open email draft <Icon name="arrow" />
          </a>
        </>
      )}
      <ErrorBox error={error} />
    </Modal>
  );
}

function PlayerDialog({ player }: { player: Player }) {
  const {
    open,
    board: { standings },
    me,
    base,
    demo,
  } = useTeam();
  const score = standings.find((p) => p.id === player.id);
  return (
    <Modal title="Player stats" icon="board" onClose={() => open(null)}>
      <div className="player-card">
        <Avatar name={player.avatar} size={68} />
        <div>
          <h3>{player.name}</h3>
          <p>
            {score
              ? "#" +
                score.rank +
                " this round · " +
                score.points +
                " slop " +
                (score.points === 1 ? "point" : "points")
              : "Former teammate"}
          </p>
        </div>
      </div>
      <Link className="btn paper" to={base + "/activity?player=" + player.id} onClick={() => open(null)}>
        <Icon name="activity" />
        View flags received
      </Link>
      {player.id !== me.id && score && (
        <button className="btn primary" onClick={() => open({ type: "flag", playerId: player.id })}>
          <Icon name="flag" />
          Flag Slop
        </button>
      )}
      {player.id === me.id && !demo && (
        <button className="btn yellow" onClick={() => open({ type: "profile" })}>
          Edit profile
        </button>
      )}
    </Modal>
  );
}

function RulesDialog() {
  const {
    open,
    board: { team, round, standings },
  } = useTeam();
  const hosts = inTheLead(standings, round.topCount);
  return (
    <Modal title="How to play" icon="trophy" onClose={() => open(null)}>
      <div className="callout">
        <b>On the hook this round</b>
        <p>
          {hosts.length
            ? new Intl.ListFormat("en").format(hosts.map((host) => host.name))
            : "No one yet"}
        </p>
        <p>{round.penance}</p>
      </div>
      <ol className="rules">
        <li>
          <b>Spot some AI slop?</b> Flag the teammate who handed it over. Each flag adds one point to
          their score.
        </li>
        <li>
          <b>Keep it friendly.</b> Flags and notes are visible to everyone on the team. You can undo your
          own flags in Activity until the round ends.
        </li>
        <li>
          <b>Highest score leads.</b> Ties go to whoever reached that score first. Only players with
          points can owe a treat.
        </li>
        <li>
          <b>Settle up.</b> When the round closes,{" "}
          {round.topCount === 1 ? "the leader" : "the top " + round.topCount + " players"} can invite the
          team from History. Then everyone starts at zero.
        </li>
      </ol>
      <div className="callout">
        Round {round.number} ends {exactTime(round.endsAt, team.timeZone)} ({team.timeZone}).
      </div>
      <button className="btn yellow" onClick={() => open(null)}>
        Got it
      </button>
    </Modal>
  );
}

export function Dialogs({ dialog }: { dialog: TeamDialog }) {
  const { open, demo, refresh } = useTeam();
  const close = () => open(null);
  if (demo && ["create", "invite", "profile", "settings", "plan"].includes(dialog.type)) {
    return (
      <Modal
        title={dialog.type === "invite" ? "Invite your team" : "Start your own team"}
        icon="alien"
        onClose={close}
      >
        <p>
          You’re playing with a sample team. Create an account to invite teammates, set your own stakes,
          and save scores together.
        </p>
        <Link to="/signup" className="btn primary">
          Create an account <Icon name="arrow" />
        </Link>
        <Link to="/signin" className="btn paper">
          Sign in
        </Link>
      </Modal>
    );
  }
  switch (dialog.type) {
    case "flag":
      return <FlagDialog playerId={dialog.playerId} />;
    case "invite":
      return <InviteDialog />;
    case "join":
      return (
        <Modal title="Join a team" icon="link" onClose={close}>
          <JoinForm />
        </Modal>
      );
    case "create":
      return (
        <Modal title="Create a team" icon="alien" onClose={close}>
          <TeamForm />
        </Modal>
      );
    case "settings":
      return <Settings />;
    case "profile":
      return <Profile close={close} refresh={refresh} />;
    case "player":
      return <PlayerDialog player={dialog.player} />;
    case "rules":
      return <RulesDialog />;
    case "plan":
      return <PlanDialog result={dialog.result} />;
    case "treat":
      return <TreatDialog result={dialog.result} />;
  }
}

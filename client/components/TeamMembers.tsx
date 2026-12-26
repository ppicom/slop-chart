import { useState } from "react";
import { cadenceLabel, type Player } from "../../shared/types.ts";
import { api, queries } from "../api";
import { useTeam } from "../context";
import { Avatar } from "../art/Avatar";
import { Icon } from "../art/Icon";
import { exactTime } from "../time";
import { ErrorBox, Modal, Popover, useAction, useToast } from "./UI";

type ManagementAction = {
  title: string;
  message: string;
  path: string;
  method: "POST" | "DELETE";
  data?: unknown;
  leave?: boolean;
};

export function TeamMembers() {
  const {
    board: { team, standings, round },
    open,
    me,
    demo,
    apiPath,
    refresh,
  } = useTeam();
  const [confirm, setConfirm] = useState<ManagementAction | null>(null);
  const { busy, run, error, setError } = useAction();
  const toast = useToast();
  const owner = team.ownerId === me.id;
  const remove = (p: Player) =>
    setConfirm({
      title: p.id === me.id ? "Leave this team?" : "Remove teammate?",
      message:
        (p.id === me.id ? "You" : p.name) +
        " will lose access to " +
        team.name +
        ". Past flags and closed rounds stay on record.",
      path: "/members/" + p.id,
      method: "DELETE",
      leave: p.id === me.id,
    });
  const transfer = (p: Player) =>
    setConfirm({
      title: "Transfer ownership?",
      message:
        p.name + " will manage the team settings, invites and members. You’ll stay as a regular member.",
      path: "/owner",
      method: "POST",
      data: { userId: p.id },
    });
  return (
    <>
      <div className="page-heading">
        <h1>{team.name}</h1>
        <button className="btn yellow" onClick={() => open({ type: "invite" })}>
          <Icon name="invite" />
          Invite teammates
        </button>
      </div>
      <div className="board-grid">
        <section className="panel member-panel">
          <div className="panel-title">
            <h2>
              <Icon name="team" size={26} />
              Members
            </h2>
            <span className="count">{standings.length}</span>
          </div>
          {standings.map((p) => (
            <div className="member-row" key={p.id}>
              <button className="player" onClick={() => open({ type: "player", player: p })}>
                <Avatar name={p.avatar} size={42} />
                <span className="ellipsis">{p.name}</span>
                {p.id === me.id && <span className="you">You</span>}
              </button>
              {team.ownerId === p.id ? (
                <span className="owner">
                  <Icon name="crown" size={22} />
                  Owner
                </span>
              ) : owner ? (
                <Popover label={"Manage " + p.name} className="icon-btn" trigger={<Icon name="more" />}>
                  <button onClick={() => transfer(p)}>Make owner</button>
                  <button onClick={() => remove(p)}>Remove from team</button>
                </Popover>
              ) : null}
            </div>
          ))}
        </section>
        <aside className="board-right">
          <section className="panel info-panel">
            <div className="panel-title">
              <h2>
                <Icon name="alien" size={27} />
                Team rules
              </h2>
            </div>
            <div className="stack">
              <div>
                <h3>{cadenceLabel(round)} round</h3>
                <p>
                  Ends {exactTime(round.endsAt, team.timeZone)} ({team.timeZone})
                </p>
                {cadenceLabel(round) !== cadenceLabel(team) && (
                  <small>Next round · {cadenceLabel(team)}</small>
                )}
              </div>
              <div>
                <h3>{round.topCount === 1 ? "The leader" : "Top " + round.topCount + " players"}</h3>
                <p>{round.penance}</p>
              </div>
              {owner && (
                <button className="btn paper" onClick={() => open({ type: "settings" })}>
                  Edit team settings
                </button>
              )}
              <button className="link" onClick={() => open({ type: "rules" })}>
                How to play
              </button>
            </div>
          </section>
          {owner ? (
            <section className="panel info-panel">
              <div className="panel-title">
                <h2>Manage team</h2>
              </div>
              <div className="stack">
                <button
                  className="btn paper"
                  onClick={() =>
                    setConfirm({
                      title: "End this round?",
                      message:
                        "Round " +
                        round.number +
                        " will close immediately. The current scores will be final, and a new round will start at zero.",
                      method: "POST",
                      path: "/rounds/" + round.number + "/close",
                    })
                  }
                >
                  End round now
                </button>
                <button
                  className="link"
                  onClick={() =>
                    setConfirm({
                      title: "Revoke all invites?",
                      message:
                        "All outstanding invite links will stop working. Current members won’t be affected.",
                      method: "DELETE",
                      path: "/invites",
                    })
                  }
                >
                  Revoke invite links
                </button>
                <small>To leave, transfer ownership from a teammate’s menu.</small>
              </div>
            </section>
          ) : demo ? (
            <button className="btn paper" onClick={() => open({ type: "create" })}>
              Create your own team
            </button>
          ) : (
            <button className="btn paper" onClick={() => remove(me)}>
              Leave team
            </button>
          )}
        </aside>
      </div>
      {confirm && (
        <Modal
          title={confirm.title}
          busy={busy}
          onClose={() => {
            setConfirm(null);
            setError(null);
          }}
        >
          <p>{confirm.message}</p>
          <ErrorBox error={error} />
          <div className="row">
            <button
              className="btn paper"
              disabled={busy}
              onClick={() => {
                setConfirm(null);
                setError(null);
              }}
            >
              Cancel
            </button>
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await api(apiPath + confirm.path, confirm.method, confirm.data);
                  if (confirm.leave) return window.location.replace("/");
                  await Promise.all([queries.invalidateQueries({ queryKey: ["session"] }), refresh()]);
                  setConfirm(null);
                  toast(confirm.path.endsWith("close") ? "New round started" : "Team updated");
                })
              }
            >
              Confirm
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

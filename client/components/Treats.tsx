import { inTheLead, type Plan, type Result } from "../../shared/types.ts";
import { useTeam } from "../context";
import { exactTime, localDateTime } from "../time";
import { api } from "../api";
import { Icon } from "../art/Icon";
import { inviteFile } from "../calendar";
import { ErrorBox, Modal, useAction, useToast } from "./UI";

export function hostNames(result: Result) {
  const names = inTheLead(result.standings, result.topCount).map((p) => p.name);
  return new Intl.ListFormat("en").format(names);
}

export function TreatNotice({ result }: { result: Result }) {
  const { open } = useTeam();
  return (
    <section className="panel treat-notice">
      <Icon name="calendar" size={27} />
      <div>
        <b>
          Round {result.number} · {result.plan ? "You’re invited!" : "Treat pending"}
        </b>
        <p>
          {result.plan
            ? exactTime(result.plan.date) + " · " + result.plan.details
            : hostNames(result) + " · " + result.penance}
        </p>
      </div>
      <button className="btn small paper" onClick={() => open({ type: "treat", result })}>
        {result.plan ? "View invitation" : "View treat"}
        <Icon name="arrow" size={16} />
      </button>
    </section>
  );
}

function useTreat(result: Result) {
  const {
    board: { team },
    open,
    me,
    demo,
    apiPath,
    refresh,
  } = useTeam();
  const action = useAction();
  const toast = useToast();
  const hosts = inTheLead(result.standings, result.topCount);
  const canEdit = !demo && (team.ownerId === me.id || hosts.some((h) => h.id === me.id));
  const update = (path: string, data: unknown, message: string) =>
    action.run(async () => {
      await api(apiPath + "/rounds/" + result.number + path, "PUT", data);
      await refresh();
      open(null);
      toast(message);
    });
  return { canEdit, team, open, update, ...action };
}

export function TreatDialog({ result }: { result: Result }) {
  const { canEdit, busy, error, team, open, update } = useTreat(result);
  const { plan, settledAt } = result;
  return (
    <Modal
      title={"Round " + result.number + " treat"}
      icon="trophy"
      busy={busy}
      onClose={() => open(null)}
    >
      <div className="callout">
        <b>{hostNames(result)}</b>
        <p>{result.penance}</p>
      </div>
      {settledAt && (
        <p>
          <b>Settled</b> · {exactTime(settledAt)}
        </p>
      )}
      {plan ? (
        <div className="invitation stack">
          <h3>{exactTime(plan.date)}</h3>
          <p>{plan.details}</p>
          {!settledAt && (
            <>
              {plan.url && (
                <a target="_blank" rel="noopener noreferrer" href={plan.url} className="btn primary">
                  Join meeting <Icon name="arrow" />
                </a>
              )}
              <a
                className="btn paper"
                download={"team-treat-" + result.number + ".ics"}
                href={
                  "data:text/calendar;charset=utf-8," +
                  encodeURIComponent(inviteFile(team, result.number, plan))
                }
              >
                <Icon name="calendar" />
                Add to calendar
              </a>
            </>
          )}
        </div>
      ) : (
        !settledAt && <p>The hosts or team owner can post an invitation here for the whole team.</p>
      )}
      {canEdit && (
        <>
          {!settledAt && (
            <button
              className="btn yellow"
              disabled={busy}
              onClick={() => open({ type: "plan", result })}
            >
              {plan ? "Edit invitation" : "Invite the team"}
            </button>
          )}
          <button
            className="btn paper"
            disabled={busy}
            onClick={() =>
              void update(
                "/settle",
                { settled: !settledAt },
                settledAt ? "Treat reopened" : "Treat settled",
              )
            }
          >
            <Icon name={settledAt ? "undo" : "check"} />
            {settledAt ? "Reopen treat" : "Mark as settled"}
          </button>
        </>
      )}
      <ErrorBox error={error} />
    </Modal>
  );
}

export function PlanDialog({ result }: { result: Result }) {
  const { busy, error, open, update } = useTreat(result);
  const { plan } = result;
  return (
    <Modal
      title={plan ? "Edit invitation" : "Invite the team"}
      icon="calendar"
      busy={busy}
      onClose={() => open(null)}
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const data: Plan = {
            date: new Date(String(form.get("date"))).toISOString(),
            details: String(form.get("details")).trim(),
            url: String(form.get("url")).trim(),
          };
          void update("/plan", { plan: data }, "Team invitation posted!");
        }}
      >
        <label>
          Date and time
          <input
            type="datetime-local"
            name="date"
            min={localDateTime(new Date().toISOString())}
            required
            defaultValue={plan ? localDateTime(plan.date) : undefined}
          />
        </label>
        <small>
          Your local time · {Intl.DateTimeFormat().resolvedOptions().timeZone}. Calendar invites reserve
          one hour.
        </small>
        <label>
          What’s planned?
          <textarea
            name="details"
            required
            rows={3}
            maxLength={240}
            defaultValue={plan?.details}
            placeholder="Grab a slice and join us for lunch!"
          />
        </label>
        <label>
          Meeting link <span className="optional">(optional)</span>
          <input
            type="url"
            name="url"
            pattern="https://.*"
            title="Enter an HTTPS meeting link"
            defaultValue={plan?.url}
            placeholder="https://"
            maxLength={1000}
          />
        </label>
        <small>This invitation appears on your team’s scoreboard and in History.</small>
        <ErrorBox error={error} />
        <button className="btn yellow" disabled={busy}>
          {plan ? "Save invitation" : "Post invitation"}
        </button>
        {plan && (
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => void update("/plan", { plan: null }, "Invitation removed")}
          >
            Remove invitation
          </button>
        )}
      </form>
    </Modal>
  );
}

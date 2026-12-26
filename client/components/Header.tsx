import { Link } from "react-router";
import { Brand, Popover, useToast } from "./UI";
import { Icon, type IconName } from "../art/Icon";
import { Avatar } from "../art/Avatar";
import { useSession, useTeam } from "../context";
import { api, messageFor } from "../api";
import { resetDemo } from "../demo";

const tabs: [string, IconName, string][] = [
  ["", "board", "Scoreboard"],
  ["activity", "activity", "Activity"],
  ["history", "history", "History"],
  ["team", "team", "Team"],
];

export function signOut() {
  return api("/auth/sign-out", "POST", {}).then(() => window.location.replace("/signin"));
}

export function Header({ view }: { view: string }) {
  const {
    board: { team },
    me,
    demo,
    base,
    open,
    refresh,
  } = useTeam();
  const { teams } = useSession();
  const toast = useToast();
  return (
    <header className="top-bar">
      <div className="shell top-inner">
        <Brand />
        <nav className="tabs" aria-label="Team">
          {tabs.map(([value, icon, label]) => (
            <Link
              className={value === view ? "current" : ""}
              aria-current={value === view ? "page" : undefined}
              key={value}
              to={base + (value ? "/" + value : "")}
            >
              <Icon name={icon} size={19} />
              {label}
            </Link>
          ))}
        </nav>
        <div className={"top-actions" + (demo ? " guest-actions" : "")}>
          <Popover
            className="team-select"
            label={(demo ? "Demo team" : team.name) + " · Switch teams"}
            trigger={
              <>
                <Icon name="alien" size={23} />
                <span className="ellipsis">
                  {demo ? (
                    <>
                      Demo<em> team</em>
                    </>
                  ) : (
                    team.name
                  )}
                </span>
                <Icon name="down" size={16} />
              </>
            }
          >
            <div className="menu-caption">{demo ? "Demo team" : "My teams"}</div>
            {demo ? (
              <>
                <div className="menu-info">
                  <b>{team.name}</b>Try the game here. Demo flags stay on this device.
                </div>
                <button
                  onClick={() => {
                    resetDemo();
                    void refresh();
                    toast("Demo reset");
                  }}
                >
                  <Icon name="undo" />
                  Reset demo
                </button>
              </>
            ) : (
              teams.map((t) => (
                <Link key={t.id} to={"/teams/" + t.id}>
                  <Icon name="alien" />
                  <span className="ellipsis">{t.name}</span>
                  {t.id === team.id && <Icon name="check" />}
                </Link>
              ))
            )}
            <hr />
            <button onClick={() => open({ type: "create" })}>
              <Icon name="plus" />
              Create a team
            </button>
            <button onClick={() => open({ type: "join" })}>
              <Icon name="link" />
              Join a team
            </button>
          </Popover>
          {demo ? (
            <>
              <Link className="signin-link" to="/signin">
                Sign in
              </Link>
              <Link className="btn small yellow signup-link" to="/signup">
                Sign up
              </Link>
            </>
          ) : (
            <Popover
              label="Account menu"
              className="profile-button"
              trigger={
                <>
                  <Avatar size={40} name={me.avatar} />
                  <Icon name="down" size={16} />
                </>
              }
            >
              <div className="menu-info ellipsis">
                <b>{me.name}</b>
              </div>
              <button onClick={() => open({ type: "profile" })}>
                <Icon name="team" />
                Edit profile
              </button>
              <button onClick={() => signOut().catch((e) => toast(messageFor(e)))}>
                <Icon name="login" />
                Sign out
              </button>
            </Popover>
          )}
        </div>
      </div>
    </header>
  );
}

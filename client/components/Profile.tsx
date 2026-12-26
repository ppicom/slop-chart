import { useState } from "react";
import { avatars, type AvatarName } from "../../shared/types.ts";
import { useSession } from "../context";
import { Avatar } from "../art/Avatar";
import { api, queries } from "../api";
import { ErrorBox, Modal, useAction, useToast } from "./UI";

function PasswordDialog({ back, close }: { back: () => void; close: () => void }) {
  const { busy, run, error, setError } = useAction();
  const { user } = useSession();
  const toast = useToast();
  return (
    <Modal title="Change password" onClose={close} busy={busy}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const currentPassword = String(form.get("current"));
          const newPassword = String(form.get("password"));
          if (newPassword !== form.get("confirm")) return setError("The new passwords don’t match.");
          if (newPassword === currentPassword) return setError("Choose a different password.");
          void run(async () => {
            await api("/auth/change-password", "POST", {
              currentPassword,
              newPassword,
              revokeOtherSessions: true,
            });
            close();
            toast("Password changed. Other sessions signed out.");
          });
        }}
      >
        <input type="hidden" autoComplete="username" value={user!.email} />
        <label>
          Current password
          <input type="password" name="current" required autoComplete="current-password" data-first />
        </label>
        <label>
          New password
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={128}
            placeholder="At least 10 characters"
          />
        </label>
        <label>
          Confirm new password
          <input type="password" name="confirm" required maxLength={128} autoComplete="new-password" />
        </label>
        <small>You’ll stay signed in here. Your other sessions will be signed out.</small>
        <ErrorBox error={error} />
        <button className="btn yellow" type="submit" disabled={busy}>
          Save password
        </button>
        <button type="button" className="link" onClick={back} disabled={busy}>
          Back to profile
        </button>
      </form>
    </Modal>
  );
}

export function Profile({ close, refresh }: { close: () => void; refresh?: () => Promise<unknown> }) {
  const me = useSession().user!;
  const { busy, run, error } = useAction();
  const [avatar, setAvatar] = useState<AvatarName>(me.avatar);
  const [name, setName] = useState(me.name);
  const [changingPassword, changePassword] = useState(false);
  const toast = useToast();
  if (changingPassword) return <PasswordDialog close={close} back={() => changePassword(false)} />;
  return (
    <Modal title="Edit profile" onClose={close} busy={busy}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await api("/profile", "PATCH", { name: name.trim(), avatar });
            await Promise.all([queries.invalidateQueries({ queryKey: ["session"] }), refresh?.()]);
            close();
            toast("Profile saved");
          });
        }}
      >
        <label>
          Display name
          <input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={40}
          />
        </label>
        <fieldset>
          <legend>Pick an avatar</legend>
          <div className="avatar-picker">
            {avatars.map((a) => (
              <button
                type="button"
                key={a}
                aria-label={a}
                aria-pressed={a === avatar}
                onClick={() => setAvatar(a)}
              >
                <Avatar name={a} size={48} />
              </button>
            ))}
          </div>
        </fieldset>
        <small>These changes are visible to all your teams.</small>
        <ErrorBox error={error} />
        <button className="btn yellow" disabled={busy}>
          Save profile
        </button>
      </form>
      {me.hasPassword && (
        <button type="button" className="link" disabled={busy} onClick={() => changePassword(true)}>
          Change password
        </button>
      )}
    </Modal>
  );
}

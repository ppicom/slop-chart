import { createContext, useContext } from "react";
import type { Board, Player, Result, Session } from "../shared/types.ts";

export type TeamDialog =
  | { type: "flag"; playerId?: string }
  | { type: "invite" }
  | { type: "settings" }
  | { type: "player"; player: Player }
  | { type: "rules" }
  | { type: "profile" }
  | { type: "join" }
  | { type: "create" }
  | { type: "plan"; result: Result }
  | { type: "treat"; result: Result };

export const SessionContext = createContext<Session | null>(null);
export const useSession = () => useContext(SessionContext)!;

interface TeamContextValue {
  board: Board;
  me: Player;
  demo: boolean;
  base: string;
  apiPath: string;
  open: (dialog: TeamDialog | null) => void;
  refresh: () => Promise<unknown>;
}

export const TeamContext = createContext<TeamContextValue | null>(null);
export const useTeam = () => useContext(TeamContext)!;

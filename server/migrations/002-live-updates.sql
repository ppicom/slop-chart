-- Delivery happens only after commit. Multiple notifications with the same
-- payload in a transaction are automatically coalesced by Postgres.
CREATE FUNCTION notify_slop_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'teams' THEN
    PERFORM pg_notify('slop_changes', NEW.id::text);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM pg_notify('slop_changes', OLD.team_id::text);
  ELSE
    PERFORM pg_notify('slop_changes', NEW.team_id::text);
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER flag_changes AFTER INSERT OR DELETE ON flags
  FOR EACH ROW EXECUTE FUNCTION notify_slop_change();
CREATE TRIGGER membership_changes AFTER INSERT OR DELETE ON members
  FOR EACH ROW EXECUTE FUNCTION notify_slop_change();
CREATE TRIGGER team_changes AFTER UPDATE ON teams
  FOR EACH ROW EXECUTE FUNCTION notify_slop_change();
CREATE TRIGGER round_changes AFTER UPDATE ON rounds
  FOR EACH ROW EXECUTE FUNCTION notify_slop_change();

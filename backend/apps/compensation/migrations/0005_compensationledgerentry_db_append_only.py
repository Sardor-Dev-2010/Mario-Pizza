"""Database-level append-only protection for compensation ledger entries."""

from django.db import migrations

FUNCTION_NAME = "compensation_ledger_append_only"

FUNCTION_SQL = """
CREATE OR REPLACE FUNCTION compensation_ledger_append_only()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'compensation_ledger_entry is append-only';
END;
$$ LANGUAGE plpgsql;
"""

DROP_FUNCTION_SQL = "DROP FUNCTION IF EXISTS compensation_ledger_append_only();"

CREATE_TRIGGERS_SQL = """
CREATE TRIGGER compensation_ledger_no_update
BEFORE UPDATE ON compensation_ledger_entry
FOR EACH ROW EXECUTE FUNCTION compensation_ledger_append_only();

CREATE TRIGGER compensation_ledger_no_delete
BEFORE DELETE ON compensation_ledger_entry
FOR EACH ROW EXECUTE FUNCTION compensation_ledger_append_only();

CREATE TRIGGER compensation_ledger_no_truncate
BEFORE TRUNCATE ON compensation_ledger_entry
FOR EACH STATEMENT EXECUTE FUNCTION compensation_ledger_append_only();
"""

DROP_TRIGGERS_SQL = """
DROP TRIGGER IF EXISTS compensation_ledger_no_update ON compensation_ledger_entry;
DROP TRIGGER IF EXISTS compensation_ledger_no_delete ON compensation_ledger_entry;
DROP TRIGGER IF EXISTS compensation_ledger_no_truncate ON compensation_ledger_entry;
"""


class Migration(migrations.Migration):
    dependencies = [
        ("compensation", "0004_compensationledgerentry"),
    ]

    operations = [
        migrations.RunSQL(FUNCTION_SQL, DROP_FUNCTION_SQL),
        migrations.RunSQL(CREATE_TRIGGERS_SQL, DROP_TRIGGERS_SQL),
    ]

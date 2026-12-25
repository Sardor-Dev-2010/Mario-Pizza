"""The generated OpenAPI schema must stay warning-free and error-free."""

import re

from django.core.management import call_command


def test_openapi_schema_has_no_warnings_or_errors(capsys):
    call_command("spectacular", file=None, validate=True)
    output = capsys.readouterr().err
    for kind, count in re.findall(r"(Warnings|Errors):\s+(\d+)", output):
        assert count == "0", (kind, count, output[-1000:])
    assert "Warning [" not in output, output[-1000:]
    assert "Error [" not in output, output[-1000:]

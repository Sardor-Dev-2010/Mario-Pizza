"""The generated OpenAPI schema must stay error-free."""

import re

from django.core.management import call_command


def test_openapi_schema_has_no_errors(capsys):
    call_command("spectacular", file=None, validate=True)
    summary = capsys.readouterr().err
    assert re.search(r"Errors:\s+0 \(0 unique\)", summary), summary[-1000:]

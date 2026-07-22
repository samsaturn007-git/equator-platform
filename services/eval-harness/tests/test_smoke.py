import pytest
from eval_harness.cli import main


def test_run_exits_zero() -> None:
    assert main(["run"]) == 0


def test_requires_command() -> None:
    with pytest.raises(SystemExit):
        main([])

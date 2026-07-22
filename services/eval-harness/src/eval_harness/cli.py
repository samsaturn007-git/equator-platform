"""Eval harness CLI skeleton (FBK-05).

Week 6 (PRD-07): deterministic checks over golden sets. Week 7: LLM-judge
rubric. From Week 11 the `eval-gate` CI job blocks deploys on regression.
Golden sets live in equator-packs/60-golden/{pack}/*.yaml.
"""

import argparse


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="eval-harness")
    sub = parser.add_subparsers(dest="command", required=True)

    run = sub.add_parser("run", help="Run golden-set scenarios against a staging tenant")
    run.add_argument("--golden-dir", default=None, help="Path to golden-set YAML dir")

    args = parser.parse_args(argv)
    if args.command == "run":
        print("eval-harness v0: runner arrives Week 6 (PRD-07); golden sets Week 5.")
        return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(main())

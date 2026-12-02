# Contributing

Issues and pull requests are welcome. For anything larger than a fix, open an issue first so we can agree on the approach.

## Before a pull request

```bash
pip install -r requirements.txt          # plus: apt install aspell aspell-fr
python3 -m unittest discover -s tests
node --test tests/*.test.js
```

Both must pass; GitHub Actions runs them on every push.

## Conventions

- **Language.** Agent instructions (`skills/`), comments and messages are in French, with accents. User-facing pages are bilingual (French and English). The README and repository metadata are in English.
- **Names.** Python files in `snake_case`. Skill folders keep their command name (`veille-start`, `veille-chasse`…). Shell scripts in `kebab-case`. `pipeline/etat-run.py` keeps its hyphen: flux looks it up under that name.
- **No machine-specific values in code.** Domains, paths, keys and models go through environment variables, documented in `.env.example`.
- **No personal data.** Examples and test data are invented or anonymised.
- **Commits.** One intention per commit, a title that stands alone in `git log --oneline`, written in English in the imperative, and a body that says why.
- **No backup copies** (`.bak`, `.old`): history lives in git.

## Licenses

By contributing, you agree that code is published under Apache-2.0 and texts, skills and documents under CC BY 4.0 (see `LICENSE` and `LICENSE-docs`).

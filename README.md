# Constellation

**A research-watch newsletter that learns from your ratings.** AI agents search a subject along several axes, other agents check every finding against its sources, and the result is a bilingual 3D map that you rate in a few clicks. Your ratings shape the next issue.

[![tests](https://github.com/anthohunt/constellation/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/anthohunt/constellation/actions/workflows/tests.yml)
[![license: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![live demo](https://img.shields.io/badge/demo-online-0d9488.svg)](https://constellation.ingevision.cloud/c/demo-eval/?demo=1&lang=en)

**[Live demo](https://constellation.ingevision.cloud/c/demo-eval/?demo=1&lang=en)** · [Project page](https://ingevision.cloud/?lang=en&p=constellation) · [Engine: flux](https://github.com/anthohunt/flux)

[![Opening a finding on the map and rating it](docs/media/demo.gif)](docs/media/demo.mp4)

*The live demo: hovering a finding, opening its card, rating it "Cool", asking for more, then opening a second one. In demo mode nothing leaves your browser.*

## What a reader gets

- **One map per issue.** Each axis of the subject is a sector; the closer a finding sits to the centre, the more the agents think it matters to you.
- **A card per finding**, in French and English: what happened, why it matters, the sources, and the scores the checking agents gave it.
- **Rating in one click** (Excellent → Useless, plus "want more", "unclear", "already seen"). After the rating, a feedback step turns your corrections into rules per axis, and the next hunt follows them.

| The map | A finding | On a phone |
|---|---|---|
| ![The map of one issue](docs/media/map.png) | ![A finding card with its rating bar](docs/media/card.png) | ![The map on a phone](docs/media/phone.png) |

The demo is a real issue of a general AI watch (68 findings, 20 August 2026), with the reader's name removed. `examples/ia-watch/` holds the same data; `examples/demo-run/` is a small invented run (home solar energy, 9 findings) for the quick start.

## Results so far

One reader, three rated issues of the general AI watch, summer 2026. Each row compares the agents' ranking with the reader's final rating on the findings the reader opened or re-rated.

| Issue | Findings presented | Rated by the reader | Rated Excellent or Cool | Rated Meh or Useless | Average gap, agent vs reader (tiers) |
|---|---|---|---|---|---|
| 29 July | 80 | 63 | 16 % | 43 % | 1.5 |
| 13 August | 40 | 12 | 8 % | 17 % | 1.7 |
| 16 August | 47 | 42 | 31 % | 19 % | 1.2 |

Between the first and the third issue, the share of findings the reader liked doubled and the share they rejected fell from 43 % to 19 %, after two rounds of feedback. The sample is small and comes from a single reader: these figures describe this watch, not a general evaluation. `scripts/bilan_notations.py <data>/runs` recomputes this table from the rating files.

## What is in this repository

| Folder | Content |
|---|---|
| `server/` | The website: sign-up and profile form, rating page, 3D map, admin console, email sending. Node.js 22, no npm dependency. `server.js` holds the routes; each concern (accounts, auth, mail, axis suggestions, pages, reports) is a module in `server/lib/`. |
| `viewer/` | The 3D map template (`constellation.template.html`, three.js) and the Python scripts that build its data from a run (`construire_constellation.py`, `construire_publie.py`, `generer_template_publie.py`, `deployer-eval.sh`). |
| `pipeline/` | The pipeline graph `workflows/veille.json` (8 steps, each followed by a check by fresh agents) and the step validators (`valider.py`, `validators/etape*.py`), which can also be run by hand. |
| `skills/` | The instructions given to each agent role (hunters, verifiers, writer, publisher…), one folder per role with its `SKILL.md`. |
| `scripts/` | Minimal domain memory, source ledger and preference pad, read and written between runs; `bilan_notations.py` for the results table. |
| `docs/` | The verifiers' scoring grid (`criteres-juges.md`) and the media of this page. |
| `examples/` | `demo-run/` (invented, 9 findings) and `ia-watch/` (the map of the live demo). |
| `tests/` | Python and Node tests (map building, validators, accent checker, scripts, cross-references, server routes, syntax of every page script), run by GitHub Actions on every push. |

The agent instructions and most comments are written in French.

## Quick start: the website and the demo map

Requirements: Docker, or Node.js 22 and Python 3.10+.

```bash
git clone https://github.com/anthohunt/constellation.git && cd constellation
cp .env.example .env            # set ADMIN_PASS (the sample value keeps the console closed) and SESSION_SECRET
mkdir -p data veille-owners
docker compose -f docker-compose.example.yml up -d --build
```

Open `http://localhost:8080/` for the profile form and `http://localhost:8080/constellation.html` for the demo map. Without Docker: `cd server && DATAROOT=../data PORT=8080 node server.js`. The home page embeds two sample maps from `/c/demo-eval/` and `/c/demo-publie/`; they stay empty until a run is deployed under those names (`deployer-eval.sh` serves a run folder `<name>` at `/c/<name>-eval/`).

To build a map from a run and serve it as a rating page:

```bash
python3 viewer/construire_constellation.py examples/demo-run     # writes examples/demo-run/constellation/
CONSTELLATION_DATA=./data CONSTELLATION_BASE_URL=http://localhost:8080 \
  bash viewer/deployer-eval.sh examples/demo-run                 # serves /c/demo-run-eval/
CONSTELLATION_DATA=./data bash viewer/poser-tutoriel.sh          # guided tour shown on a reader's first visit
```

Tests:

```bash
pip install -r requirements.txt          # wordfreq; the validators also need: apt install aspell aspell-fr
python3 -m unittest discover -s tests
node --test tests/*.test.js
```

## Running a full watch

Constellation has no engine of its own: the graph is run by [flux](https://github.com/anthohunt/flux), which launches one agent per node, checks its deliverables and moves to the next node. A full run also needs Claude Code (or another engine declared in flux) and a paid model subscription or API key, since every step from the hunt onward calls a model.

```bash
git clone https://github.com/anthohunt/flux.git /opt/flux        # then follow its Install section
set -a; . /opt/constellation/.env; set +a                         # FLUX_* and VEILLE_* point to this repository
cd /opt/flux
python3 runtime/new-run.py veille my-watch --mode production --champ subject=<subject> --champ owner=<owner>
touch $FLUX_RUNS_HOME/veille-runs/<run>/state/autopilote          # let flux chain the steps
python3 runtime/sequenceur.py veille $FLUX_RUNS_HOME/veille-runs/<run>
```

The flux console (`node runtime/server.js`, port 8901) shows each step and can switch the autopilot on instead of the `touch`. The steps:

1. Prepare the run: profile, subject, one hunter per axis (`veille-start`).
2. Hunt: one hunter per axis, two cross-cutting hunters and a scout, then a check by fresh agents against the grid in `docs/criteres-juges.md`.
3. Assemble: group findings into stories, write the short text of each, build the map.
4. Notify the reader.
5. The reader rates the map (human step).
6. Feedback: rules per axis are induced from the ratings.
7. Publish the deliverables (map, digest, newsletter), update the domain memory and the source ledger.
8. Review of the run.

Python dependencies are in `requirements.txt`. System tools: `aspell` and `aspell-fr` (validators), `ffmpeg`, plus `faster-whisper` and `yt-dlp` if hunters should transcribe videos and podcasts.

## Settings

Every machine-specific value (domain, paths, keys, mail settings, models) is an environment variable, listed with example values in `.env.example`. Nothing in the code points to a real server.

Optional services, each enabled only when its key is set: Brevo (fallback email relay), PostHog (visit statistics, behind a consent banner), Groq or Anthropic API (axis suggestions in the form when Claude Code is not installed).

## Minimal stand-ins

Three pieces of the original setup are not published; this repository ships simple versions so that a run goes through end to end:

- `docs/criteres-juges.md`: the verifiers' grid (five eliminatory questions, five scored criteria, the pass bar).
- `scripts/memoire_domaine.py`, `scripts/carnet_sources.py`, `scripts/preferences_veille.py`: domain memory, source ledger and preference pad.
- `skills/veille-style/reference-redaction.md`: the writing reference the style judge compares each text to. The original was a transcript of a third-party video; this one is an original text under CC BY 4.0. Replace it with your own and recompute its profile (`profil-mesure.md`).

## Why this exists

Constellation started as my own watch on AI. Reading every link a generic newsletter sends was not sustainable, and none of them noticed which items I skipped. I wanted a watch that checks its sources before showing me anything and that changes when I say an item was useless. I designed the agent pipeline, the rating loop, the website and the map, and ran it on my own server for my AI watch in the summer of 2026.

## License

- Code: Apache License 2.0 (`LICENSE`, `NOTICE`).
- Texts, agent instructions (`skills/`), documents and diagrams: Creative Commons Attribution 4.0 International (`LICENSE-docs`).
- Third-party components and their licenses are listed in `NOTICE` (three.js, MIT; marked, MIT; fonts under SIL OFL, loaded from Google Fonts).

---

**Anthony Hunt** · [ingevision.cloud](https://ingevision.cloud/?lang=en&p=constellation) · [LinkedIn](https://www.linkedin.com/in/anthony-hunt-3948a9196) · [GitHub](https://github.com/anthohunt)

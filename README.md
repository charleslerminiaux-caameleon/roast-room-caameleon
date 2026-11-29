# Roast Room Caameleon

![The Roast Room, 16-bit edition](docs/room.jpg)

**A pixel-art edition of [Roast Room](https://github.com/nateherkai/roast-room).** Everything works exactly like the original (the `/roast-room` council in Claude Code, the twelve advisors, the rounds, the scored verdict, the PDF, past sessions). Only the look changed: the room is a 16-bit tavern with a round table, flickering torches and night windows, and every advisor is an original pixel portrait, drawn like a 16-bit arcade fighter's select-screen picture, that talks and blinks. See [What changed in this edition](#what-changed-in-this-edition).

Bring a hard business decision and a council of AI advisors argues it out, then hands you a scored verdict and a one-click PDF. Twelve advisors ship with it, each built from that person's public work: their letters, essays, talks, and videos. For each question, the Chair recommends who should sit on the council and you confirm. The council runs in Claude Code, and a small local web app shows them around a table talking it through. Want someone else at the table? Type `/newroaster` and a name, and Claude builds that advisor the same way.

| Seat | Pillar | The question they own |
|---|---|---|
| Jeff Bezos | Strategy and decisions | Is this the right bet, and how reversible is it? |
| Paul Graham | Product and startups | Do people actually want this, and is it growing? |
| Alex Hormozi | Offers, pricing, and sales | Will people pay, how much, and how do we close? |
| Gary Vaynerchuk | Marketing and attention | Where does the attention come from? |
| Dan Martell | People, hiring, and founder time | Who does this, and what does it cost your calendar? |
| Gino Wickman | Operations and scaling | Can the business run this without you holding it together? |
| Warren Buffett | Money and capital | What does it do to cash, risk, and long-term value? |

Those seven are the **default board**. Five more advisors are on call, and the Chair brings them in when your question is in their lane:

| Seat | Pillar | The question they own |
|---|---|---|
| Naval Ravikant | Leverage and wealth | Does this build leverage and equity you own, or does it just rent out your time? |
| Codie Sanchez | Buying and owning small businesses | Should you build this, or buy something that already works? |
| Leila Hormozi | Leadership and scaling teams | Can your team and your leadership carry this, and who has to change? |
| Sara Blakely | Consumer product and brand from zero | Will customers love it enough to sell it for you, without outside money? |
| Elon Musk | First principles and execution speed | What is the real constraint here, and can we cut steps and build it faster? |

## What you need

- [Claude Code](https://claude.com/claude-code). Your Claude plan covers it; no API key needed.
- [Node.js](https://nodejs.org) 20 or newer, for the room. There's nothing to install beyond that.

## Setup

```bash
git clone https://github.com/charleslerminiaux-caameleon/roast-room-caameleon.git
cd roast-room-caameleon
```

Or open Claude Code anywhere and say: "Clone github.com/charleslerminiaux-caameleon/roast-room-caameleon and start the room for me."

## Run a roast

1. Start the room: `npm start`, then open http://localhost:4730. Leave it open.
2. Open Claude Code in the same folder: `claude`
3. Type `/roast-room` and your decision.
4. Answer the Chair's questions, then watch the council argue it out in the room.
5. When the verdict lands, click **Download PDF**.

You also get a short verdict in Claude Code, and the full report lands in `sessions/<date>-<decision>/verdict.md`.

## What to put in your question

The council is only as good as what you give it. Include:

- **The decision** in one line.
- **Your options.** Two or three. "Keep doing what I do now" counts.
- **Your numbers.** Revenue, cash, and team size.
- **Your limits.** Deadline, hours, and budget.
- **What success looks like**, and by when.
- **Which way you're leaning**, and why. The council tests your lean instead of agreeing with it.

Left something out? The Chair asks before the council starts. Example:

```
/roast-room I run a coaching business at $30k a month with 15 clients at $2,000 each.
Should I raise to $3,500 for everyone, raise for new clients only, or keep $2,000?
Close rate is about 50% and I have $40k in the bank. Success is $45k a month by March.
I'm leaning toward raising for everyone because I'm underpaid.
```

More ways to run it:

- `/roast-room --quick ...` seats four advisors for two rounds. Use it for smaller, reversible calls. It uses far less of your plan.
- `/roast-room --seats hormozi,buffett ...` seats only the advisors you name.
- `/roast-room ask hormozi ...` gets one answer from one seat.
- `/roast-room --all ...` seats every advisor you have (up to nine).
- `/roast-room board` shows who sits at the table by default and lets you change it.

The room is optional. The council runs the same in Claude Code without it.

## Choose who sits at the table

When you run `/roast-room`, the Chair reads your question and recommends a council from every advisor you have, with one line on why each one fits. You pick:

- **Recommended board**: the five to seven advisors the Chair picked for this question.
- **Default board**: your usual seven.
- **Everyone**: all of them, when you have nine or fewer.
- **Other**: type changes, like "recommended, but add Naval and drop Wickman".

A pricing question might get Hormozi, Buffett, Codie Sanchez, Sara Blakely, and Graham. A hiring question might get Leila Hormozi, Martell, Wickman, Naval, and Buffett. Every council keeps a seat that guards your downside and one that's likely to disagree, so the room argues instead of nodding.

How the board gets picked is a setting in `.claude/skills/roast-room/roster.json`:

```json
{
  "board": "ask",
  "default": ["bezos", "graham", "hormozi", "garyvee", "martell", "wickman", "buffett"],
  "seats": [ ...every advisor you have... ]
}
```

| Setting | What happens on every `/roast-room` |
|---|---|
| `"ask"` (out of the box) | The Chair recommends a council and asks you to confirm it. |
| `"auto"` | The Chair picks the council and tells you who and why, without asking. |
| `"default"` | Your default board sits every time. No question. |

You don't need to edit the file by hand. Type `/roast-room board` and say what you want: "put Naval on my default board", "take Gary V off", or "stop asking me, just use my default board".

Skip the question on any run: `--seats hormozi,naval,buffett` seats exactly those advisors, and `--all` seats everyone (up to nine). `--quick` recommends four.

## Add your own advisor

```
/newroaster Morgan Housel
```

Claude builds a new seat the way the original seven were built:

1. **Asks two or three questions**: the business pillar and question the advisor owns (it suggests one), whether they join your default board, and how deep to go.
2. **Finds their public work**: essays, letters, talks, long interviews, and podcasts where they are the main speaker.
3. **Fetches it** into `build/<name>/`, a local folder git ignores. Web pages become text and YouTube videos become transcripts.
4. **Extracts how they think**: parallel sub-agents read every source and pull out their frameworks, rules, positions, stories, and voice, with verbatim quotes.
5. **Writes the brain** (`.claude/skills/roast-room/brains/<name>/`) and checks that every quote is word for word in the source it cites.
6. **Writes the advisor's agent** (`.claude/agents/council-<name>.md`) and adds them to `roster.json`.
7. **Puts their fighter in the room**: cut from a sprite sheet you provide, in the same 16-bit style as the other advisors. Until then a mystery fighter stands in.
8. **Tests the new seat** on a sample question, then tells you how to use it.

| Depth | Sources | Good for |
|---|---|---|
| `--quick` | 12 to 20 | Trying someone out |
| default | 30 to 50 | An advisor you'll use |
| `--deep` | 80+ | Matching the original seven |

A standard build is about 8 to 10 sub-agent runs, so it uses a real share of your plan. When it finishes, open a new Claude Code session so the advisor loads as its own agent (the council works before that too). Then use them like anyone else: `/roast-room ask housel ...`, `/roast-room --seats housel,buffett,hormozi ...`, or put them on your default board. The Chair also starts recommending them when a question fits their pillar.

You can build an advisor from public figures, living or historical, with a real body of public work, or from your own material (your posts, transcripts, notes) if you want yourself or a consenting mentor on the board. The raw sources stay on your machine; only the brain, which holds short quotes and paraphrase, is meant to be committed.

**Their fighter in the room:** give `/newroaster` one sprite sheet of the new advisor (flat dark background, a few fighting poses side by side, facing right). `tools/cut_sprites.py` cuts it into the four talking frames (base, two gestures, blink) and a face for the bars, and writes them to `app/public/portraits/`. It needs Python with `pillow`, `numpy` and `scipy`; the room itself still needs only Node. A seat with no frames yet stands in as a dark mystery fighter. To redo one later: `/newroaster portrait <name>`.

YouTube transcripts work best with [yt-dlp](https://github.com/yt-dlp/yt-dlp) installed, and PDFs need `pdftotext` ([Poppler](https://poppler.freedesktop.org)). Both are optional: without them, Claude falls back to YouTube's own captions and reads PDFs itself.

## Watch an example first

Run `npm start`, open http://localhost:4730, and click **Past sessions**. Three finished councils ship with the repo, so you can see how it works (and download their PDFs) before you run your own.

## How it works

- **The council runs in Claude Code.** Each seat is a sub-agent (`.claude/agents/council-*.md`, listed in `roster.json`) that reads its own brain (`.claude/skills/roast-room/brains/<name>/`): frameworks, principles, positions, stories, and voice notes compiled from public sources, with every quote tied to a source. Claude Code acts as the Chair. It runs the rounds, keeps score, and writes the verdict (`.claude/skills/roast-room/SKILL.md`).
- **Each seat scores every option**, weighted by how much that seat's pillar matters to your decision. The Chair caps the verdict when a seat flags ruin risk, and it forces a real argument when everyone agrees too fast.
- **The room only watches.** As the Chair works, it writes each step to `sessions/`, and the app plays those files back. Between rounds it shows which round is running, how long it has been, and what each advisor is weighing. The room makes no AI calls of its own.
- **Every council is saved** in `sessions/`. Past sessions replays any of them and downloads its PDF.
- **Usage:** a full council is three sub-agent runs per seat (21 for seven), so it takes a real bite out of your plan's usage. Use `--quick` for small calls.

## Optional: let the room run councils itself

If you'd rather type a decision straight into the room, copy `.env.example` to `.env`, add an `ANTHROPIC_API_KEY`, set `COUNCIL_RUNNER=api`, and restart `npm start`. That mode bills your Anthropic API account (about 25 calls per full council).

## What's inside

| Path | What |
|---|---|
| `.claude/skills/roast-room/` | The council skill: protocol, prompts, scoring, report template, and one brain per advisor |
| `.claude/skills/roast-room/roster.json` | Every advisor, your default board, and how the board is picked |
| `.claude/skills/newroaster/` | The `/newroaster` skill and its scripts: fetch sources, check quotes, register a seat |
| `.claude/agents/` | One agent per advisor (`council-<name>.md`) |
| `app/` | The room: a zero-dependency Node server, the web page, the pixel street scene, the fighters' frames, and the PDF builder |
| `sessions/` | Your councils (kept out of git) and the three examples |
| `build/` | Raw sources `/newroaster` fetched (kept out of git) |

## About the advisors

These are simulations built from each person's public work, and so is any advisor you add. They are not the people, they don't speak for them, and none of them is affiliated with or endorses this project. A seat only quotes a person verbatim when the line is in its brain with a source, and `python .claude/skills/roast-room/scripts/check_quotes.py sessions/<session>` checks every quote in a council against the brains. Each brain's `sources.md` lists what it was built from.

Originally built by AI Automation Society ([nateherkai/roast-room](https://github.com/nateherkai/roast-room)); this pixel edition is by Caameleon. The code is MIT licensed; see `LICENSE`, which keeps the original copyright. The pixel sprites, the room scene and the flame emblem are original artwork made for this edition, drawn in code. The room bundles [jsPDF](https://github.com/parallax/jsPDF) (MIT), [Montserrat](https://github.com/JulietaUla/Montserrat), [Press Start 2P](https://github.com/google/fonts/tree/main/ofl/pressstart2p) and [Pixelify Sans](https://github.com/google/fonts/tree/main/ofl/pixelifysans) (all SIL Open Font License); their licenses sit next to them in `app/public/`.

## What changed in this edition

Only the look. The council, the prompts, the brains, the scoring and the session files are the original's, untouched.

| Part | Original | This edition |
|---|---|---|
| Advisors | 3D cartoon portraits made with an image API | Full-body 16-bit fighters, cut from sprite sheets supplied by Caameleon (`tools/cut_sprites.py`, frames in `app/public/portraits/`). |
| The room | Dark blue stage with a glowing table | A beat-'em-up street at dusk, painted in pixel art and supplied by Caameleon (`app/public/brand/street.jpg`): waterfront, red suspension bridge, the Roast Room's neon storefront, wet pavement, with a bar per advisor across the top |
| Type and UI | Montserrat, rounded cards | Press Start 2P and Pixelify Sans, square windows with hard shadows, RPG dialog box for each line (`app/public/pixel.css`) |
| PDF | AIS logo and blue accent | Flame emblem, pixel masthead, flame orange accent |
| `/newroaster` portraits | Photo plus kie.ai image jobs | A sprite sheet plus `cut_sprites.py`, no key needed |

Recut a fighter from its sheet: `python3 tools/cut_sprites.py <key> <sheet> --list poses.png` to number the poses, then `--frames base,open,mid,blink`.

## French and English

The room speaks both. It follows your browser's language, and the FR / EN button in the top bar switches. Every label lives in `app/public/i18n.js`, keyed by its English text.

A saved council plays in the language it was written in. The three example councils also carry a French version: `app/public/i18n/sessions/<id>.fr.json` lays the translated lines over the council's events. Verbatim quotes from an advisor's sources stay in English, word for word, because a translated quote is no longer a quote. The full cards open in English too.

## Put the room online

The room can run on a server, so you open a web address, type your decision, and the council argues it out with no Claude Code involved. The server calls the Anthropic API with your key, so each council is billed to your API account (about 25 calls for a full council).

GitHub keeps the code. A host runs it, and redeploys every time `main` changes. The repository ships a `render.yaml` for [Render](https://render.com):

1. In Render, choose New, then Blueprint, and pick this repository.
2. Render asks for two values: `ANTHROPIC_API_KEY` (from [console.anthropic.com](https://console.anthropic.com/settings/keys)) and `ROOM_PASSWORD` (you choose it).
3. In the service's settings, add your custom domain and create the CNAME record Render shows you.

Any Node host works the same way. Start command: `node app/server.mjs`. Settings:

| Variable | What it does |
|---|---|
| `HOST=0.0.0.0` | Listen on every interface. By default the room only answers on your own machine |
| `COUNCIL_RUNNER=api` | Let the room run councils itself. Already the default once a password and a key are set |
| `ANTHROPIC_API_KEY` | The key the councils are billed to. Set it on the host, never in the repository |
| `ZAI_API_KEY` | Use this instead to run councils on Z.ai GLM models (default `glm-5.3-flash`, change with `SEAT_MODEL` and `CHAIR_MODEL`). It takes a standard Z.ai API key, not a Coding Plan key |
| `ROOM_PASSWORD` | Visitors without it can only watch the example councils. With it you can start a council and see the ones run on the site |
| `ROOM_PRIVATE=0` | A room with a password is private: without it a visitor sees only the street and the lock. Set `0` to let visitors watch the example councils |
| `MAX_COUNCILS_PER_DAY` | A daily ceiling on councils, so a leaked password cannot empty the account. 20 by default with a password |

Councils run on the site are saved on the host's disk. On most hosts that disk is wiped at each redeploy unless you attach a persistent one, so download the PDF of a verdict you want to keep.

## The public demo site

`npm run build:site` writes the room to `site/` as plain files, with no server behind it. It is a demo: visitors watch the example councils play, read how it works, and follow the link to this repository. Nobody can start a council from a public page, because a council runs in Claude Code on your own machine.

```
node app/scripts/build_site.mjs --domain roastroom.caameleon.com
```

The `gh-pages` branch holds the built site for GitHub Pages. To publish an update, build again and push the contents of `site/` to that branch.

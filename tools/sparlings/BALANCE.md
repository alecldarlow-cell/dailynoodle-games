# Sparlings balance run: targets and process

How to measure whether Sparlings (`reports/2026-12-12-strategy-sparlings.html`) is well balanced, what "well balanced" is taken to mean, and how to tune the game from the result. First run 13 Dec 2026. The plain-language summary for Alec is in the Project doc `claude/creature/balance-process.md`; the day's findings are in `claude/creature/balance-run-2026-12-13.md` and under Sparlings in `SITE.md`.

## Rerun it

```
cd tools/sparlings
bash balance-all.sh                 # the standard set on the live game, then the scorecard (about 25 minutes on two cores)
bash balance-all.sh live 24 20 --write --note "what changed"    # the same, and save it as the new committed scorecard
bash balance-all.sh myvariant 12    # a proposed change, quick and noisy (about 12 minutes)
node balance-score.js --variant myvariant --base live          # score runs already in /tmp/bal, with live beside them
```

The standard set is nine lines of 24 bot creatures raised for 20 trainings each: a good, an average and a sloppy teacher on Ombly with one ranked bout a training; the same three with ranked bouts only while the chance shown is over 50% (`RANK=odds50`, up to four a training); and an average teacher on Dorbel, Kivit and Lankit. For `live` it also runs `species.js` (the four bodies against each other). Raw output goes to `$BAL_OUT` (default `/tmp/bal`), which does not survive the session: the committed record is `balance-latest.json` and `balance-latest.md`.

**Use 24 creatures to decide anything.** At 12 the league and ranked figures swing by ten points or more between runs; two changes were nearly shipped on 12-creature noise.

## The files

| File | What it is |
|---|---|
| `balance-targets.json` | The targets, as data: the curves the dashboard draws and the checks the scorecard makes. Change targets here. |
| `balance.js` | The harness. Raises bot creatures through the game's own loop, using the engine cut from the page (`engine-from-page.js`). |
| `balance-variants.js` | Named settings. `live` must describe the game as shipped; every other key is a proposed or past change. |
| `balance-live-check.js` | Fails if `live`, or the pay and price tables in `balance.js`, no longer match the page. `balance-all.sh` runs it first. |
| `balance-all.sh` | The one command: the nine lines, the species comparison, the scorecard. |
| `balance-run.sh`, `balance-sum.js` | One line and a one-line summary, for quick looks while tuning. |
| `balance-score.js` | The scorecard against the targets; `--write` saves it; `--dash <dir>` writes the dashboard's data files. |
| `balance-latest.json`, `balance-latest.md` | The last saved scorecard for the live game. The next run shows it in the "last" column. |
| `balance-history.json` | Summarised lines for the rules before 13 Dec 2026 and at 16:05 that day, so the dashboard's dotted lines survive. |
| `species.js` | Same scripted fighters in each body, and raised creatures against each other. |
| `dashboard/index.html` | A copy of the dashboard's page (the live one is stored in the artifact). |

## What the bots do

- **The teacher** plays the creature's teaching bouts like a person: it sees the screen late and sometimes slips. Good, average (`ok`) and sloppy (`poor`) are 0.2, 0.3 and 0.4 seconds late with a slip rate of 4, 10 and 22%. The harness turns seconds into ticks with the speed the page shows a teaching bout at (`TEACH_SPD`, two-thirds since 19:36 on 13 Dec 2026: 3, 4 and 5 ticks late; at full speed 4, 6 and 8). `teachSpd` in a variant overrides it, and the `fullspeed` variant is live at the old speed. The teacher never improves, which a real player does.
- **Each training:** two teaching bouts against the practice bot the creature does worst against (the Dummy first; the All-rounder from training 4), practice, the never-lower check with the part-way step, one ranked bout, then purchases.
- **Coins** are paid as the page pays them: 50 a ranked win, 50 more for a new rung, 15 for the first loss after a training, 75 a belt (first ranked win, rung 6, rung 10, each cup), and the cups (375, 750, 1,500) the first time each is won. A cup opens when all four rivals of its tier are beaten and means beating the four in a row; the bot enters an open cup twice a training (`cupTries`).
- **Spending:** brain units 3 and 4 as soon as they can be afforded (300, 500), then the `shop` list in order.
- **Not modelled:** breeding and eggs (the bot never saves for them), challenges, friendly bouts, a player choosing a different practice partner, and a player getting better with practice. After rung 12 the bot fights the last rival again each training for the win money only, as the page does.

## The targets

For an average trainer unless a row says otherwise. They are judgements, set on 13 Dec 2026 from the research below and the game's session length (a training is about a minute and a half, so a ten-minute session is six or seven trainings). They were not fitted to the game as it stood, and Alec has not signed them off.

| Measure | Target | Why |
|---|---|---|
| Wins against one practice bot (Kicker, Blocker), of 16 | 6 after two trainings, 9 after three, 13.6 (85%) by training 6, then level | A lesson should show the same training, and each bot should be learnable in one session. Past 85% the bot has nothing left to teach. |
| Wins against all five bots | 62% by training 3, 79% by 6, 85% by 8, 88% by 20 | A big first jump, then gains that shrink but never stop. |
| League rung | 3 by training 3, 4 by 5, 8 by 12, 12 by about 19, in steps | Quick rungs inside a tier and a pause at each cup: a sawtooth, a cup a session. |
| Cups won | 1 by training 7, 2 by 14, 3 by about 20 | A cup to end each session. (Added with the cup prizes on 13 Dec, about 20:00.) |
| Ranked bouts won | 72% at every skill | A weaker trainer should need more trainings, not lose more bouts. |
| Trainings that change nothing ("held") | 15% | About one in seven; more reads as "nothing happened". |
| Coins unspent | about 250 | Two wins of coins in hand: always something worth buying within a couple of bouts. |
| Brain units | 3 by training 4, 4 by 10 | One purchase in each of the first two sessions. |
| Upgrades (Focus 1 to 3, long practice) | first by about training 16, then one a session | Each a goal for a session once the brain is full. |
| Over-50% ranked rule: trainings with no ranked bout | 20% or less | Every short session should have a result. Only matters if that rule is adopted. |
| Species, raised creature against raised | 47 to 53% each | No body should be the one to pick. |

Research behind them:

- Learning is fastest at about 85% success: Wilson, Shenhav, Straccia and Cohen, "The Eighty Five Percent Rule for optimal learning", Nature Communications 2019, https://pmc.ncbi.nlm.nih.gov/articles/PMC6831579
- Win rate and retention in Madden NFL 11 (40 to 60% head to head, 60 to 80% in the modes where you manage a team): https://ojs.aaai.org/index.php/AAAI/article/view/18864/18631
- First sessions past about nine minutes keep more players (deltaDNA, 275 games): https://www.pocketgamer.biz/sponsored-how-first-session-length-impacts-gamer-performance-in-f2p/

**Reading the scorecard.** Each check is "on target" within 12% of its target, "close" within 40%, otherwise "off", unless the check sets its own `ok` and `near`. `side` says which direction counts as a miss: `low` checks pass at or under the target, `high` at or over, `both` only near it.

**Changing a target.** Edit `balance-targets.json`: a curve's `points` are `[training, value]` knots (`curve` joins them with straight lines, `step` holds each value until the next knot); a check names the measure (`at` one training, `span` an average over trainings, `ranked` for the whole run, `species`), the teacher and either a `target` or the `curve` or `bar` to read it from. Give the reason in `why`. Then `node balance-score.js` re-scores the runs already in `/tmp/bal` without rerunning them.

## Tuning from it

1. **Pick the worst row** of `balance-latest.md` and decide which lever should move it (table below).
2. **Add a variant** to `balance-variants.js`: copy `live` and change one thing. A variant can set the loop's own knobs (below) and can patch the engine text with `patches: [[from, to], ...]` (each `from` must occur in the page's engine).
3. **Quick look:** `bash balance-run.sh myvariant ok 12` prints one line. Drop anything that is flat.
4. **Decide on 24:** `bash balance-all.sh myvariant` then read it beside live with `node balance-score.js --variant myvariant --base live`. Check the sloppy teacher as well as the average one: several changes that helped the average trainer hurt the sloppy one.
5. **Change the game** to match, set `live` to the variant, and run `node balance-live-check.js`. Run the site's three checks (`node tools/build.js`, `node tools/check.js`, `node --test tools/tests/*.test.js`).
6. **Confirm and record:** `bash balance-all.sh live 24 20 --write --note "..."`, commit the two `balance-latest` files with the game, add a dated note under Sparlings in `SITE.md`, and refresh the dashboard.
7. **Check against real play** when there is some (below). The bots only say what a steady, never-improving teacher gets.

Variant knobs (`balance.js` reads them): `startUnits`, `cfg` (engine settings: `step`, `evoGens`, `leash`, `floor` and so on), `search` (part-way steps tried when a whole practice would lower the chance), `gate` (`rival` is the live never-lower check), `shop` (`['fo', level, price]` or `['gens', rounds, price]`, bought in order once the brain is full), `fo` (Focus from hatching), `bouts` (teaching bouts a training), `cupTries`, `teachSpd`, `sp` (body; or run `<variant>_sp2`, `_sp3`, `_sp4`), `oddsN`, `econ: 'bots'` (the coin model of runs before 20:00 on 13 Dec: a belt for each bot beaten, no cups), and the tried-and-left-out ones (`judge`, `focus`, `fresh`, `drop`, `tire`, `tireCap`).

## Levers, and what each moved on 13 Dec 2026

| Lever | Where | What it did |
|---|---|---|
| Copying step (`STEP`, 0.3 to 1) and starting brain units (`BRAIN_START`, 1 to 2) | page | The big one. Kicker wins at training 6 from 2.6 to 9.6 of 16; five-bot wins at training 8 from 52 to 71%. |
| Part-way step (`PART`, half then a quarter) | page `showResult` | Held trainings 11 to 20 from 58 to 41% for an average trainer, 63 to 39% for a sloppy one. A third step added nothing. |
| Rounds of practice (`GENS`, 5 to 10; 15 with long practice) | page, engine `evoGens` | Five-bot wins at training 20, average and sloppy: 84 and 62% at 5 rounds, 85 and 70 at 10, 87 and 75 at 15, 91 and 77 at 20. Ten rounds fits inside the five seconds the practice screen already shows. |
| Focus 1 to 3 (`chancesAt`) | engine | Five-bot wins at training 20, average and sloppy: none 85 and 70%, Focus 1 89 and 68, Focus 2 92 and 75, Focus 3 95 and 83. Makes good trainers faster still. |
| Upgrade prices and order (`FOCUS_COST`, `PRACT_COST`) | page | Sets how soon the upgrades arrive. See the scorecard's coin and upgrade rows; cup prizes are large beside them. |
| Speed a teaching bout is shown at (`TEACH_SPD`, 1 to 0.67) | page | Changes no rule, only how many ticks late a person is. See `balance-latest.md`: its "last" column is full speed. |
| Pay (`PAY`) and brain unit prices (`BRAIN_COST`) | page | Sets when units 3 and 4 arrive, which moves everything after training 3. |
| Species bodies (`SPECIES` hp and hit; `RIVAL_BODY` keeps league rivals as measured) | engine, page | Lankit 90 and 0.92, Kivit 94 and 0.98 brought all four to 85 to 87% against the bots. Dorbel is still weakest creature against creature. |
| League rivals (`CUPR`, made by `gen-league.js`, `league-calib.js`) | page | Not retuned on 13 Dec. Sets the rung pace and the ranked win rate. Good trainers find it too easy. |

Tried and left out, each flat or worse on 24 creatures: weighting the newest lesson (`fresh`), a shorter memory (`mem300`, `mem600`, `mem1200`), judging practice on the partner just fought (`focus`) or on the next rival (`judge`), three part-way steps (`search3`), letting a held lesson go (`drop`), a rival that tires after beating you (`tire4`, `tire6`), Kivit at 96 and 1.0 (`sp3b`), and putting the upgrades on a five-round base (`shopA`: a sloppy trainer fell to 62% against the bots). Turned down by Alec: a rematch button, paying to study the next rival.

## Checking against real play

Events are in the `digi` Supabase project (`gnehttjheoyutrfsvslq`), table `public.events` (`event`, `props` jsonb, `anon_id`, `occurred_at`). Sparlings sends `training_end` (with `round`, `kept`, `held`, `part`, the chance before and after as `o0` and `o1`, and the bot wins as `per0` and `per1`), `game_end` (`mode` is `teach`, `rank`, `cup`, `battle` or `challenge`; `win`), `shop_buy` (`item`), `coins` and `egg_free`, all with `game: 'sparlings'` and a creature number `cid`. Look at the props that are really there before trusting a query:

```sql
select event, count(*), min(occurred_at), max(occurred_at), jsonb_object_keys(props) as key
from public.events where props->>'game' = 'sparlings' group by event, key order by event, key;
```

Then compare, by player: the share of `training_end` that were held (target 15%), ranked `game_end` wins over bouts (target 72%), trainings before the first cup, and trainings between `shop_buy` events. Where real players differ from the average bot teacher, move the bot (lag and slip in `balance.js`) before moving the game.

## Refreshing the dashboard

The charts are the claude.ai artifact "Sparlings balance evidence": https://claude.ai/artifact/NkgU8bUnvzxp5ycGtAGqJA (slug `b0293783-7eac-420d-adaa-4c20e953b8ab`, a Data-type artifact; only Claude with Alec's artifact tools can write to it).

1. `node balance-score.js --dash /home/claude/dash` writes `balance-runs.json`, `ranked.json`, `targets.json`, `gaps.json` and `species.json` (the upload tool will not take files under `/tmp`).
2. Upload the five with `upload_asset`; each comes back as a `/_blob/<id>` url.
3. For each of `datasets/runs`, `datasets/ranked`, `datasets/targets`, `datasets/gaps` and `datasets/species`, read the document, then write it back with the new `source.url` and `updated`.
4. If the wording or a chart needs to change, edit `files/index.html` (its `text` field) and keep `dashboard/index.html` here in step.

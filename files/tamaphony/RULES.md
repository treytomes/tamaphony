# Tamaphony rules audit

Audit date: 2026-12-23

Tamaphony does not have a full expert system. It has a knowledge base and an audit check, shaped like an expert system:

- **Facts** live in `rules.json`: stages, timers, gauges, actions, grades, lineages, traits, save rules, and demo tools.
- **Rules** live in the same file as numbered IF-THEN entries (`R01` to `R18`), each with a scope (`play`, `demo`, or `both`) and the function that applies it.
- **Runtime:** `build_sprites.py` turns `rules.json` into browser-safe `rules.js`. Both views read their facts from `window.TamaphonyRules`. The gameplay code applies the rules directly; there is no inference engine.
- **Audit:** `python3 files/tamaphony/audit_rules.py` checks the knowledge base, generated files, 126-sprite tree, page wiring and copy, service worker list, and README. Run `build_sprites.py` first if it reports stale generated files.

## Audit findings

### Fixed in this pass

1. **Rules were copied in five places.** Trait names lived in `build_sprites.py` and again in `lcd-demo.html` with a "keep in sync" comment. Grade thresholds, timers, start values, action amounts, lineage maps and the sick timer were repeated in the page, manifest, chart and README. Now `rules.json` is the only source. The manifest, chart, `rules.js`, page copy and README are generated from it or checked against it.
2. **Two sentences overstated the rules.** "Each form has 3 next forms" and "Each stage teaches a trait" included egg and adult, which have no grade choice and no trait. They now say baby, child and teen (the growing stages).
3. **Play mode silently depended on demo-script globals.** `formId`, `gradeFor`, `ANGEL_AFTER` and `NAMES` were declared in the Sprite demo script and reused by Play. The demo script is now isolated in its own scope, and Play builds its own helpers and names from `rules.js` and the sprite list.
4. **The two clocks disagreed at a stage boundary.** Sprite demo checked the angel rule before growth; Play checked growth first. Both now follow the declared order: decay → growth → sick → angel. If a stage timer and the angel timer land on the same tick, growth wins and resets the sick clock.
5. **Sprite demo decayed care during the egg**, while Play did not. Growth-mode demo eggs no longer decay; free play still lets testers drain care.
6. **README was missing key facts.** It now states the Feed/Play amounts, decay rates, starting gauges, grade basis, sickness and angel timing, adult mortality, demo differences, save and pause behavior.
7. **Vocabulary collision.** `sfx.js` used `STAGES` for voice pitch shapes. It is now `VOICE_STAGES`, so "stage" always means a growth stage.

### Clarified in the knowledge base

- **Care vs Joy:** only care sets stage grades. Joy never changes a grade, and Joy 0 does not cause sickness or death. Joy drives the BORED warning and is the main currency of Play.
- **Average care:** a stage grade uses the time-weighted average care during that stage, not the care at the moment it ends. Decay is applied before the sample on each tick. Joy is ignored.
- **Adult:** the adult is the final form and has no timer, but care and joy still decay. An adult can still get sick and become an angel. Feed and Play stay available.
- **Sickness and angel:** care 0 in baby, child, teen or adult shows the sick sprite. Feeding raises care and clears the sick clock on the next tick. After 8 consecutive seconds at care 0, the pet becomes an angel (game over). A new stage also resets the sick clock.
- **Pause and offline:** only the open view's clock runs. Closing the page or pausing browser timers stops growth and decay. Loading a save restores its saved timer exactly; there is no offline catch-up.
- **Sprite demo is a test bench:** no save, no joy. It starts care at 80, uses 4/10/12/14-second stages, adds +15 care per Feed, has a decay slider (default 4 per second), and has Skip stage and Free play. Free play has no angel clock.

## Open questions (not changed in this audit)

1. **Balance: longer stages with fast care decay.** At 2.5 care per second, full care empties in 40 seconds, and Play's starting care of 78 empties in 31.2 seconds. An untouched pet becomes sick at about 31 seconds and an angel 8 seconds later, before the 60-second baby stage ends. One Feed gives 22 care, which lasts 8.8 seconds. A 3-minute teen stage drains 450 care in total: about 16 feeds if starting from full, one about every 11 seconds on average. This may not feel like a slower digital pet. Decide decay, Feed gain and timers together as a separate balance change.
2. **No offline progress.** The pet does not age or lose care while the page or app is closed. A real digital pet may need an offline clock rule. This audit only records the current behavior.
3. **No Feed or Play cooldown.** Repeated taps fill gauges immediately and can keep a pet alive indefinitely. No limit exists today.
4. **Sick clock resets at every new stage.** A starving pet that reaches a new stage gets a fresh 8-second rescue window instead of becoming an angel. This is now an explicit rule (R13); confirm if it is intended.
5. **A 3-minute teen stage and 2-minute child stage are long for a browser game.** If sessions are shorter, the balance change may also need shorter Play timers or saved offline time.

## Rule map

| ID | Scope | IF | THEN | Applied in |
| --- | --- | --- | --- | --- |
| R01-START-EGG | play | First open with no valid save, Start fresh, or egg button | New egg, start gauges, timer 20 s, reset route/sick clock | `startGame()` |
| R02-PAUSE-CLOCK | both | Other view open, page inactive or closed | Only active view ticks; no offline time | `gameTick()`, `tick()`, `loadGame()` |
| R03-EGG-QUIET | both | Stage is egg | No decay or sickness; timer runs; Feed/Play off in Play | clocks, render |
| R04-EGG-HATCH | both | Egg timer ends | Hatch to lineage baby; next stage timer; hatch sound | `evolveGame()`, `evolve()` |
| R05-GROW-STAGE | both | Baby, child or teen timer ends | Grade, route, next sprite, next timer; reset averages/sick clock | `evolveGame()`, `evolve()` |
| R06-AVERAGE-CARE-GRADE | both | A growing stage ends | Time-weighted average care → good/mixed/poor; joy ignored | `evolveGame()`, `evolve()` |
| R07-LEARN-TRAIT | play | Growing stage ends with grade | Record and show trait name + lesson | `evolveGame()`, `setLesson()` |
| R08-DECAY | play | Not egg or angel, Play open | Care −2.5/s, Joy −1.3/s, floor 0; continues in adult | `gameTick()` |
| R09-FEED | play | Stage allows Feed | +22 care, +3 joy, cap 100; works at 0 and at full | `feed()` |
| R10-PLAY-ACTION | play | Stage allows Play and care > 0 | +24 joy, −3 care, floor 0; otherwise "Too weak" | `playWithPet()` |
| R11-SICK | both | Care 0 in a hatched stage | Sick sprite, warning sound, sick clock; Play disabled | clocks, render |
| R12-ANGEL | both | Care 0 for 8 consecutive seconds | Angel, game over, saved once; feed before 8 s revives | clocks |
| R13-GROWTH-BEFORE-ANGEL | both | Growth and angel both due on one tick | Growth happens first and resets the sick clock | `gameTick()`, `tick()` |
| R14-ADULT | both | Stage is adult | Final form, no timer; decay, sickness and angel still apply | clocks, render |
| R15-MONARCH | both | All three grades are good | Monarch replaces the all-good adult; every lineage can reach it | evolution, load |
| R16-MOOD-STATUS | play | Status text renders | Egg → angel → sick → adult → hungry (care < 30) → bored (joy < 30) → happy | `renderGame()` |
| R17-SAVE | play | State change, view switch, page hide, autosave | Save to `tamaphony-pet-v1` every 500 ms, validate on load, no offline time | save/load |
| R18-DEMO-BENCH | demo | Demo view open | Unsaved test bench, short timers, no joy, demo Feed/Skip/Free tools | demo script |

The exact wording of every rule, condition and effect is in `rules.json`.

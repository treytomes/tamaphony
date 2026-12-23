# Tamaphony rules audit

Audit date: 2026-12-23

Tamaphony does not have a full expert system. It has a knowledge base and an audit check, shaped like an expert system:

- **Facts** live in `rules.json`: stages, timers, gauges, actions, stomach, sleep, mess, attention call, grades, lineages, traits, save and offline rules, and demo tools.
- **Rules** live in the same file as numbered IF-THEN entries (`R01` to `R29`), each with a scope (`play`, `demo`, or `both`) and the function that applies it.
- **Runtime:** `build_sprites.py` turns `rules.json` into browser-safe `rules.js`. Both views read their facts from `window.TamaphonyRules`. The gameplay code applies the rules directly; there is no inference engine.
- **Audit:** `python3 files/tamaphony/audit_rules.py` checks the knowledge base, generated files, 126-sprite tree, page wiring and copy, service worker list, and README. Run `build_sprites.py` first if it reports stale generated files.

## Audit findings

### Added in this pass (offline progress)

1. **Offline progress (R29).** The save now stores `savedAt` (the time of the last save, in epoch milliseconds). When Play loads a save, it computes the time since `savedAt`, capped at 8 hours, and runs the normal Play tick rules in 0.1-second steps for that time. The egg timer runs too, so an egg can hatch while the page is closed. Care and Joy decay, digestion, mess, sleep, sickness and calls all follow the existing rules, and offline time counts in the time-weighted Care average for the stage. No sounds, flashes or intermediate saves run during the catch-up; Play saves once at the end and shows "Welcome back! <time> away." (for example "30 s" or "1 min 40 s").
2. **The sick clock pauses offline.** The pet can get sick while the page is closed, but it cannot become an angel offline. If Care is 0 on return, the sick clock starts again at 0, so the player gets the full 8-second window to feed. Without this pause, a pet closed at Care 78 would become an angel 86 seconds later. This is a deliberate choice so an absent player's pet does not die without a chance to act. `offline.pauseSickClock` is a fact in `rules.json`.
3. **Save stays version 1 and backward compatible.** Older saves have no `savedAt`, so they load with no offline progress. `saveGame()` writes `savedAt` on every save (autosave every 500 ms and on page hide/close). An angel save gets no offline progress.
4. **Sprite demo is unchanged.** It has no save and no offline progress.
5. **Tick code is shared.** The Play tick body moved into `stepGame(dt)`. The live clock and `applyOffline()` both call it, so online and offline play use the same rules. A module flag silences sounds, flashes, pet pops and saves during catch-up.
6. **Simulation.** The 440-second egg-to-adult simulation was rerun on the real Play page with the same four play styles and 0.1-second steps. The results match the previous run exactly (see open question 1), because offline progress does not run while the page stays open. Offline close/reopen scenarios on the real page also passed: a 30-second break on an egg hatched it and left a baby with 50 s left, Care 68.0 and Joy 57.0; a 100-second break on a Care-78 baby grew it to child with a mixed baby grade (average Care 48.0) and Care 0; a 30-second break while asleep gave Care 34.0 (0.3 per second for the 20-second nap, then 1 per second awake), Joy 77.0 and a full wake; a 5-second break with 32 fullness digested the meal (Care 30 → 57.0, fullness 0); a child saved at Care 0 for 600 s aged to adult with mixed / poor / poor grades and returned sick, not angel, with the full 8-second clock; the same pet became an angel 8.1 s after it returned; a save with no `savedAt` and an angel save did not catch up; 24 hours away was capped at 8 hours and returned a sick adult, not an angel. No page errors were seen.

### Tuned in this pass (grade threshold)

1. **Mixed grade threshold raised from 30 to 35 (R06).** Good is still average care 65 or more. Mixed is now 35 to under 65 (was 30 to under 65). Poor is now under 35 (was under 30). `rules.json`, the generated chart and `rules.js`, the Play tip and demo grade note, the README and the audit threshold check all use 35. The service worker cache is `tamaphony-v9`.
2. **Simulation after the change.** The same 440-second egg-to-adult simulation (0.1-second steps, four play styles on the real Play page) gave: attentive -> Monarch (good/good/good, average Care 69.3 / 70.4 / 67.2 for baby / child / teen, 4 naps, 14 Feeds, 13 Plays, 1 "Too full..." at 116.8 s); casual -> all mixed (average Care 59.4 / 56.7 / 56.4, 4 naps, 12 Feeds, 14 Plays, 0 refused); bare minimum (Feed only) -> mixed / poor / poor (average Care 48.0 / 32.8 / 31.8, 3 naps, 10 Feeds, 13 calls, 10 sulks, Care under 30 for 161.7 s); idle -> angel at 106.1 s (baby mixed at 48.0, child poor at 6.2). The bare-minimum baby stage stays mixed because its average Care 48.0 is at or above 35. Child and teen now grade poor instead of mixed.

### Added in this pass (full stomach, sleep and Care balance)

1. **Care balance resolves the old Care decay question.** Play Care decay drops from 2.5 to 1 point per second. Full Care empties in 100 seconds (was 40). Play's starting Care of 78 empties in 78 seconds (was 31.2). An untouched pet becomes sick at 78 seconds and an angel 8 seconds later, during the child stage instead of before the baby stage ends. One meal is 32 Care (was 22 at once) and lasts about 32 seconds at 1 point per second. The 3-minute teen stage drains 180 Care; with the stomach and sleep it needs about 4-5 meals instead of 16. Stage timers did not change.
2. **Full stomach (R09, R25).** Hidden fullness runs from 0 to 96. An accepted Feed adds 32 fullness and +3 Joy. Three quick meals fit (32 × 3 = 96); a fourth Feed would pass 96 and flashes "Too full...", changing nothing. Digestion drains 6.4 fullness per second and adds the same amount to Care, cap 100; one meal takes 5 seconds. Digestion runs awake or asleep, after the mess step and before growth. Feed no longer adds Care at once. At Care 0, digestion raises Care above 0 on the next tick and clears the sick clock. Fullness carries across growth, resets on a new egg and clears when the pet becomes an angel. This replaces the old open "no Feed cooldown" question with a pet-like stomach limit.
3. **Sleep (R26-R28).** An awake, hatched pet builds sleepiness at 1 second per second; each Play adds 8 seconds, capped at 100. At 100 seconds, if Care is at least 30, the pet sleeps for 20 seconds. While asleep: Care decays at 0.3 per second (1 x 0.3), Joy stops draining and refills at 1.0 per second, Feed and Play are off, no attention call starts, and any active call ends quietly. Digestion and growth continue, so the pet can even grow during a nap. A full nap ends with "Good morning!", no Joy loss, and sleepiness 0. Tapping a sleeping pet wakes it early: -4 Joy and "Grumble...". Care 0 wakes the pet at once with no Joy loss so sickness and feeding take over. Sleepiness holds at 100 if Care is below 30 until Care reaches 30. Sleep applies to baby, child, teen and adult.
4. **Joy-only protections still hold.** Sleep, mess, calls and sulks never change Care grades or cause sickness or an angel. Only Care 0 does that. Mess and attention-call behaviour is unchanged, but mess Joy drain pauses while asleep.
5. **Tick order is now eight steps:** decay -> mess -> digest -> growth -> sick -> angel -> sleep -> call. Growth still runs before angel and resets the sick clock. The sleep step runs after angel and before calls.
6. **Save stays version 1 and backward compatible.** The save adds `fullness`, `asleep`, `sleepTimer` and `sleepiness`. Missing or invalid fields load as fullness 0, awake, sleepiness 0 and sleep timer 0. Egg and angel saves clear stomach, sleep, mess and call state.
7. **Page feedback.** A sleeping pet shows an ASLEEP pill, a "Zzz" badge and a slower breathing animation. Its status says Care drains slower, Joy refills and tapping wakes it. Feed and Play are disabled while asleep. The mess icon stays usable during sleep.
8. **Sprite demo is unchanged.** It has no joy, mess, calls, full stomach or sleep. Demo Feed still adds +15 Care at once.

### Added earlier (mess and attention call)

1. **Mess is a Play rule set (R19-R21).** Every 3 Feeds while clean makes a mess. A dirty pet loses 1 extra Joy per second while awake. Tap the mess icon to clean it. The mess icon is page UI, not a 127th sprite. A mess lasts across growth stages and resets on clean or a new egg.
2. **Attention calls are a Play rule set (R22-R24).** When an awake healthy baby, child, teen or adult has Care under 30, or else Joy under 30, it calls with a bubble and its own voice. Tap the pet within 10 seconds to answer for +6 Joy; if ignored for 10 seconds, it sulks for -8 Joy. Both set a 20-second cooldown. A call ends quietly if the need is met, the pet gets sick, falls asleep or starts a new egg. Tapping a pet that is not calling still only plays its voice.
3. **Joy-only, as before.** Mess and sulks affect only Joy. They never change Care grades, cause sickness or cause an angel.
4. **Save is backward compatible.** The save adds `dirty`, `feedCount`, `callReason`, `callTime` and `callCooldown`. Missing or invalid fields load as clean/default values, so older saves keep working with version 1.
5. **Sprite demo is unchanged.** It has no joy gauge, so it has no mess and no attention call, and R18 says so.

### Fixed in earlier passes

1. **Rules were copied in five places.** Trait names lived in `build_sprites.py` and again in `lcd-demo.html` with a "keep in sync" comment. Grade thresholds, timers, start values, action amounts, lineage maps and the sick timer were repeated in the page, manifest, chart and README. Now `rules.json` is the only source. The manifest, chart, `rules.js`, page copy and README are generated from it or checked against it.
2. **Two sentences overstated the rules.** "Each form has 3 next forms" and "Each stage teaches a trait" included egg and adult, which have no grade choice and no trait. They now say baby, child and teen (the growing stages).
3. **Play mode silently depended on demo-script globals.** `formId`, `gradeFor`, `ANGEL_AFTER` and `NAMES` were declared in the Sprite demo script and reused by Play. The demo script is now isolated in its own scope, and Play builds its own helpers and names from `rules.js` and the sprite list.
4. **The two clocks disagreed at a stage boundary.** Sprite demo checked the angel rule before growth; Play checked growth first. Both now follow the declared order. If a stage timer and the angel timer land on the same tick, growth wins and resets the sick clock.
5. **Sprite demo decayed care during the egg**, while Play did not. Growth-mode demo eggs no longer decay; free play still lets testers drain care.
6. **README was missing key facts.** It now states the Feed/Play amounts, decay rates, starting gauges, grade basis, sickness and angel timing, adult mortality, demo differences, save and pause behavior.
7. **Vocabulary collision.** `sfx.js` used `STAGES` for voice pitch shapes. It is now `VOICE_STAGES`, so "stage" always means a growth stage.

### Clarified in the knowledge base

- **Care vs Joy:** only care sets stage grades. Joy never changes a grade, and Joy 0 does not cause sickness or death. Joy drives the BORED warning and is the main currency of Play.
- **Average care:** a stage grade uses the time-weighted average care during that stage, not the care at the moment it ends. Decay and digestion are applied before the care sample on each tick. Joy is ignored.
- **Adult:** the adult is the final form and has no timer, but care and joy still decay. An adult can still get sick and become an angel. Feed and Play stay available while awake, and stomach and sleep still apply to an adult.
- **Stomach and digestion:** hidden fullness is 0 to 96. One Feed adds 32 fullness and +3 joy; three quick meals fit, and a Feed that would pass 96 is refused with "Too full...". Digestion turns fullness into Care at 6.4 per second (one meal takes 5 seconds), even during sleep. At Care 0, feeding starts digestion and the next tick raises Care above 0 and clears the sick clock. Fullness carries across growth stages, resets on a new egg and clears when the pet becomes an angel.
- **Sleep:** sleepiness grows 1 second per second while awake, and each Play adds 8 seconds. At 100 seconds, if Care is at least 30, the pet sleeps for 20 seconds. While asleep, Care decays at 0.3 per second, Joy stops draining and refills at 1.0 per second, Feed and Play are off, and no calls start. Digestion and growth continue. A full nap wakes with no penalty; tapping early wakes for -4 Joy; Care 0 wakes at once with no Joy loss.
- **Sickness and angel:** care 0 in baby, child, teen or adult shows the sick sprite. After 8 consecutive seconds at care 0, the pet becomes an angel (game over). A new stage resets the sick clock. An angel clears mess, call, stomach and sleep state. Care 0 also wakes a sleeping pet so the sick state and Feed take over.
- **Pause and offline:** only the open view's clock runs. A browser timer pause while the page stays open does not advance game time. Closing the page stops the clock, and the next Play load runs offline progress (R29) for the time since `savedAt`, up to 8 hours, in 0.1-second steps under the normal Play rules. That includes the egg timer, stage timers, Care and Joy decay, digestion, mess, sleep, sickness and calls. The sick clock pauses offline, so the pet cannot become an angel offline; if Care is 0 on return, the player gets the full 8-second sick window. A save with no `savedAt` gets no offline progress. Sprite demo has no save and no offline progress.
- **Sprite demo is a test bench:** no save, no joy, no mess, no calls, no stomach and no sleep. It starts care at 80, uses 4/10/12/14-second stages, adds +15 Care at once per Feed, has a decay slider (default 4 per second), and has Skip stage and Free play. Free play has no angel clock.

## Open questions (not changed in this pass)

1. **Balance numbers after tuning.** Care decay 1/s, meal size 32, stomach capacity 96, digestion 6.4/s, sleep after 100 s awake (8 s per Play), a 20 s nap, 0.3x Care decay, 1.0 Joy/s refill, -4 Joy early wake, and the mess and call numbers. After raising capacity from 80 to 96, lowering sleep Joy refill from 1.5 to 1.0, and raising the mixed grade threshold from 30 to 35, a full egg-to-adult simulation (440 s, 0.1 s steps, four play styles on the real Play page) gave: attentive → Monarch (good/good/good, average Care 69.3 / 70.4 / 67.2 for baby / child / teen, 4 naps, 14 Feeds, 13 Plays, 1 "Too full..." at 116.8 s); casual → all mixed (average Care 59.4 / 56.7 / 56.4, 4 naps, 12 Feeds, 14 Plays, 0 refused); bare minimum (Feed only) → mixed / poor / poor (average Care 48.0 / 32.8 / 31.8, 3 naps, 10 Feeds, 13 calls, 10 sulks); idle → angel at 106.1 s (baby mixed at 48.0, child poor at 6.2). The same simulation was rerun after offline progress was added and gave identical numbers (the live clock is unchanged). A nap adds +20 Joy over 20 s, so attentive wakes at Joy 69–80. The bare-minimum baby stage is still mixed (average 48.0). Human playtesting is still useful for feel.
2. **Offline progress is paused for the angel rule.** Offline time is capped at 8 hours and the sick clock pauses, so a pet left closed for a day returns as a sick adult, not an angel. With Care decay at 1 per second and an angel after 8 seconds at Care 0, letting offline time kill the pet would make any break over about 86 seconds fatal. Decide if the 8-hour cap, the sick-clock pause, or a slower offline Care decay rate is right for the feel of the game.
3. **Play has no hard cooldown.** Feed is limited by the stomach, but Play can still be tapped repeatedly. Each Play adds 8 seconds of sleepiness, so many Plays lead to a nap. Decide if Play needs a harder limit.
4. **Sick clock resets at every new stage.** A starving pet that reaches a new stage gets a fresh 8-second rescue window instead of becoming an angel. This is an explicit rule (R13); confirm if it is intended.
5. **A 3-minute teen stage and 2-minute child stage are long for a browser game.** Timers were not changed. Offline time now runs on the next load, but the stage timers are the same. Decide if shorter timers are still wanted.

The old open questions about fast Care decay and no Feed cooldown are resolved by this pass: Care decay is lower, Feed adds Care over time, and the stomach limits stacked Feeds.

## Rule map

| ID | Scope | IF | THEN | Applied in |
| --- | --- | --- | --- | --- |
| R01-START-EGG | play | First open with no valid save, Start fresh, or egg button | New egg, start gauges, timer 20 s, reset route/sick/mess/call/stomach/sleep | `startGame()` |
| R02-PAUSE-CLOCK | both | Other view open, or timer pause while page open | Only active view ticks; a timer pause on the open page does not advance game time; closing the page applies R29 on next load | `gameTick()`, `tick()`, `loadGame()`, `applyOffline()` |
| R03-EGG-QUIET | both | Stage is egg | No decay, digestion, sickness, sleep or calls; timer runs; Feed/Play off in Play | clocks, render |
| R04-EGG-HATCH | both | Egg timer ends | Hatch to lineage baby; next stage timer; hatch sound | `evolveGame()`, `evolve()` |
| R05-GROW-STAGE | both | Baby, child, teen timer ends | Grade, route, next sprite, next timer; fullness/sleep carry over; reset averages/sick clock | `evolveGame()`, `evolve()` |
| R06-AVERAGE-CARE-GRADE | both | A growing stage ends | Time-weighted average care after decay and digest → good ≥ 65 / mixed ≥ 35 / poor < 35; joy ignored | `evolveGame()`, `evolve()` |
| R07-LEARN-TRAIT | play | Growing stage ends with grade | Record and show trait name + lesson | `evolveGame()`, `setLesson()` |
| R08-DECAY | play | Not egg or angel, Play open | Care −1/s (×0.3 asleep); Joy −1.3/s only awake; continues in adult | `gameTick()` |
| R09-FEED | play | Feed allowed and awake | Full-stomach check (96 cap / 32 meal); +32 fullness, +3 Joy, +1 mess count, or "Too full..."; no direct Care | `feed()` |
| R10-PLAY-ACTION | play | Play allowed, awake, care > 0 | +24 Joy, −3 Care, +8 s sleepiness; otherwise "Too weak" or disabled asleep | `playWithPet()` |
| R11-SICK | both | Care 0 in a hatched stage | Sick sprite, warning, sick clock; Play disabled; Care 0 wakes a sleeper | clocks, render |
| R12-ANGEL | both | Care 0 for 8 consecutive seconds | Angel, game over, saved once; clears mess/call/stomach/sleep; digestion before 8 s revives | clocks |
| R13-GROWTH-BEFORE-ANGEL | both | Growth and angel both due on one tick | Growth happens first and resets the sick clock; tick order includes digest and sleep | `gameTick()`, `tick()` |
| R14-ADULT | both | Stage is adult | Final form, no timer; decay, sickness, angel, stomach and sleep still apply | clocks, render |
| R15-MONARCH | both | All three grades are good | Monarch replaces the all-good adult; every lineage can reach it | evolution, load |
| R16-MOOD-STATUS | play | Status text renders | Egg → angel → sick → asleep → adult → hungry (care < 30) → bored (joy < 30) → happy | `renderGame()` |
| R17-SAVE | play | State change, view switch, page hide, autosave | Save pet + `savedAt` to `tamaphony-pet-v1` every 500 ms; validate fields; load applies R29 | save/load |
| R18-DEMO-BENCH | demo | Demo view open | Unsaved test bench, short timers, no joy, no mess/calls/stomach/sleep, demo tools | demo script |
| R19-MESS-APPEAR | play | Accepted Feed reaches 3 while clean | Mess icon; dirty true; feed count resets | `feed()`, render |
| R20-MESS-DRAIN | play | Dirty, awake, hatched, Play open | Extra Joy decay 1/s after decay; Care unchanged | `gameTick()` |
| R21-CLEAN-MESS | play | Tap mess icon while dirty | Clean, feed count 0, save, sound | `cleanMess()` |
| R22-ATTENTION-CALL | play | Awake healthy hatched pet, no call, cooldown 0, Care < 30 or Joy < 30 | Hungry/bored call bubble + voice; quiet end if need met, sick, asleep or new egg | `gameTick()` |
| R23-CALL-ANSWER | play | Tap pet during a call | +6 Joy, cooldown 20 s, call ends | `petTap()` |
| R24-CALL-SULK | play | Call ignored 10 s | -8 Joy, cooldown 20 s, call ends | `gameTick()` |
| R25-DIGEST | play | Hatched stage, fullness > 0 | Fullness −6.4/s → Care (cap 100), awake or asleep, before growth | `gameTick()` |
| R26-SLEEP-START | play | Awake, care > 0, sleepiness 100, Care ≥ 30 | Asleep 20 s; sleepiness 0; call ends quietly; "Zzz..." | `gameTick()`, `playWithPet()` |
| R27-SLEEP-EFFECTS | play | Asleep, hatched stage | Care ×0.3, Joy refills 1.0/s, Feed/Play off, no calls, digest + growth continue; wake at 0 or Care 0 | `gameTick()` |
| R28-SLEEP-WAKE | play | Tap sleeping pet, Care > 0 | Wake early, −4 Joy, sleepiness 0, "Grumble..." | `petTap()` |
| R29-OFFLINE-PROGRESS | play | Valid non-angel save has `savedAt` and elapsed > 0 | Run normal Play ticks for elapsed (0.1 s steps, cap 8 h): age, hatch, decay, digest, sleep, mess, calls; sick clock paused; save once; "Welcome back!" | `loadGame()`, `applyOffline()`, `stepGame()`, `saveGame()` |

The exact wording of every rule, condition and effect is in `rules.json`.
Follow-up rule ideas are tracked in `BACKLOG.md`.

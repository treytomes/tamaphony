# Tamaphony follow-up backlog

Tracked: 2026-12-23

This file holds fun rule ideas we discussed but did not build yet.
When an idea is built, add its facts and IF-THEN rules to `rules.json`, update the audit, then tick its box here.

## Done

- [x] **Growth checkpoints.** Issue [#1](https://github.com/treytomes/tamaphony/issues/1). Rule R38. Each pet gets four one-time small celebrations: first Feed, first Play, first clean and the first time Care reaches 100. Each one flashes a gold message in the existing flash area ("First Feed! ★", "First Play! ★", "First Clean! ★", "Care is full! ★") instead of that action's normal flash for that one time. Pure feedback: no rule numbers, sounds or animations change. Flags are saved as `checkpoints`, reset on a new egg and load as false from older saves. Offline catch-up does not fire them. Sprite demo is unchanged. See the growth checkpoints section of `RULES.md`.
- [x] **Music / rhythm toy.** Issue [#3](https://github.com/treytomes/tamaphony/issues/3). Rule R37. Play starts a 3-hop rhythm round: tap the pet or Play when the pet hops. A good hit in the 0.3 s window gives +10 Joy; an early tap or a missed window gives +4 Joy. Three good hits give 30 Joy, two good hits and one miss give 24, and three misses give 12. Care cost (3), sleepiness (+8 s), trait modifiers, the first-Play flag and the lineage favorite (+4) apply once when the round starts; the favorite message and bounce show at round end. A round is not saved and ends early if the pet sleeps, gets sick, grows, becomes an angel, starts a new egg, loads a save or switches to Sprite demo. A small overlay shows the prompt and one dot per beat. Sprite demo is unchanged. See the rhythm toy section of `RULES.md`.
- [x] **Overweight / tummy ache.** Issue [#8](https://github.com/treytomes/tamaphony/issues/8). Rule R36. Three quick Feeds (fullness 80 or more) make a short 12-second stuffy state. While it lasts, Feed gives +1 Joy instead of +3 (a favorite Feed gives +1 + 4 = 5). A stuffy face badge and a status note show while the pet is awake and healthy; the timer counts down awake or asleep and is saved. Care, Play, sleep and grades do not change. Sprite demo is unchanged. See the stuffy tummy section of `RULES.md`.
- [x] **Favorites by lineage.** Issue [#7](https://github.com/treytomes/tamaphony/issues/7). Rule R35. Each lineage has one favorite action: Dawn loves Feed (the sunrise snack); Moss loves Play (leaf chase); Star loves Play (star tag). A favorite gives +4 Joy on top of the normal gain, does the happy bounce and flashes its own message; other actions give the normal amount. A refused action, a full stomach or an asleep pet gives no favorite bonus. Sprite demo is unchanged. See the favorites by lineage section of `RULES.md`.
- [x] **Trait effects.** Issue [#6](https://github.com/treytomes/tamaphony/issues/6). Rule R34. Each of the 9 traits changes one small number from the moment it is learned until a new egg starts: Sunny Start (+2 Joy on the first Play each stage), Shy Start (+2 Care until the first Play), Tough Start (−2 Joy per Play), Bright Spark (−1 Care per Play), Daydreamer (+3 s per nap), Stubborn Streak (Play refused under Care 33), Kind Heart (+3 Joy gift every 30 s awake), Quiet Step (+2 s to answer a call), Wild Streak (+0.2/s awake Joy drain). Effects are facts in `rules.json`; grades did not change in the simulation. See the trait effects section of `RULES.md`.
- [x] **Dreams after sleep.** Issue [#5](https://github.com/treytomes/tamaphony/issues/5). Rule R33. When a full nap ends, the pet wakes with one random small event: a dream bubble for 3 seconds, +5 Joy, or a hint about its next stage (name and length; an adult gets a Monarch hint). An early tap wake gets no dream event. During offline catch-up the event still applies, but no bubble or flash shows. Sprite demo is unchanged. See the dreams after sleep section of `RULES.md`.
- [x] **Reactions to care.** Issue [#2](https://github.com/treytomes/tamaphony/issues/2). Rules R30–R32. An accepted Feed at Care 90 or more does a happy bounce and flashes "Yum! So happy!". Play is refused with "Too hungry..." when Care is 1–29 (no Joy, no Care cost, no sleepiness). A Feed refused as too full shows a sleepy face badge for 2 seconds. Sprite demo is unchanged. See the reactions to care section of `RULES.md`.

- [x] **Mess.** Rules R19–R21. After 3 Feeds while clean, the pet makes a mess. An awake dirty pet loses 1 extra Joy per second. Tap the mess icon to clean it. Mess affects Joy only.
- [x] **Attention call.** Rules R22–R24. When Care is under 30, or else Joy is under 30, an awake healthy pet calls. Tap the pet within 10 seconds for +6 Joy; if ignored, it sulks for -8 Joy. Both set a 20-second cooldown.
- [x] **Full stomach (digestion).** Rules R09 and R25. Hidden fullness runs 0–96. Feed adds 32 fullness and +3 Joy, or says "Too full..." when 32 would pass 96. Three quick meals fit. Digestion turns fullness into Care at 6.4/s (one meal takes 5 s), even during sleep. This resolves the old "no Feed cooldown" question.
- [x] **Sleep (rest cycle).** Rules R26–R28. Sleepiness grows 1 s per awake second and +8 s per Play. At 100 s, if Care is at least 30, the pet sleeps for 20 s: Care decays at 0.3/s, Joy refills at 1.0/s, Feed and Play are off, calls stop, and digestion and growth continue. Tap to wake early for -4 Joy.
- [x] **Care decay balance.** Care decay lowered from 2.5 to 1 per second. Starting Care 78 lasts 78 s, full Care lasts 100 s, and one 32-Care meal lasts about 32 s. The old open Care balance question in `RULES.md` is resolved; the new numbers need playtesting.
- [x] **Mixed grade threshold 40.** The mixed line moved from 35 to 40 (good stays 65, poor is under 40). With the shorter Play timers, Feed-only play now grades poor in child (36.8) and teen (38.9) again, while casual stays mixed and attentive stays good. The simulation was rerun; see the mixed grade threshold section of `RULES.md`.
- [x] **Shorter Play timers.** Play timers were halved: egg 10 s, baby 30 s, child 60 s, teen 90 s. A full egg-to-adult Play run now takes 190 seconds (3 minutes 10 s), down from 380 seconds. Sprite demo timers are unchanged. The simulation was rerun and the results are in the shorter Play timers section of `RULES.md`.
- [x] **Offline progress.** Rules R29 and updated R02/R17. Closing the page no longer pauses the pet. On the next load, Play catches up the time since `savedAt` (up to 8 hours) under the normal rules: the egg timer, stage timers, Care and Joy decay, digestion, sleep, mess and calls run. The sick clock pauses offline, so the pet cannot become an angel while the page is closed. A save with no `savedAt` gets no catch-up.

## Open ideas

These ideas moved to GitHub Issues on 2026-12-23: https://github.com/treytomes/tamaphony/issues

- [ ] **Memories after an angel** — [#4](https://github.com/treytomes/tamaphony/issues/4)
- [ ] **Check every growth path** — [#9](https://github.com/treytomes/tamaphony/issues/9)
- [ ] **Offline angel rule** — [#10](https://github.com/treytomes/tamaphony/issues/10)
- [ ] **Sick clock reset at a new stage** — [#11](https://github.com/treytomes/tamaphony/issues/11)
- [ ] **Human playtesting** — [#12](https://github.com/treytomes/tamaphony/issues/12)
- [ ] **Play limit** — [#13](https://github.com/treytomes/tamaphony/issues/13)

## Not a fun task

The mixed grade line was raised from 35 to 40 on 2026-12-23 so Feed-only play grades poor in child and teen again with the shorter Play timers. The 230-second simulation was rerun on the real Play page with the same four play styles. Results are in the mixed grade threshold section and open question 1 of `RULES.md`. The margin is small: Feed-only averages 36.8 in child and 38.9 in teen against the poor line of 40. More human playtesting is still useful.

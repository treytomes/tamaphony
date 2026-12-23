# Tamaphony follow-up backlog

Tracked: 2026-12-23

This file holds fun rule ideas we discussed but did not build yet.
When an idea is built, add its facts and IF-THEN rules to `rules.json`, update the audit, then tick its box here.

## Done

- [x] **Mess.** Rules R19–R21. After 3 Feeds while clean, the pet makes a mess. An awake dirty pet loses 1 extra Joy per second. Tap the mess icon to clean it. Mess affects Joy only.
- [x] **Attention call.** Rules R22–R24. When Care is under 30, or else Joy is under 30, an awake healthy pet calls. Tap the pet within 10 seconds for +6 Joy; if ignored, it sulks for -8 Joy. Both set a 20-second cooldown.
- [x] **Full stomach (digestion).** Rules R09 and R25. Hidden fullness runs 0–80. Feed adds 32 fullness and +3 Joy, or says "Too full..." when 32 would pass 80. Digestion turns fullness into Care at 6.4/s (one meal takes 5 s), even during sleep. This resolves the old "no Feed cooldown" question.
- [x] **Sleep (rest cycle).** Rules R26–R28. Sleepiness grows 1 s per awake second and +8 s per Play. At 100 s, if Care is at least 30, the pet sleeps for 20 s: Care decays at 0.3/s, Joy refills at 1.5/s, Feed and Play are off, calls stop, and digestion and growth continue. Tap to wake early for -4 Joy.
- [x] **Care decay balance.** Care decay lowered from 2.5 to 1 per second. Starting Care 78 lasts 78 s, full Care lasts 100 s, and one 32-Care meal lasts about 32 s. The old open Care balance question in `RULES.md` is resolved; the new numbers need playtesting.

## Open ideas

- [ ] **Favorites by lineage.**
  Each lineage likes one food or game. A favorite gives a Joy bonus or a happy animation; other choices give the normal amount. Makes Dawn, Moss and Star feel different. Low effort: add a favorites fact and check it in Feed or Play.
- [ ] **Overweight / tummy ache.**
  Too many Feeds in a short time gives a short "stuffy" state: Joy gain is lower until it passes. Small risk, easy to show with a face or sprite feedback. The full stomach now exists, so this can build on the Feed events.
- [ ] **Traits change behavior.**
  Today traits are names and lessons only. Let each trait modify one small number. For example: Sunny Start gives +2 Joy on the first Play each stage; Shy Start gives +2 Care until the first Play; Bright Spark makes Play cost 1 less Care; Wild Streak drains Joy 0.2/s faster; Kind Heart lets the pet find small gifts. Needs trait facts to carry effects and a careful audit of each rule.
- [ ] **Reactions to care.**
  A pet at Care 90+ gets a happy bounce when Fed. A pet under Care 30 refuses Play ("Too hungry"). A pet fed at full shows a sleepy face. Cheap to add and makes taps feel different. Mainly UI feedback; add rules for the refusals so copy and behavior agree.
- [ ] **Music / rhythm toy.**
  Play becomes a small timing game: tap when the pet hops. A good hit gives more Joy; a miss gives less. Adds skill instead of one Play button. Needs a small mini-game UI and new Play rule branches.
- [ ] **Memories after an angel.**
  When a pet becomes an angel, keep a short local list of its name, traits and lifespan. Starting the next egg can show "In memory of..." and give that egg one small head start (for example +5 starting Joy). Needs a new saved list and load validation.
- [ ] **Dreams after sleep.**
  After a full sleep, the pet wakes with a random small event: a dream bubble, +5 Joy, or a hint about its next stage. Adds surprise without a new system. The sleep state now exists, so this can hook into the natural wake event.
- [ ] **Growth checkpoints.**
  One-time small celebrations for first Feed, first Play, first full Care, or first clean. Pure feedback, no new rules that change balance. Could live on the existing lesson or flash area.

## Not a fun task

The new Care, stomach and sleep numbers are a first pass and need playtesting; they are listed as open question 1 in `RULES.md`.

# Tamaphony follow-up backlog

Tracked: 2026-12-23

This file holds fun rule ideas we discussed but did not build yet.
When an idea is built, add its facts and IF-THEN rules to `rules.json`, update the audit, then tick its box here.

## Done

- [x] **Mess.** Rules R19–R21. After 3 Feeds while clean, the pet makes a mess. A dirty pet loses 1 extra Joy per second. Tap the mess icon to clean it. Mess affects Joy only.
- [x] **Attention call.** Rules R22–R24. When Care is under 30, or else Joy is under 30, a healthy pet calls. Tap the pet within 10 seconds for +6 Joy; if ignored, it sulks for -8 Joy. Both set a 20-second cooldown.

## Open ideas

- [ ] **Full stomach (digestion).**
  Add a hidden fullness value. Feed adds Care over a few seconds, not all at once. If the pet is too full, Feed says "Too full" and gives nothing. This answers the open "no Feed cooldown" question in a pet-like way. Balance change: decide with Care decay and Feed gain.
- [ ] **Sleep (rest cycle).**
  After a lot of Play, or every few in-game minutes, the pet gets sleepy. While asleep, Care drains slower and Joy refills a little. Feed and Play are off, but waking it early gives a grumpy reaction. Needs sleep state, timer, and sprite or animation feedback. Balance change: decide with the open Care decay question.
- [ ] **Favorites by lineage.**
  Each lineage likes one food or game. A favorite gives a Joy bonus or a happy animation; other choices give the normal amount. Makes Dawn, Moss and Star feel different. Low effort: add a favorites fact and check it in Feed or Play.
- [ ] **Overweight / tummy ache.**
  Too many Feeds in a short time gives a short "stuffy" state: Joy gain is lower until it passes. Small risk, easy to show with a face or sprite feedback. Depends on the full stomach idea if both are built.
- [ ] **Traits change behavior.**
  Today traits are names and lessons only. Let each trait modify one small number. For example: Sunny Start gives +2 Joy on the first Play each stage; Shy Start gives +2 Care until the first Play; Bright Spark makes Play cost 1 less Care; Wild Streak drains Joy 0.2/s faster; Kind Heart lets the pet find small gifts. Needs trait facts to carry effects and a careful audit of each rule.
- [ ] **Reactions to care.**
  A pet at Care 90+ gets a happy bounce when Fed. A pet under Care 30 refuses Play ("Too hungry"). A pet fed at full shows a sleepy face. Cheap to add and makes taps feel different. Mainly UI feedback; add rules for the refusals so copy and behavior agree.
- [ ] **Music / rhythm toy.**
  Play becomes a small timing game: tap when the pet hops. A good hit gives more Joy; a miss gives less. Adds skill instead of one Play button. Needs a small mini-game UI and new Play rule branches.
- [ ] **Memories after an angel.**
  When a pet becomes an angel, keep a short local list of its name, traits and lifespan. Starting the next egg can show "In memory of..." and give that egg one small head start (for example +5 starting Joy). Needs a new saved list and load validation.
- [ ] **Dreams after sleep.**
  After a full sleep, the pet wakes with a random small event: a dream bubble, +5 Joy, or a hint about its next stage. Adds surprise without a new system. Depends on the sleep idea.
- [ ] **Growth checkpoints.**
  One-time small celebrations for first Feed, first Play, first full Care, or first clean. Pure feedback, no new rules that change balance. Could live on the existing lesson or flash area.

## Not a fun task

The open Care balance question in `RULES.md` (fast Care decay against long stage timers) is tracked there, not here.

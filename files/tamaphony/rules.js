// Generated from rules.json by build_sprites.py. Do not edit by hand.
window.TamaphonyRules = {
  "schema": "tamaphony-rules/1",
  "updated": "2026-12-23",
  "description": "Declarative facts and IF-THEN rules for Tamaphony. This is a knowledge base, not an inference engine: the page reads facts from the generated rules.js and applies the rules directly.",
  "facts": {
    "stages": {
      "egg": {
        "label": "Egg",
        "playSeconds": 20,
        "demoSeconds": 4,
        "graded": false,
        "teachesTrait": false,
        "careDecays": false,
        "canBeSick": false,
        "feedAllowed": false,
        "playAllowed": false,
        "next": "baby"
      },
      "baby": {
        "label": "Baby",
        "playSeconds": 60,
        "demoSeconds": 10,
        "graded": true,
        "teachesTrait": true,
        "careDecays": true,
        "canBeSick": true,
        "feedAllowed": true,
        "playAllowed": true,
        "next": "child"
      },
      "child": {
        "label": "Child",
        "playSeconds": 120,
        "demoSeconds": 12,
        "graded": true,
        "teachesTrait": true,
        "careDecays": true,
        "canBeSick": true,
        "feedAllowed": true,
        "playAllowed": true,
        "next": "teen"
      },
      "teen": {
        "label": "Teen",
        "playSeconds": 180,
        "demoSeconds": 14,
        "graded": true,
        "teachesTrait": true,
        "careDecays": true,
        "canBeSick": true,
        "feedAllowed": true,
        "playAllowed": true,
        "next": "adult"
      },
      "adult": {
        "label": "Adult",
        "playSeconds": null,
        "demoSeconds": null,
        "graded": false,
        "teachesTrait": false,
        "careDecays": true,
        "canBeSick": true,
        "feedAllowed": true,
        "playAllowed": true,
        "next": null,
        "final": true
      },
      "angel": {
        "label": "Angel",
        "playSeconds": null,
        "demoSeconds": null,
        "graded": false,
        "teachesTrait": false,
        "careDecays": false,
        "canBeSick": false,
        "feedAllowed": false,
        "playAllowed": false,
        "next": null,
        "terminal": true
      }
    },
    "progression": {
      "order": [
        "egg",
        "baby",
        "child",
        "teen",
        "adult"
      ],
      "gradedStages": [
        "baby",
        "child",
        "teen"
      ],
      "traitStages": [
        "baby",
        "child",
        "teen"
      ],
      "routeLengthByStage": {
        "egg": 0,
        "baby": 0,
        "child": 1,
        "teen": 2,
        "adult": 3
      },
      "tickOrder": [
        "decay",
        "mess",
        "growth",
        "sick",
        "angel",
        "call"
      ],
      "note": "On one game tick: decay, mess extra Joy drain, growth, sickness, angel, then attention call. Growth is checked before the angel rule. A new stage resets the sick clock. Egg skips decay, mess, sickness and calls. Angel freezes."
    },
    "gauges": {
      "care": {
        "label": "Care",
        "min": 0,
        "max": 100,
        "playStart": 78,
        "demoStart": 80,
        "warnBelow": 30,
        "colorLowBelow": 25,
        "colorWarnBelow": 55,
        "purpose": "Care sets the stage grade. Care 0 causes sickness and starts the angel clock."
      },
      "joy": {
        "label": "Joy",
        "min": 0,
        "max": 100,
        "playStart": 70,
        "warnBelow": 30,
        "colorLowBelow": 25,
        "colorWarnBelow": 55,
        "purpose": "Joy is mood and Play upkeep only. It does not set grades and Joy 0 is not fatal."
      }
    },
    "play": {
      "careDecayPerSecond": 2.5,
      "joyDecayPerSecond": 1.3,
      "feed": {
        "careGain": 22,
        "joyGain": 3
      },
      "play": {
        "joyGain": 24,
        "careCost": 3
      },
      "autosaveMs": 500
    },
    "demo": {
      "careDecayDefaultPerSecond": 4,
      "careDecaySlider": {
        "min": 0,
        "max": 20,
        "step": 1
      },
      "feed": {
        "careGain": 15
      }
    },
    "timers": {
      "sickToAngelSeconds": 8
    },
    "mess": {
      "feedsPerMess": 3,
      "joyDecayExtraPerSecond": 1,
      "cleanGesture": "tap the mess icon"
    },
    "attentionCall": {
      "answerJoyGain": 6,
      "giveUpSeconds": 10,
      "sulkJoyLoss": 8,
      "cooldownSeconds": 20,
      "reasons": [
        "hungry",
        "bored"
      ]
    },
    "grades": {
      "scale": [
        "good",
        "mixed",
        "poor"
      ],
      "minimumAverageCare": {
        "good": 65,
        "mixed": 30,
        "poor": 0
      },
      "basis": "Time-weighted average care during the current baby, child or teen stage. Joy is ignored.",
      "averageFormula": "sum(care * seconds_in_stage) / seconds_in_stage; current care when no time has passed"
    },
    "lineages": {
      "dawn": {
        "label": "Dawn",
        "tone": "warm gold",
        "egg": "egg-dawn",
        "baby": "baby-ember"
      },
      "moss": {
        "label": "Moss",
        "tone": "leaf green",
        "egg": "egg-moss",
        "baby": "baby-sprout"
      },
      "star": {
        "label": "Star",
        "tone": "sky blue",
        "egg": "egg-star",
        "baby": "baby-twinkle"
      }
    },
    "traits": {
      "baby": {
        "good": {
          "name": "Sunny Start",
          "lesson": "Learned to trust and try new things."
        },
        "mixed": {
          "name": "Shy Start",
          "lesson": "Learned to watch first, then join in."
        },
        "poor": {
          "name": "Tough Start",
          "lesson": "Learned to guard its food and space."
        }
      },
      "child": {
        "good": {
          "name": "Bright Spark",
          "lesson": "Learned to solve new puzzles fast."
        },
        "mixed": {
          "name": "Daydreamer",
          "lesson": "Learned to take its time."
        },
        "poor": {
          "name": "Stubborn Streak",
          "lesson": "Learned to dig in and refuse to move."
        }
      },
      "teen": {
        "good": {
          "name": "Kind Heart",
          "lesson": "Learned to share and cheer for others."
        },
        "mixed": {
          "name": "Quiet Step",
          "lesson": "Learned to keep its thoughts to itself."
        },
        "poor": {
          "name": "Wild Streak",
          "lesson": "Learned to chase trouble and break rules."
        }
      }
    },
    "special": {
      "monarch": {
        "sprite": "adult-monarch",
        "requires": "all three graded stages (baby, child, teen) are 'good'",
        "replaces": "the all-good adult of any lineage"
      }
    },
    "states": {
      "sickSprite": "state-sick",
      "angelSprite": "state-angel"
    },
    "save": {
      "key": "tamaphony-pet-v1",
      "legacyKey": "tamagotchi-pet-v1",
      "version": 1,
      "storage": "localStorage",
      "offlineProgress": false
    }
  },
  "rules": [
    {
      "id": "R01-START-EGG",
      "scope": "play",
      "when": [
        "Play opens with no valid save, the player clicks Start fresh, or the player picks an egg button"
      ],
      "then": [
        "clear the old saved pet when the player starts fresh or picks an egg",
        "create stage egg with the chosen egg sprite",
        "timer = stages.egg.playSeconds",
        "care = gauges.care.playStart and joy = gauges.joy.playStart",
        "reset route, grades, averages and sick clock",
        "save the new egg and play the fresh or egg voice"
      ],
      "source": "startGame()"
    },
    {
      "id": "R02-PAUSE-CLOCK",
      "scope": "both",
      "when": [
        "one view is open and the other view is hidden, or the browser page is inactive or closed"
      ],
      "then": [
        "only the open view's clock runs",
        "no game time advances while the page is closed or browser timers are paused",
        "loading a save restores the saved timer exactly, with no offline catch-up"
      ],
      "source": "gameTick(), tick(), loadGame()"
    },
    {
      "id": "R03-EGG-QUIET",
      "scope": "both",
      "when": [
        "stage = egg"
      ],
      "then": [
        "care and joy do not decay; the egg never shows sick or angel",
        "the hatch timer runs",
        "Play disables Feed and Play; tapping the pet still plays the egg voice"
      ],
      "source": "gameTick(), tick(), renderGame(), displaySpriteId()"
    },
    {
      "id": "R04-EGG-HATCH",
      "scope": "both",
      "when": [
        "stage = egg",
        "timer <= 0"
      ],
      "then": [
        "stage := baby",
        "sprite := the baby fixed by the egg lineage",
        "timer := stages.baby.playSeconds in Play, or stages.baby.demoSeconds in Sprite demo",
        "reset route, grades, averages and sick clock",
        "play the hatch sound"
      ],
      "source": "evolveGame(), evolve()"
    },
    {
      "id": "R05-GROW-STAGE",
      "scope": "both",
      "when": [
        "stage is baby, child or teen",
        "timer <= 0"
      ],
      "then": [
        "grade := R06 grade from the stage's time-weighted average care",
        "append grade to the route and store it for the finished stage",
        "baby -> child, child -> teen, teen -> adult; choose the next sprite from the route",
        "timer := next stage's Play or demo seconds, or 0 for adult",
        "reset stage averages and the sick clock",
        "Play saves, shows the trait lesson and plays the evolve sound; Sprite demo plays the evolve sound"
      ],
      "source": "evolveGame(), evolve()"
    },
    {
      "id": "R06-AVERAGE-CARE-GRADE",
      "scope": "both",
      "when": [
        "a baby, child or teen stage ends"
      ],
      "then": [
        "average care = sum(care * seconds in stage) / seconds in stage; use current care if no seconds passed",
        "grade good when average care >= 65, mixed when >= 30, poor when < 30",
        "joy is ignored"
      ],
      "source": "evolveGame(), evolve(), gradeFor()"
    },
    {
      "id": "R07-LEARN-TRAIT",
      "scope": "play",
      "when": [
        "a baby, child or teen stage ends with grade g"
      ],
      "then": [
        "record the named trait facts.traits[stage][g]",
        "show its lesson banner and mark the matching trait chip",
        "the pet has 0, 1, 2 or 3 traits from its path"
      ],
      "source": "evolveGame(), setLesson(), renderGame()"
    },
    {
      "id": "R08-DECAY",
      "scope": "play",
      "when": [
        "stage is not egg or angel",
        "Play view is open"
      ],
      "then": [
        "care := max(0, care - play.careDecayPerSecond * dt)",
        "joy := max(0, joy - play.joyDecayPerSecond * dt)",
        "decay continues in adult"
      ],
      "source": "gameTick()"
    },
    {
      "id": "R09-FEED",
      "scope": "play",
      "when": [
        "stage.feedAllowed is true (baby, child, teen or adult)"
      ],
      "then": [
        "care := min(100, care + play.feed.careGain)",
        "joy := min(100, joy + play.feed.joyGain)",
        "works at care 0, at full gauges, and with no cooldown",
        "save, show Yum!, and play the feed sound"
      ],
      "source": "feed()"
    },
    {
      "id": "R10-PLAY-ACTION",
      "scope": "play",
      "when": [
        "stage.playAllowed is true and care > 0"
      ],
      "then": [
        "joy := min(100, joy + play.play.joyGain)",
        "care := max(0, care - play.play.careCost)",
        "save, show Wheee!, and play the play sound",
        "when care <= 0: no gain, show Too weak..., play the sick voice"
      ],
      "source": "playWithPet()"
    },
    {
      "id": "R11-SICK",
      "scope": "both",
      "when": [
        "stage.canBeSick is true (baby, child, teen or adult)",
        "care <= 0"
      ],
      "then": [
        "show the state-sick sprite",
        "start or continue the sick clock and play the sick warning once",
        "Play disables Play and keeps Feed available; feeding raises care above 0 and clears the sick clock on the next tick",
        "Sprite demo free mode shows sick at care 0 but has no angel clock; growth mode runs R12"
      ],
      "source": "gameTick(), tick(), renderGame(), currentSprite()"
    },
    {
      "id": "R12-ANGEL",
      "scope": "both",
      "when": [
        "stage is baby, child, teen or adult",
        "care <= 0 for timers.sickToAngelSeconds continuously (8 seconds)"
      ],
      "then": [
        "stage := angel",
        "timer := 0, terminal state; the pet can no longer be fed or played",
        "sprite := state-angel; play the angel sound; Play saves once",
        "sick clock resets to 0 when care > 0, after feeding, or when a new stage starts"
      ],
      "source": "gameTick(), tick()"
    },
    {
      "id": "R13-GROWTH-BEFORE-ANGEL",
      "scope": "both",
      "when": [
        "on the same tick, a growing stage's timer <= 0 and the sick clock would reach 8 seconds"
      ],
      "then": [
        "growth (R05) happens first and resets the sick clock, so the pet enters the new stage instead of becoming an angel",
        "tick order is decay -> growth -> sick -> angel"
      ],
      "source": "gameTick(), tick()"
    },
    {
      "id": "R14-ADULT",
      "scope": "both",
      "when": [
        "stage = adult"
      ],
      "then": [
        "no stage timer; final form",
        "care and joy still decay in Play; care can reach 0, and R11 and R12 still apply",
        "Play shows GROWN UP and keeps Feed and Play available"
      ],
      "source": "renderGame(), gameTick(), tick()"
    },
    {
      "id": "R15-MONARCH",
      "scope": "both",
      "when": [
        "the teen stage ends with three recorded grades and every grade is good"
      ],
      "then": [
        "sprite := special.monarch.sprite (adult-monarch) instead of the lineage's all-good adult",
        "any other route uses adult-<lineage>-<three grades>",
        "Monarch is available to every egg lineage"
      ],
      "source": "evolveGame(), evolve(), loadGame()"
    },
    {
      "id": "R16-MOOD-STATUS",
      "scope": "play",
      "when": [
        "Play renders the live pill and status line"
      ],
      "then": [
        "priority: egg -> angel -> sick -> adult -> care < gauges.care.warnBelow (HUNGRY) -> joy < gauges.joy.warnBelow (BORED) -> HAPPY",
        "HUNGRY and BORED show only in growing stages; adult shows GROWN UP when not sick",
        "joy below 30 is only a mood warning; it never causes sickness, angel or a lower grade",
        "when the pet is dirty and not egg, angel or sick, the status adds 'Clean the mess!'",
        "when a call is active, the HUNGRY or BORED status adds 'Tap the pet to answer.'"
      ],
      "source": "renderGame()"
    },
    {
      "id": "R17-SAVE",
      "scope": "play",
      "when": [
        "Play changes state, switches to Sprite demo, hides or closes the page, or the autosave interval passes while not angel"
      ],
      "then": [
        "write the pet to localStorage key save.key (tamaphony-pet-v1) and remove legacyKey",
        "autosave every play.autosaveMs milliseconds while not angel",
        "load accepts a valid version, known egg, known stage, grades in the scale, path length matching routeLengthByStage, and gauges clamped to their ranges",
        "invalid saves are ignored and Play starts a new Dawn egg",
        "Start fresh removes the save; load restores the saved timer with no offline progress"
      ],
      "source": "saveGame(), loadGame(), clearSavedPet()"
    },
    {
      "id": "R18-DEMO-BENCH",
      "scope": "demo",
      "when": [
        "the Sprite demo view is open"
      ],
      "then": [
        "it is an unsaved test bench: no localStorage save, no joy gauge, no mess and no attention call",
        "growth mode uses stages.*.demoSeconds, starts care at gauges.care.demoStart, and follows R03-R06, R11-R15",
        "growth mode does not decay care during egg; after hatching it decays at the slider rate, default demo.careDecayDefaultPerSecond",
        "Feed adds demo.feed.careGain and is allowed in every stage; Skip stage forces the next transition using the current average or current care",
        "free play lets the player pick any sprite and move the Care slider; care 0 shows sick but never advances to angel"
      ],
      "source": "newLife(), evolve(), tick(), #feed, #skip, #mode"
    },
    {
      "id": "R19-MESS-APPEAR",
      "scope": "play",
      "when": [
        "stage.feedAllowed is true (baby, child, teen or adult)",
        "the pet is not dirty",
        "Feed is used and the mess feed counter reaches mess.feedsPerMess (3)"
      ],
      "then": [
        "set dirty := true and reset the mess feed counter to 0",
        "Feed still adds its normal care and joy",
        "save, show the mess icon, flash 'Yum! Uh oh...' and play the feed sound",
        "the mess feed counter does not grow while dirty; a new egg resets dirty and the counter to 0"
      ],
      "source": "feed(), startGame(), saveGame(), loadGame(), renderGame()"
    },
    {
      "id": "R20-MESS-DRAIN",
      "scope": "play",
      "when": [
        "the pet is dirty",
        "stage is baby, child, teen or adult",
        "Play view is open"
      ],
      "then": [
        "Joy decays at play.joyDecayPerSecond + mess.joyDecayExtraPerSecond (1.3 + 1 = 2.3) per second, floor 0",
        "this runs in the mess step after decay and before growth",
        "Care decay, grades, sickness, angel and growth do not change",
        "Joy 0 from a mess is only a mood warning; it never causes sickness, angel or a lower grade"
      ],
      "source": "gameTick(), renderGame()"
    },
    {
      "id": "R21-CLEAN-MESS",
      "scope": "play",
      "when": [
        "the pet is dirty",
        "stage is not egg or angel",
        "the player taps the mess icon"
      ],
      "then": [
        "set dirty := false and reset the mess feed counter to 0",
        "save, hide the mess icon, flash 'Clean!' and play a user sound",
        "a mess lasts across growth stages until it is cleaned or a new egg starts"
      ],
      "source": "cleanMess(), renderGame()"
    },
    {
      "id": "R22-ATTENTION-CALL",
      "scope": "play",
      "when": [
        "stage is baby, child, teen or adult",
        "care > 0 (not sick)",
        "no call is active and the call cooldown is 0"
      ],
      "then": [
        "if care < gauges.care.warnBelow (30), start a 'hungry' call",
        "otherwise, if joy < gauges.joy.warnBelow (30), start a 'bored' call",
        "set call time := 0, show the call bubble, play the pet voice once and run the call clock",
        "an active call ends quietly when its trigger clears (care >= 30 for hungry, joy >= 30 for bored), when the pet becomes sick (care <= 0) or an angel, or when a new egg starts",
        "the pet can call again when the cooldown reaches 0; growth does not reset the call or cooldown",
        "the cooldown ticks down only while the stage is baby, child, teen or adult"
      ],
      "source": "gameTick(), clearCallIfSatisfied(), startGame(), loadGame(), renderGame()"
    },
    {
      "id": "R23-CALL-ANSWER",
      "scope": "play",
      "when": [
        "a hungry or bored call is active",
        "the player taps the pet"
      ],
      "then": [
        "joy := min(gauges.joy.max, joy + attentionCall.answerJoyGain (6))",
        "end the call and set call cooldown := attentionCall.cooldownSeconds (20)",
        "save, flash 'There, there!', pop the pet and play the pet voice",
        "a tap when no call is active only plays the pet voice"
      ],
      "source": "petTap(), renderGame()"
    },
    {
      "id": "R24-CALL-SULK",
      "scope": "play",
      "when": [
        "a hungry or bored call is active",
        "the call clock reaches attentionCall.giveUpSeconds (10)"
      ],
      "then": [
        "joy := max(gauges.joy.min, joy - attentionCall.sulkJoyLoss (8))",
        "end the call and set call cooldown := attentionCall.cooldownSeconds (20)",
        "save and flash 'Hmph.'",
        "this runs in the call step after angel; a pet that is sick or angel does not sulk"
      ],
      "source": "gameTick(), renderGame()"
    }
  ]
};

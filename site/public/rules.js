// Generated from rules.json by build_sprites.py. Do not edit by hand.
window.TamaphonyRules = {
  "schema": "tamaphony-rules/1",
  "updated": "2027-01-01",
  "description": "Declarative facts and IF-THEN rules for Tamaphony. This is a knowledge base, not an inference engine: the page reads facts from the generated rules.js and applies the rules directly.",
  "facts": {
    "stages": {
      "egg": {
        "label": "Egg",
        "playSeconds": 10,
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
        "playSeconds": 30,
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
        "playSeconds": 60,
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
        "playSeconds": 90,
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
        "digest",
        "growth",
        "sick",
        "angel",
        "sleep",
        "call"
      ],
      "note": "On one game tick: decay, mess extra Joy drain, digestion, growth, sickness, angel, sleep, then attention call. Growth is checked before the angel rule. The sick clock carries over a new stage and is not reset by growth. Egg skips decay, mess, digestion, sickness, sleep and calls. Angel freezes."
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
      "careDecayPerSecond": 1,
      "joyDecayPerSecond": 1.3,
      "feed": {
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
    "stomach": {
      "capacity": 96,
      "mealSize": 32,
      "digestPerSecond": 6.4,
      "note": "Hidden fullness. Feed adds one meal (32). Digestion turns fullness into Care at 6.4 per second (one meal takes 5 seconds). Three quick meals fit (96); a Feed that would push fullness over capacity (96) is refused with 'Too full...'."
    },
    "stuffy": {
      "fullnessAtLeast": 80,
      "seconds": 12,
      "feedJoyGain": 1,
      "statusNote": "Tummy ache: Feed gives less Joy.",
      "note": "A short tummy ache from too many Feeds in a short time. When an accepted Feed leaves fullness at or above fullnessAtLeast (80) (three quick meals reach 96), the stuffy timer is set to seconds (12). While the timer is above 0, each accepted Feed gives feedJoyGain (1) base Joy instead of play.feed.joyGain (3); a favorite Feed still adds its +4. The timer counts down while the pet is hatched, awake or asleep, and pauses in egg and angel. Fullness, Care, Play, sleep and grades do not change. A stuffy face badge and the status note show while the pet is stuffy, awake and not sick."
    },
    "rhythm": {
      "beats": 3,
      "leadInSeconds": 0.6,
      "beatSeconds": 1,
      "hitWindowSeconds": 0.3,
      "goodJoyGain": 10,
      "missJoyGain": 4,
      "prompt": "Tap when the pet hops!",
      "note": "Small timing toy for Play. A Play starts a round of beats (3) hops: after leadInSeconds (0.6 s) the pet hops, then hops again every beatSeconds (1 s). Each hop opens a tap window of hitWindowSeconds (0.3 s). Tap the pet or Play in the window for a good hit: +goodJoyGain (10) Joy (cap 100). Tap between hops (early) or miss the window: +missJoyGain (4) Joy (cap 100). Three good hits give 30 Joy, two good hits and one miss give 24 (the old flat Play gain), and three misses give 12. Trait and favorite modifiers apply once when the round starts. A round is not saved and ends early if the pet sleeps, gets sick, grows, becomes an angel, starts a new egg, loads a save or switches to Sprite demo. The round shows an overlay (#gameRhythm) and adds a hop animation (.beat); it adds no new sprite."
    },
    "playLimit": {
      "cooldownSeconds": 8,
      "startOn": "round start",
      "roundSeconds": 2.9,
      "message": "Catch your breath!",
      "note": "Play limit for Issue #13. An accepted Play starts a rhythm round and sets the Play cooldown to cooldownSeconds (8) at round start (R10, R37). A full round lasts about roundSeconds (2.9 s: a 0.6 s lead-in, then 3 hops 1 s apart, with the last 0.3 s tap window closing at 2.9 s), so Play is refused for about 5 s after a full round ends. While the cooldown is above 0 and no round is active, Play is refused with message ('Catch your breath!'): no Joy, no Care cost, no sleepiness, no rhythm round and no R38 checkpoint flag; the pet pops and plays its voice, and the Play button stays enabled while the pet is awake (R31). Refusal order: a tap during an active round is a rhythm tap (R37); at Care 0 R10 shows 'Too weak...'; under the R31 refusal line R31 shows 'Too hungry...'; otherwise the Play cooldown shows 'Catch your breath!'. The cooldown counts down by dt on every Play tick while the pet is hatched, awake or asleep; it pauses in egg and angel; it carries across growth stages (R05); it resets to 0 on a new egg (R01) and when the pet becomes an angel (R12); it is saved as playCooldown and older saves, egg saves and angel saves load it as 0 (R17); it counts down during offline catch-up (R29). It changes no other number: Care cost, +8 s sleepiness, rhythm Joy, traits, favorites, grades, sleep, calls, mess and sickness stay the same (R10, R37). Sprite demo has no rhythm toy and no Play cooldown (R18)."
    },
    "sleep": {
      "sleepyAfterAwakeSeconds": 100,
      "playAddsSleepySeconds": 8,
      "sleepSeconds": 20,
      "careDecayMultiplier": 0.3,
      "joyRefillPerSecond": 1.0,
      "wakeJoyLoss": 4
    },
    "mess": {
      "feedsPerMess": 3,
      "joyDecayExtraPerSecond": 1,
      "cleanGesture": "tap the mess pile on the floor of the display",
      "callAfterAwakeSeconds": 100
    },
    "rulePilot": {
      "issue": 36,
      "rule": "R20-MESS-DRAIN",
      "definition": "simulation.js",
      "phase": "mess",
      "order": [
        "decay",
        "mess",
        "digest"
      ],
      "canonicalRate": "mess.joyDecayExtraPerSecond",
      "operations": [
        "isTrue",
        "isFalse",
        "oneOf",
        "gt",
        "subtractClamped"
      ],
      "traceRuleRef": "executable",
      "outcome": "clearer and easier to test: conditions, phase and effect are data, the evaluator uses a fixed set of small JavaScript operations, and the trace shows the failed condition or the applied canonical rate; keep remaining rules in JavaScript until a more complex rule shows the same benefit",
      "note": "Issue #36. R20-MESS-DRAIN is the only executable rule. simulation.js defines it with conditions (dirty, awake, hatched stage, Joy above minimum), phase mess after decay and before digest, and a subtractClamped Joy effect referencing facts.mess.joyDecayExtraPerSecond and facts.gauges.joy.min. The evaluator has no prose parsing, eval, new Function, external engine or new dependency. The page has no second mess drain. R20 trace entries use ruleRef executable and list the evaluated rate and floor; other trace entries stay descriptive. describeRule() cross-checks the generated R20 description against the R20 rule text. Clean/dirty, awake/asleep, egg/angel, near-zero Joy, live/offline and several step sizes give the same results as before; Care and grades do not change."
    },
    "attentionCall": {
      "answerJoyGain": 6,
      "giveUpSeconds": 10,
      "sulkJoyLoss": 8,
      "cooldownSeconds": 20,
      "reasons": [
        "hungry",
        "bored",
        "mess"
      ]
    },
    "attentionPriority": {
      "issue": 59,
      "version": 1,
      "rule": "R70-ATTENTION-PRIORITY",
      "candidates": [
        "hungry",
        "mess",
        "bored"
      ],
      "priority": [
        "hungry",
        "mess",
        "bored"
      ],
      "tieBreak": [
        "hungry",
        "mess",
        "bored"
      ],
      "cooldownRequired": [
        "hungry",
        "bored"
      ],
      "ignoresCooldown": [
        "mess"
      ],
      "persistent": [
        "mess"
      ],
      "noSulk": [
        "mess"
      ],
      "noAnswer": [
        "mess"
      ],
      "oneActionAtATime": true,
      "suppressCompeting": true,
      "derivedFrom": "derivedFacts",
      "saved": false,
      "derivedOnly": true,
      "offlineFirst": true,
      "plainJavaScript": true,
      "note": "Issue #59: one small pure resolver (R70-ATTENTION-PRIORITY), resolveAttention(), picks one attention reason that comes from derivedFacts with explicit priority hungry > mess > bored. Eligibility: the pet must be awake (hatched, not resting, not sick and not asleep); hungry needs Care under 30 (gauges.care.warnBelow), mess needs dirty and messAwakeTime at 100 (mess.callAfterAwakeSeconds), and bored needs Joy under 30 (gauges.joy.warnBelow). One winner is selected by fixed priority and deterministic tie-break hungry, mess, bored; lower eligible conclusions are suppressed. Cooldowns: hungry and bored need callCooldown 0 to start, mess ignores callCooldown, a cooling-down hungry need still outranks lower needs, and an active lower call is replaced by hungry even during cooldown; a mess call replaces bored without a sulk. A mess call persists with callTime 0, ignores giveUpSeconds and never sulks or sets cooldown; hungry and bored calls answer and sulk as before. Cleaning resets messAwakeTime and ends a mess call; sleep, sickness, daycare, egg, angel, wake and recovery recompute eligibility and suppress competing conclusions. The Play display uses the selected reason to show one understandable next action at a time: HUNGRY asks to Feed, MESSY asks to Clean the mess, BORED asks to Play, and lower notes are suppressed; one active call stays selected until it clears or a higher need replaces it, so prompts do not flicker and alerts do not repeat. The resolver is pure plain JavaScript, never mutates inputs, never saves a field and only reads existing pet fields; offline replay and UI agree, older saves and existing pets stay compatible, core play stays offline-first, no feed, Play, Care, Joy, timer, grade, sound or sprite changes (126 sprites), Sprite demo is unchanged, service worker cache is tamaphony-v62, tested by test_attention_priority.js."
    },
    "friendlyExplanations": {
      "issue": 60,
      "version": 1,
      "rule": "R71-FRIENDLY-EXPLANATIONS",
      "kinds": [
        "need",
        "refusal",
        "evolution"
      ],
      "optional": true,
      "dismissible": true,
      "dismissLabel": "Dismiss thought",
      "maxSentences": 1,
      "maxTextLength": 120,
      "showSeconds": {
        "need": 8,
        "refusal": 5,
        "evolution": 9
      },
      "staleClearing": true,
      "gradesExposed": false,
      "usesActualOutcome": true,
      "cappedEffectsReported": true,
      "network": false,
      "languageModel": false,
      "saved": false,
      "offlineFirst": true,
      "plainJavaScript": true,
      "tip": "A small optional thought bubble may explain a need, a refusal or a new trait in one short, kind sentence. Tap × to close it and keep playing; it never blocks a tap or changes a number.",
      "templates": {
        "need": {
          "hungry": {
            "icon": "apple",
            "suggestion": "Tap Feed",
            "text": "Tummy rumbles — tap Feed for a snack!"
          },
          "mess": {
            "icon": "sparkle",
            "suggestion": "Tap the mess",
            "text": "A little mess — tap it to tidy up!"
          },
          "bored": {
            "icon": "ball",
            "suggestion": "Tap Play",
            "text": "Feeling bored — tap Play for some fun!"
          }
        },
        "refusal": {
          "feed-full": {
            "icon": "bowl",
            "suggestion": "Take a little break",
            "text": "Tummy is full — let's take a little break!"
          },
          "feed-sleeping": {
            "icon": "moon",
            "suggestion": "Tap the pet",
            "text": "Sleeping softly — tap the pet to wake up!"
          },
          "feed-resting": {
            "icon": "moon",
            "suggestion": "Tap Resume",
            "text": "Resting at daycare — tap Resume when ready!"
          },
          "feed-locked-egg": {
            "icon": "egg",
            "suggestion": "Wait for the egg",
            "text": "Still hatching — wait for the egg to open!"
          },
          "feed-locked-angel": {
            "icon": "star",
            "suggestion": "Try a new egg when ready",
            "text": "Your friend is an angel — try a new egg when ready!"
          },
          "play-hungry": {
            "icon": "apple",
            "suggestion": "Tap Feed",
            "text": "Too hungry to play — tap Feed first!"
          },
          "play-cooldown": {
            "icon": "cloud",
            "suggestion": "Try Play in a moment",
            "text": "Catching my breath — try Play again in a moment!"
          },
          "play-sick": {
            "icon": "heart",
            "suggestion": "Tap Feed",
            "text": "Too weak to play — tap Feed to feel better!"
          },
          "play-sleeping": {
            "icon": "moon",
            "suggestion": "Tap the pet",
            "text": "Sleeping softly — tap the pet to wake up!"
          },
          "play-resting": {
            "icon": "moon",
            "suggestion": "Tap Resume",
            "text": "Resting at daycare — tap Resume when ready!"
          },
          "play-locked-egg": {
            "icon": "egg",
            "suggestion": "Wait for the egg",
            "text": "Still hatching — wait for the egg to open!"
          },
          "play-locked-angel": {
            "icon": "star",
            "suggestion": "Try a new egg when ready",
            "text": "Your friend is an angel — try a new egg when ready!"
          }
        },
        "evolution": {
          "firstPlayJoyBonus": {
            "icon": "star",
            "suggestion": "Tap Play",
            "text": "{stage} — Sunny Start gives extra Joy on the first Play, so tap Play!"
          },
          "careCushion": {
            "applied": {
              "icon": "star",
              "suggestion": "Tap Feed or Play",
              "text": "{stage} — Shy Start gave a cozy Care top-up, so tap Feed or Play!"
            },
            "capped": {
              "icon": "star",
              "suggestion": "Tap Play or Feed",
              "text": "{stage} — Shy Start topped up Care as far as it goes, so tap Play or Feed!"
            },
            "full": {
              "icon": "star",
              "suggestion": "Tap Play",
              "text": "{stage} — Shy Start found Care already full, so tap Play!"
            }
          },
          "playJoyDelta": {
            "icon": "star",
            "suggestion": "Tap Play",
            "text": "{stage} — Tough Start takes Play gently, so share a calm Play!"
          },
          "playCareCostDelta": {
            "icon": "star",
            "suggestion": "Tap Play",
            "text": "{stage} — Bright Spark makes Play cost less Care, so tap Play!"
          },
          "sleepSecondsDelta": {
            "icon": "star",
            "suggestion": "Tap Play",
            "text": "{stage} — Daydreamer takes cozy longer naps, so tap Play!"
          },
          "playRefuseDelta": {
            "icon": "star",
            "suggestion": "Tap Feed",
            "text": "{stage} — Stubborn Streak wants Care first, so tap Feed before Play!"
          },
          "gift": {
            "icon": "star",
            "suggestion": "Tap Play",
            "text": "{stage} — Kind Heart finds little gifts, so tap Play and enjoy!"
          },
          "callGiveUpDelta": {
            "icon": "star",
            "suggestion": "Tap the pet",
            "text": "{stage} — Quiet Step gives you extra time to answer, so tap the pet when called!"
          },
          "joyDecayDelta": {
            "icon": "star",
            "suggestion": "Tap Play",
            "text": "{stage} — Wild Streak is full of energy, so tap Play often!"
          },
          "adultMonarch": {
            "icon": "star",
            "suggestion": "Tap Play",
            "text": "{stage} — your pet became the secret Monarch, so tap Play to celebrate!"
          },
          "default": {
            "icon": "star",
            "suggestion": "Tap Feed or Play",
            "text": "{stage} — tap Feed or Play to keep going!"
          }
        }
      },
      "note": "Issue #60: optional friendly thought bubbles (R71-FRIENDLY-EXPLANATIONS) use local templates and actual decision facts to explain a need, a refused action and an evolution outcome in one short, kind sentence with a picture and an actionable suggestion. explainFriendly() in pure plain JavaScript reads deriveFacts(), resolveAttention(), the derived feedRefusal and playRefusal, and the evolve event. It matches the selected rule (R70, R31, R42, R09, R05, R34, R10, R27, R60) and reports the actual outcome, including capped effects such as the Shy Start Care cushion cap at 100 (#40), without a network, language model or extra simulation change. The thought bubble is optional, non-blocking and dismissible: a player can ignore it and still play, and stale messages clear when the need, refusal, pet, view or event changes. It shows one short kind sentence with a picture and suggestion, never exposes internal grades as judgments of the child, adds no sound, new gauge, reward, save field or sprite (126 sprites), keeps older saves and existing pets compatible, core play offline-first in plain JavaScript, replay and UI agree, Sprite demo is unchanged, service worker cache is tamaphony-v63, tested by test_friendly_explanations.js."
    },
    "reactions": {
      "happyBounce": {
        "careAtLeast": 90,
        "message": "Yum! So happy!",
        "note": "When Feed is accepted at Care 90 or more, the pet does a happy bounce and flashes 'Yum! So happy!'. If that Feed makes a mess (R19), the flash stays 'Yum! Uh oh...' and the pet still bounces."
      },
      "refusePlay": {
        "careBelow": 30,
        "message": "Too hungry...",
        "note": "Play is refused when Care is under 30 and above 0: no Joy gain, no Care cost and no sleepiness. Care 0 still shows 'Too weak...' (R10)."
      },
      "sleepyFace": {
        "showSeconds": 2,
        "note": "When Feed is refused because the stomach is too full (R09), the pet shows a sleepy face badge for 2 seconds. Tapping Feed again restarts the timer."
      }
    },
    "dreams": {
      "joyGain": 5,
      "showSeconds": 3,
      "events": [
        "dream",
        "joy",
        "hint"
      ],
      "dreamText": "Dreamed of a sunny hill and a full bowl.",
      "joyMessage": "Sweet dream! +5 Joy",
      "hintLabel": "Dream hint: ",
      "adultHint": "the secret Monarch needs three good stages",
      "note": "When a full nap ends (the sleep timer reaches 0), the pet wakes with one random small event. Math.random picks evenly from events: dream shows the dream bubble with dreamText for showSeconds; joy adds joyGain to Joy (cap 100) and flashes joyMessage instead of 'Good morning!'; hint shows the dream bubble with the next stage label and Play length (an adult gets adultHint). An early tap wake (R28) and the Care 0 wake (R27) get no dream event. During offline catch-up (R29) the event still applies (the Joy gain counts), but no bubble, flash or sound shows."
    },
    "checkpoints": {
      "events": [
        "feed",
        "play",
        "fullCare",
        "clean"
      ],
      "messages": {
        "feed": "First Feed! ★",
        "play": "First Play! ★",
        "fullCare": "Care is full! ★",
        "clean": "First Clean! ★"
      },
      "tip": "First Feed, first Play, first clean and first full Care each flash a one-time celebration.",
      "note": "One-time small celebrations for feedback only. Each pet gets four: first accepted Feed (R09), first accepted Play round (R10, R37), first time Care reaches the cap at 100 (R25 digestion or R34 Shy Start cushion) and first clean of a mess (R21). Each flag starts false on a new egg (R01), is set once at the moment the event happens and is saved as checkpoints (R17); older saves load with all flags false. When a flag fires, its message flashes in the existing flash area (#gameMsg) with the gold cheer style (.cheer) instead of that action's normal flash for that one time; the pet animation, sounds and all rule numbers stay the same. Offline catch-up (R29) never fires or flashes a checkpoint. Refused or blocked actions do not fire one. Sprite demo has none (R18)."
    },
    "gradeLine": {
      "issue": 15,
      "goodLine": 65,
      "mixedLine": 45,
      "previousMixedLine": 40,
      "poorLine": 0,
      "basis": "Time-weighted average care during the baby, child or teen stage. Joy is ignored.",
      "reason": "Feed-only play that feeds at the Care 30 hunger call (the HUNGRY line) averaged 42.3 in child and 43.3 in teen under the old line of 40 and graded mixed / mixed / mixed. At 45 it grades mixed / poor / poor, so a player who feeds only when the pet calls sees poor grades in child and teen.",
      "feedOnly": [
        {
          "feedBelow": 20,
          "averages": [
            63.5,
            34.6,
            34.4
          ],
          "grades": [
            "mixed",
            "poor",
            "poor"
          ]
        },
        {
          "feedBelow": 25,
          "averages": [
            63.5,
            37.5,
            39.6
          ],
          "grades": [
            "mixed",
            "poor",
            "poor"
          ]
        },
        {
          "feedBelow": 30,
          "averages": [
            63.5,
            42.3,
            43.3
          ],
          "grades": [
            "mixed",
            "poor",
            "poor"
          ]
        },
        {
          "feedBelow": 35,
          "averages": [
            63.5,
            47.7,
            46.9
          ],
          "grades": [
            "mixed",
            "mixed",
            "mixed"
          ]
        }
      ],
      "otherStyles": [
        {
          "style": "attentive feed under 50",
          "averages": [
            63.4,
            62.8,
            62.2
          ],
          "grades": [
            "mixed",
            "mixed",
            "mixed"
          ]
        },
        {
          "style": "attentive feed under 60",
          "averages": [
            74,
            75,
            73.3
          ],
          "grades": [
            "good",
            "good",
            "good"
          ]
        },
        {
          "style": "casual",
          "averages": [
            63.3,
            52.7,
            52.0
          ],
          "grades": [
            "mixed",
            "mixed",
            "mixed"
          ]
        },
        {
          "style": "slow",
          "averages": [
            65.1,
            63.5,
            65.6
          ],
          "grades": [
            "mixed",
            "mixed",
            "good"
          ]
        }
      ],
      "simulation": {
        "runSeconds": 230,
        "stepSeconds": 0.1,
        "seed": 2,
        "profiles": {
          "attentive": "Dawn; every second: clean, answer a call, Feed under Care 62, else Play under Joy 55 and Care above 40",
          "casual": "Moss; the same every 5 seconds: clean, answer a call, Feed under Care 40, else Play under Joy 30 and Care above 20",
          "bareMinimum": "Star; Feed only under Care 25, no clean and no call answers",
          "idle": "Star; no actions"
        },
        "tapping": "0.2 s after each hop",
        "attentive": {
          "egg": "dawn",
          "grades": [
            "good",
            "good",
            "good"
          ],
          "averageCare": [
            75.7,
            76.8,
            74.5
          ],
          "feeds": 6,
          "plays": 5,
          "goodHits": 15,
          "naps": 2,
          "napSeconds": [
            20,
            20
          ],
          "cleans": 2,
          "finalCare": 65.1,
          "finalJoy": 72.1
        },
        "casual": {
          "egg": "moss",
          "grades": [
            "mixed",
            "mixed",
            "mixed"
          ],
          "averageCare": [
            63.0,
            47.4,
            47.3
          ],
          "feeds": 6,
          "plays": 4,
          "goodHits": 12,
          "answers": 4,
          "naps": 2,
          "napSeconds": [
            20,
            23
          ],
          "cleans": 1,
          "finalCare": 36.2,
          "finalJoy": 61.0
        },
        "bareMinimum": {
          "egg": "star",
          "grades": [
            "mixed",
            "poor",
            "poor"
          ],
          "averageCare": [
            63.0,
            37.1,
            39.2
          ],
          "feeds": 5,
          "plays": 0,
          "naps": 1,
          "sulks": 5,
          "dirtySeconds": 86.1,
          "careUnder30Seconds": 34.9,
          "minCare": 24.1,
          "finalCare": 34.1,
          "finalJoy": 0
        },
        "idle": {
          "egg": "star",
          "grades": [
            "mixed",
            "poor"
          ],
          "angelAt": 98.2,
          "babyAverage": 63.0,
          "childAverage": 21.5,
          "sulks": 2
        },
        "feedOnly30": {
          "egg": "dawn",
          "feedBelow": 30,
          "grades": [
            "mixed",
            "poor",
            "poor"
          ],
          "averageCare": [
            63.0,
            42.0,
            43.0
          ],
          "feeds": 5,
          "plays": 0,
          "naps": 1,
          "sulks": 5,
          "finalCare": 34.1,
          "finalJoy": 0
        },
        "note": "Rerun on the real Play page after the mixed line moved from 40 to 45. The four styles and the Feed-only run under Care 30 keep the same averages and numbers as the Play cooldown pass; no style fed three quick meals and no page errors were seen."
      },
      "note": "Issue #15 tune. The mixed line moved from 40 to 45. Only the grade lines change: Joy, Care, decay, timers, actions, traits, favorites, stuffy tummy, rhythm, play cooldown, saves, sickness, growth paths and Sprite demo do not change. The playtest facts record the Issue #12 runs under the old line of 40; this block records the same runs re-graded with 45 and the 230-second simulation rerun."
    },
    "liveAverage": {
      "issue": 16,
      "element": "gameStageAvg",
      "label": "Avg",
      "separator": " · ",
      "hiddenText": "Shapes growth",
      "showsIn": [
        "baby",
        "child",
        "teen"
      ],
      "hideIn": [
        "egg",
        "adult",
        "angel"
      ],
      "rounding": "floor",
      "showGrade": true,
      "readOnly": true,
      "format": "Avg <n> · <grade>",
      "tip": "While a stage grows, the Care card shows its live stage average and grade: good ≥ 65, mixed ≥ 45, poor < 45.",
      "note": "Issue #16. While the pet is in a growing stage (baby, child, teen), the Care stat's small hint line (#gameStageAvg) shows the live time-weighted stage average and its grade (good, mixed or poor), for example 'Avg 63 · mixed', colored green for good, amber for mixed and red for poor; in egg, adult and angel the same line shows the usual 'Shapes growth' hint. The average is the same g.careSum / g.careTime value that R06 uses at growth, or the current care when no stage time has passed. The number is rounded down so it never shows a line it has not reached, and the grade word uses the same lines as R06 (good >= 65, mixed >= 45, poor < 45) on the exact average. The line updates on every Play tick and after growth. It is read-only feedback: it changes no grade, timer, Care or Joy number, save field, sound or sprite; it adds no sprite (the sprite count stays 126), no new element and no extra row: it reuses the existing hint line, so the Care stat keeps the same height on desktop and on phones (390 px wide and up) and the text does not wrap there. Sprite demo is unchanged (R18)."
    },
    "adultStatus": {
      "issue": 17,
      "warnBelowCare": 30,
      "warnBelowJoy": 30,
      "order": [
        "egg",
        "angel",
        "sick",
        "asleep",
        "hungry",
        "bored",
        "adult",
        "happy"
      ],
      "previousOrder": [
        "egg",
        "angel",
        "sick",
        "asleep",
        "adult",
        "hungry",
        "bored",
        "happy"
      ],
      "adultPill": "GROWN UP",
      "warnPills": {
        "hungry": "HUNGRY",
        "bored": "BORED"
      },
      "adultStatus": "<name> is all grown up. Keep feeding and playing for fun.",
      "monarchStatus": "Perfect care! This pet became the secret Monarch.",
      "hungryStatus": "<name> is very hungry. Feed it!",
      "boredStatus": "<name> is bored. Play with it!",
      "note": "Issue #17. The Care and Joy warnings now come before the adult status. The live pill and status line follow egg -> angel -> sick -> asleep -> HUNGRY (Care under 30) -> BORED (Joy under 30) -> adult (GROWN UP) -> happy. An adult at Care 2 shows HUNGRY and '<name> is very hungry. Feed it!' (plus 'Tap the pet to answer.' while its call is active); an adult at Joy 2 shows BORED and '<name> is bored. Play with it!'. An adult with Care and Joy at 30 or more still shows GROWN UP and the 'all grown up' status, and a Monarch keeps its perfect-care status. Sick and asleep still come first. This is display only: no grade, timer, Care or Joy number, save field, sound or sprite changes; the attention call (R22) still fires the same way; no new sprite (the sprite count stays 126). Sprite demo and the growing-stage warnings are unchanged (R16, R18)."
    },
    "grades": {
      "scale": [
        "good",
        "mixed",
        "poor"
      ],
      "minimumAverageCare": {
        "good": 65,
        "mixed": 45,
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
    "favorites": {
      "joyBonus": 4,
      "byLineage": {
        "dawn": {
          "action": "feed",
          "label": "the sunrise snack",
          "message": "Dawn loves the sunrise snack! +4 Joy"
        },
        "moss": {
          "action": "play",
          "label": "leaf chase",
          "message": "Moss loves leaf chase! +4 Joy"
        },
        "star": {
          "action": "play",
          "label": "star tag",
          "message": "Star loves star tag! +4 Joy"
        }
      }
    },
    "traits": {
      "baby": {
        "good": {
          "name": "Sunny Start",
          "lesson": "Learned to trust and try new things.",
          "effect": {
            "type": "firstPlayJoyBonus",
            "amount": 2,
            "text": "First Play each stage: +2 Joy."
          }
        },
        "mixed": {
          "name": "Shy Start",
          "lesson": "Learned to watch first, then join in.",
          "effect": {
            "type": "careCushion",
            "amount": 2,
            "text": "Gives +2 Care until the first Play."
          }
        },
        "poor": {
          "name": "Tough Start",
          "lesson": "Learned to guard its food and space.",
          "effect": {
            "type": "playJoyDelta",
            "amount": -2,
            "text": "Play gives 2 less Joy."
          }
        }
      },
      "child": {
        "good": {
          "name": "Bright Spark",
          "lesson": "Learned to solve new puzzles fast.",
          "effect": {
            "type": "playCareCostDelta",
            "amount": -1,
            "text": "Play costs 1 less Care."
          }
        },
        "mixed": {
          "name": "Daydreamer",
          "lesson": "Learned to take its time.",
          "effect": {
            "type": "sleepSecondsDelta",
            "amount": 3,
            "text": "Each nap lasts 3 seconds longer (23 s instead of 20 s)."
          }
        },
        "poor": {
          "name": "Stubborn Streak",
          "lesson": "Learned to dig in and refuse to move.",
          "effect": {
            "type": "playRefuseDelta",
            "amount": 3,
            "text": "Play is refused under Care 33 (instead of 30)."
          }
        }
      },
      "teen": {
        "good": {
          "name": "Kind Heart",
          "lesson": "Learned to share and cheer for others.",
          "effect": {
            "type": "gift",
            "intervalSeconds": 30,
            "joyGain": 3,
            "message": "A small gift! +3 Joy",
            "text": "Finds a small gift of +3 Joy every 30 seconds."
          }
        },
        "mixed": {
          "name": "Quiet Step",
          "lesson": "Learned to keep its thoughts to itself.",
          "effect": {
            "type": "callGiveUpDelta",
            "amount": 2,
            "text": "Calls wait 2 extra seconds before the pet sulks (12 s instead of 10 s)."
          }
        },
        "poor": {
          "name": "Wild Streak",
          "lesson": "Learned to chase trouble and break rules.",
          "effect": {
            "type": "joyDecayDelta",
            "amount": 0.2,
            "text": "Joy drains 0.2 per second faster while awake."
          }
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
      "savedAtField": "savedAt",
      "offlineProgress": true
    },
    "offline": {
      "maxSeconds": 28800,
      "stepSeconds": 0.1,
      "careDecayMultiplier": 0.1,
      "pauseSickClock": false,
      "pauseGrowth": true,
      "pausedTimers": [
        "egg",
        "baby",
        "child",
        "teen"
      ],
      "note": "When Play loads a save, the time since savedAt (epoch milliseconds, capped at maxSeconds = 8 hours) runs forward under the normal Play rules in stepSeconds (0.1 s) steps. Growth pauses offline (offline.pauseGrowth is true, R47): the egg timer and the baby, child and teen stage timers do not count down, so the pet does not hatch or change stage while the page is closed. The pet still ages in age, decays, digests, sleeps, makes a mess, gets sick and calls; the stuffy timer, Play cooldown, gift timer and stage Care average sampling also run. An egg left closed stays an egg and does not lose Care or become an angel. During catch-up Care decays at offline.careDecayMultiplier (0.1) times the normal rate: 0.1 per second awake and 0.03 per second asleep. The sick clock runs offline (offline.pauseSickClock is false), so a hatched pet can become an angel while the page is closed: after 8 consecutive seconds at Care 0. An offline angel adds its R39 memory, with no flash or sound, and catch-up stops at the angel. With no pause, a full-Care pet left awake lasts about 16 min 48 s before it becomes an angel, and a Care 78 pet lasts about 13 min 8 s (naps add time, because Care decays 10 times slower asleep too); a short break that ends before Care hits 0 is safe. A save with no savedAt gets no offline progress."
    },
    "offlineGrowth": {
      "issue": 18,
      "decision": "pause the egg and stage timers offline; keep Care and Joy decay, digestion, sleep, mess, calls, the stuffy timer, the Play cooldown, the gift timer, the stage Care average sampling and the sick clock offline",
      "pauseGrowth": true,
      "pausedTimers": [
        "egg",
        "baby",
        "child",
        "teen"
      ],
      "keptOffline": [
        "Care decay",
        "Joy decay",
        "digestion",
        "sleep",
        "mess",
        "calls",
        "stuffy timer",
        "Play cooldown",
        "gift timer",
        "stage Care average sampling",
        "sick clock",
        "age"
      ],
      "checks": {
        "shortBreak": {
          "seconds": 120,
          "stage": "baby",
          "timer": 16,
          "care": 63.4,
          "joy": 19.9,
          "asleep": true,
          "ageSeconds": 134,
          "liveAverage": "Avg 68 · good"
        },
        "midBreak": {
          "seconds": 300,
          "stage": "baby",
          "timer": 16,
          "care": 46.8,
          "joy": 0,
          "ageSeconds": 314,
          "liveAverage": "Avg 60 · mixed"
        },
        "tenMin": {
          "seconds": 600,
          "stage": "baby",
          "timer": 16,
          "care": 19.6,
          "joy": 0,
          "ageSeconds": 614,
          "status": "hungry"
        },
        "fifteenMinBaby": {
          "seconds": 900,
          "result": "angel",
          "stage": "angel",
          "ageSeconds": 818,
          "offlineSeconds": 804,
          "memoryLifespanSeconds": 818
        },
        "fifteenMinAdult": {
          "seconds": 900,
          "stage": "adult",
          "care": 18.4,
          "joy": 0,
          "ageSeconds": 1030
        },
        "twentyMinAdult": {
          "seconds": 1200,
          "result": "angel",
          "ageSeconds": 1222,
          "offlineSeconds": 1092,
          "memoryLifespanSeconds": 1222
        },
        "eggTenMin": {
          "seconds": 600,
          "stage": "egg",
          "timer": 5,
          "care": 65,
          "joy": 65,
          "ageSeconds": 603
        },
        "online": "online, a baby at timer 1 s grows to child and an egg at timer 1 s hatches to a baby"
      },
      "note": "Issue #18. A break no longer skips growth stages. During offline catch-up the egg timer and the baby, child and teen stage timers pause (offline.pauseGrowth is true), while Care and Joy decay, digestion, sleep, mess, calls, the stuffy timer, the Play cooldown, the gift timer, the stage Care average sampling and the sick clock still run. A 2-minute break from a 14-second baby save (Care 74, Joy 64) now comes back at baby with 0:16 left, Care 63.4 and Joy 19.9 (the live average is 'Avg 68 · good'); a 5-minute break also stays at baby (Care 46.8, Joy 0, 'Avg 60 · mixed'). Long breaks still cost Care: a 10-minute break leaves that baby at Care 19.6 with the hungry warning; a 15-minute break makes it an angel at age 818 s (804 s offline; memory lifespan 818 s); an egg left closed for 10 minutes stays an egg with timer 5 s, Care 65, Joy 65 and age 603 s. An adult at Care 100 left closed for 15 minutes stays adult (Care 18.4, age 1030 s) and becomes an angel at age 1222 s (1092 s offline, about 18 min 12 s with naps). The Care 100 and Care 78 'left awake' angel times (about 16 min 48 s and about 13 min 8 s) do not change. Growth resumes unchanged on return: online, a baby at timer 1 s grows to child and an egg at timer 1 s hatches to a baby. No save field, sound or sprite changes, and no sprite is added (the sprite count stays 126); Sprite demo is unchanged. The Play tip now says the pet stays in its stage and its growth timers pause (up to 8 hours), but it still loses Care at 0.1 per second (10 times slower) and can become an angel while you are away."
    },
    "roomProps": {
      "issue": 19,
      "unlock": [
        {
          "stage": "baby",
          "prop": "rattle",
          "label": "Rattle"
        },
        {
          "stage": "child",
          "prop": "plant",
          "label": "Potted plant"
        },
        {
          "stage": "teen",
          "prop": "window",
          "label": "Window"
        }
      ],
      "props": [
        "rattle",
        "plant",
        "window"
      ],
      "levelByStage": {
        "egg": 0,
        "baby": 1,
        "child": 2,
        "teen": 3,
        "adult": 3,
        "angel": 0
      },
      "positions": {
        "rattle": "bottom-left",
        "plant": "bottom-right",
        "window": "top-right"
      },
      "visualOnly": false,
      "tip": "Props grow with the pet: a rattle as a baby, a potted plant as a child and a window as a teen; an adult keeps all three.",
      "note": "Issue #19. Room props grow with the pet. The pixel display has a props layer (#gameProps) behind the pet with three inline pixel-art props: rattle, potted plant and window. Each stage unlocks one more: baby rattle; child rattle and plant; teen rattle, plant and window; adult keeps all three. An egg and an angel show no props. renderGame() sets data-props on #gameLcd from levelByStage, and CSS shows the unlocked props. Props sit at the bottom-left (rattle), bottom-right (plant) and top-right (window) of the display, clear of the pet, care meter and corner badges. The rattle and window are visual only and pointer-events none with no sound; the potted plant becomes a gentle tap toy under R62-ROOM-TOY (Issue #49). They stay visible during sleep and the sick blink. No Care, Joy, timer, grade, save field, sound or sprite changes, and no sprite is added (the sprite count stays 126); Sprite demo is unchanged."
    },
    "roomToy": {
      "issue": 49,
      "prop": "plant",
      "label": "Potted plant",
      "stages": [
        "child",
        "teen",
        "adult"
      ],
      "tapLabel": "Tap the potted plant",
      "invite": "sparkle",
      "reaction": "rustle",
      "quietReaction": "sway",
      "message": "The plant rustles!",
      "reactionMs": 650,
      "hitAreaPx": 44,
      "newToolbar": false,
      "gaugeChanges": false,
      "saveField": null,
      "offlineFirst": true,
      "respectsReducedMotion": true,
      "tip": "When the pet is a child or older, tap the potted plant in the room: it rustles and sways for a moment. The little sparkle is your hint. A tap is harmless: Care, Joy and the pet stay the same.",
      "note": "Issue #49: roomToy turns one existing room prop into a discoverable contextual toy without crowding Play. The potted plant (child, teen and adult on all three lines) is a real button with a generous transparent hit area (at least 44 px), a gentle sparkle invitation and a brief wiggle reaction; there is no new toolbar or permanent action button, and a stray tap is harmless. An awake healthy pet flashes The plant rustles!; while the pet sleeps or is sick the plant gives only a quiet sway with no sound or flash and the pet stays asleep; in daycare, or before the plant unlocks (egg, baby, angel), a tap does nothing. The page reports each tap to simulation.js roomToy(), which checks the stage and daycare, never changes Care, Joy, timers or any gauge, and can record an opt-in trace entry; no save field changes. The plant never takes taps from the pet or mess, and a tap never feeds, plays, cleans or wakes the pet. The rattle and window stay visual only and pointer-events none. No Care, Joy, timer, grade, sound or sprite changes (126 sprites), existing pets stay compatible, core play stays offline-first and Sprite demo is unchanged. Cache tamaphony-v54; tested by test_room_toy.js."
    },
    "gentlePlay": {
      "issue": 50,
      "id": "ball",
      "label": "Ball",
      "startLabel": "Ball",
      "stopLabel": "Stop",
      "prompt": "Pat the pet!",
      "stages": [
        "baby",
        "child",
        "teen",
        "adult"
      ],
      "joyPerPat": 2,
      "maxJoyPerSession": 6,
      "patJoyCooldownSeconds": 2.5,
      "careCost": 0,
      "sleepiness": 0,
      "playCooldownSeconds": 0,
      "timingWindow": null,
      "ballRollSeconds": 2.4,
      "patMessage": "Pat pat!",
      "capMessage": "Nice rolling!",
      "startMessage": "Ball time!",
      "stopMessage": "All done!",
      "tip": "Ball is the calm Play choice: no timer, no hurry. Tap Ball, pat the pet while the ball rolls, and tap Stop any time to go back. Stopping takes no Joy away.",
      "note": "Issue #50: gentlePlay adds a low-pressure alternative to the rhythm toy without removing or changing Play. The Play actions add a Ball button for baby, child, teen and adult pets on all three lines. Tapping Ball starts a calm ball session: the floor ball rolls back and forth, a simple prompt appears, and the normal actions give way to one large Stop button. Tapping the pet gives a gentle pat with a pop and a kind flash, with no timer, no timing window, no score and no need for sound or reading; a pat gives +joyPerPat (2) Joy with a patJoyCooldownSeconds (2.5 s) rest between Joy pats, up to maxJoyPerSession (6) Joy per session. Taps during the rest or after the cap still give the gentle pat reaction and never take anything away. Ball costs no Care, adds no sleepiness and starts no rhythm Play cooldown; it does not set the first Play checkpoint or trigger favorite or trait bonuses. Stop ends the session at once and keeps every Joy earned; leaving Play, daycare, sleep, sickness (Care 0), growth, the angel, a new egg, loading a save or Sprite demo end the session safely. The pat Joy rest keeps counting down while the page is open and is not saved. Each action is reported to simulation.js gentlePlay(), which checks the stage and state, never changes Care or any other gauge, returns the exact Joy gain and can record an opt-in trace entry. No new save field (existing pets stay compatible), no new sound or sprite (126 sprites), core play stays offline-first, reduced motion turns the ball roll off, and Sprite demo is unchanged. Cache tamaphony-v55; tested by test_gentle_play.js."
    },
    "petMovement": {
      "issue": 20,
      "idleSpots": [
        {
          "name": "center",
          "x": 0,
          "y": 0
        },
        {
          "name": "left",
          "x": -18,
          "y": 0
        },
        {
          "name": "right",
          "x": 18,
          "y": 0
        },
        {
          "name": "up-left",
          "x": -11,
          "y": -8
        },
        {
          "name": "up-right",
          "x": 11,
          "y": -8
        }
      ],
      "idleIntervalSeconds": 6,
      "happyWander": {
        "route": [
          "left",
          "up-right",
          "right",
          "center"
        ],
        "stepSeconds": 0.4
      },
      "smallScreenRange": {
        "x": 0.45,
        "y": 0.3
      },
      "unit": "percent of the pet's own size",
      "stopsWhen": [
        "egg",
        "angel",
        "asleep",
        "sick"
      ],
      "pausesDuringRhythm": true,
      "respectsReducedMotion": true,
      "visualOnly": true,
      "tip": "When the pet is awake and healthy, it hops between a few spots near the middle and takes a short wander when happy. Movement stops during sleep and the sick blink, pauses during a rhythm round, and turns off with reduced motion.",
      "note": "Issue #20. Pet movement is visual only. In Play, the pet wrapper (#gamePetWrap) moves with --pet-x and --pet-y in percent of its own size. Awake and healthy, it hops to a different idle spot every idleIntervalSeconds (6 s): center, left, right, up-left or up-right; happyBounce() starts a short wander (happyWander route: left, up-right, right, center, 0.4 s per spot). On a small screen (media max-width 899px) the offsets shrink by smallScreenRange (x 0.45, y 0.3), so the pet stays near the center. Egg, angel, sleep and the sick blink (Care 0) return the pet to center and stop movement; an active rhythm round also pauses movement. Movement stays clear of the care meter, the rhythm prompt, props and corner badges, and the pet wrapper moves with the pet, so taps and keys still work. prefers-reduced-motion: reduce turns movement off in CSS and JS. Movement is not saved and adds no save field; no Care, Joy, timer, grade, sound or sprite changes, and no sprite is added (the sprite count stays 126); Sprite demo is unchanged."
    },
    "messRoom": {
      "issue": 21,
      "position": "floor bottom-left",
      "placement": {
        "left": "19%",
        "bottom": "10%"
      },
      "size": {
        "minPx": 26,
        "scale": "6.2%",
        "maxPx": 48
      },
      "hitArea": {
        "smallScreenMinPx": 44
      },
      "art": "inline 16x16 pixel-art SVG pile, ink outline and multiply blend",
      "visibleWhen": "dirty and stage is baby, child, teen or adult",
      "sameMessRules": {
        "feedsPerMess": 3,
        "messDrain": true,
        "calls": "R22-R24 unchanged",
        "clean": "R21 unchanged"
      },
      "respectsReducedMotion": true,
      "visualOnly": true,
      "tip": "The mess now sits on the floor of the room: tap the pile to clean it.",
      "note": "Issue #21. The mess is drawn as a pixel pile on the floor of the pixel display inside #gameLcd (#gameMess) at the bottom-left (left 19%, bottom 10%; pile size clamp(26px, 6.2%, 48px)). The corner badge card (cream background, ink border, shadow) is gone; the pile is inline pixel art with an ink outline and multiply blend, so it stays visible on every LCD color and during the sick blink. The pile is the #gameMess button itself: it keeps the same aria-label and tap-to-clean handler, and a transparent expanded hit area (::before, at least 44 px on small screens) keeps a full button-sized tap target around the pile. The mess shows while the pet is dirty in baby, child, teen or adult, the same as before, and the pile sits behind the pet so the pet stays easy to see. The pile wiggle turns off with prefers-reduced-motion: reduce. Tap-to-clean and the mess rules do not change: every 3 Feeds while clean adds the mess (R19), an awake dirty pet loses 1 extra Joy per second (R20), the player taps the pile to clean it (R21), and the attention call rules stay on R22-R24. There is no Care, Joy, timer, grade, save field, sound or sprite change, and no sprite is added (the sprite count stays 126); Sprite demo is unchanged. The Play tip adds: 'The mess now sits on the floor of the room: tap the pile to clean it.'"
    },
    "lineHome": {
      "issue": 22,
      "element": "gameHome",
      "attribute": "data-lineage",
      "byLineage": {
        "dawn": {
          "label": "Sunrise hill",
          "art": "a pale sun over a low hill on the floor"
        },
        "moss": {
          "label": "Meadow with a plant",
          "art": "green grass and a small flower"
        },
        "star": {
          "label": "Night sky with a moon and stars",
          "art": "a crescent moon, stars and a low night hill"
        }
      },
      "viewBox": "0 0 44 40",
      "placement": "edges and floor of the display; center left clear for the pet",
      "blend": "multiply",
      "layerOrder": [
        "home",
        "props",
        "mess",
        "pet"
      ],
      "stageRange": "every stage from egg to adult on the pet's line; an angel keeps its line room",
      "static": true,
      "visualOnly": true,
      "tip": "Each pet line has its own room: Dawn a sunrise hill, Moss a meadow with a plant, and Star a night sky with a moon and stars.",
      "note": "Issue #22. Each pet line has its own simple pixel-art room in the pixel display, inside #gameHome behind the props, mess and pet. renderGame() sets data-lineage on #gameLcd from g.lineage, and CSS shows the matching inline SVG: Dawn a sunrise hill (a pale sun over a low hill along the floor), Moss a meadow with a plant (green grass and a small flower), Star a night sky with a moon and stars (a crescent moon, stars and a low night hill). The art is a 44x40 pixel grid that fills the display, drawn at the edges and floor with multiply blend, so the center stays clear and the pet stays in front and easy to see on every LCD color and during the sick blink. The room shows for every stage from egg to adult on each line; an angel keeps its line room. The art is static and visual only: no Care, Joy, timer, grade, growth rule, save field, sound or sprite change, and no sprite is added (the sprite count stays 126); the Play tip adds the room sentence; Sprite demo is unchanged (R18)."
    },
    "floor": {
      "issue": 23,
      "element": "gameFloor",
      "position": "strip along the bottom of the pixel display",
      "strip": {
        "viewBox": "0 0 44 5",
        "cellsWide": 44,
        "cellsHigh": 5,
        "rows": "bottom 5 rows of the 44x40 room grid (rows 35 to 39)",
        "colors": {
          "sand": "#f3e1b4",
          "rim": "#e6cc94",
          "pebble": "#d9bd85",
          "glint": "#fbf0d0"
        },
        "base": "#e6cc94"
      },
      "items": [
        {
          "key": "bowl",
          "label": "Food bowl",
          "showsDuring": "Feed",
          "when": "accepted Feed for bowlSeconds, then hides",
          "position": "floor bottom-right",
          "placement": {
            "rightCellsFromCenter": 12,
            "bottomCells": 3,
            "sizeCells": 4,
            "phone": {
              "rightCellsFromCenter": 10,
              "sizeCells": 3
            }
          }
        },
        {
          "key": "pillow",
          "label": "Pillow",
          "showsDuring": "nap time",
          "when": "asleep (not egg, angel or sick)",
          "position": "floor bottom-center",
          "placement": {
            "leftCellsFromCenter": 3,
            "bottomCells": 3,
            "sizeCells": 5,
            "phone": {
              "leftCellsFromCenter": 2,
              "sizeCells": 3
            }
          }
        },
        {
          "key": "ball",
          "label": "Ball",
          "showsDuring": "Play",
          "when": "an active rhythm round",
          "position": "floor bottom-left-center",
          "placement": {
            "leftCellsFromCenter": 7,
            "bottomCells": 3,
            "sizeCells": 3,
            "phone": {
              "leftCellsFromCenter": 5,
              "sizeCells": 2
            }
          }
        }
      ],
      "bowlSeconds": 2.5,
      "attributes": {
        "bowl": "data-bowl",
        "pillow": "data-pillow",
        "ball": "data-ball"
      },
      "art": "inline 16x16 pixel-art SVGs with ink outlines and multiply blend, crisp edges on phones",
      "blend": "multiply",
      "layerOrder": [
        "home",
        "floor",
        "props",
        "mess",
        "pet"
      ],
      "respectsReducedMotion": true,
      "visualOnly": true,
      "tip": "The room has a floor along the bottom: a food bowl shows during Feed, a pillow at nap time and a ball during Play.",
      "note": "Issue #23. The extra room now has a pixel floor: a pale sand strip along the bottom of the pixel display inside #gameFloor, on the bottom 5 rows of the 44x40 room grid (viewBox 0 0 44 5, height 12.5%), behind the props, mess and pet and above the line room. It is inline pixel art with crisp edges and multiply blend, so it stays crisp on phones. Three small inline 16x16 pixel-art items sit on the floor inside #gameFloor: a food bowl (bottom-right) shows for bowlSeconds (2.5 s) after an accepted Feed, a pillow (bottom-center) shows while the pet is asleep at nap time, and a ball (bottom-left-center) shows during a Play rhythm round. renderGame() sets data-bowl, data-pillow and data-ball on #gameLcd; feed() sets bowlTimer to FLOOR.bowlSeconds and stepGame() counts it down online only (not saved). The floor strip, bowl and ball stay visible on every LCD color and during the sick blink; the pillow hides during the sick blink; the ball hop turns off with prefers-reduced-motion: reduce. The floor and items are visual only: no Care, Joy, timer, grade, growth rule, save field, sound or sprite change, and no sprite is added (the sprite count stays 126); the Play tip adds the floor sentence; Sprite demo is unchanged (R18). The floor strip and items are sized in pet-pixel cells on the screen grid (R53)."
    },
    "grid": {
      "issue": 24,
      "element": "gameLcd",
      "unit": "pet pixel",
      "formula": "pet width / 16",
      "petCells": 16,
      "petCapPx": 192,
      "desktopPx": 12,
      "phonePx": 11.61,
      "line": "1 px rgba(43, 47, 58, .07)",
      "alignedTo": "the pet's resting top-left pixel edge",
      "vars": [
        "--px",
        "--grid-x",
        "--grid-y",
        "--floor-bottom"
      ],
      "layoutFunction": "layoutGrid()",
      "floor": {
        "cellsWide": 44,
        "cellsHigh": 5,
        "base": "#e6cc94"
      },
      "floorItems": {
        "bottomCells": 3,
        "desktopCells": {
          "bowl": 4,
          "pillow": 5,
          "ball": 3
        },
        "phoneCells": {
          "bowl": 3,
          "pillow": 3,
          "ball": 2
        }
      },
      "props": {
        "desktopCells": 4,
        "phoneCells": 3,
        "rattleLeftCellsFromCenter": {
          "desktop": 22,
          "phone": 14
        },
        "plantRightCellsFromCenter": {
          "desktop": 22,
          "phone": 13
        },
        "windowRightCellsFromCenter": {
          "desktop": 22,
          "phone": 13
        },
        "bottomCells": 2,
        "windowTopCellsAbovePetTop": {
          "desktop": 5,
          "phone": 0
        }
      },
      "ui": {
        "gridLines": "even at every display size and at the pet's 192 px cap",
        "rhythmDots": "sit cleanly on the grid",
        "careMeter": "sits cleanly on the grid",
        "cornerButtons": "sit cleanly on the grid"
      },
      "visualOnly": true,
      "tip": "The screen grid now matches the pet's pixels: each grid cell is one pet pixel, and the floor and props sit on the same grid.",
      "note": "Issue #24. The Play screen grid is sized to the pet's pixels: one grid cell is pet width / 16 (12 px at the 192 px pet cap on desktop, 11.61 px on a 390 x 844 phone), with faint 1 px lines (rgba(43, 47, 58, .07)) aligned to the pet's resting top-left pixel edge, so the pet, floor and props sit on one pixel lattice. layoutGrid() sets --px, --grid-x, --grid-y and --floor-bottom on #gameLcd on load, on resize, when the Play view opens and when the display changes size; #gameLcd::after draws the grid. The floor strip (44 x 5 cells, with a rim base to the bottom edge), the floor items (bowl 4, pillow 5 and ball 3 cells; 3, 3 and 2 on phones) and the props (4 cells; 3 on phones) are sized in whole pet-pixel cells and placed on grid lines, and the props stand on the floor. The grid stays faint, the pet stays crisp on desktop and phone sizes, and the rhythm dots, care meter and corner badges sit cleanly on the grid. visual only: no Care, Joy, timer, grade, growth, save field, sound or sprite change, and no sprite is added (the sprite count stays 126); the Play tip adds the grid sentence; Sprite demo is unchanged (R18)."
    },
    "sleepDim": {
      "issue": 25,
      "element": "gameLcd",
      "attribute": "data-asleep",
      "showsWhen": "the pet is asleep in baby, child, teen or adult and not sick (the same asleep check as the pillow and the Zzz mark)",
      "veil": ".game-lcd::before",
      "veilZIndex": 3,
      "veilBackground": "radial-gradient(circle at 50% 46%, rgba(22, 32, 66, .08) 0, rgba(22, 32, 66, .22) 100%)",
      "veilBlend": "multiply",
      "layers": {
        "grid": 0.5,
        "room": 0.55,
        "floor": 0.55,
        "props": 0.55
      },
      "meterZIndex": 4,
      "zzzZIndex": 4,
      "transition": "opacity .7s ease",
      "respectsReducedMotion": true,
      "ui": {
        "zzz": "stays visible above the night veil",
        "sickBlink": "stays clear: a sick pet is not asleep, so the dim hides and the red border blink is unchanged",
        "lcdColors": "soft on every LCD color",
        "reducedMotion": "instant dim with no transition; the Zzz float and sleep breathe turn off"
      },
      "visualOnly": true,
      "tip": "When the pet sleeps, the screen dims like a night light: the grid and room go soft, the Zzz mark stays visible, and the screen comes back when the pet wakes.",
      "note": "Issue #25. While the pet sleeps, #gameLcd carries data-asleep=\"1\" from renderGame() (visual only, not saved). A night veil on .game-lcd::before (z-index 3, multiply blend, radial gradient rgba(22, 32, 66, .08) to rgba(22, 32, 66, .22)) fades in over the pet and room, the grid (#gameLcd::after) drops to opacity .5 and the line room, floor strip and props drop to .55. The Zzz mark and care meter stay above the veil (z-index 4), so the Zzz mark stays visible. The screen comes back to normal when the pet wakes. An egg and an angel are not asleep and do not dim. A sick pet is not asleep, so the dim hides during the sick blink and the red border blink stays clear. The look is soft on every LCD color (sage, cloud, amber, peach). The .7 s opacity transition turns off with prefers-reduced-motion: reduce, and the Zzz float and sleep breathe turn off there too. Visual only: no sleep timer, Care, Joy, grade, growth, save field, sound or sprite change, and no sprite is added (the sprite count stays 126); the Play tip adds the sleep dim sentence; Sprite demo is unchanged (R18)."
    },
    "memories": {
      "storageKey": "tamaphony-angels-v1",
      "version": 1,
      "maxEntries": 5,
      "headStartJoy": 5,
      "memoryTitle": "In memory of",
      "tip": "Each pet that becomes an angel goes into a short memory list, and the next new egg starts with +5 Joy and an \"In memory of...\" flash.",
      "note": "When a pet becomes an angel (R12), Play adds one memory to a short local list saved under tamaphony-angels-v1: its name (the short name of its last form sprite), its lineage, the traits it learned (R07, in order) and its lifespan in seconds (from egg start to angel). The list keeps the newest memories.maxEntries (5) entries and drops the oldest. When the next new egg starts (R01, Start fresh or an egg button), the newest memory that has not given a head start yet is used once: Joy starts at gauges.joy.playStart + memories.headStartJoy (75, capped at 100), the memory is marked as given in the list, and the flash area shows 'In memory of <name>! +5 Joy' instead of 'An egg!'. Each memory gives a head start to one egg only; other memories stay in the list. While the egg is on screen, the memory card (#gameMemory) shows the name, lifespan and traits of the honored pet. The list is checked on load: bad JSON, a wrong version, a bad list and bad entries are ignored or dropped; a missing list loads as empty. The pet save adds the pet's age (for lifespan) and the honored memory while it is an egg (R17). An offline angel adds its memory the same way, with no flash or sound (R29). Sprite demo has none (R18)."
    },
    "pathCheck": {
      "lineages": 3,
      "routesByStage": {
        "child": 3,
        "teen": 9,
        "adult": 27
      },
      "adultRoutesTotal": 81,
      "secretMonarch": 1,
      "stagesChecked": [
        "baby",
        "child",
        "teen",
        "adult"
      ],
      "mainPaths": [
        {
          "label": "all good",
          "path": [
            "good",
            "good",
            "good"
          ],
          "adult": "Monarch"
        },
        {
          "label": "all mixed",
          "path": [
            "mixed",
            "mixed",
            "mixed"
          ]
        },
        {
          "label": "all poor",
          "path": [
            "poor",
            "poor",
            "poor"
          ]
        },
        {
          "label": "mixed route",
          "path": [
            "good",
            "mixed",
            "poor"
          ]
        }
      ],
      "checks": [
        "sprite",
        "trait name",
        "lesson",
        "voice"
      ],
      "note": "A full growth run takes one of 27 grade routes per egg line: 3 lineages x 3 baby grades x 3 child grades x 3 teen grades = 81 adult routes, plus the secret Monarch when all three grades are good. Each stage must show the right sprite file, trait name, lesson text and seeded voice. The small path check in audit_rules.py checks every route, the sprite files, the trait data and the sfx.js voices; the real Play page is also checked on the 4 main paths (all good, all mixed, all poor and the mixed route good / mixed / poor). The check is read-only and changes no rule number; Sprite demo keeps the same forms and voices."
    },
    "playtest": {
      "issue": 12,
      "runSeconds": 190,
      "checkSeconds": 230,
      "readOnly": true,
      "checks": [
        "care and joy feel",
        "nap length and how often the pet sleeps",
        "mess and attention calls",
        "feed-only grades in child and teen",
        "offline returns after a short break and a long break"
      ],
      "styles": {
        "attentive": {
          "egg": "dawn",
          "feedBelow": 50,
          "playBelow": 55,
          "playCareAtLeast": 45,
          "reactionMs": 180,
          "cleanDelaySeconds": 1.2,
          "answerDelaySeconds": 1,
          "grades": [
            "mixed",
            "mixed",
            "mixed"
          ],
          "averages": [
            63.4,
            62.8,
            62.2
          ],
          "feeds": 5,
          "plays": 5,
          "naps": 2,
          "napSeconds": 20,
          "cleans": 1,
          "calls": 0,
          "sulks": 0,
          "careMin": 49,
          "finalCare": 57,
          "finalJoy": 66
        },
        "attentiveEarlyFeed": {
          "egg": "dawn",
          "feedBelow": 60,
          "playBelow": 55,
          "playCareAtLeast": 45,
          "reactionMs": 180,
          "cleanDelaySeconds": 1.2,
          "answerDelaySeconds": 1,
          "grades": [
            "good",
            "good",
            "good"
          ],
          "averages": [
            74,
            75,
            73.3
          ],
          "feeds": 6,
          "plays": 5,
          "naps": 2,
          "napSeconds": 20,
          "cleans": 1,
          "calls": 0,
          "sulks": 0,
          "careMin": 59,
          "finalCare": 60,
          "finalJoy": 74
        },
        "casual": {
          "egg": "dawn",
          "feedBelow": 40,
          "playBelow": 35,
          "playCareAtLeast": 35,
          "reactionMs": 260,
          "cleanDelaySeconds": 3.5,
          "answerDelaySeconds": 2.4,
          "grades": [
            "mixed",
            "mixed",
            "mixed"
          ],
          "averages": [
            63.3,
            52.7,
            52
          ],
          "feeds": 5,
          "plays": 6,
          "naps": 2,
          "napSeconds": 20,
          "cleans": 1,
          "calls": 0,
          "sulks": 0,
          "careMin": 39,
          "finalCare": 59,
          "finalJoy": 50
        },
        "slow": {
          "egg": "dawn",
          "feedBelow": 50,
          "playBelow": 55,
          "playCareAtLeast": 45,
          "reactionMs": 340,
          "cleanDelaySeconds": 1.2,
          "answerDelaySeconds": 1,
          "grades": [
            "mixed",
            "mixed",
            "good"
          ],
          "averages": [
            65.1,
            63.5,
            65.6
          ],
          "feeds": 5,
          "plays": 9,
          "naps": 2,
          "napSeconds": 20,
          "cleans": 1,
          "calls": 0,
          "sulks": 0,
          "careMin": 49,
          "finalCare": 62,
          "finalJoy": 70
        },
        "feedOnly20": {
          "egg": "dawn",
          "feedBelow": 20,
          "grades": [
            "mixed",
            "poor",
            "poor"
          ],
          "averages": [
            63.5,
            34.6,
            34.4
          ],
          "feeds": 4,
          "plays": 0,
          "naps": 1,
          "calls": 0,
          "sulks": 4,
          "dirtySeconds": 41,
          "finalCare": 42,
          "finalJoy": 0
        },
        "feedOnly25": {
          "egg": "dawn",
          "feedBelow": 25,
          "grades": [
            "mixed",
            "poor",
            "poor"
          ],
          "averages": [
            63.5,
            37.5,
            39.6
          ],
          "feeds": 4,
          "plays": 0,
          "naps": 1,
          "calls": 0,
          "sulks": 4,
          "dirtySeconds": 46,
          "finalCare": 42,
          "finalJoy": 0
        },
        "feedOnly30": {
          "egg": "dawn",
          "feedBelow": 30,
          "grades": [
            "mixed",
            "mixed",
            "mixed"
          ],
          "averages": [
            63.5,
            42.3,
            43.3
          ],
          "feeds": 4,
          "plays": 0,
          "naps": 1,
          "calls": 0,
          "sulks": 4,
          "dirtySeconds": 48.9,
          "finalCare": 45,
          "finalJoy": 0
        },
        "feedOnly35": {
          "egg": "dawn",
          "feedBelow": 35,
          "grades": [
            "mixed",
            "mixed",
            "mixed"
          ],
          "averages": [
            63.5,
            47.7,
            46.9
          ],
          "feeds": 4,
          "plays": 0,
          "naps": 1,
          "calls": 0,
          "sulks": 4,
          "dirtySeconds": 53.9,
          "finalCare": 45,
          "finalJoy": 0
        }
      },
      "rhythmReaction": {
        "hitAtOrBelowMs": 300,
        "missAtOrAboveMs": 340,
        "goodHits": 3,
        "missJoyPerRound": 12
      },
      "offline": {
        "shortBreak": {
          "seconds": 120,
          "fromStage": "baby",
          "toStage": "teen",
          "care": 64,
          "joy": 15,
          "note": "bored call waiting"
        },
        "midBreak": {
          "seconds": 300,
          "fromStage": "baby",
          "toStage": "adult",
          "care": 47,
          "joy": 0
        },
        "longBreak": {
          "seconds": 600,
          "fromStage": "adult",
          "care": 2,
          "joy": 0,
          "angel": false
        },
        "angelBreak": {
          "seconds": 900,
          "fromStage": "adult",
          "angel": true,
          "memory": "Moody Aurora",
          "lifespanSeconds": 816
        }
      },
      "findings": [
        "feeding threshold decides the grade: feeding under Care 50 gave all mixed (averages 63.4 / 62.8 / 62.2), while feeding under Care 60 gave all good and the Monarch (74 / 75 / 73.3); the live stage average is not shown (Issue #16)",
        "Feed-only grades: feeding under Care 25 gave child 37.5 and teen 39.6 (0.4 under the poor line), while feeding at the Care 30 hunger call gave 42.3 and 43.3 (mixed); the poor grade depends on a narrow feeding timing difference (Issue #15)",
        "offline growth runs at full speed: a 2-minute break took a 14-second baby to teen and a 5-minute break took it to adult, so the player misses most or all growth and trait lessons (Issue #18)",
        "offline long break: 10 minutes left an adult at Care 2 and showed the adult 'all grown up' status with no HUNGRY warning (R16 hides HUNGRY and BORED in adult); 15 minutes made the pet an angel (Issue #17)",
        "naps: 2 naps in a 190-second run, 20 seconds each (23 seconds with Daydreamer); Joy refills during the nap; feel is fine",
        "mess and calls: attentive and casual runs had 1 clean each (dirty for 1.3 to 3.5 seconds) and no calls or sulks; Joy stayed above 30; calls and sulks appeared only in Feed-only runs (4 sulks each), so calls feel rare for active play",
        "rhythm toy: reaction up to 300 ms hit all 3 beats; 340 ms or slower missed all 3 every round; misses still give 12 Joy per round and Joy stayed at 70 to 82 with 9 Plays and no calls, so no follow-up was opened"
      ],
      "followUps": [
        {
          "issue": 15,
          "title": "Feed-only grade line at the hunger threshold"
        },
        {
          "issue": 16,
          "title": "Show the live stage Care average"
        },
        {
          "issue": 17,
          "title": "Adult status hides hungry and bored warnings"
        },
        {
          "issue": 18,
          "title": "Offline time skips growth stages"
        }
      ],
      "note": "A read-only playtest pass for Issue #12. Hand-style player policies (human click gaps, clean and answer delays, rhythm reaction times and feeding thresholds) ran full 190-second egg-to-adult runs on the real Play page with a virtual clock and a seeded random for dreams, not a real person. facts.playtest records the runs, the checks and the findings: what feels too easy, too hard or confusing. The bench changes no number, timer, save field, sound, sprite or rule; follow-up balance and clarity points are tracked in GitHub issues 15 to 18 and listed in BACKLOG.md. Sprite demo is unchanged."
    },
    "androidApp": {
      "issue": 14,
      "name": "Tamaphony",
      "package": "com.treytomes.tamaphony",
      "versionName": "2.1.0",
      "versionCode": 7,
      "shell": "WebView",
      "shellClass": "MainActivity",
      "sourceDir": "files/android",
      "webSourceDir": "files/tamaphony",
      "bundled": true,
      "origin": "https://appassets.androidplatform.net",
      "entry": "/lcd-demo.html",
      "assetRoot": "assets/www",
      "excludedFromAssets": [
        "sw.js",
        "android.html"
      ],
      "minSdk": 24,
      "targetSdk": 35,
      "compileSdk": 35,
      "androidVersion": "7.0",
      "permissions": [],
      "internetPermission": false,
      "allowBackup": false,
      "domStorage": true,
      "mediaPlaybackRequiresUserGesture": true,
      "fullScreen": "always on: immersive sticky status and navigation bars, edge to edge, shortEdges cutout mode",
      "androidLink": "the game page shows the Android download link only in browsers; the app adds the class in-android-app in onPageFinished and hides it",
      "backgroundSave": "onPause sends a pagehide event so saveGame() runs before the WebView pauses; a killed app reloads through the normal save and offline catch-up (R29)",
      "fullscreenApi": "the page Full screen button hides itself when the browser has no Fullscreen API; the app is already full screen",
      "signing": {
        "status": "pending owner key creation",
        "storage": "private, outside the repository; owner-held key and protected GitHub release environment",
        "keystore": "tamaphony-release-v2.keystore (not committed)",
        "alias": "tamaphony-release-v2",
        "storeType": "PKCS12",
        "keyAlgorithm": "RSA 4096",
        "validityDays": 10000,
        "scheme": "APK Signature Scheme v2",
        "signerSha256": "",
        "environment": "release",
        "secrets": [
          "ANDROID_KEYSTORE_BASE64",
          "ANDROID_KEYSTORE_PASSWORD",
          "ANDROID_KEY_PASSWORD"
        ],
        "signerVariable": "ANDROID_RELEASE_SIGNER_SHA256",
        "oldKeyStatus": "compromised: the old key was in the public repository and must not be used",
        "note": "The new key is created and stored by the owner outside the repository. Normal builds do not use it. The release workflow reads it only from the protected release environment and records the signer fingerprint after it is created. No key or password is stored in the repository; the old in-repository key is removed and retired."
      },
      "publish": {
        "decision": "direct APK download now; Google Play later",
        "directApk": true,
        "googlePlay": false,
        "releaseTag": "v2.1.0",
        "releaseAsset": "tamaphony-2.1.0.apk",
        "downloadUrl": "https://github.com/treytomes/tamaphony/releases/download/v2.1.0/tamaphony-2.1.0.apk",
        "releaseUrl": "https://github.com/treytomes/tamaphony/releases/tag/v2.1.0",
        "downloadPage": "android.html",
        "gameLink": "android.html",
        "status": "awaiting new signing key",
        "apkInRepo": "files/android/dist/tamaphony-2.1.0.apk",
        "buildInfo": "files/android/dist/BUILD-INFO.json",
        "buildCommand": "cd files/android && ./gradlew assembleRelease && python3 publish_apk.py",
        "workflow": ".github/workflows/android.yml",
        "releaseWorkflow": ".github/workflows/release.yml",
        "oldApksRemoved": true,
        "storeNeeds": {
          "appName": "Tamaphony",
          "icon": "files/tamaphony/icons/icon-512.png; launcher mipmaps from icon-maskable-512.png",
          "screenshots": [
            "files/tamaphony/play-mode-egg-mobile.png",
            "files/tamaphony/play-mode-lesson-mobile.png",
            "files/tamaphony/play-mode-v2-mobile.png",
            "files/tamaphony/pwa-offline-child.png"
          ],
          "privacyNote": "files/android/PRIVACY.md and the Privacy note section on android.html",
          "signingKey": "private new release key held by the owner outside the repository (alias tamaphony-release-v2); never committed",
          "blockers": [
            "the owner's new private release key and signer fingerprint",
            "the owner's Google Play Console account and one-time fee",
            "store listing and review",
            "Play App Signing upload key kept out of the repository"
          ]
        }
      },
      "note": "Android app for Issue #14. A WebView shell wraps the published game: the build copies the files from files/tamaphony into assets/www, so the app works offline and asks for no permissions. The v2.0.0 clean-key release is a fresh install with a new private key and no migration from old releases. Version 2.1.0 uses the same private key and updates v2.0.0 in place. Direct APK download comes first; Google Play comes later when the owner has a Play Console account, Play App Signing and a store listing."
    },
    "appShell": {
      "issue": 26,
      "topBarPx": 56,
      "bottomBarPx": 64,
      "tapTargetPx": 48,
      "tabs": [
        "Play",
        "Pet",
        "Guide"
      ],
      "menu": [
        "Sprite demo",
        "Download for Android"
      ],
      "portraitMaxPx": 560,
      "wideMaxPx": 960,
      "play": {
        "noScrollAt": [
          "360 x 640",
          "390 x 844",
          "412 x 915",
          "640 x 360 landscape"
        ],
        "shows": [
          "stage header",
          "pixel display",
          "short status strip",
          "stage progress",
          "Care and Joy bars",
          "Feed and Play buttons"
        ],
        "hides": [
          "tip",
          "lesson card",
          "trait chips",
          "memory card",
          "new egg picker",
          "Start fresh",
          "Android link",
          "Feed and Play subtitles"
        ]
      },
      "pet": [
        "summary",
        "growth grades",
        "3 trait rows with the full lesson and effect",
        "memory list (newest 5)",
        "New egg",
        "Start fresh"
      ],
      "guide": [
        "full tips in short expandable sections with bullet lists",
        "Feed subtitle",
        "Play subtitle"
      ],
      "angelAction": "Hatch a new egg",
      "confirmBeforeClearingLivingPet": true,
      "spriteDemo": "opened only from the top menu on its own screen with a back arrow; the bottom tabs hide there; controls and behavior do not change",
      "clock": "the pet runs on Play, Pet and Guide; only Sprite demo pauses it; leaving Play ends an active rhythm round",
      "visualOnly": true,
      "tip": "Use the Play, Pet and Guide tabs at the bottom; Sprite demo and the Android download are in the top menu.",
      "note": "Issue #26. The page is now an app shell like a normal Android app: a 56 px top bar (title, sound toggle, web-only full screen button, menu) and a 64 px bottom bar with 3 tabs (Play, Pet, Guide), 48 px tap targets, portrait content centered at max 560 px and wide screens at max 960 px; flat paper look with sans-serif app text and 12-16 px cards while the pixel LCD stays. The menu holds Sprite demo and Download for Android (hidden in the Android app through in-android-app). Play shows the stage header, a flexible pixel display, a short status strip, stage progress, compact Care and Joy bars and icon + label Feed and Play buttons, and does not scroll at 360 x 640, 390 x 844, 412 x 915 or 640 x 360 landscape. The larger text blocks moved to the Pet screen (summary and growth grades, 3 trait rows with the full lesson and effect, latest trait lesson, memory list with the newest 5 and the egg memory card, New egg, Start fresh) and the Guide screen (the full tips in short expandable sections with a growth timeline, bullet lists and the Feed and Play subtitles). Clearing a living pet asks for confirmation first, and a new egg opens the Play tab. In angel state Feed and Play give way to Hatch a new egg, which opens the Pet tab at the New egg card. Sprite demo opens only from the menu on its own screen with a back arrow, with the bottom tabs hidden; its controls and behavior do not change. The pet keeps running on Play, Pet and Guide; only Sprite demo pauses the clock; leaving Play ends an active rhythm round. No gameplay, save field, sound or sprite changes, and no sprite is added (the sprite count stays 126)."
    },
    "messCall": {
      "issue": 30,
      "rule": "R56-MESS-CALL",
      "priority": [
        "hungry",
        "mess",
        "bored"
      ],
      "persistent": true,
      "clearsOn": [
        "clean",
        "asleep",
        "sick",
        "hungry",
        "angel",
        "new egg"
      ],
      "noSulk": true,
      "noAnswer": true,
      "saveField": "messAwakeTime",
      "tip": "After 100 s awake with a mess, the pet calls until you clean it. A hungry call comes first, and a mess call outranks a bored call.",
      "note": "Issue #30. After 100 dirty awake seconds (mess.callAfterAwakeSeconds) a dirty awake healthy baby, child, teen or adult starts a persistent mess call (R56). dirty awake time is saved as messAwakeTime (0 to 100), counts while awake and healthy offline too, pauses while asleep or sick, and resets on clean, new egg, angel and non-feed stages. Priority is hungry > mess > bored: a hungry pet replaces a mess call, a mess call replaces a bored call without a sulk, and a mess call ignores callCooldown, attentionCall.giveUpSeconds, sulk and answer. Tapping the pet during a mess call only plays its voice; the status line shows Clean the mess! with no Tap the pet to answer. The mess call stays until the mess is cleaned (R21), the pet sleeps, gets sick, becomes an angel or starts a new egg, and it changes no Care, Joy, grade, growth or sleep number; the R20 mess Joy drain stays the same. The Play guide adds: After 100 s awake with a mess, the pet calls until you clean it. A hungry call comes first, and a mess call outranks a bored call. Older saves load messAwakeTime 0; Sprite demo has none."
    },
    "petIdentity": {
      "issue": 43,
      "maxNameLength": 20,
      "maxIdLength": 64,
      "defaults": {
        "egg-dawn": "Dawn",
        "egg-moss": "Moss",
        "egg-star": "Star"
      },
      "fallbackName": "Friend",
      "nameAtHatch": true,
      "nameOnPetScreen": true,
      "forcedPrompt": false,
      "tip": "Each pet has a saved name. A new egg gets a friendly default name, and you can choose Name at hatch or on the Pet screen.",
      "note": "Issue #43. Naming is optional. A new egg gets a friendly default name (Dawn, Moss or Star) and a distinct petId. A small Name button appears at hatch on Play and on the Pet screen; no prompt opens by itself and the game never pauses. Name opens a small editor with the current name filled in and Save and Skip; Save trims spaces, uses the default when empty and keeps at most 20 characters. Skip or closing keeps the old name. The saved name stays with the pet through growth, reload, memories, the angel and export; petId and name are separate from egg, sprite, lineage, stage and path. Older saves load without a prompt, keep their current visible short name and get a petId. Sprite and form names stay in Sprite demo and Guide. No Care, Joy, timer, grade, sound or sprite changes; cache tamaphony-v49."
    },
    "saveFiles": {
      "issue": 44,
      "format": "tamaphony-save",
      "formatVersion": 1,
      "maxFileBytes": 262144,
      "recoveryVersion": 1,
      "recoveryKey": "tamaphony-recovery-v1",
      "maxSnapshots": 3,
      "pendingKey": "tamaphony-save-pending-v1",
      "collectionKey": "tamaphony-collection-v1",
      "collectionVersion": 1,
      "downloadPrefix": "tamaphony-save-",
      "reasons": {
        "hatch": "When the egg hatched",
        "evolve": "When the pet grew",
        "angel": "When the pet became an angel",
        "before-new-egg": "Before starting a new egg",
        "before-import": "Before loading a save file",
        "before-restore": "Before restoring a copy"
      },
      "grownUpTitle": "Grown-up area",
      "tip": "Save files are in the Grown-up area in the top menu. A save file keeps your pet, memories and unlocked forms; loading shows what will change before anything is replaced.",
      "note": "Issue #44. A separate Grown-up area in the top menu holds the file tools, away from everyday play on Play, Pet and Guide. Save a copy downloads versioned local JSON (format tamaphony-save, formatVersion 1) with exportedAt, the saved pet, memories and unlocked collection data. Loading a file validates and migrates it before anything is replaced: older pet saves (for example one with no petId or name) get the normal silent migration. A preview shows the current pet next to the pet in the file (name, stage and line) and the memory counts; Cancel is the first choice and nothing changes until Replace pet. Before any replacement, and at hatch, evolve, angel or a new egg, the page keeps a bounded rotating recovery copy in tamaphony-recovery-v1 (newest 3 kept, oldest dropped). Recovery copies can be previewed and restored the same way. A pending marker in tamaphony-save-pending-v1 rolls back a failed write and recovers the last recovery copy after an interrupted write. An unavailable storage case (blocked or full) keeps the game playable, export still works from the live pet, and loading a file shows a clear message and changes nothing. Browser downloads use a local file; the Android app hands files through the system file picker and a small save bridge, with no network and no new permission. Core play stays offline and existing pets stay compatible; Sprite demo and all gameplay numbers, timers, grades, sounds and sprites are unchanged (the sprite count stays 126); cache tamaphony-v50."
    },
    "discoveryAlbum": {
      "issue": 45,
      "secretForm": "adult-monarch",
      "secretLabel": "Secret friend",
      "secretFamily": "secret",
      "secretFamilyLabel": "Secret",
      "title": "Discovery album",
      "entryAtNewEgg": true,
      "entryAtHatch": true,
      "entryAtEvolve": true,
      "countOnReload": false,
      "countInSpriteDemo": false,
      "silhouettes": true,
      "picturesFirst": true,
      "optional": true,
      "noFailureWords": true,
      "totalForms": 121,
      "perLineage": 40,
      "font": "plain JavaScript",
      "tip": "Forms you raise in Play add pictures to the Discovery album on the Pet screen. It is optional and keeps new friends as silhouettes until you meet them.",
      "note": "Issue #45. The Discovery album is an optional screen opened from the Pet screen or the top menu. It tracks the unique forms the player has actually raised in Play: 3 eggs, 3 babies, 9 children, 27 teens, 78 grown-up forms and the shared secret Monarch (121 forms; 40 per lineage plus the secret family). Each form is counted once per visit when a new egg starts, the egg hatches, or the pet grows in Play; a reload, an imported or restored pet, or the Sprite demo preview never counts. repeat visits by another pet add to the same form count, and the shared Monarch form counts once for every lineage that reaches perfect care. Collection data stays local in tamaphony-collection-v1 across pets and is kept in export files and recovery copies. Each entry keeps its discovery date, visit count, lineage, traits and family progress; undiscovered forms show as silhouettes with a hidden name, and the secret form stays a surprise until it is found; family progress calls no route a failure. Existing pets and old collection lists stay compatible: old {v:1, forms} data loads with count 1 and no date, and exports and recovery copies keep the dates and counts. No Care, Joy, timer, grade, growth, sound or sprite changes (the sprite count stays 126); Sprite demo is unchanged; cache tamaphony-v51."
    },
    "daycare": {
      "issue": 46,
      "saveField": "daycare",
      "sinceField": "daycareSince",
      "enterLabel": "Start daycare",
      "resumeLabel": "Resume",
      "restCue": "Resting at daycare",
      "returnCue": "Welcome back!",
      "pauseNeeds": true,
      "pauseAge": true,
      "pauseGrowth": true,
      "pauseTimers": true,
      "pauseRewards": true,
      "pauseActions": true,
      "distinctFromSleep": true,
      "distinctFromOffline": true,
      "freshBaselineOnResume": true,
      "retroactiveDecay": false,
      "retroactiveRewards": false,
      "persistsAcrossReload": true,
      "optional": true,
      "shameFree": true,
      "tip": "Start daycare for a break. Your pet rests safely: needs, age, growth, timers and rewards pause until you tap Resume.",
      "note": "Issue #46: daycare is an explicit, reversible break, distinct from normal sleep and offline progression. Start daycare from the Play button or the Pet screen; the pet then shows a clear resting cue and an obvious Resume button. While daycare is on, the page skips every Play tick: Care, Joy, needs, age, growth timers, stage Care sampling, digestion, sleep, sickness clock, calls, mess, stuffy and Play cooldowns, gift timers, checkpoints, memories and discovery counts all freeze, and Feed, Play, pet taps and cleaning do nothing. Daycare saves as pet fields daycare (true or false) and daycareSince (epoch ms); a reload keeps the pet in daycare and skips offline catch-up even after a long absence, so there is no retroactive decay, growth or rewards. Resume turns daycare off and starts a fresh time baseline at the current clock (savedAt is reset) so only time after Resume counts; the flash says Welcome back! and no message shames the player for taking a break. Older saves without daycare fields load normally with daycare off, existing pets stay compatible, and normal offline behavior outside daycare is unchanged (R29, R47). Egg, baby, child, teen and adult pets can rest; an angel cannot, and a new egg clears daycare. export files and recovery copies keep the daycare fields because they are part of the pet save. No gameplay numbers, grades, sounds or sprites change (the sprite count stays 126); Sprite demo is unchanged. The service worker cache is tamaphony-v52. Tested by test_daycare.js."
    },
    "hobby": {
      "issue": 48,
      "kind": "paint",
      "name": "Painting",
      "saveField": "hobby",
      "unlockStage": "adult",
      "strokes": 3,
      "strokeSeconds": 3,
      "sessionSeconds": 9,
      "keepsakeEvery": 3,
      "keepsakeName": "First painting",
      "joyGain": 5,
      "startLabel": "Start painting",
      "pauseLabel": "Pause painting",
      "continueLabel": "Keep painting",
      "activeCue": "Painting",
      "pausedCue": "Painting paused",
      "doneMessage": "A little masterpiece!",
      "keepsakeMessage": "New keepsake: First painting!",
      "repeatable": true,
      "dailyStreak": false,
      "runOffline": false,
      "persistsAcrossReload": true,
      "duplicateRewards": false,
      "optional": true,
      "noMistakes": true,
      "tip": "When the pet grows up, Start painting on the Pet screen starts a calm hobby: the pet paints 3 strokes on its own and finishes for +5 Joy. Every 3 finished paintings adds a keepsake. You can pause any time with no penalty.",
      "note": "Issue #48: adult pets get a first repeatable hobby, Painting (R61-HOBBY). The Pet screen shows a Hobby: Painting card only for adult forms; all adult forms and the Monarch stay playable. Start painting begins a calm 9-second picture: the pet paints 3 strokes by itself, one every 3 seconds, and the room shows an easel with the picture growing while the pet dabs and pops. The child can watch or pause any time with no score, no mistake, no failure and no penalty. A finished painting adds +5 Joy once (capped at 100), counts one finished painting and resets the canvas; every 3 finished paintings earns a keepsake, shown on the card as Keepsake: First painting with a star and the keepsake count. Painting advances only while the page is open and the pet is an awake, healthy adult with no Play round and no daycare; sleeping, sickness, a Play round or daycare pauses the painting, and it resumes from the same stroke. Pause painting keeps the stroke progress and Keep painting continues; Feed, Play and normal care still work, so an interruption returns to normal care at any time with no penalty. Progress saves on the pet as hobby with active, progress and sessions; a reload keeps mid-painting progress and never grants a duplicate reward or a retroactive painting; the hobby does not run during offline catch-up. There is no daily streak or required return. Older saves and existing pets without hobby load cleanly with 0 paintings, export files and recovery copies keep the hobby fields, a new egg and the angel clear active progress, and Sprite demo, the evolution tree, grades, sounds and sprites are unchanged (126 sprites). Core play stays offline-first with no network. The service worker cache is tamaphony-v53. Tested by test_hobby.js."
    },
    "petProfiles": {
      "issue": 51,
      "version": 1,
      "storageKey": "tamaphony-profiles-v1",
      "activeSaveKey": "tamaphony-pet-v1",
      "activeMemoriesKey": "tamaphony-angels-v1",
      "sharedCollectionKey": "tamaphony-collection-v1",
      "maxProfiles": 8,
      "oneActive": true,
      "inactiveFrozen": true,
      "resumeBaseline": "switch",
      "profileMemories": true,
      "sharedDiscoveries": true,
      "migratesSingleSave": true,
      "switchPreview": true,
      "switchKeepsBothPets": true,
      "recoverOtherProfiles": true,
      "offlineFirst": true,
      "plainJavaScript": true,
      "font": "plain JavaScript",
      "title": "My pets",
      "activeLabel": "Playing now",
      "switchTitle": "Switch to {name}?",
      "confirmLabel": "Switch pet",
      "cancelLabel": "Cancel",
      "fullMessage": "My pets is full. Choose a pet to play with.",
      "previewNote": "Both pets stay safe. {current} waits until you come back.",
      "tip": "Each pet is kept in its own safe slot. Pick a portrait to preview a switch; nothing changes until you choose Switch pet.",
      "note": "Issue #51: local pet profiles (R64-PET-PROFILES). Each pet has its own profile slot in tamaphony-profiles-v1 (version 1, up to 8 profiles) keyed by a stable slot id, while tamaphony-pet-v1 and tamaphony-angels-v1 stay mirrors of the active slot and tamaphony-collection-v1 stays shared across all pets. On open, a single existing save (including legacyKey saves) migrates into one profile slot without losing pet fields, petId, name, memories, daycare, hobby or collection. The active pet runs normally; inactive pets are suspended with their saved state and no offline catch-up. Switching first suspends the current pet, sets the destination savedAt to now, shows a preview of both pets by portrait and name, and changes nothing unless the player chooses Switch pet (Cancel or Escape changes nothing); switching never replaces or deletes either pet. A picked egg adds a new pet profile and keeps the current pet safe; Start fresh replaces the current pet inside its own slot. Each profile keeps its own memory list; an ungiven memory gives its head start to the next new egg in the active profile and comes along to a new profile, while the Discovery album stays shared. Save files and recovery copies work on the active profile and never disturb other profiles; a pending write only restores the active slot. Older saves and existing pets stay compatible, core play stays offline-first in plain JavaScript, the sprite count stays 126, and Sprite demo, grades, sounds and gameplay numbers stay unchanged. Cache tamaphony-v56; tested by test_pet_profiles.js."
    },
    "petHistory": {
      "issue": 53,
      "version": 1,
      "saveField": "history",
      "maxEntries": 14,
      "maxCount": 99,
      "maxAgeSeconds": 86400,
      "maxBytes": 2048,
      "separateFromAngelMemories": true,
      "offlineFirst": true,
      "plainJavaScript": true,
      "noPlayerInfo": true,
      "logsTicks": false,
      "onceKinds": [
        "hatch",
        "grew-child",
        "grew-teen",
        "grew-adult",
        "first-ball",
        "first-toy",
        "first-hobby",
        "first-keepsake",
        "first-daycare"
      ],
      "repeatKinds": [
        "feed",
        "play",
        "clean",
        "pat",
        "paint",
        "toy",
        "daycare",
        "recovered"
      ],
      "kinds": {
        "hatch": {
          "label": "Hatched from the egg",
          "once": true,
          "group": "outcome"
        },
        "grew-child": {
          "label": "Grew to child",
          "once": true,
          "group": "outcome"
        },
        "grew-teen": {
          "label": "Grew to teen",
          "once": true,
          "group": "outcome"
        },
        "grew-adult": {
          "label": "All grown up",
          "once": true,
          "group": "outcome"
        },
        "first-ball": {
          "label": "First Ball pat",
          "once": true,
          "group": "first"
        },
        "first-toy": {
          "label": "First plant rustle",
          "once": true,
          "group": "first"
        },
        "first-hobby": {
          "label": "First painting finished",
          "once": true,
          "group": "first"
        },
        "first-keepsake": {
          "label": "First keepsake",
          "once": true,
          "group": "first"
        },
        "first-daycare": {
          "label": "First daycare rest",
          "once": true,
          "group": "first"
        },
        "feed": {
          "label": "Yummy meals",
          "once": false,
          "group": "enjoyable"
        },
        "play": {
          "label": "Rhythm games",
          "once": false,
          "group": "enjoyable"
        },
        "clean": {
          "label": "Tidy-ups",
          "once": false,
          "group": "enjoyable"
        },
        "pat": {
          "label": "Ball pats",
          "once": false,
          "group": "enjoyable"
        },
        "paint": {
          "label": "Finished paintings",
          "once": false,
          "group": "enjoyable"
        },
        "toy": {
          "label": "Plant rustles",
          "once": false,
          "group": "enjoyable"
        },
        "daycare": {
          "label": "Cozy daycare rests",
          "once": false,
          "group": "enjoyable"
        },
        "recovered": {
          "label": "Got well again",
          "once": false,
          "group": "outcome"
        }
      },
      "recall": {
        "happyKinds": [
          "toy",
          "pat",
          "paint",
          "feed",
          "play",
          "daycare",
          "clean",
          "recovered",
          "hatch",
          "grew-child",
          "grew-teen",
          "grew-adult",
          "first-ball",
          "first-toy",
          "first-hobby",
          "first-keepsake",
          "first-daycare"
        ],
        "minStage": "baby",
        "firstAfterSeconds": 12,
        "everySeconds": 45,
        "showSeconds": 3,
        "message": "A happy memory!",
        "lines": {
          "hatch": "Remember hatching?",
          "grew-child": "Remember growing to child?",
          "grew-teen": "Remember growing to teen?",
          "grew-adult": "Remember growing up?",
          "first-ball": "Remember your first Ball pat?",
          "first-toy": "Remember your first plant rustle?",
          "first-hobby": "Remember your first painting?",
          "first-keepsake": "Remember your first keepsake?",
          "first-daycare": "Remember your first daycare rest?",
          "feed": "Remember that yummy snack?",
          "play": "Remember the happy rhythm?",
          "clean": "Remember tidying up together?",
          "pat": "Remember patting the ball?",
          "paint": "Remember finishing a painting?",
          "toy": "Remember the plant rustling?",
          "daycare": "Remember a cozy daycare rest?",
          "recovered": "Remember feeling all better?"
        }
      },
      "tip": "Each pet keeps a short, private history of small firsts and happy moments. Now and then a calm, happy pet shows a little memory bubble, like remembering the plant rustling. Angel memories stay separate.",
      "note": "Issue #53: each living pet keeps a bounded history of meaningful experiences in its own save field history ({v:1, list:[{k, n, t}]}), separate from the angel memory list tamaphony-angels-v1 and separate for every pet profile. Once kinds (hatch, grew-child, grew-teen, grew-adult, first-ball, first-toy, first-hobby, first-keepsake, first-daycare) are recorded once and never forgotten; repeat kinds (feed, play, clean, pat, paint, toy, daycare, recovered) merge into one compact entry whose count is capped at maxCount (99). Entries hold only a known kind key, a count and the pet age in whole seconds (capped at 86400); no names, typed text, dates or player information are stored and no tick is logged. There are 17 kinds. The list is capped at maxEntries (14) entries and maxBytes (2048): when full, the deterministic forgetting rule forgets the repeatable entry with the lowest count first, then the earliest first-seen age, then the oldest list slot, and never forgets a once entry. normalizeHistory() drops unknown kinds, bad entries and duplicates, clamps counts and ages, merges duplicate kinds and applies the same deterministic forgetting; missing or bad data loads as an empty history so older saves and existing pets stay compatible. simulation.js recordExperience() and pickRecall() are pure plain JavaScript helpers that never mutate the history passed in and can record an opt-in trace entry; the same history, kind and age gives the same result. History is saved with the pet in tamaphony-profiles-v1 and tamaphony-pet-v1, travels in save files and recovery copies, is isolated per profile, starts empty for a new egg and is cleared when a pet becomes an angel while the separate angel memorial list stays unchanged. On live Play only, a calm awake healthy pet shows a short visual recall bubble with a happy line after firstAfterSeconds (12 s), at most once every everySeconds (45 s) for showSeconds (3 s), and never during egg, angel, sleep, sickness, daycare, a call, a mess, rhythm, gentle Ball or an active painting; the recall is occasional, not a log to read, never reminds the player of neglect, adds no sound, reward or gauge change and stops when Play closes. Core play stays offline-first in plain JavaScript, no gameplay numbers, timers, grades, sounds or sprites change (126 sprites), and Sprite demo is unchanged. Cache tamaphony-v57; tested by test_pet_history.js."
    },
    "petPreferences": {
      "issue": 54,
      "version": 1,
      "saveField": "preferences",
      "offlineFirst": true,
      "plainJavaScript": true,
      "showsScores": false,
      "changesLineage": false,
      "changesGrades": false,
      "startsFromLineageFavorites": true,
      "activities": [
        "feed",
        "play",
        "ball",
        "paint",
        "toy"
      ],
      "byLineage": {
        "dawn": "feed",
        "moss": "play",
        "star": "play"
      },
      "labels": {
        "feed": "mealtime",
        "play": "playtime",
        "ball": "Ball",
        "paint": "painting",
        "toy": "the rustling plant"
      },
      "messages": {
        "feed": "{name} loves mealtime!",
        "play": "{name} loves playtime!",
        "ball": "{name} loves Ball!",
        "paint": "{name} loves painting!"
      },
      "baseLove": 2,
      "stepLove": 1,
      "coolStep": 1,
      "minLove": 0,
      "maxLove": 6,
      "maxBytes": 256,
      "tip": "Each pet starts with its family favorite and learns new favorites from repeated happy moments. Likes show in how the pet behaves, like extra bounces and kind messages, never in numbers. Every toy and activity stays welcoming.",
      "note": "Issue #54: individual pets learn preferences from experience (R66-PET-PREFERENCES). Each pet keeps a compact bounded save field preferences ({v:1, love:{feed, play, ball, paint, toy}}) with 5 activities and whole-number love from minLove (0) to maxLove (6). A new pet and older saves without preferences start from the lineage favorite (Dawn feed; Moss and Star play) at baseLove (2). Each happy experience raises that activity by stepLove (1) up to maxLove and cools every other activity by coolStep (1) down to its starting floor, so preferences stay explainable, bounded and reversible and an early preference can recover. The favorite is the activity with the highest love; ties keep the lineage favorite first, then the fixed activity order feed, play, ball, paint, toy. recordPreference() in pure plain JavaScript never change lineage, grades, growth, phases or player information and gives the same result for the same input. Likes show only through behavior: the pet bounces and flashes a kind line with no numerical score when it does its current favorite for feed, play, Ball and painting, and bounces for the plant; every toy and activity stays welcoming with no dislikes or refusals. Preferences are saved with the pet in tamaphony-profiles-v1 and tamaphony-pet-v1, travel in save files and recovery copies, are isolated per profile, start fresh for a new egg and are cleared when a pet becomes an angel. Older saves and existing pets stay compatible. Core play stays offline-first in plain JavaScript, no existing gameplay numbers, timers, grades, sounds or sprites change (126 sprites), Sprite demo is unchanged. Cache tamaphony-v58; tested by test_pet_preferences.js."
    },
    "petEmotions": {
      "issue": 55,
      "version": 1,
      "offlineFirst": true,
      "plainJavaScript": true,
      "derivedOnly": true,
      "saved": false,
      "showsScores": false,
      "changesGrades": false,
      "masksUrgentCues": false,
      "emotions": [
        "excited",
        "curious",
        "content"
      ],
      "activeFavoriteActivities": [
        "play",
        "ball"
      ],
      "curiousFavoriteActivities": [
        "toy"
      ],
      "excitedMinJoy": 60,
      "curiousMinJoy": 30,
      "poses": {
        "excited": "bounce",
        "curious": "tilt",
        "content": "cozy"
      },
      "words": {
        "excited": "Yay!",
        "curious": "Ooh?",
        "content": "Nice."
      },
      "suppressedReasons": [
        "egg",
        "angel",
        "daycare",
        "sick",
        "asleep",
        "hungry",
        "mess",
        "bored"
      ],
      "precedence": [
        "egg",
        "angel",
        "daycare",
        "sick",
        "asleep",
        "hungry",
        "mess",
        "bored",
        "excited",
        "curious",
        "content"
      ],
      "tip": "Each pet shows a small feeling in how it moves: excited when a favorite active game meets high Joy, curious when it loves the plant, and content when calm. A tiny optional word may appear. Hungry, sick, messy, bored, asleep, daycare, egg and angel cues always come first, and no mood is saved or changes care.",
      "note": "Issue #55: expressive emotions are inferred from existing needs, context and experience (R67-PET-EMOTIONS). inferEmotion() in pure plain JavaScript derives one kind emotion (excited, curious or content) or no expressive emotion when an urgent or quiet cue takes priority. No new care meter, save field, timer, clock, network or player information is used: the emotion is recomputed from the current pet state and never saved, so older saves and existing pets stay compatible, replay agrees and fallback is clean. Precedence is egg, angel, daycare, sick, asleep, hungry, mess and bored, then excited, curious and content. Sick, hungry, messy and bored keep their existing cues and show no expressive pose or word; egg, angel, daycare and sleep stay quiet. A calm awake healthy clean pet is excited when its learned favorite is an active game (play or ball) and Joy is at least excitedMinJoy (60), curious when its learned favorite is the plant (toy) and Joy is at least curiousMinJoy (30), and content otherwise. Joy and Care thresholds reuse gauges.joy.warnBelow (30) and gauges.care.warnBelow (30); no grades, care, Joy, timers, sounds or sprites change (126 sprites). Expressive poses pair with short optional words (Yay!, Ooh?, Nice.) that are visual only, add no sound and are optional to read; the words and poses turn off with reduced motion while the calm word stays readable. Core play stays offline-first in plain JavaScript, Sprite demo is unchanged, and the service worker cache is tamaphony-v59. test_pet_emotions.js covers the facts, rule, wiring and cache, simultaneous triggers and precedence, stable and deterministic derivation, fallback and bad input, no cue masking and no grade changes, replay, muted and reduced-motion play, old saves and the optional word display."
    },
    "petInitiative": {
      "issue": 56,
      "version": 1,
      "rule": "R68-PET-INITIATIVE",
      "intentions": [
        "rest",
        "explore",
        "invite-play"
      ],
      "labels": {
        "rest": "Rest",
        "explore": "Explore",
        "invite-play": "Play"
      },
      "prompts": {
        "rest": "Rest?",
        "explore": "Explore?",
        "invite-play": "Play?"
      },
      "messages": {
        "rest": "Cozy rest!",
        "explore": "Look around!",
        "invite-play": "Let's play!"
      },
      "icons": {
        "rest": "☾",
        "explore": "✦",
        "invite-play": "●"
      },
      "exploreStages": [
        "child",
        "teen",
        "adult"
      ],
      "favoriteActivities": {
        "explore": [
          "toy"
        ],
        "invite-play": [
          "play",
          "ball"
        ]
      },
      "baseScores": {
        "rest": 2,
        "explore": 1,
        "invite-play": 1
      },
      "favoriteBonus": 2,
      "lowJoyBonus": 1,
      "lowJoyBelow": 50,
      "restSleepyRatio": 0.6,
      "verySleepyRatio": 0.85,
      "restExtraScore": 1,
      "tieBreak": [
        "rest",
        "explore",
        "invite-play"
      ],
      "urgentReasons": [
        "sick",
        "hungry",
        "mess",
        "bored"
      ],
      "suppressedReasons": [
        "egg",
        "angel",
        "daycare",
        "sick",
        "asleep",
        "hungry",
        "mess",
        "bored",
        "busy"
      ],
      "precedence": [
        "egg",
        "angel",
        "daycare",
        "sick",
        "asleep",
        "hungry",
        "mess",
        "bored",
        "busy",
        "rest",
        "explore",
        "invite-play"
      ],
      "firstAfterSeconds": 10,
      "everySeconds": 30,
      "showSeconds": 5,
      "retrySeconds": 2,
      "rewardsOnJoin": false,
      "showsScores": false,
      "changesGrades": false,
      "changesGauges": false,
      "derivedOnly": true,
      "saved": false,
      "offlineFirst": true,
      "plainJavaScript": true,
      "tip": "Now and then a calm pet makes a small invitation, like Rest, Explore or Play. Tap the bubble to join, or ignore it and keep playing. Nothing is taken away if you join, ignore or stop.",
      "note": "Issue #56: pets initiate optional activities from needs and learned preferences (R68-PET-INITIATIVE). chooseIntention() in pure plain JavaScript scores three intentions, rest, explore and invite-play, from existing needs (sleepiness, Care, Joy) and the learned favorite, then picks the highest score with the deterministic tie-break order rest, explore, invite-play. rest is eligible in any feedAllowed stage when sleepiness reaches restSleepyRatio (0.6) of sleep.sleepyAfterAwakeSeconds and scores baseScores.rest (2), or 3 at verySleepyRatio (0.85); explore needs the plant (child, teen or adult) and scores baseScores.explore (1) plus favoriteBonus (2) when toy is the favorite; invite-play needs Play ready (no Play cooldown) and scores baseScores.invite-play (1) plus favoriteBonus (2) for play or ball plus lowJoyBonus (1) when Joy is under lowJoyBelow (50). Precedence is egg, angel, daycare, sick, asleep, hungry, mess, bored and busy, then rest, explore and invite-play; urgent cues (sick, hungry, mess, bored), sleep and quiet states keep priority and show no invitation. A transient invitation bubble (firstAfterSeconds 10, everySeconds 30 cooldown, showSeconds 5, retrySeconds 2) asks with a short kind word (Rest?, Explore?, Play?) and no demand: a child can join by tapping the bubble, ignore it or interrupt it with any action without penalty. Joining gives no reward: no Care, Joy, timer, grade, preference, history or sound change and no double reward. The invitation is never saved, so older saves and existing pets stay compatible, fallback is clean, no scores show, core play stays offline-first in plain JavaScript, the 126 sprites stay unchanged and Sprite demo is unchanged. The service worker cache is tamaphony-v60. test_pet_initiative.js covers the facts, rule, wiring and cache, eligibility, scoring, preference differences, tie-break, exact boundaries, cooldown, sleep and urgent care overrides, determinism and trace, join, ignore, interrupt, no double rewards, no interference with player actions, muted and reduced-motion play, old saves and offline-first play."
    },
    "derivedFacts": {
      "issue": 58,
      "version": 1,
      "rule": "R69-DERIVED-FACTS",
      "observed": [
        "stage",
        "care",
        "joy",
        "asleep",
        "dirty",
        "resting",
        "fullness",
        "playCooldown",
        "sleepiness",
        "messAwakeTime",
        "stuffyTimer",
        "zeroTime"
      ],
      "conclusions": [
        "egg",
        "angel",
        "hatched",
        "resting",
        "sick",
        "sleeping",
        "awake",
        "hungry",
        "bored",
        "messy",
        "messReady",
        "stuffy",
        "tooFull",
        "feedEnabled",
        "canEat",
        "feedRefusal",
        "playEnabled",
        "canPlay",
        "playRefusal",
        "cue"
      ],
      "cues": [
        "daycare",
        "egg",
        "angel",
        "sick",
        "asleep",
        "hungry",
        "bored",
        "adult",
        "happy"
      ],
      "feedRefusals": [
        "resting",
        "locked",
        "sleeping",
        "full"
      ],
      "playRefusals": [
        "resting",
        "locked",
        "sleeping",
        "sick",
        "hungry",
        "cooldown"
      ],
      "saved": false,
      "derivedOnly": true,
      "offlineFirst": true,
      "plainJavaScript": true,
      "note": "Issue #58: one small pure derivation step (R69-DERIVED-FACTS). deriveFacts() in pure plain JavaScript separates observed state (raw stage, care, joy, asleep, dirty, resting, fullness, playCooldown, sleepiness, messAwakeTime, stuffyTimer and zeroTime) from inferred conclusions (egg, angel, hatched, resting, sick, sleeping, awake, hungry, bored, messy, messReady, stuffy, tooFull, feedEnabled, canEat, feedRefusal, playEnabled, canPlay, playRefusal and cue). Thresholds reuse existing facts: Care under 30 (gauges.care.warnBelow) is hungry, Joy under 30 (gauges.joy.warnBelow) is bored, Care 0 in a stage that can be sick is sick, asleep is sleeping only when hatched, awake, healthy and not resting, awake is hatched, not resting, not sick and not asleep, fullness + stomach.mealSize (32) > stomach.capacity (96) is too full, Play is refused under reactions.refusePlay.careBelow (30) plus a learned playRefuseDelta (Stubborn Streak +3 = 33) or while playCooldown is above 0. Cue priority is daycare, egg, angel, sick, asleep, hungry, bored, adult, happy, matching R16 and R46. Simulation attention calls (R22 and R56 priority), inferEmotion(), chooseIntention(), the Play display (rendergame() pill, status, hints and the Feed, Play and Ball buttons), feed(), playWithPet(), clearCallIfSatisfied() and replay_interface.js all share the same conclusions. Exact boundaries hold (Care 30 is not hungry and 29.9 is hungry; Joy 30 is not bored and 29.9 is bored; fullness 64 + 32 = 96 is allowed). Conclusions are recomputed after every action, tick and wake reward (#38), never persisted, never saved as a pet field, and add no new gauge and show no numbers. Older saves and existing pets stay compatible, fallback is clean, replay and UI agree, and the expression, hint and available action tell one consistent story. No feed, Play, Care, Joy, timer, grade, sound or sprite changes (126 sprites), Sprite demo is unchanged, core play stays offline-first in plain JavaScript, the service worker cache is tamaphony-v61, and test_pet_derived.js covers the facts, boundaries, actions, wake rewards, replay and UI agreement."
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
        "start fresh replaces the current pet inside its own profile slot; a picked egg adds a new pet profile and keeps the current pet safe (R64); other pets stay in My pets",
        "create stage egg with the chosen egg sprite",
        "timer = stages.egg.playSeconds",
        "care = gauges.care.playStart and joy = gauges.joy.playStart",
        "reset route, grades, averages, sick clock, mess, call, stomach, stuffy, sleep state, the Play cooldown (R42), checkpoint flags (R38), any rhythm round (R37) and the R39 memory card",
        "if a remembered angel in the active profile has not given a head start yet, the newest such memory gives it to this egg once: joy starts at gauges.joy.playStart + memories.headStartJoy (5), capped at gauges.joy.max (100), the memory is marked as given, and the flash area shows 'In memory of <name>! +5 Joy' instead of 'An egg!' (R39, R64)",
        "save the new egg and play the fresh or egg voice",
        "reset messAwakeTime := 0 and end any mess call"
      ],
      "source": "startGame()"
    },
    {
      "id": "R02-PAUSE-CLOCK",
      "scope": "both",
      "when": [
        "any view except Sprite demo is open (Play, Pet or Guide) and another view is hidden, or browser timers pause while the page stays open"
      ],
      "then": [
        "the pet clock runs on Play, Pet and Guide; only Sprite demo pauses it (R55)",
        "the Sprite demo clock runs only while its own screen is open",
        "a browser timer pause while the page stays open does not advance game time; the open view resumes from its last state",
        "closing the page stops the clock; on the next load, Play applies offline progress (R29) for the time since the save",
        "Sprite demo has no save and no offline progress"
      ],
      "source": "gameTick(), tick(), loadGame(), applyOffline()"
    },
    {
      "id": "R03-EGG-QUIET",
      "scope": "both",
      "when": [
        "stage = egg"
      ],
      "then": [
        "care and joy do not decay; the egg never shows sick, asleep or angel",
        "the hatch timer runs",
        "Play disables Feed and Play; tapping the pet still plays the egg voice",
        "the egg has no stomach fullness, stuffy state, rhythm round (R37), sleepiness or sleep timer; a new egg starts with fullness 0, stuffy timer 0, sleepiness 0, asleep false and sleep timer 0"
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
        "reset route, grades and averages; the sick clock starts at 0 (the egg has no sick clock)",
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
        "the Play cooldown (R42) carries over to the next stage and is not reset",
        "fullness, the stuffy timer, sleepiness, an active sleep and the call cooldown carry over to the next stage",
        "reset stage averages; the sick clock is not reset and carries over to the new stage (R13)",
        "an active rhythm round ends at once with no more beats (R37); Play saves, shows the trait lesson and plays the evolve sound; Sprite demo plays the evolve sound",
        "reset the stage first-Play flag on every new stage (R34)"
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
        "average care = sum(care * seconds in stage) / seconds in stage; use current care if no seconds passed; decay and digestion run before the sample",
        "grade good when average care >= 65, mixed when >= 45, poor when < 45 (facts.grades.minimumAverageCare; facts.gradeLine)",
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
        "the pet has 0, 1, 2 or 3 traits from its path",
        "each trait also has one small effect in facts.traits[stage][grade].effect; it applies from then on (R34); Shy Start adds its +2 Care cushion at once",
        "the lesson banner and trait chip show the effect text: lesson + effect.text",
        "the learned traits, in order, are stored in the pet's R39 memory when it becomes an angel"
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
        "care := max(0, care - play.careDecayPerSecond * (sleep.careDecayMultiplier if asleep else 1) * dt): 1 per second awake, 0.3 per second asleep",
        "during offline catch-up (R29), Care decay is multiplied by offline.careDecayMultiplier (0.1): 0.1 per second awake, 0.03 per second asleep",
        "when awake, joy := max(0, joy - play.joyDecayPerSecond * dt); when asleep, Joy does not decay and refills in R27",
        "decay continues in adult",
        "trait modifier (R34): while awake, Wild Streak adds 0.2 per second to Joy decay"
      ],
      "source": "gameTick()"
    },
    {
      "id": "R09-FEED",
      "scope": "play",
      "when": [
        "stage.feedAllowed is true (baby, child, teen or adult)",
        "the pet is awake (asleep disables Feed)"
      ],
      "then": [
        "if fullness + stomach.mealSize (32) > stomach.capacity (96), flash 'Too full...', show the sleepy face (R32) and change nothing; no mess step, save or feed sound",
        "otherwise add stomach.mealSize (32) to the hidden fullness; Care is not added at once (R25 adds it over time)",
        "add play.feed.joyGain (3) to joy, cap 100; when the pet is already stuffy (R36), add stuffy.feedJoyGain (1) instead",
        "when the new fullness is at or above stuffy.fullnessAtLeast (80), set the stuffy timer to stuffy.seconds (12) (R36): three quick meals reach 96 and start a short tummy ache",
        "advance the mess feed counter (R19)",
        "works at care 0: the next tick of digestion raises care above 0 and clears the sick clock",
        "save, show Yum! (or Yum! Uh oh... when R19 makes a mess), and play the feed sound",
        "when care >= reactions.happyBounce.careAtLeast (90), the pet does a happy bounce instead of the normal pop (R30)",
        "a favorite Feed (R35) adds favorites.joyBonus (4) to the Joy gain (3 + 4 = 7, or 1 + 4 = 5 while stuffy, R36), plays the happy bounce and flashes the lineage favorite message",
        "a first accepted Feed for this pet flashes checkpoints.messages.feed ('First Feed! ★') with the gold cheer style instead of the normal Feed flash; the bounce, sound and numbers do not change (R38)"
      ],
      "source": "feed()"
    },
    {
      "id": "R10-PLAY-ACTION",
      "scope": "play",
      "when": [
        "stage.playAllowed is true and the pet is awake",
        "the player taps Play (or the pet) and no rhythm round is active (R37)"
      ],
      "then": [
        "if care <= 0: no gain, show Too weak..., play the sick voice and start no rhythm round (R31, R37)",
        "when 0 < care < reactions.refusePlay.careBelow (30): refuse Play with Too hungry..., change nothing and start no rhythm round (R31, R37)",
        "otherwise, when the Play cooldown (R42) is above 0: refuse Play with 'Catch your breath!', change nothing and start no rhythm round (R42)",
        "otherwise (cooldown 0) start a rhythm round (R37): the accepted Play costs play.play.careCost (3) Care and adds sleep.playAddsSleepySeconds (8) to sleepiness once",
        "the base Joy comes from the rhythm beats in R37 instead of a flat play.play.joyGain (24): a good hit gives rhythm.goodJoyGain (10) Joy and a miss gives rhythm.missJoyGain (4) Joy, so three good hits give 30, two good hits and one miss give 24, and three misses give 12",
        "trait modifiers (R34) apply once when the round starts: Sunny Start gives +2 Joy on the first Play of each stage; Tough Start takes 2 Joy off every Play; Bright Spark costs 1 less Care; Stubborn Streak refuses Play below Care 33 instead of 30; Shy Start's +2 Care cushion is taken back at the pet's first accepted Play",
        "an accepted Play (a started rhythm round) sets the stage's first-Play flag (stagePlayed), which resets at each new stage and new egg",
        "a favorite Play (R35) adds favorites.joyBonus (4) once to the round total, plays the happy bounce and flashes the lineage favorite message instead of Wheee! at round end",
        "a first accepted Play for this pet flashes checkpoints.messages.play ('First Play! ★') with the gold cheer style when the round starts (R38); the round and its numbers do not change",
        "at round end, a non-favorite Play flashes Wheee! and pops the pet; Sprite demo has no rhythm toy",
        "when asleep or in egg or angel: Play is disabled and does nothing"
      ],
      "source": "playWithPet(), startRhythm(), rhythmStep(), rhythmTap(), rhythmResolve(), finishRhythm()"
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
        "the sick clock carries over a new stage (R13); it clears only when care becomes > 0 (digestion after feeding, or the Shy Start care cushion) or on a new egg (R01)",
        "Play disables Play and keeps Feed available; feeding raises fullness, and digestion raises care above 0 on the next tick and clears the sick clock",
        "care 0 wakes a sleeping pet with no Joy loss (R27), so the sick state replaces sleep and Feed becomes available",
        "Sprite demo free mode shows sick at care 0 but has no angel clock; growth mode runs R12"
      ],
      "source": "simulation.js step(), gameTick(), renderGame(), currentSprite()"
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
        "clear mess, call, stomach fullness, stuffy timer, sleepiness, sleep state, the Play cooldown (R42) and any rhythm round (R37); sprite := state-angel; play the angel sound; Play saves once",
        "when the pet becomes an angel, add its R39 memory to the local memory list: name (short name of its last form sprite), lineage, learned traits and lifespan (seconds from egg start to angel)",
        "sick clock resets to 0 only when care > 0 (digestion raises care above 0 after feeding, or the Shy Start care cushion), or on a new egg (R01); a new stage does not reset it (R13)",
        "in the Play screen the angel state replaces Feed and Play with the Hatch a new egg button, which opens the Pet tab at the New egg card (R55)",
        "clear messAwakeTime := 0 and any mess call (R56)"
      ],
      "source": "simulation.js step(), evolveGame(), renderGame()"
    },
    {
      "id": "R13-GROWTH-BEFORE-ANGEL",
      "scope": "both",
      "when": [
        "on the same tick, a growing stage's timer <= 0 and the sick clock would reach 8 seconds"
      ],
      "then": [
        "growth (R05) happens first, so the pet enters the new stage, learns its trait and shows its new sprite",
        "the sick clock keeps counting across the stage change: a new stage does not clear it (R05)",
        "after growth, if care is still <= 0 and the sick clock reaches 8 seconds on that tick, the pet becomes an angel on the same tick (R12); its R39 memory uses the new form",
        "if growth raised care above 0 (Shy Start care cushion, R34), the sick clock clears as in R12",
        "tick order is decay -> mess -> digest -> growth -> sick -> angel -> sleep -> call"
      ],
      "source": "simulation.js step(), gameTick(), evolveGame()"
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
        "stomach (R25), stuffy tummy (R36) and sleep (R26-R28) still apply to an adult",
        "Play keeps Feed and Play available; when awake and healthy it shows GROWN UP only while Care and Joy are at or above 30, and under 30 it shows the HUNGRY or BORED warning (R16, R46)"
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
        "priority: egg -> angel -> sick -> asleep (ASLEEP) -> care < gauges.care.warnBelow (HUNGRY) -> joy < gauges.joy.warnBelow (BORED) -> adult (GROWN UP) -> HAPPY",
        "HUNGRY and BORED show in every hatched awake healthy stage, including adult (Issue #17, facts.adultStatus, R46); an adult with Care and Joy at or above 30 shows GROWN UP and the 'all grown up' status (a Monarch keeps the perfect-care status)",
        "joy below 30 is only a mood warning; it never causes sickness, angel or a lower grade",
        "when asleep, the live pill is ASLEEP and the status says the pet is asleep, Care drains slower, Joy refills and tapping wakes it; Feed and Play are disabled",
        "when the pet is dirty and not egg, angel or sick, the status adds 'Clean the mess!'",
        "when a call is active, the HUNGRY or BORED status adds 'Tap the pet to answer.'",
        "when the pet is stuffy, awake and not sick, the status adds 'Tummy ache: Feed gives less Joy.' and the stuffy face badge shows near the pet (R36)"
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
        "write the pet and savedAt (Date.now() in epoch milliseconds) to localStorage key save.key (tamaphony-pet-v1) and remove legacyKey",
        "autosave every play.autosaveMs milliseconds while not angel",
        "the save also stores the checkpoint flags as checkpoints (R38)",
        "the save also stores age (seconds since the new egg, for R39 lifespan) and, while the pet is an egg, the honored memory card data as memorial (R39)",
        "the save also stores the Play cooldown as playCooldown (R42); older saves and egg or angel saves load it as 0",
        "load accepts a valid version, known egg, known stage, grades in the scale, path length matching routeLengthByStage, gauges clamped, and optional mess, call, fullness, stuffy, sleep, savedAt, checkpoint, age and memorial fields clamped to their ranges",
        "missing, invalid or older mess, call, fullness, stuffy and sleep fields load with safe defaults (clean, no call, fullness 0, stuffy timer 0, awake, sleepiness 0)",
        "missing or invalid checkpoint flags load as false, and an egg save clears them, so a loaded pet still gets each celebration once (R38)",
        "missing or invalid savedAt loads with no offline progress",
        "invalid saves are ignored and Play starts a new Dawn egg",
        "Start fresh replaces the pet inside its active profile slot; load restores the saved active profile pet, applies offline progress (R29) for the time since savedAt, saves once and shows a welcome message (R64)",
        "a rhythm round is not saved: loading or reloading starts no active round (R37)",
        "the R39 angel memory list is saved under memories.storageKey (tamaphony-angels-v1) and checked on load: bad JSON, a wrong version, a bad list or bad entries are ignored or dropped; a missing list loads as empty",
        "the save also stores messAwakeTime (dirty awake seconds for R56, 0 to 100); older saves load 0, and egg or angel saves load 0"
      ],
      "source": "saveGame(), loadGame(), clearSavedPet(), applyOffline(), loadMemories(), saveMemories()"
    },
    {
      "id": "R18-DEMO-BENCH",
      "scope": "demo",
      "when": [
        "the Sprite demo screen is open (opened only from the top menu, with a back arrow; the bottom tabs hide there, R55)"
      ],
      "then": [
        "it is an unsaved test bench: no localStorage save, no joy gauge, no mess, no attention call, no full stomach, no stuffy tummy (R36), no sleep, no reactions to care (R30-R32), no dreams (R33), no trait effects (R34), no rhythm toy (R37), no Play cooldown (R42), no favorites (R35) no growth checkpoints (R38) and no memories of angels (R39)",
        "growth mode uses stages.*.demoSeconds, starts care at gauges.care.demoStart, and follows R03-R06, R11-R15",
        "growth mode does not decay care during egg; after hatching it decays at the slider rate, default demo.careDecayDefaultPerSecond",
        "Feed adds demo.feed.careGain (15) to Care at once and is allowed in every stage; Skip stage forces the next transition using the current average or current care",
        "free play lets the player pick any sprite and move the Care slider; care 0 shows sick but never advances to angel",
        "the Sprite demo controls and behavior stay the same; only its way in changes (R55)"
      ],
      "source": "newLife(), evolve(), tick(), #feed, #skip, #mode"
    },
    {
      "id": "R19-MESS-APPEAR",
      "scope": "play",
      "when": [
        "stage.feedAllowed is true (baby, child, teen or adult)",
        "the pet is not dirty",
        "Feed is accepted by R09 and the mess feed counter reaches mess.feedsPerMess (3)"
      ],
      "then": [
        "set dirty := true and reset the mess feed counter to 0",
        "the accepted Feed still adds its normal fullness and joy",
        "save, show the mess icon, flash 'Yum! Uh oh...' and play the feed sound",
        "the mess feed counter does not grow while dirty; a new egg resets dirty and the counter to 0",
        "set messAwakeTime := 0 when the mess appears"
      ],
      "source": "feed(), startGame(), saveGame(), loadGame(), renderGame()"
    },
    {
      "id": "R20-MESS-DRAIN",
      "scope": "play",
      "phase": "mess",
      "executable": "simulation.js",
      "when": [
        "the pet is dirty and awake: pet.dirty is true; pet.asleep is false",
        "stage is baby, child, teen or adult: pet.stage is one of baby, child, teen, adult",
        "joy > facts.gauges.joy.min (0)",
        "Play view is open"
      ],
      "then": [
        "Joy decays at play.joyDecayPerSecond + mess.joyDecayExtraPerSecond (1.3 + 1 = 2.3) per second, floor 0",
        "phase mess: joy -= facts.mess.joyDecayExtraPerSecond (1) * elapsed, clamped at facts.gauges.joy.min (0), after decay and before digest",
        "this runs in the mess step after decay and before digestion",
        "Care decay, grades, sickness, angel and growth do not change",
        "Joy 0 from a mess is only a mood warning; it never causes sickness, angel or a lower grade",
        "while asleep, Joy does not drain from a mess and instead refills by R27"
      ],
      "source": "simulation.js (structured rule R20-MESS-DRAIN), renderGame()"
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
        "a mess lasts across growth stages until it is cleaned or a new egg starts",
        "the first clean for this pet flashes checkpoints.messages.clean ('First Clean! ★') with the gold cheer style instead of 'Clean!' (R38)",
        "reset messAwakeTime := 0 and end a mess call (R56) quietly; clean does not change the call cooldown"
      ],
      "source": "cleanMess(), renderGame()"
    },
    {
      "id": "R22-ATTENTION-CALL",
      "scope": "play",
      "when": [
        "stage is baby, child, teen or adult",
        "care > 0 (not sick)",
        "the pet is awake (not asleep)",
        "no call is active and the call cooldown is 0"
      ],
      "then": [
        "if care < gauges.care.warnBelow (30), start a 'hungry' call",
        "otherwise, if joy < gauges.joy.warnBelow (30), start a 'bored' call",
        "set call time := 0, show the call bubble, play the pet voice once and run the call clock",
        "an active call ends quietly when its trigger clears (care >= 30 for hungry, joy >= 30 for bored), when the pet becomes sick (care <= 0), an angel or asleep, or when a new egg starts",
        "the pet can call again when the cooldown reaches 0; growth does not reset the call or cooldown",
        "the cooldown ticks down while the stage is baby, child, teen or adult and care > 0, awake or asleep",
        "trait modifier (R34): Quiet Step adds 2 seconds to the give-up time (12 s instead of 10 s)",
        "priority when calls start: hungry (Care < 30) beats mess (R56), and mess beats bored (Joy < 30); a bored call gives way to a mess call without a sulk, and a hungry pet replaces a mess call with a hungry call",
        "while dirty awake time is at 100 s and Care is 30 or more, a mess call (R56) starts instead of a bored call"
      ],
      "source": "simulation.js step(), clearCallIfSatisfied(), startGame(), loadGame(), renderGame()"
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
        "a tap when no call is active only plays the pet voice",
        "a mess call (R56) cannot be answered: tapping the pet only plays its voice"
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
        "this runs in the call step after angel; a pet that is sick or angel does not sulk",
        "a mess call (R56) has no call clock and never sulks or sets the call cooldown"
      ],
      "source": "simulation.js step(), evolveGame(), renderGame()"
    },
    {
      "id": "R25-DIGEST",
      "scope": "play",
      "when": [
        "stage is baby, child, teen or adult",
        "fullness > 0"
      ],
      "then": [
        "fullness := max(0, fullness - stomach.digestPerSecond (6.4) * dt)",
        "care := min(gauges.care.max, care + the digested amount)",
        "one meal of stomach.mealSize (32) takes about 5 seconds at 6.4 per second",
        "this runs in the digest step after mess and before growth, awake or asleep; digestion pauses in egg and angel",
        "Care above 100 from digestion is lost; fullness carries across growth stages, resets to 0 on a new egg and is cleared when the pet becomes an angel",
        "when online digestion raises Care to gauges.care.max (100) for the first time in a pet, the full Care checkpoint flashes once (R38); offline catch-up does not fire it (R29)"
      ],
      "source": "gameTick(), feed(), startGame(), loadGame(), saveGame()"
    },
    {
      "id": "R26-SLEEP-START",
      "scope": "play",
      "when": [
        "stage is baby, child, teen or adult",
        "the pet is awake and care > 0"
      ],
      "then": [
        "sleepiness increases by dt while care > 0, capped at sleep.sleepyAfterAwakeSeconds (100); it pauses while asleep or at care 0",
        "each Play adds sleep.playAddsSleepySeconds (8) to sleepiness",
        "when sleepiness reaches 100 and care >= gauges.care.warnBelow (30), set asleep := true, sleep timer := sleep.sleepSeconds (20), sleepiness := 0, end any active call quietly, end an active rhythm round at once (R37), flash 'Zzz...' and save",
        "if care is below 30, sleepiness holds at 100 until care reaches 30",
        "growth does not reset sleepiness or an active sleep; a new egg resets sleepiness to 0, asleep false and the sleep timer to 0",
        "trait modifier (R34): Daydreamer adds 3 seconds to each nap (23 s instead of 20 s)",
        "a mess call (R56) ends quietly on sleep and dirty awake time pauses while asleep"
      ],
      "source": "simulation.js step(), playWithPet(), startGame(), loadGame(), renderGame()"
    },
    {
      "id": "R27-SLEEP-EFFECTS",
      "scope": "play",
      "when": [
        "asleep is true",
        "stage is baby, child, teen or adult"
      ],
      "then": [
        "Care decays at play.careDecayPerSecond * sleep.careDecayMultiplier (1 * 0.3 = 0.3) per second",
        "normal Joy decay and mess extra Joy drain pause; Joy refills at sleep.joyRefillPerSecond (1.0) per second toward 100",
        "Feed and Play are disabled and do not run; no attention call starts",
        "digestion (R25) and growth continue; the sleep timer decreases by dt",
        "when the sleep timer reaches 0, wake up: asleep false, sleepiness 0, run the R33 dream wake (flash 'Good morning!' or the dream result), then save; there is no Joy penalty",
        "if care reaches 0, wake at once with no Joy penalty so sickness and feeding take over; clear the call quietly",
        "while asleep the live pill is ASLEEP; tapping the pet runs R28; a new egg resets sleep and an angel clears it",
        "dirty awake time for the mess call (R56) pauses while asleep"
      ],
      "source": "simulation.js step(), gameTick(), renderGame(), startGame(), loadGame()"
    },
    {
      "id": "R28-SLEEP-WAKE",
      "scope": "play",
      "when": [
        "asleep is true",
        "care > 0",
        "the player taps the pet"
      ],
      "then": [
        "wake early: asleep := false, sleep timer := 0, sleepiness := 0",
        "joy := max(gauges.joy.min, joy - sleep.wakeJoyLoss (4))",
        "save, flash 'Grumble...', pop the pet and play the pet voice",
        "Feed and Play become available again when awake; an awake pet that is calling answers with R23, and an awake pet that is not calling just plays its voice; an early tap wake gets no R33 dream event"
      ],
      "source": "petTap(), renderGame()"
    },
    {
      "id": "R29-OFFLINE-PROGRESS",
      "scope": "play",
      "when": [
        "Play loads a valid save with a finite savedAt",
        "the save is not an angel",
        "elapsed = clamp((Date.now() - savedAt) / 1000, 0, offline.maxSeconds) is greater than 0"
      ],
      "then": [
        "run the normal Play tick rules for the elapsed time in steps of offline.stepSeconds (0.1 s): R08 decay (Care decay uses offline.careDecayMultiplier 0.1: 0.1 per second awake, 0.03 per second asleep), R20 mess drain, R25 digest, R36 stuffy timer countdown, R42 Play cooldown countdown, R11 sickness, R26-R28 sleep (a full nap runs the R33 dream wake; the Joy gain applies, but no bubble or flash shows) and R22-R24 calls",
        "growth timers pause offline (R47, facts.offlineGrowth, offline.pauseGrowth is true): the egg timer and the baby, child and teen stage timers do not count down, so the pet does not hatch or change stage, learn traits or finish growth during catch-up; the saved timer resumes on return; an egg left closed stays an egg, loses no Care and cannot become an angel offline (R03)",
        "time-weighted care averages still sample Care during offline time (R06), so an ignored offline stage lowers its grade when the stage later ends",
        "the sick clock runs offline (offline.pauseSickClock is false): after 8 consecutive seconds at Care 0 during catch-up the pet becomes an angel, and catch-up stops at the angel; no stage change happens offline (R47), so the sick clock stays in the same stage; with Care above 0 on return the normal 8-second sick window applies if Care reaches 0 online",
        "with the slower offline Care decay, a full-Care pet left awake lasts about 16 min 48 s before it becomes an angel, and a Care 78 pet lasts about 13 min 8 s; naps add time because Care decays 10 times slower asleep too; a short break that ends before Care hits 0 is safe",
        "no sounds, flashes or pet saves run during the catch-up (the R39 memory list is still written when an offline angel adds a memory); after it, save once with a new savedAt and show 'Welcome back! <time> away.' (for example '30 s', '1 min 40 s' or '8 h')",
        "offline time is capped at offline.maxSeconds (8 hours); a save with no savedAt gets no offline progress",
        "Sprite demo is unsaved and gets no offline progress",
        "trait effects (R34) run during catch-up too (gift timer, Joy decay, sleep length, first-Play flag); gift Joy applies but its flash does not show",
        "the stuffy timer counts down during catch-up too (R36), but no Feed taps happen offline, so the lower stuffy Feed Joy does not apply there",
        "no rhythm round runs offline and none is saved: a round ends at once when the page closes or loads (R37)",
        "growth checkpoints (R38) never fire or flash during catch-up; full Care reached offline fires on the next online tick only if Care is still at 100",
        "offline time counts in the pet's age (R39); an offline angel adds one R39 memory (name, lineage, traits, lifespan) to the local list with no flash or sound, and the next new egg can use it for the +5 Joy head start",
        "the Play cooldown (R42) counts down during catch-up too, but no Play taps happen offline, so no new cooldown starts and no Play is refused there",
        "dirty awake time counts offline and a mess call (R56) can start offline"
      ],
      "source": "simulation.js step(), loadGame(), applyOffline(), stepGame(), saveGame(), defaultAge()"
    },
    {
      "id": "R30-HAPPY-BOUNCE",
      "scope": "play",
      "when": [
        "stage.feedAllowed is true (baby, child, teen or adult)",
        "the pet is awake",
        "Feed is accepted by R09",
        "care >= reactions.happyBounce.careAtLeast (90)"
      ],
      "then": [
        "the pet does a happy bounce animation instead of the normal pop",
        "flash reactions.happyBounce.message ('Yum! So happy!') when no mess was made; R19's 'Yum! Uh oh...' stays when a mess was made and the pet still bounces",
        "Feed amounts, Care, Joy, fullness and grade rules do not change",
        "reactions are Play only; Sprite demo is unchanged",
        "a favorite Feed (R35) also bounces and flashes its favorite message; a Feed that makes a mess keeps 'Yum! Uh oh...'; a Feed at Care 90 or more keeps 'Yum! So happy!'"
      ],
      "source": "feed(), happyBounce()"
    },
    {
      "id": "R31-REFUSE-PLAY",
      "scope": "play",
      "when": [
        "stage.playAllowed is true (baby, child, teen or adult)",
        "the pet is awake",
        "the player taps Play",
        "care > 0 and care < reactions.refusePlay.careBelow (30)"
      ],
      "then": [
        "refuse Play: no Joy gain, no Care cost, no sleepiness and no rhythm round (R37)",
        "flash reactions.refusePlay.message ('Too hungry...'), pop the pet and play the pet voice",
        "the Play button stays enabled while the pet is awake so the refusal message can show; it is disabled for egg, angel and asleep",
        "when care <= 0, R10 still applies: show 'Too weak...' and play the sick voice",
        "with the Stubborn Streak trait (R34), the refusal line is Care 33 instead of 30: Play is refused at Care 1 to 32, with the same message and no changes",
        "when the Play cooldown (R42) is above 0 and Care is at or above the refusal line, Play is refused with 'Catch your breath!' and nothing changes (R42); the button stays enabled while awake"
      ],
      "source": "playWithPet(), renderGame()"
    },
    {
      "id": "R32-SLEEPY-FACE",
      "scope": "play",
      "when": [
        "stage.feedAllowed is true (baby, child, teen or adult)",
        "the pet is awake",
        "the player taps Feed and R09 refuses it because fullness + stomach.mealSize > stomach.capacity"
      ],
      "then": [
        "flash 'Too full...' and change nothing, as in R09",
        "show the sleepy face badge near the pet for reactions.sleepyFace.showSeconds (2 seconds), then hide it",
        "tapping Feed again while the badge is shown restarts the 2-second timer",
        "no feed sound, mess step, fed amount, save or Joy change",
        "reactions are Play only; Sprite demo is unchanged"
      ],
      "source": "feed(), showSleepyFace()"
    },
    {
      "id": "R33-DREAM-WAKE",
      "scope": "play",
      "when": [
        "a full nap ends: asleep is true, stage is baby, child, teen or adult, and the sleep timer reaches 0"
      ],
      "then": [
        "wake as in R27: asleep false, sleepiness 0, sleep timer 0",
        "pick one of dreams.events (dream, joy, hint) with Math.random, evenly",
        "dream: flash 'Good morning!' and show the dream bubble with dreams.dreamText for dreams.showSeconds (3 s)",
        "joy: joy := min(gauges.joy.max, joy + dreams.joyGain (5)) and flash dreams.joyMessage ('Sweet dream! +5 Joy') instead of 'Good morning!'",
        "hint: flash 'Good morning!' and show the dream bubble with dreams.hintLabel and the next stage: stage label and Play length from stages; when the next stage is adult (no Play timer) the bubble says it is the final form; an adult gets dreams.adultHint instead",
        "an early tap wake (R28) and the Care 0 wake (R27) do not run R33",
        "during offline catch-up (R29) the event still applies (the Joy gain counts) but no bubble, sound or flash shows",
        "the bubble hides after dreams.showSeconds, on a new dream, or when a new egg starts; only the joy event changes a number (Joy +5)",
        "Sprite demo has no sleep and no dreams; Care, grades, sleepiness, mess and calls do not change"
      ],
      "source": "gameTick(), stepGame(), dreamWake(), showDream()"
    },
    {
      "id": "R34-TRAIT-EFFECTS",
      "scope": "play",
      "when": [
        "the pet has learned a trait: its grade for baby, child or teen is in the route (R07)"
      ],
      "then": [
        "each trait has one effect: facts.traits[stage][grade].effect with a type, amount (or interval and gift numbers), message when needed and text; effects apply from the moment the trait is learned until a new egg starts, and continue in adult",
        "Sunny Start (baby good): the first Play round of each stage gives +2 extra Joy on top of the rhythm round (for example 24 + 2 = 26 with one miss, or 30 + 2 = 32 with three good hits)",
        "Shy Start (baby mixed): +2 Care when learned (cap 100); the pet keeps the cushion until its first accepted Play, which takes 2 Care back (floor 0); a refused Play does not take it",
        "Tough Start (baby poor): each Play round gives 2 less Joy (for example 24 - 2 = 22 with one miss, or 30 - 2 = 28 with three good hits)",
        "Bright Spark (child good): each Play costs 1 less Care (2 instead of 3)",
        "Daydreamer (child mixed): each nap lasts 3 seconds longer (23 s instead of 20 s)",
        "Stubborn Streak (child poor): Play is refused while Care is under 33 instead of 30 (1 to 32); Care 0 is still Too weak...",
        "Kind Heart (teen good): while awake, every 30 seconds the pet finds a small gift: +3 Joy (cap 100) and flash 'A small gift! +3 Joy'; the gift timer pauses during sleep",
        "Quiet Step (teen mixed): an attention call waits 2 extra seconds before the pet sulks (12 s instead of 10 s)",
        "Wild Streak (teen poor): while awake, Joy drains 0.2 per second faster (1.5 instead of 1.3)",
        "Shy Start's +2 Care cushion can fill Care to 100, which fires the one-time full Care checkpoint (R38)",
        "offline catch-up runs the same effects (R29) but shows no flash; grades, sickness, angel, the sleepiness threshold, mess and dream numbers do not change",
        "Play Joy and Care cost changes apply once when a rhythm round starts (R37); the first-Play flag (stagePlayed) is set when a round starts and resets at each new stage, a new egg and an angel; the Shy cushion flag (shyBonus) is saved and resets on a new egg and an angel; the gift timer starts at 0 on a new egg and is saved; a refused Play does not set the first-Play flag",
        "Sprite demo has no traits and no trait effects"
      ],
      "source": "traitBonus(), traitEffect(), traitEffectFor(), playWithPet(), stepGame(), simulation.js step(), renderGame()"
    },
    {
      "id": "R35-FAVORITE-LINEAGE",
      "scope": "play",
      "when": [
        "the player taps Feed (R09 accepts it) or Play (R10 accepts it)",
        "the pet's lineage favorite action (facts.favorites.byLineage[lineage].action) matches the action"
      ],
      "then": [
        "add favorites.joyBonus (4) to the Joy gain, cap 100: favorite Feed gives 3 + 4 = 7 Joy; a favorite Play adds +4 once to the rhythm round total (R37): 30 + 4 = 34 with three good hits, 24 + 4 = 28 with one miss, 12 + 4 = 16 with three misses",
        "the pet plays the happy bounce (R30) instead of the normal pop and flashes its lineage favorite message (for a favorite Play, at the end of the rhythm round, R37): Dawn 'Dawn loves the sunrise snack! +4 Joy' (Feed), Moss 'Moss loves leaf chase! +4 Joy' (Play), Star 'Star loves star tag! +4 Joy' (Play)",
        "a favorite Feed that makes a mess (R19) keeps 'Yum! Uh oh...' and still bounces; a favorite Feed at Care 90 or more keeps the R30 'Yum! So happy!' flash and still bounces",
        "a refused Play (R31), a Play at Care 0 ('Too weak...'), a refused Feed ('Too full...', R32) and an asleep pet give no favorite bonus, bounce or message",
        "non-favorite actions give the normal amounts, messages and pop; a favorite Play still costs play.play.careCost (3, or 2 with Bright Spark) and adds sleepiness once when the round starts, as in R10 and R37",
        "a favorite Feed while the pet is stuffy (R36) adds the bonus to the lower base gain: 1 + 4 = 5 Joy",
        "trait effects (R34) add on top of the favorite bonus once per round: for example Sunny Start on the first Play with a favorite Play gives 24 + 4 + 2 = 30 Joy with one miss (30 + 4 + 2 = 36 with three good hits); Tough Start with a favorite Play gives 24 - 2 + 4 = 26 Joy with one miss (30 - 2 + 4 = 32 with three good hits)",
        "the favorite comes from the pet's lineage, which the egg fixes (R01); it applies in baby, child, teen and adult, and a new egg uses its own lineage favorite",
        "favorite bonuses change Joy only; Care decay, sleepiness, grades, sickness, mess, sleep and dream numbers do not change",
        "offline catch-up (R29) has no Feed or Play taps, so no favorite bonus applies there",
        "Sprite demo has no joy and no favorites; favorites are Play only"
      ],
      "source": "favoriteFor(), isFavorite(), feed(), playWithPet()"
    },
    {
      "id": "R36-STUFFY-TUMMY",
      "scope": "play",
      "when": [
        "stage.feedAllowed is true (baby, child, teen or adult)",
        "R09 accepts a Feed"
      ],
      "then": [
        "before the meal, when the stuffy timer is above 0, the Feed's base Joy gain is stuffy.feedJoyGain (1) instead of play.feed.joyGain (3); a favorite Feed (R35) still adds favorites.joyBonus (4), so a stuffy favorite Feed gives 1 + 4 = 5 Joy",
        "after the meal is added, when fullness >= stuffy.fullnessAtLeast (80), set the stuffy timer to stuffy.seconds (12); three quick meals reach 96 and start the state, while a meal spaced out enough (fullness under 80) does not",
        "an accepted Feed while stuffy gives the lower base Joy gain; when the new fullness is again 80 or more, it restarts the 12-second timer",
        "the stuffy timer counts down by dt while the pet is hatched, awake or asleep; it pauses in egg and angel",
        "fullness, Care, Play Joy, sleepiness, mess, calls, grades, sickness and the favorite bonus do not change",
        "the pet shows a stuffy face badge and the status note 'Tummy ache: Feed gives less Joy.' while the stuffy timer is above 0 and the pet is awake, healthy and hatched",
        "a refused Feed (R32) and an asleep pet do not start or change the stuffy state; Sprite demo has no stomach, stuffy state or face badges",
        "the stuffy timer is saved as stuffyTimer, carries across growth stages, resets to 0 on a new egg and when the pet becomes an angel, and counts down during offline catch-up (R29)"
      ],
      "source": "feed(), stepGame(), renderGame(), saveGame(), loadGame()"
    },
    {
      "id": "R37-RHYTHM-PLAY",
      "scope": "play",
      "when": [
        "stage.playAllowed is true (baby, child, teen or adult), the pet is awake, care > 0 and care >= the R31 refusal line, and the player taps Play: a new rhythm round starts",
        "a rhythm round is active and the player taps the pet or the Play button"
      ],
      "then": [
        "the round has rhythm.beats (3) hops: after rhythm.leadInSeconds (0.6 s) the pet hops, then hops again every rhythm.beatSeconds (1 s); each hop opens a tap window of rhythm.hitWindowSeconds (0.3 s)",
        "a tap while a hop window is open is a good hit: +rhythm.goodJoyGain (10) Joy, cap 100; a tap between hops (early) or no tap before the window closes is a miss: +rhythm.missJoyGain (4) Joy, cap 100",
        "three good hits give 30 Joy (more than the old flat 24); two good hits and one miss give 24 (the old flat play.play.joyGain); three misses give 12 (less than 24)",
        "flat modifiers apply once when the round starts, not per beat: Tough Start (R34) -2 Joy, Sunny Start (R34) +2 Joy on the first Play round of each stage, and a favorite Play (R35) +4 Joy; a favorite round with three good hits gives 30 + 4 = 34 and a round with one miss gives 24 + 4 = 28",
        "Care cost (play.play.careCost 3, or 2 with Bright Spark, R34), sleep.playAddsSleepySeconds (8) sleepiness, the Shy Start cushion take-back (R34) the stage first-Play flag apply once when the round starts, and a new round sets the R42 Play cooldown (8 s from round start), as in R10 and R34",
        "each beat resolves and saves at once, so Joy from finished beats and the round-start costs and bonuses stay if the round ends early",
        "at round end a favorite Play flashes its lineage favorite message and does the happy bounce (R35); any other Play flashes 'Wheee!' and pops the pet",
        "tapping the pet or the Play button during a round is a rhythm tap only: it does not answer a call, wake the pet, or play the pet voice",
        "no rhythm round starts for a refused Play ('Too hungry...', R31), during the Play cooldown ('Catch your breath!', R42), at Care 0 ('Too weak...'), while asleep, in egg or in angel",
        "a round ends at once, with no more beats and no more Joy, when the pet falls asleep (R26), gets sick at Care 0 (R11), grows to a new stage (R05), becomes an angel (R12), starts a new egg (R01), loads a save (R17) or leaves Play (Pet, Guide or Sprite demo; R02, R55)",
        "rounds are not saved: a reload mid-round loads the saved pet with no active round; offline catch-up (R29) has no rhythm taps and adds no round Joy",
        "a good hit plays the pet voice and a hop plays the select sound; the round shows a mini-game overlay (#gameRhythm) with the prompt 'Tap when the pet hops!' and one dot per beat (yellow open, green hit, red miss), and the pet does a hop animation (.beat): page UI, not a new sprite",
        "an accepted Play that is the pet's first Play flashes checkpoints.messages.play ('First Play! ★') with the gold cheer style when the round starts (R38); it does not change the round",
        "Care, grades, sickness, mess, calls, stomach, stuffy tummy and Sprite demo do not change; the rhythm toy is Play only and Sprite demo has none"
      ],
      "source": "startRhythm(), rhythmStep(), rhythmTap(), rhythmResolve(), finishRhythm(), cancelRhythm(), hopPet(), renderRhythm(), playWithPet(), petTap(), stepGame()"
    },
    {
      "id": "R38-GROWTH-CHECKPOINT",
      "scope": "play",
      "when": [
        "stage.feedAllowed is true, the pet is awake, and R09 accepts a Feed: the pet's first accepted Feed",
        "stage.playAllowed is true, the pet is awake, care > 0 and care is at or above the R31 refusal line, and the player taps Play: the pet's first accepted Play round (R10, R37)",
        "stage is baby, child, teen or adult and Care reaches gauges.care.max (100) online, from R25 digestion or the R34 Shy Start cushion: the pet's first full Care",
        "the pet is dirty and the player taps the mess icon and R21 cleans it: the pet's first clean"
      ],
      "then": [
        "the pet has 4 one-time flags for checkpoints.events: feed (first accepted Feed), play (first accepted Play round), fullCare (first full Care at 100) and clean (first clean); each flag starts false on a new egg (R01)",
        "when the event happens and its flag is false, set the flag to true and flash checkpoints.messages[name] in the existing flash area (#gameMsg) with the gold cheer style (.cheer): 'First Feed! ★', 'First Play! ★', 'Care is full! ★' or 'First Clean! ★'",
        "the checkpoint flash replaces that action's normal flash for that one time: Feed's 'Yum!', 'Yum! So happy!', 'Yum! Uh oh...' or favorite message; 'Learned: <trait>' when the Shy Start cushion fills Care; or 'Clean!'. The first Play round flashes 'First Play! ★' when the round starts, while round end keeps its normal 'Wheee!' or favorite message",
        "the celebration is pure feedback: the pet animation, sound, Joy, Care, fullness, mess, sleep, calls, traits, favorites, grades, sickness, rhythm Joy and every rule number stay the same",
        "refused or blocked actions do not set a flag: refused Feed ('Too full...', R32), refused Play ('Too hungry...', R31), Play at Care 0 ('Too weak...'), an asleep pet, egg or angel, and tapping Feed, Play or the pet with no mess",
        "the first Play flag is set and saved when the round starts (R10, R37); the other flags save with their action or tick",
        "the flags are saved as checkpoints (R17) and reset to false on a new egg (R01); older saves load with all 4 flags false, so a loaded pet still gets each celebration once",
        "offline catch-up (R29) does not set flags or flash checkpoints; full Care reached offline fires on the next online tick only if Care is still at 100",
        "growth checkpoints are Play only and add no new sound; Sprite demo has none (R18)"
      ],
      "source": "markCheckpoint(), feed(), startRhythm(), cleanMess(), stepGame(), startGame(), loadGame(), saveGame()"
    },
    {
      "id": "R39-MEMORY-ANGEL",
      "scope": "play",
      "when": [
        "a pet becomes an angel (R12)",
        "a new egg starts (R01): Play opens with no valid save, Start fresh or an egg button"
      ],
      "then": [
        "when a pet becomes an angel, add one memory to a short local list saved under memories.storageKey (tamaphony-angels-v1): name (the short name of the pet's last form sprite), lineage, traits (the learned trait names from R07, in order) and lifespanSeconds (whole seconds from the new egg to the angel; age counts offline too, R29)",
        "keep the newest memories.maxEntries (5) memories and drop the oldest",
        "each memory starts as not given; when a new egg starts, the newest memory that has not given a head start yet gives it to that egg once: joy starts at gauges.joy.playStart + memories.headStartJoy (70 + 5 = 75, capped at 100), the memory is marked as given and saved, and the flash area (#gameMsg) shows 'In memory of <name>! +5 Joy' instead of 'An egg!'",
        "each memory gives a head start to one egg only; other memories stay in the list; an egg with no ungiven memory starts with joy = gauges.joy.playStart (70) and the normal 'An egg!' flash",
        "while the egg is on screen, the memory card (#gameMemory) shows 'In memory of <name> (lived <lifespan>). Traits: <traits>. This egg starts with +5 Joy.'; the card hides at hatch and does not show on later stages",
        "the memory list is validated on load: bad JSON, a wrong version, a bad list or bad entries are ignored or dropped; a missing list loads as empty; each profile keeps its own memory list; Start fresh keeps the active profile list and a picked egg starts a new profile with only the used memory (R64)",
        "the pet save also stores age (seconds since the new egg, for lifespan) and memorial (the honored memory while the pet is an egg) (R17); older saves with no age estimate it from the stage timers and load with no memorial",
        "when offline catch-up makes a pet an angel (R29), it adds one memory the same way, with no flash or sound, and catch-up stops at the angel; starting the next egg is the only rule that gives the head start",
        "memories change no Care, grade, timer or sound; the +5 starting Joy is the only number change; a fresh egg without a memory is unchanged; Sprite demo has none (R18)"
      ],
      "source": "recordMemory(), loadMemories(), saveMemories(), takeMemory(), defaultAge(), formatLifespan(), startGame(), loadGame(), saveGame(), stepGame(), renderGame()"
    },
    {
      "id": "R40-PATH-CHECK",
      "scope": "both",
      "when": [
        "a full growth run goes from egg to adult through 3 graded stages (baby, child, teen)",
        "or the sprite tree, trait data or voice map changes"
      ],
      "then": [
        "a route is 3 grades (baby, child, teen), one of 27 grade routes per egg line: 3 lineages x 27 = 81 adult routes, plus the secret Monarch (R15) for good / good / good",
        "each stage picks its sprite: egg = lineage egg; baby = lineage baby; child = child-<lineage>-<baby grade>; teen = teen-<lineage>-<baby grade>-<child grade>; adult = adult-<lineage>-<baby grade>-<child grade>-<teen grade>, replaced by adult-monarch when all three grades are good",
        "each growing stage shows its trait name, lesson and effect text from facts.traits[stage][grade] (R07); the 3 chips show the learned traits in order",
        "every one of the 126 manifest sprites has a matching SVG file under sprites/, a manifest entry with the same stage, lineage, grade, path and trait names, and its own seeded voice in sfx.js",
        "every manifest sprite id must parse to itself in sfx.js (no fallback voice), and every interaction (pet, select, feed, play, hatch, fresh, evolve, sick, angel) must build a non-empty sound pattern for it",
        "the small path check in audit_rules.py checks all 27 grade routes for each of the 3 lineages and the Monarch: the route sprite ids exist in the manifest and as SVG files, the manifest traits match rules.json traits, every trait name, lesson and effect text is present, and sfx.js accepts every sprite id",
        "the 4 main paths (all good, all mixed, all poor and the mixed route good / mixed / poor) are also checked on the real Play page: the egg hatches to the lineage baby (checked for each egg line), then each growing stage grows with the right sprite, trait names, lessons and sounds",
        "the path check is read-only: it adds no save field, no sound, no sprite and no rule number, and Sprite demo keeps the same forms and voices"
      ],
      "source": "audit_rules.py path check, sfx.js parseSprite(), profileFor(), patternFor(), lcd-demo.html evolveGame(), setLesson(), renderGame()"
    },
    {
      "id": "R41-PLAYTEST-PASS",
      "scope": "both",
      "when": [
        "a playtest pass records the feel of full egg-to-adult runs",
        "or the balance numbers, timers, grade lines or page copy change"
      ],
      "then": [
        "play full 190-second egg-to-adult runs on the real Play page with hand-style player policies: human click gaps, clean and answer delays, rhythm reaction times and realistic feeding thresholds; the run covers egg, baby, child, teen and adult",
        "check 1: Care and Joy feel while playing (stage averages, minimums, feeding thresholds, calls and sulks)",
        "check 2: nap length and how often the pet sleeps (naps per run, nap seconds, Daydreamer +3 s)",
        "check 3: mess and attention calls (how often they fire, how long the pet stays dirty, how many sulks)",
        "check 4: Feed-only grades in child and teen against the poor line of 40, with feeding thresholds 20, 25, 30 and 35",
        "check 5: offline returns after a short break and a long break (stages reached, Care and Joy left, angel and memory)",
        "record the numbers and the findings in facts.playtest: what feels too easy, too hard or confusing, and the reaction time and offline results",
        "use the findings to tune or to open GitHub issues; list the issue numbers in facts.playtest.followUps and in BACKLOG.md",
        "the playtest bench is read-only: it changes no number, timer, save field, sound, sprite or rule; a balance or clarity change needs its own pass and audit",
        "the hand-style runs do not replace a real person playing: state that limit when closing the playtest issue",
        "Sprite demo is unchanged"
      ],
      "source": "audit_rules.py playtest check, lcd-demo.html Play page (read-only), RULES.md playtest section"
    },
    {
      "id": "R42-PLAY-COOLDOWN",
      "scope": "play",
      "when": [
        "stage.playAllowed is true (baby, child, teen or adult), the pet is awake, care > 0 and care is at or above the R31 refusal line, the player taps Play, no rhythm round is active and the Play cooldown is 0: a new rhythm round starts (R10, R37)",
        "stage.playAllowed is true, the pet is awake, no rhythm round is active, care > 0 and care is at or above the R31 refusal line, and the player taps Play while the Play cooldown is above 0"
      ],
      "then": [
        "playLimit sets the limit: cooldownSeconds 8, startOn 'round start' and message 'Catch your breath!'",
        "an accepted Play sets the Play cooldown to playLimit.cooldownSeconds (8) when the round starts (R10, R37); a full round lasts about 2.9 s, so Play is refused for about 5 s after a full round ends",
        "while the Play cooldown is above 0 and no round is active, Play is refused with 'Catch your breath!': no Joy, no Care cost, no sleepiness, no rhythm round and no R38 checkpoint flag; the pet pops and plays its voice",
        "refusal order: a tap during an active round is a rhythm tap (R37); at Care 0 R10 shows 'Too weak...'; under the R31 refusal line R31 shows 'Too hungry...'; otherwise the Play cooldown shows 'Catch your breath!'",
        "the Play button stays enabled while the pet is awake, including during the cooldown, so the message can show (R31); it is disabled for egg, angel and asleep",
        "the Play cooldown counts down by dt on every Play tick while the pet is hatched, awake or asleep; it pauses in egg and angel",
        "the Play cooldown carries across growth stages (R05); it resets to 0 on a new egg (R01) and when the pet becomes an angel (R12)",
        "the Play cooldown is saved as playCooldown (R17); older saves and egg or angel saves load it as 0; a reload keeps the saved cooldown and starts no round (R37)",
        "the Play cooldown counts down during offline catch-up (R29); offline catch-up has no Play taps and adds no rhythm round",
        "the cooldown changes no other number: Care cost, +8 sleepiness, rhythm Joy, traits, favorites, grades, sleep, calls, mess and sickness stay the same (R10, R37)",
        "Sprite demo has no rhythm toy and no Play cooldown (R18)"
      ],
      "source": "playWithPet(), startRhythm(), stepGame(), saveGame(), loadGame()"
    },
    {
      "id": "R43-ANDROID-APP",
      "scope": "both",
      "when": [
        "the game is packaged as an Android app, or the shell, bundled assets, signing key, publish route or download page changes"
      ],
      "then": [
        "androidApp sets the app: name Tamaphony, package com.treytomes.tamaphony, versionName 2.1.0 (versionCode 7), compileSdk 35, targetSdk 35, minSdk 24 (Android 7.0)",
        "the shell is a WebView (MainActivity) that bundles the published game files from files/tamaphony into assets/www at build time and serves them from the local HTTPS origin https://appassets.androidplatform.net/ (entry /lcd-demo.html); sw.js and android.html are not bundled; files/tamaphony stays the one source of truth and R01-R42 stay the same",
        "the app asks for no permissions: no INTERNET permission, no network requests, no remote content and cleartext traffic off; links to other sites open in the device browser",
        "offline play: the game starts with no network because every asset is inside the APK; sound: Web Audio starts after the first tap (mediaPlaybackRequiresUserGesture true); saving: DOM storage is on and the pet saves to localStorage; full screen: the app is always immersive (status and navigation bars hidden, edge to edge) and the page hides its Full screen button when the browser has no Fullscreen API",
        "onPause sends a pagehide event so saveGame() runs before the WebView pauses; allowBackup is false so the save stays on the device; a killed app reloads through the normal save and offline catch-up (R29)",
        "the Android download link on the game page shows only in browsers: onPageFinished adds the class in-android-app and the link hides; android.html is not bundled",
        "clean-key release: the old in-repository key is compromised and removed; version 2.0.0 was a fresh install (asset tamaphony-2.0.0.apk) with no migration, bridge or save export/import; an app signed with the old key must be uninstalled first and the old saved pet, angel memories and sound setting are lost; version 2.1.0 uses the same private key and updates version 2.0.0 in place",
        "the new release key is private and held outside the repository; builds sign only when TAMAPHONY_KEYSTORE, TAMAPHONY_KEYSTORE_PASSWORD, TAMAPHONY_KEY_ALIAS and TAMAPHONY_KEY_PASSWORD are supplied; normal builds and android.yml never use release credentials",
        "release.yml uses the protected release environment with ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD and ANDROID_KEY_PASSWORD secrets plus ANDROID_KEY_ALIAS and ANDROID_RELEASE_SIGNER_SHA256 variables; it checks the APK signer against the expected new fingerprint, rejects the retired fingerprint and deletes the temporary key",
        "no keystore, keystore.properties, private key or password is stored in the repository; audit_rules.py rejects key files and the retired signer",
        "the release APK is signed with the private release key (APK Signature Scheme v2) and built by ./gradlew assembleRelease in files/android; publish_apk.py reads the signer from the built APK, copies it to files/android/dist/tamaphony-2.1.0.apk, writes files/android/dist/BUILD-INFO.json and fills the size and SHA-256 on android.html",
        "publish decision: direct APK download now from GitHub release v2.1.0 (asset tamaphony-2.1.0.apk), linked from android.html and the game page; releases signed with the retired key are not current downloads; Google Play later: it needs the owner's Play Console account, a one-time fee, a store listing, screenshots, a privacy note and Play App Signing",
        "store items: app name Tamaphony; icon files/tamaphony/icons/icon-512.png and launcher mipmaps from the maskable icon; screenshots in files/tamaphony; privacy note in files/android/PRIVACY.md and on android.html; signing key held privately by the owner outside the repository (alias tamaphony-release-v2)",
        "the fresh release build is checked: gradle assembleRelease builds with release-only credentials; aapt2 badging shows package com.treytomes.tamaphony, versionName 2.1.0, versionCode 7, minSdk 24, targetSdk 35 and no permissions; apksigner verifies the v2 signature and the expected signer; the APK holds 126 sprites, 5 icons, lcd-demo.html, rules.js, rules.json, simulation.js, sfx.js and manifest.webmanifest, and the bundled bytes match files/tamaphony; audit_rules.py checks BUILD-INFO.json, the APK and android.html and rejects old keys and committed key files",
        "the web page service worker cache is tamaphony-v48 and caches android.html; the Android shell does not use the service worker",
        "version 2.1.0 (versionCode 7) is the next release after the clean-key v2.0.0 release: it adds the persistent mess call (R56), the plain JavaScript simulation slices, the optional decision trace, the executable R20 rule pilot and the Care history reload fix; the APK still bundles 137 assets (126 sprites, 5 icons) and the page cache is tamaphony-v48"
      ],
      "source": "MainActivity.java (serveBundledAsset, enterImmersive, onPause, onPageFinished), files/android/app/build.gradle (syncWebAssets), files/android/publish_apk.py, files/tamaphony/android.html"
    },
    {
      "id": "R44-GRADE-LINE",
      "scope": "both",
      "when": [
        "a growing stage ends, or the grade lines in rules.json change"
      ],
      "then": [
        "grade lines live in facts.grades.minimumAverageCare and facts.gradeLine: good >= 65, mixed >= 45, poor < 45; average care is time-weighted and Joy is ignored",
        "mixed line raised from 40 to 45 (Issue #15): Feed-only play that feeds at the Care 30 hunger call now grades poor in child and teen (averages 42.3 and 43.3), so mixed / poor / poor",
        "Feed-only play under Care 35 still grades mixed / mixed / mixed (47.7 / 46.9); feeding under Care 25 or 20 stays mixed / poor / poor",
        "attentive play stays Monarch (averages 75.7 / 76.8 / 74.5), casual play stays all mixed (63.0 / 47.4 / 47.3) and slow play stays mixed / mixed / good (65.1 / 63.5 / 65.6)",
        "the 230-second simulation with the four play styles (attentive, casual, bare minimum and idle) was rerun on the real Play page: attentive stays Monarch, casual stays all mixed, bare minimum stays mixed / poor / poor (63.0 / 37.1 / 39.2) and idle stays an angel at 98.2 s; a Feed-only run under Care 30 gives 63.0 / 42.0 / 43.0 (mixed / poor / poor)",
        "Joy, Care, decay, timers, actions, traits, favorites, stuffy tummy, rhythm, play cooldown, saves, sickness, growth paths and Sprite demo do not change; Sprite demo uses the same grade lines",
        "the generated chart, rules.js, manifest, Play tip, demo grade note, README, RULES.md and audit all use 45"
      ],
      "source": "evolveGame(), evolve(), gradeFor(), build_sprites.py, audit_rules.py"
    },
    {
      "id": "R45-LIVE-AVERAGE",
      "scope": "play",
      "when": [
        "Play is in a growing stage (baby, child or teen)"
      ],
      "then": [
        "liveAverage (Issue #16) sets the live stage average display: while Play is in a growing stage (baby, child or teen), the Care stat's hint line #gameStageAvg shows 'Avg <n> · <grade>', where n is the time-weighted average care g.careSum / g.careTime rounded down (current care when no stage time has passed) and grade is good, mixed or poor from the same lines as R06 on the exact average",
        "in egg, adult and angel the same line shows 'Shapes growth' (liveAverage.hiddenText) with no grade color",
        "the line is read-only feedback: it changes no grade, timer, Care or Joy number, save field, sound or sprite; it adds no sprite (the sprite count stays 126)",
        "the line updates every Play tick and after growth; it reuses the existing hint line, so the Care stat height and mobile layout do not change and the text does not wrap at 390 px wide or more",
        "the Play tip adds: 'While a stage grows, the Care card shows its live stage average and grade: good ≥ 65, mixed ≥ 45, poor < 45.'",
        "Sprite demo is unchanged (R18)"
      ],
      "source": "renderGame(), paintRuleText()"
    },
    {
      "id": "R46-ADULT-WARNING",
      "scope": "play",
      "when": [
        "an adult pet is awake and healthy, and Care is under 30 or Joy is under 30"
      ],
      "then": [
        "adultStatus (Issue #17) sets the new status order: egg -> angel -> sick -> asleep -> HUNGRY (Care < 30) -> BORED (Joy < 30) -> adult (GROWN UP) -> happy; the HUNGRY and BORED warnings now come before the adult status (they were after it and hidden in adult)",
        "an adult at Care 2 shows the HUNGRY pill and '... is very hungry. Feed it!' (plus 'Tap the pet to answer.' while a call is active); an adult at Joy 2 shows the BORED pill and '... is bored. Play with it!'",
        "an adult with Care and Joy at 30 or more still shows the GROWN UP pill and '... is all grown up. Keep feeding and playing for fun.'; a Monarch keeps 'Perfect care! This pet became the secret Monarch.'; sick (SICK) and asleep (ASLEEP) still come first",
        "only the live pill, the status text and its color class change: no grade, timer, Care or Joy number, save field, sound or sprite changes; the attention call (R22) still fires the same way; it adds no sprite (the sprite count stays 126)",
        "the growing-stage warnings and Sprite demo are unchanged (R16, R18)"
      ],
      "source": "renderGame()"
    },
    {
      "id": "R47-OFFLINE-GROWTH",
      "scope": "play",
      "when": [
        "Play runs offline catch-up for a save that is not an angel (R29)"
      ],
      "then": [
        "offlineGrowth (Issue #18) sets offline.pauseGrowth true: the egg timer and the baby, child and teen stage timers do not count down during catch-up, so the pet does not hatch or change stage, learn traits or finish growth while the page is closed",
        "the saved timer resumes unchanged on return: a 2-minute break from a 14-second baby save (Care 74, Joy 64) comes back at baby with 0:16 left, Care 63.4 and Joy 19.9, and a 5-minute break also stays at baby (Care 46.8, Joy 0); an egg left closed stays an egg (the egg has no Care decay and cannot become an angel offline, R03)",
        "Care and Joy decay, digestion, sleep, naps, mess, calls, the stuffy timer, the Play cooldown, the gift timer, the stage Care average sampling and the sick clock still run offline (R29); the Care 100 and Care 78 'left awake' angel times (about 16 min 48 s and about 13 min 8 s) do not change; a 15-minute break from that baby save makes an angel at age 818 s, and a full-Care adult left closed becomes an angel at 1092 s offline (18 min 12 s, with naps); offline Care still decays 10 times slower",
        "offline stage Care sampling means an ignored offline stage lowers its grade when the stage later ends (R06); the live stage average (R45) shows the effect on return: 'Avg 68 · good' after 2 minutes and 'Avg 60 · mixed' after 5 minutes from that baby",
        "the welcome flash still says 'Welcome back! <time> away.'; age still counts offline time for R39 lifespan; online growth is unchanged (a baby at timer 1 s grows to child); no other rule number, save field, sound or sprite changes, and no sprite is added (the sprite count stays 126)",
        "the Play tip sentence now reads: 'If the page is closed, the pet stays in its stage and its growth timers pause (up to 8 hours), but it still loses Care at 0.1 per second (10 times slower) and can become an angel while you are away.'; Sprite demo is unchanged (R18)"
      ],
      "source": "applyOffline(), stepGame()"
    },
    {
      "id": "R48-ROOM-PROPS",
      "scope": "play",
      "when": [
        "Play shows a stage in the pixel display (renderGame)"
      ],
      "then": [
        "roomProps (Issue #19) unlocks one small prop per stage: baby rattle, child adds a potted plant, teen adds a window, and adult keeps all three props; an egg and an angel show no props",
        "the props sit inside the pixel display (#gameProps) behind the pet as inline pixel art (rattle bottom-left, plant bottom-right, window top-right), clear of the pet, care meter and corner badges, and stay visible during sleep and the sick blink",
        "the rattle and window are visual only (pointer-events none, no sound); the potted plant becomes a gentle tap toy button under R62-ROOM-TOY (Issue #49)",
        "the rattle and window change no Care, Joy, timer, grade, save field, sound or sprite, and no sprite is added (the sprite count stays 126); the Play tip adds the props sentence; Sprite demo is unchanged (R18)"
      ],
      "source": "renderGame()"
    },
    {
      "id": "R49-PET-MOVEMENT",
      "scope": "play",
      "when": [
        "Play is online and the pet is awake, healthy and hatched (renderGame, stepGame)",
        "or the pet is happy (happyBounce)"
      ],
      "then": [
        "petMovement (Issue #20) moves the pet wrapper (#gamePetWrap) between a few idle hop spots near the middle of the pixel display: center, left, right, up-left and up-right; the offsets are --pet-x and --pet-y in percent of the pet's own size",
        "while awake and healthy, the pet hops to a different idle spot every idleIntervalSeconds (6 s); happyBounce() starts a short happyWander route (left, up-right, right, center, 0.4 s per spot) and then returns to center",
        "on a small screen (media max-width 899px) the offsets shrink by smallScreenRange (x 0.45, y 0.3), so the pet stays near the center; the pet stays clear of the care meter, the rhythm prompt, props and corner badges",
        "egg, angel, sleep and the sick blink (Care 0) return the pet to center and stop movement; an active rhythm round pauses movement; prefers-reduced-motion: reduce turns movement off in CSS and JS",
        "movement is visual only and is not saved: no Care, Joy, timer, grade, save field, sound or sprite changes, and no sprite is added (the sprite count stays 126); the Play tip adds the movement sentence; Sprite demo is unchanged (R18)"
      ],
      "source": "renderGame(), stepGame(), movementStep(), happyBounce(), resetMovement()"
    },
    {
      "id": "R50-MESS-ROOM",
      "scope": "play",
      "when": [
        "Play shows a dirty pet in baby, child, teen or adult (renderGame)"
      ],
      "then": [
        "messRoom (Issue #21) draws the mess as a pixel pile on the floor of the pixel display (#gameMess) at the bottom-left inside #gameLcd, with an ink outline and multiply blend, visible on every LCD color and during the sick blink",
        "the corner badge card is gone: the pile is part of the room scene behind the pet, and a transparent expanded hit area keeps a full button-sized tap target around the pile on small screens",
        "tap-to-clean (R21) and the mess rules (R19, R20, R22-R24) do not change: 3 Feeds while clean add the mess, an awake dirty pet loses 1 extra Joy per second, and the call rules stay the same",
        "the pile wiggle turns off with prefers-reduced-motion: reduce; the mess is visual only: no Care, Joy, timer, grade, save field, sound or sprite change, and no sprite is added (the sprite count stays 126); the Play tip adds the mess room sentence; Sprite demo is unchanged (R18)",
        "Issue #30 later adds the persistent mess call (R56) at 100 dirty awake seconds; the mess and clean rules here stay the same"
      ],
      "source": "renderGame(), cleanMess()"
    },
    {
      "id": "R51-LINE-HOME",
      "scope": "play",
      "when": [
        "Play shows a pet in the pixel display (renderGame)"
      ],
      "then": [
        "lineHome (Issue #22) gives each pet line its own simple pixel-art room in the pixel display (#gameHome) behind the props, mess and pet: Dawn a sunrise hill, Moss a meadow with a plant, and Star a night sky with a moon and stars",
        "renderGame() sets data-lineage on #gameLcd from g.lineage and CSS shows the matching inline SVG; the art is a 44x40 pixel grid at the edges and floor with multiply blend, so the pet stays in front and easy to see on every LCD color and during the sick blink",
        "the room shows for every stage from egg to adult on each line; the art is static and visual only: no Care, Joy, timer, grade, growth, save field, sound or sprite change, and no sprite is added (the sprite count stays 126); the Play tip adds the room sentence; Sprite demo is unchanged (R18)"
      ],
      "source": "renderGame()"
    },
    {
      "id": "R52-FLOOR-ROOM",
      "scope": "play",
      "when": [
        "Play shows a pet in the pixel display (renderGame)",
        "or a Feed is accepted, the pet is asleep, or a Play rhythm round is active"
      ],
      "then": [
        "floor (Issue #23) adds a pixel floor strip along the bottom of the pixel display (#gameFloor) behind the props, mess and pet: a pale sand strip on the bottom 5 rows of the 44x40 room grid (viewBox 0 0 44 5; drawn in 44 x 5 pet-pixel cells on the screen grid, R53), inline pixel art with crisp edges and multiply blend, so it stays crisp on phones and visible on every LCD color and during the sick blink",
        "three small inline 16x16 pixel-art items sit on the floor: a food bowl (bottom-right) for 2.5 s after an accepted Feed, a pillow (bottom-center) while the pet sleeps at nap time, and a ball (bottom-left-center) during a Play rhythm round",
        "renderGame() sets data-bowl, data-pillow and data-ball on #gameLcd; the bowl timer is not saved and counts down online only; the pillow hides during the sick blink; the ball hop turns off with prefers-reduced-motion: reduce",
        "the floor and items are visual only: no Care, Joy, timer, grade, growth, save field, sound or sprite change, and no sprite is added (the sprite count stays 126); the Play tip adds the floor sentence; Sprite demo is unchanged (R18)"
      ],
      "source": "renderGame(), feed(), stepGame()"
    },
    {
      "id": "R53-ALIGN-GRID",
      "scope": "play",
      "when": [
        "Play shows a pet in the pixel display (layoutGrid, renderGame)"
      ],
      "then": [
        "grid (Issue #24) sizes the Play screen grid to the pet's pixels: one grid cell is pet width / 16 (12 px at the 192 px pet cap on desktop, 11.61 px on a 390 x 844 phone), and the faint 1 px lines align with the pet's resting top-left pixel edge",
        "layoutGrid() sets --px, --grid-x, --grid-y and --floor-bottom on #gameLcd on load, on resize, when the Play view opens and when the display size changes; #gameLcd::after draws the grid, so the grid lines stay even at every display size and at the 192 px pet cap",
        "the floor strip (44 x 5 pet-pixel cells, with a rim base to the bottom edge), the floor items (bowl 4, pillow 5 and ball 3 cells; 3, 3 and 2 on phones) and the props (4 cells; 3 on phones) are sized in whole pet-pixel cells and sit on the grid; the props stand on the floor; the rhythm dots, care meter and corner badges sit cleanly on the grid",
        "the grid is visual only: no Care, Joy, timer, grade, growth, save field, sound or sprite change, and no sprite is added (the sprite count stays 126); the Play tip adds the grid sentence; Sprite demo is unchanged (R18)"
      ],
      "source": "layoutGrid(), renderGame()"
    },
    {
      "id": "R54-SLEEP-DIM",
      "scope": "play",
      "when": [
        "Play shows a sleeping pet in the pixel display (renderGame)"
      ],
      "then": [
        "sleepDim (Issue #25) dims the screen while the pet sleeps: #gameLcd gets data-asleep=\"1\" from renderGame() when the pet is asleep in baby, child, teen or adult and not sick (the same asleep check as the pillow and the Zzz mark), and data-asleep=\"0\" when the pet wakes",
        "a night veil (.game-lcd::before, z-index 3, multiply blend, radial gradient rgba(22, 32, 66, .08) to rgba(22, 32, 66, .22)) fades in over the pet and room, the grid (#gameLcd::after) drops to opacity .5 and the line room, floor strip and props drop to .55, so the screen goes soft like a night light",
        "the screen comes back to normal when the pet wakes; the Zzz mark and care meter stay above the veil (z-index 4), so the Zzz mark stays visible; an egg and an angel are not asleep and do not dim; a sick pet is not asleep, so the dim hides during the sick blink and the red border blink stays clear; the look is soft on every LCD color",
        "the .7 s opacity transition turns off with prefers-reduced-motion: reduce, and the Zzz float and sleep breathe turn off there too; the dim is visual only: no sleep timer, Care, Joy, grade, growth, save field, sound or sprite change, and no sprite is added (the sprite count stays 126); the Play tip adds the sleep dim sentence; Sprite demo is unchanged (R18)"
      ],
      "source": "renderGame()"
    },
    {
      "id": "R55-APP-SHELL",
      "scope": "both",
      "when": [
        "the app opens, or the player picks a bottom tab, a menu item, a new egg or the back arrow"
      ],
      "then": [
        "appShell (Issue #26) gives the page a normal Android app shell: a 56 px top bar (title, sound toggle, web-only full screen button, menu) and a 64 px bottom bar with 3 tabs (Play, Pet, Guide), 48 px tap targets, portrait content centered at max 560 px and wide screens at max 960 px, flat paper look with sans-serif app text and 12-16 px cards while the pixel LCD stays",
        "the menu holds Sprite demo and Download for Android; the Android download link hides in the Android app through the existing in-android-app class; Sprite demo opens only from the menu on its own screen with a back arrow, and the bottom tabs hide there; its controls and behavior do not change (R18)",
        "Play shows the stage header, a flexible pixel display, a short fixed-height status strip, stage progress, compact Care and Joy bars and the Feed and Play buttons (icon and label); it does not show the tip, lesson card, trait chips, memory card, new egg picker, Start fresh, Android link or Feed and Play subtitles; Play does not scroll at 360 x 640, 390 x 844, 412 x 915 or 640 x 360 landscape",
        "the Pet screen holds the pet summary with growth grades, the latest trait lesson, 3 trait rows with the full lesson and effect text, the memory list (newest 5) with the egg memory card, New egg and Start fresh; clearing a living pet asks for confirmation first; after a new egg starts the Play tab opens",
        "the Guide screen holds the full tips in short expandable sections with a growth timeline, scannable bullet lists and the Feed and Play subtitles",
        "in angel state Play replaces Feed and Play with Hatch a new egg, which opens the Pet tab at the New egg card (R12)",
        "the pet keeps running on Play, Pet and Guide; only Sprite demo pauses the clock (R02); leaving Play ends an active rhythm round (R37); no gameplay, save field, sound or sprite changes, and no sprite is added (the sprite count stays 126)"
      ],
      "source": "showView(), renderGame(), fitStage(), layoutGrid(), gameTick(), askNewEgg(), #menuBtn, #appMenu, #demoBack, #gameHatch"
    },
    {
      "id": "R56-MESS-CALL",
      "scope": "play",
      "when": [
        "stage is baby, child, teen or adult (feedAllowed)",
        "the pet is dirty and awake: pet.dirty is true; pet.asleep is false",
        "care > 0 (not sick)",
        "pet.messAwakeTime reaches mess.callAfterAwakeSeconds (100) dirty awake seconds"
      ],
      "then": [
        "track messAwakeTime: +elapsed while dirty, awake and healthy (offline included), capped at 100; it pauses while asleep or sick and resets to 0 when clean, on a new egg, at the angel and on a non-feed stage",
        "start a persistent \"mess\" call: callReason := \"mess\", callTime := 0, show the call bubble, play the pet voice once and emit call event reason \"mess\"",
        "priority at the call step: hungry (Care < 30) beats mess, and mess beats bored (Joy < 30); a mess call replaces a bored call without a sulk, and a hungry pet replaces a mess call with a hungry call; hungry and bored calls still need callCooldown 0 to start, while a mess call ignores callCooldown",
        "a mess call ignores attentionCall.giveUpSeconds: callTime stays 0 and it never sulks or sets callCooldown",
        "the mess call stays until the mess is cleaned (R21), the pet falls asleep, gets sick (Care <= 0), becomes an angel or starts a new egg; if still dirty and at 100 s awake when the pet wakes or the hungry call clears, the mess call starts again",
        "tapping the pet during a mess call does not answer it: no Joy, no cooldown and no end (R23); the status line shows \"Clean the mess!\" with no \"Tap the pet to answer.\"",
        "the mess call changes no Care, Joy, grade, growth or sleep number; the R20 mess Joy drain stays the same",
        "saved as messAwakeTime and callReason \"mess\"; older saves load messAwakeTime 0; an egg or angel loads messAwakeTime 0 and no mess call",
        "runs offline under R29; Sprite demo has none"
      ],
      "source": "simulation.js step(), feed(), cleanMess(), petTap(), renderGame(), startGame(), loadGame(), saveGame(), replay_interface.js"
    },
    {
      "id": "R57-PET-IDENTITY",
      "scope": "play",
      "when": [
        "a new egg starts, an older save loads, or the player opens Name at hatch or on the Pet screen"
      ],
      "then": [
        "Issue #43: every pet stores a stable petId and a saved name, separate from egg, sprite, lineage, stage and path",
        "a new egg starts with a friendly default name from petIdentity.defaults (Dawn, Moss or Star) and a distinct new petId; naming is optional",
        "hatch shows a small Name button on Play; the Pet screen has the same Name button; No prompt opens by itself and the game never pauses",
        "Name opens a small editor with the current name filled in and Save and Skip; Save trims spaces, uses the default when empty, keeps at most petIdentity.maxNameLength (20) characters and stores the name; Skip or closing keeps the old name",
        "hatch, growth, reload, memory and angel text use the saved name, so the pet stays the same named friend when its form changes; sprite and form names stay in Sprite demo and Guide",
        "Older saves with no name or petId load without a prompt: their current visible short form name is saved as the first name and they get a petId",
        "memories record the saved pet name; petId and name are saved in the pet save and kept in snapshot/replay fields; export can include them",
        "Sprite demo and all gameplay numbers, timers, grades, sounds and sprites are unchanged; cache tamaphony-v49"
      ],
      "source": "startGame(), loadGame(), saveGame(), renderGame(), recordMemory(), openNameEditor(), savePetName(), game_harness.js, replay_interface.js"
    },
    {
      "id": "R58-SAVE-FILES",
      "scope": "play",
      "when": [
        "a grown-up opens the Grown-up area from the top menu to save a copy, load a save file or restore a recovery copy",
        "before a new egg, import or restore replaces the current pet",
        "the egg hatches, the pet evolves or becomes an angel"
      ],
      "then": [
        "Issue #44: the Grown-up area is separate from everyday play on Play, Pet and Guide; the bottom tabs and normal controls are unchanged",
        "Save a copy writes versioned local JSON (format tamaphony-save, formatVersion 1) with exportedAt, the saved pet, the memory list and any unlocked collection data; the file works offline and includes petId and name",
        "Loading a file validates and migrates the JSON before replacing anything: bad JSON, the wrong format, an unsupported version, a missing or invalid pet and bad memories or collection are rejected with a clear message and nothing changes; older pet saves such as one with no petId or name pass the same silent migration as a normal load",
        "A preview shows the current pet next to the pet in the file (name, stage and line) and both memory counts; Cancel is the first choice and closing or Escape changes nothing; only Replace pet writes the file data",
        "Recovery copies are bounded and rotating: at most saveFiles.maxSnapshots (3) live in tamaphony-recovery-v1, newest kept, oldest dropped; a copy is kept before a new egg, import or restore, and when the egg hatches, the pet evolves or becomes an angel",
        "Recovery copies in the Grown-up area can be previewed and restored through the same preview; restoring first keeps a copy of the current pet",
        "Each replace writes a pending marker in tamaphony-save-pending-v1, then the pet save, memories and collection, then clears the marker; a failed write rolls back to the old data, and a marker left by an interrupted write restores the linked recovery copy on the next open",
        "An unavailable storage case (blocked or full) keeps the game playable, export still works from the live pet, and loading a file refuses with a clear message and keeps the current pet unchanged",
        "Browser file handoff uses a local download and a file input; the Android shell uses the system file picker and a small save bridge that passes file text to JavaScript, with no network, no new permission and all save state logic in JavaScript",
        "Imported pets resume from now and do not lose Care for the time since the file or copy was made; existing saves and pets stay compatible; Sprite demo and all gameplay numbers, timers, grades, sounds and sprites are unchanged (the sprite count stays 126); cache tamaphony-v50"
      ],
      "source": "save_files.js buildExport(), parseExportText(), buildRecoverySnapshot(), rotateRecovery(); lcd-demo.html exportSaveFile(), handleImportText(), openSavePreview(), confirmSavePreview(), captureRecovery(), recoverPendingWrite(); MainActivity.java file handoff; test_save_files.js"
    },
    {
      "id": "R59-DISCOVERY-ALBUM",
      "scope": "play",
      "when": [
        "a new egg starts in Play, an egg hatches, or the pet grows to a new form in Play",
        "the player opens the discovery album from the Pet screen or the top menu"
      ],
      "then": [
        "Issue #45: the album is optional and lives on its own screen, opened from the Pet screen or the top menu; Play, Pet, Guide and the bottom tabs stay unchanged",
        "the album tracks the unique forms the player has actually raised in Play, with silhouettes, discovery date, visit count, lineage, traits and family progress",
        "the album counts only forms reachable in Play: 3 eggs, 3 babies, 9 children, 27 teens, 78 adult forms and the shared secret Monarch (121 forms; 40 per lineage plus the secret family)",
        "each earned form counts once per visit: a new egg, a hatch and each growth in Play add one visit; a reload, an imported or restored pet and the Sprite demo preview never count",
        "repeat visits from another pet raise the same form's count without adding a duplicate; the shared Monarch form counts once for every lineage that reaches perfect care and shows in the secret family",
        "each discovered entry shows its picture first, name, discovery date, count, lineage and learned traits; undiscovered forms show a silhouette and a hidden name; the secret form stays a surprise with a generic silhouette and secret label until found",
        "family progress shows found counts for each lineage family and the secret family without calling any route a failure, and the album avoids failure wording",
        "collection data is saved locally in tamaphony-collection-v1 across pets and kept in export files and recovery copies with discovery dates and counts; old {v:1, forms} collection lists load as found once with no date",
        "existing saves and pets stay compatible; storage being unavailable keeps play working; Sprite demo and all gameplay numbers, timers, grades, sounds and sprites are unchanged (the sprite count stays 126); cache tamaphony-v51"
      ],
      "source": "save_files.js cleanCollection(), buildExport(), parseExportText(); lcd-demo.html buildAlbumForms(), recordDiscovery(), renderAlbum(), loadCollection(), saveCollection(), startGame(), evolveGame(), showView(); test_discovery_album.js"
    },
    {
      "id": "R60-DAYCARE",
      "scope": "play",
      "when": [
        "the player starts daycare from the Play button or the Pet screen",
        "the page closes, reloads or reopens while the pet is in daycare",
        "the player taps Resume"
      ],
      "then": [
        "Issue #46: daycare is an explicit, reversible break, distinct from normal sleep and offline progression; the button is optional and never opens by itself",
        "while daycare is on, all Play ticks pause: Care, Joy, needs, age, growth timers, stage Care sampling, digestion, sleep, sickness clock, calls, mess, stuffy and Play cooldowns, gift timers, checkpoints, memories and discovery counts freeze, and Feed, Play, pet taps and cleaning do nothing",
        "daycare is saved in the pet as daycare and daycareSince; a reload or long absence keeps the pet resting and skips offline catch-up with no retroactive decay, growth or rewards",
        "Resume turns daycare off and starts a fresh time baseline at the current clock (savedAt resets) so only time after Resume counts, with no catch-up for time spent in daycare",
        "the resting pet shows a clear resting cue (IN DAYCARE pill and Resting at daycare badge) and an obvious Resume button; Resume flashes Welcome back! and no copy shames the player for taking a break",
        "existing pets and older saves without daycare fields load normally with daycare off; normal offline progression outside daycare is unchanged (R29, R47); egg through adult can rest, an angel cannot, and a new egg clears daycare",
        "export files and recovery copies keep the daycare fields; no gameplay numbers, grades, sounds or sprites change (126 sprites), and Sprite demo is unchanged; cache tamaphony-v52; tested by test_daycare.js"
      ],
      "source": "lcd-demo.html setDaycare(), renderGame(), loadGame(), saveGame(); simulation.js step(); replay_interface.js; test_daycare.js"
    },
    {
      "id": "R61-HOBBY",
      "scope": "play",
      "when": [
        "the pet is an adult (all adult forms, including the Monarch)",
        "the player taps Start painting, Pause painting or Keep painting on the Pet screen"
      ],
      "then": [
        "Issue #48: hobby (Painting) gives adult pets a first repeatable hobby with a visible keepsake; it is optional and never opens by itself",
        "the Hobby: Painting card shows only for adults; Start painting begins a 9-second picture of 3 strokes (one every 3 seconds); the Play display shows an easel whose picture gains one dab per stroke while the pet dabs and pops, so the pet demonstrates the activity",
        "painting advances only while the page is open and the pet is an awake, healthy adult with no Play round and no daycare: sleep, sickness (Care 0), a Play round or daycare pauses it and it resumes from the same stroke; Pause painting keeps the stroke progress and Keep painting continues; Feed, Play and normal care still work, so an interruption returns to normal care with no penalty",
        "a finished painting adds +5 Joy once (clamped at 100), adds 1 finished painting and clears the canvas; every 3 finished paintings earns a keepsake; the card shows the finished count, keepsake count, next keepsake and Keepsake: First painting with a star",
        "there is no score, no mistake, no failure wording and no daily streak; the player can watch or pause any time, and every completion flashes a kind message (A little masterpiece! or New keepsake: First painting!)",
        "progress saves on the pet as hobby with active, progress and sessions; a reload keeps mid-painting progress with no duplicate reward, and offline catch-up never advances the hobby or grants retroactive rewards",
        "older saves and existing pets without hobby load cleanly with 0 paintings; export files and recovery copies keep the hobby fields; a new egg and the angel clear active progress; all adult forms stay playable; Sprite demo, grades, sounds and sprites are unchanged (126 sprites); cache tamaphony-v53; tested by test_hobby.js"
      ],
      "source": "lcd-demo.html freshHobby(), normalizeHobby(), hobbyStrokes(), toggleHobby(), hobbyStep(), completeHobby(), renderGame(), buildPetSave(), buildPetFromSave(), startGame(), evolveGame(), setDaycare(); simulation.js clonePet(); replay_interface.js; test_hobby.js"
    },
    {
      "id": "R62-ROOM-TOY",
      "scope": "play",
      "when": [
        "the pet is a child, teen or adult and its potted plant is showing in the room",
        "the player taps the potted plant"
      ],
      "then": [
        "Issue #49: roomToy turns one existing room prop into a discoverable contextual toy without adding another permanent toolbar; the potted plant is the toy and the rattle and window stay visual only",
        "the plant is a real button with a generous transparent hit area (at least 44 px) and a gentle sparkle invitation; there is no new toolbar and a stray tap is harmless",
        "a tap shows a brief reaction: the plant wiggles and an awake healthy pet flashes The plant rustles!; while the pet sleeps or is sick the plant gives only a quiet sway with no sound or flash and the pet stays asleep; in daycare, or before the plant unlocks (egg, baby, angel), a tap does nothing",
        "each tap is reported to the simulation with roomToy(state, facts, plant, context): it checks the stage and daycare, never changes Care, Joy, timers or any gauge, and can record an opt-in trace entry; no save field changes",
        "the plant never takes taps from the pet or mess, and a tap never feeds, plays, cleans or wakes the pet; taps change no Care, Joy, timer, grade, sound or sprite (126 sprites), existing pets stay compatible, core play stays offline-first and Sprite demo is unchanged; cache tamaphony-v54; tested by test_room_toy.js"
      ],
      "source": "lcd-demo.html renderGame(), tapPlant(), plantReaction(); simulation.js roomToy(); test_room_toy.js"
    },
    {
      "id": "R63-GENTLE-PLAY",
      "scope": "play",
      "when": [
        "stage is baby, child, teen or adult (stage.playAllowed), the pet is awake and healthy (care > 0), not in daycare, no rhythm round is active, and the player taps the Ball button",
        "a gentle ball session is active and the player taps the pet, taps Stop, or the Play clock advances"
      ],
      "then": [
        "Issue #50: gentlePlay adds a low-pressure alternative to the rhythm toy; the existing Play button and rhythm toy (R37) stay available and unchanged, Ball never starts a rhythm round and rhythm never starts a gentle session",
        "a new gentle ball session starts only for an allowed stage; egg, angel, sleep, sickness (Care 0), daycare and an active rhythm round refuse it with no changes",
        "while the session is active the floor ball rolls back and forth (visual only, g-ball-roll), the prompt shows Pat the pet!, the normal actions give way to one large Stop button and pet movement pauses",
        "tapping the pet is always a gentle pat: it pops the pet and flashes patMessage with no timing window and no need for sound or reading; within the session it gives +gentlePlay.joyPerPat (2) Joy at most once per patJoyCooldownSeconds (2.5 s), up to maxJoyPerSession (6) Joy (cap 100)",
        "a pat during the rest or after the Joy cap gives no Joy and still shows the gentle pat reaction; when a pat reaches the Joy cap the flash uses capMessage",
        "the pat Joy rest keeps counting down on the live Play clock across a Stop or a new session and pauses offline; it is transient and not saved",
        "Ball costs no Care, adds no sleepiness, starts no Play cooldown (R42) and changes no first Play checkpoint, favorite, trait bonus, grade, mess, call or other gauge",
        "tapping Stop ends the session at once with stopMessage and keeps every Joy earned; stopping early adds no loss, no penalty, no cooldown and no shame",
        "sleep, sickness (Care 0), growth to a new stage, the angel, a new egg, loading or importing a save, daycare or leaving Play (Pet, Guide or Sprite demo) ends the session safely; no further Joy is given and no earned Joy is removed",
        "each action is reported to simulation.js gentlePlay(state, facts, action, context): the report never mutates the input, changes Care or any gauge other than the returned Joy gain, and can record an opt-in trace entry",
        "no save field, sound or sprite is added (126 sprites), reduced motion turns the ball roll off, core play stays offline-first, existing pets stay compatible and Sprite demo has none; cache tamaphony-v55; tested by test_gentle_play.js"
      ],
      "source": "lcd-demo.html startGentlePlay(), gentleTap(), stopGentlePlay(), cancelGentlePlay(), gentleStep(), renderGame(), petTap(), stepGame(); simulation.js gentlePlay(); test_gentle_play.js"
    },
    {
      "id": "R64-PET-PROFILES",
      "scope": "play",
      "when": [
        "one or more local pets are saved, the player opens My pets on the Pet screen, or a single existing save opens for the first time",
        "the player starts a new egg, switches pets, imports or restores a save, or reloads the page"
      ],
      "then": [
        "Issue #51: each pet has its own profile slot in tamaphony-profiles-v1 (version 1, max 8); one slot is active",
        "tamaphony-pet-v1 and tamaphony-angels-v1 mirror the active slot; tamaphony-collection-v1 stays shared across every profile",
        "a single existing save migrates into one profile slot without data loss, keeping pet, petId, name, memories, daycare, hobby and shared collection",
        "My pets lists every pet by portrait and name; the active pet is marked Playing now",
        "selecting another pet shows a preview with both pets by portrait and name; Cancel is first and changes nothing; only Switch pet switches",
        "switching freezes the current pet and resets the destination savedAt to now, so inactive elapsed time is never caught up and both pets stay safe; switching never replaces or deletes a pet",
        "a picked egg adds a new pet profile and keeps the current pet; Start fresh replaces the current pet inside its own slot; both ask first while the pet is alive",
        "each profile keeps its own memory list; a switched profile shows and uses only its own memories; the Discovery album stays shared across profiles",
        "save files, recovery copies and pending-write recovery update only the active profile and leave other profiles safe",
        "older saves and existing pets stay compatible, core play stays offline-first in plain JavaScript, all gameplay numbers, timers, grades, sounds and sprites stay unchanged (126 sprites), Sprite demo is unchanged; cache tamaphony-v56; tested by test_pet_profiles.js"
      ],
      "source": "lcd-demo.html readProfilesStore(), normalizeProfileStore(), saveGame(), loadGame(), startGame(), renderProfiles(), openProfileSwitchPreview(), switchToProfile(), recoverPendingWrite(), replaceWithCandidate(); test_pet_profiles.js"
    },
    {
      "id": "R65-PET-HISTORY",
      "scope": "play",
      "when": [
        "the active pet hatches, grows, recovers from sickness, eats an accepted meal, finishes a rhythm round or painting, pats the ball for Joy, rustles the plant, cleans a mess, returns from daycare, or reaches a hobby keepsake",
        "a calm, awake, healthy pet spends a live Play interval with a happy recorded moment"
      ],
      "then": [
        "Issue #53: keep a bounded per-pet history of meaningful experiences in the pet save field history ({v:1, list:[{k, n, t}]}), separate from the angel memory list tamaphony-angels-v1 and separate from every other pet",
        "each recorded experience is compact: k is a known kind key (17 kinds), n is the summarized count capped at maxCount (99), t is the pet age in whole seconds capped at 86400; no names, typed text, dates or player information are stored, and no tick is logged",
        "once kinds (hatch, grew-child, grew-teen, grew-adult, first-ball, first-toy, first-hobby, first-keepsake, first-daycare) are kept once and never forgotten; repeat kinds (feed, play, clean, pat, paint, toy, daycare, recovered) merge into one summarized entry whose count rises to maxCount",
        "summarization and deterministic forgetting: the list holds at most maxEntries (14) entries; when a new kind exceeds the limit, the repeatable entry with the lowest count is forgotten first, then the earliest first-seen age, then the oldest list slot; once entries are never forgotten",
        "normalizeHistory drops unknown kinds, bad entries and duplicates, clamps counts and ages, merges duplicate kinds and applies the same deterministic forgetting, returning an empty history for missing or bad data so older saves and existing pets stay compatible",
        "recordExperience and pickRecall are pure plain JavaScript helpers in simulation.js; recordExperience never changes the history passed in, is deterministic for the same history, kind and age, and can record an opt-in trace entry; pickRecall chooses a happy line deterministically from the recorded happy kinds without mutating the history",
        "history is saved with the pet in tamaphony-profiles-v1 and tamaphony-pet-v1, travels in save files and recovery copies, and is isolated per profile and per pet; a new egg starts empty and an angel clears its living history while the separate angel memorial list (R39) is unchanged",
        "recall: on live Play only, a calm awake healthy pet shows a short memory bubble with a happy line after firstAfterSeconds (12 s), then at most once every everySeconds (45 s) for showSeconds (3 s); it never shows for egg, angel, sleep, sickness, daycare, a dirty or calling pet, rhythm, gentle Ball or an active painting, adds no sound, reward, gauge or save change, and stops when Play closes",
        "older saves without history load with an empty history; core play stays offline-first in plain JavaScript, no gameplay numbers, timers, grades, sounds or sprites change (126 sprites), Sprite demo is unchanged; cache tamaphony-v57; tested by test_pet_history.js"
      ],
      "source": "simulation.js freshHistory(), normalizeHistory(), recordExperience(), pickRecall(); lcd-demo.html remember(), clearHistory(), recallStep(), showRecall(), hideRecall(), buildPetSave(), buildPetFromSave(); test_pet_history.js"
    },
    {
      "id": "R66-PET-PREFERENCES",
      "scope": "play",
      "when": [
        "the active pet shares an accepted Feed, finishes a rhythm round, gets a Joy-giving Ball pat, finishes a painting, or rustles the plant while awake and healthy",
        "the page saves, reloads or switches pets, starts a new egg, or the pet becomes an angel"
      ],
      "then": [
        "Issue #54: each pet learns preferences from experience in the pet save field preferences ({v:1, love:{feed, play, ball, paint, toy}}) with 5 activities; love is a whole number from minLove (0) to maxLove (6)",
        "a new pet and an older save without preferences start from the lineage favorite (Dawn feed; Moss and Star play) at baseLove (2); other activities start at minLove (0)",
        "each happy experience raises that activity by stepLove (1) up to maxLove (6) and cools every other activity by coolStep (1) down to its starting floor; refused actions, a quiet sway and each tick add nothing",
        "the favorite activity is the one with the highest love; ties keep the lineage favorite first, then the fixed activity order feed, play, ball, paint, toy",
        "freshPreferences, normalizePreferences, preferredActivity and recordPreference in simulation.js are pure plain JavaScript helpers that never mutate their inputs, give the same result for the same input and can record an opt-in trace entry; bad or missing preferences normalize to the lineage starting values",
        "preferences never change lineage, growth phases, grades, timers, existing Joy gains or player information; likes show through behavior only: the pet bounces and flashes a kind line with no numbers for feed, play, Ball and painting, and bounces for the plant; every toy and activity stays welcoming with no dislikes or refusals",
        "preferences are saved with the pet in tamaphony-profiles-v1 and tamaphony-pet-v1, travel in save files and recovery copies, are isolated per profile and per pet, start fresh for a new egg and are cleared when a pet becomes an angel",
        "older saves without preferences load with the lineage starting values, existing pets stay compatible; core play stays offline-first in plain JavaScript, no existing gameplay numbers, timers, grades, sounds or sprites change (126 sprites), Sprite demo is unchanged; cache tamaphony-v58; tested by test_pet_preferences.js"
      ],
      "source": "simulation.js clonePet(), freshPreferences(), normalizePreferences(), preferredActivity(), recordPreference(); lcd-demo.html PREFERENCES, normalizePetPreferences(), prefer(), buildPetSave(), buildPetFromSave(); test_pet_preferences.js"
    },
    {
      "id": "R67-PET-EMOTIONS",
      "scope": "play",
      "title": "Infer expressive emotions from needs, context and experience",
      "when": [
        "The pet is shown in Play and its state changes or time passes, including awake calm play, high Joy with a learned active favorite, a learned plant favorite, or an urgent or quiet state such as egg, angel, daycare, sickness, sleep, hunger, a mess or boredom"
      ],
      "then": [
        "rules.json adds petEmotions with Issue #55 (R67-PET-EMOTIONS). inferEmotion() in pure plain JavaScript derives excited, curious or content from existing needs, context and learned preferences; no new care meter, save field, timer, network or player information is used and grades, care, Joy and timers never change. Precedence: egg, angel, daycare, sick, asleep, hungry, mess, bored, then excited, curious, content. Urgent cues (sick, hungry, mess, bored) stay first and show no expressive pose or word. A calm awake healthy clean pet is excited when its learned favorite is an active game (play or ball) with Joy >= excitedMinJoy (60), curious when its learned favorite is the plant (toy) with Joy >= curiousMinJoy (30), and content otherwise. Poses are paired with short optional words (Yay!, Ooh?, Nice.), visual only with no sound; reduced motion turns poses off and keeps words readable. The emotion is never saved, so older saves and existing pets stay compatible, fallback is clean and replay agrees. Core play stays offline-first in plain JavaScript; 126 sprites; Sprite demo unchanged; cache tamaphony-v59; tested by test_pet_emotions.js."
      ],
      "source": "simulation.js inferEmotion(); lcd-demo.html renderGame(); test_pet_emotions.js",
      "refs": [
        55,
        41,
        52
      ]
    },
    {
      "id": "R68-PET-INITIATIVE",
      "scope": "play",
      "title": "Let pets initiate optional activities based on needs and preferences",
      "when": [
        "The pet is shown in Play and live Play time passes, including calm awake play, high sleepiness, a learned plant favorite, a learned active favorite, a low Joy need, a cooldown, or an urgent or quiet state such as egg, angel, daycare, sickness, sleep, hunger, a mess, boredom or a player activity"
      ],
      "then": [
        "rules.json adds petInitiative with Issue #56 (R68-PET-INITIATIVE). chooseIntention() in pure plain JavaScript pilots 3 intentions: rest, explore and invite-play. It chooses from available actions using needs (sleepiness, Care, Joy) and learned preferences, with a deterministic tie-break (rest, explore, invite-play) and a cooldown. rest is eligible in any feedAllowed stage (baby, child, teen, adult) when sleepiness >= restSleepyRatio (0.6) of sleep.sleepyAfterAwakeSeconds and scores baseScores.rest (2) plus restExtraScore (1) at verySleepyRatio (0.85); explore needs the plant (child, teen or adult) and scores baseScores.explore (1) plus favoriteBonus (2) when toy is the favorite; invite-play needs Play ready (no Play cooldown) and scores baseScores.invite-play (1) plus favoriteBonus (2) for play or ball plus lowJoyBonus (1) when Joy < lowJoyBelow (50). Precedence: egg, angel, daycare, sick, asleep, hungry, mess, bored, busy, then rest, explore, invite-play. Urgent cues (sick, hungry, mess, bored), sleep and quiet states keep priority and show no invitation. The invitation is a short kind bubble (Rest?, Explore?, Play?) with firstAfterSeconds (10), everySeconds (30) cooldown, showSeconds (5) and retrySeconds (2). It is an invitation, not a demand: a child can join by tapping the bubble, ignore it or interrupt it with any action without penalty. Joining gives no reward and no double reward: no Care, Joy, timer, grade, preference, history, sound or save change. The invitation is transient and never saved, so older saves and existing pets stay compatible, fallback is clean, replay agrees, no scores show and player actions stay free. Core play stays offline-first in plain JavaScript; 126 sprites; Sprite demo unchanged; cache tamaphony-v60; tested by test_pet_initiative.js."
      ],
      "source": "simulation.js chooseIntention(); lcd-demo.html initiativeStep(), joinInvite(), renderGame(); test_pet_initiative.js",
      "refs": [
        56,
        52,
        41
      ]
    },
    {
      "id": "R69-DERIVED-FACTS",
      "scope": "play",
      "title": "Share derived facts between simulation, display and explanations",
      "when": [
        "The simulation steps, the Play screen renders the pet, or an explanation, hint or refusal runs, including hungry, bored, awake, asleep, sick, egg, angel, daycare, too full, Play cooldown, a learned trait or a wake reward"
      ],
      "then": [
        "rules.json adds derivedFacts with Issue #58 (R69-DERIVED-FACTS). deriveFacts() in pure plain JavaScript is one small derivation step that separates observed state from inferred conclusions: observed state copies raw stage, care, joy, asleep, dirty, resting, fullness, playCooldown, sleepiness, messAwakeTime, stuffyTimer and zeroTime, and inferred conclusions are egg, angel, hatched, resting, sick, sleeping, awake, hungry, bored, messy, messReady, stuffy, tooFull, feedEnabled, canEat, feedRefusal, playEnabled, canPlay, playRefusal and cue. Thresholds reuse existing facts: Care < gauges.care.warnBelow (30) is hungry, Joy < gauges.joy.warnBelow (30) is bored, Care <= 0 in a stage with canBeSick is sick, asleep is sleeping only when the pet is hatched, healthy and not resting, awake means hatched, not resting, not sick and not asleep, fullness + stomach.mealSize (32) > stomach.capacity (96) is too full, and Play is refused under reactions.refusePlay.careBelow (30) plus a learned playRefuseDelta (Stubborn Streak +3 = 33) or while playCooldown is above 0. Cue priority is daycare, egg, angel, sick, asleep, hungry, bored, adult, happy, matching R16 and R46. Simulation attention calls (R22 and R56 priority), inferEmotion(), chooseIntention(), the Play display (renderGame() pill, status, hints and the Feed, Play and Ball buttons), feed(), playWithPet(), clearCallIfSatisfied() and replay_interface.js validateSnapshot() all share the same conclusions. Exact boundaries hold: Care 30 is not hungry and 29.9 is hungry, Joy 30 is not bored and 29.9 is bored, fullness 64 + 32 = 96 is allowed, and Care 0 is sick. Conclusions are recomputed after every action, tick and wake reward (#38), never persisted and never saved as a pet field, so older saves and existing pets stay compatible, fallback is clean, replay and UI agree, and the expression, hint and available action tell one consistent story without exposing new gauges or numbers. No feed, Play, Care, Joy, timer, grade, sound or sprite changes (126 sprites), no save field is added, Sprite demo is unchanged, core play stays offline-first in plain JavaScript, no network, language model or extra simulation change is used, the service worker cache is tamaphony-v61, and test_pet_derived.js covers the facts, boundaries, actions, wake rewards, replay and UI agreement."
      ],
      "source": "simulation.js deriveFacts(), inferEmotion(), chooseIntention(), roomToy(), step(); lcd-demo.html currentDerived(), renderGame(), feed(), playWithPet(), clearCallIfSatisfied(); replay_interface.js validateSnapshot(); test_pet_derived.js",
      "refs": [
        58,
        57,
        41
      ]
    },
    {
      "id": "R70-ATTENTION-PRIORITY",
      "scope": "play",
      "title": "Resolve competing attention rules with explicit priorities",
      "when": [
        "A tick or Play screen render resolves hunger, a ready mess and boredom together, including cooldown, cleaning, sleep, sickness, recovery, an active call, a replacement or offline replay"
      ],
      "then": [
        "rules.json adds attentionPriority with Issue #59 (R70-ATTENTION-PRIORITY). resolveAttention() in pure plain JavaScript is a narrow pilot over the existing hungry > mess > bored order; no broad engine rewrite and no new save field are added.",
        "eligibility comes from derivedFacts: the pet must be awake (hatched, not resting, not sick and not asleep); hungry needs Care < gauges.care.warnBelow (30), mess needs dirty and messAwakeTime >= mess.callAfterAwakeSeconds (100), and bored needs Joy < gauges.joy.warnBelow (30).",
        "priority and tie-break are the fixed order hungry, mess, bored; one winner is selected and lower eligible conclusions are suppressed, with a deterministic result for the same state.",
        "cooldown: hungry and bored need callCooldown 0 to start; mess ignores callCooldown; a cooling-down hungry need still outranks lower needs; an active lower call is replaced by hungry even during cooldown; a mess call replaces bored without a sulk and never sulks, never sets cooldown, ignores attentionCall.giveUpSeconds and keeps callTime 0; hungry and bored calls answer and sulk as before.",
        "cleaning resets messAwakeTime and ends a mess call; sleep, sickness (Care <= 0), daycare, egg, angel, wake and recovery recompute eligibility and suppress competing conclusions; an active call stays stable until it clears or a higher need replaces it so prompts do not flicker and alerts do not repeat.",
        "simulation.js step() uses resolveAttention() to start, keep, persist, replace or clear the call, and emits an opt-in R70 trace entry with the selected reason, action and why alternatives lost; replay and UI agree.",
        "the Play display uses the selected reason for one understandable next action at a time with no numbers and no new gauges: HUNGRY asks to Feed, MESSY asks to Clean the mess and BORED asks to Play; lower notes are suppressed; no sound or alert repeats.",
        "core play stays offline-first in plain JavaScript, existing pets and older saves stay compatible, replay agrees, no feed, Play, Care, Joy, timer, grade, sound or sprite changes are made (126 sprites), Sprite demo is unchanged, and test_attention_priority.js covers parity with #30 and #39, concurrent needs, cleaning, sleep, sickness, recovery, offline replay and the child play check."
      ],
      "source": "simulation.js resolveAttention(), step(), deriveFacts(); lcd-demo.html currentAttention(), renderGame(), clearCallIfSatisfied(); test_attention_priority.js",
      "refs": [
        59,
        57,
        41
      ]
    },
    {
      "id": "R71-FRIENDLY-EXPLANATIONS",
      "scope": "play",
      "title": "Show friendly explanations for needs, refusals and evolution",
      "when": [
        "a selected attention need (hungry, mess or bored) is shown in Play",
        "the player taps Feed, Play or Ball and the action is refused (too full, hungry, Play cooldown, sick, sleeping, resting, egg or angel)",
        "the pet grows to a new stage and learns a trait in Play"
      ],
      "then": [
        "rules.json adds friendlyExplanations with Issue #60 (R71-FRIENDLY-EXPLANATIONS). The thought bubble is optional, local, offline-first and uses pure plain JavaScript with no network or language model and no extra simulation change.",
        "explainFriendly() builds one short, kind sentence with a picture and an actionable suggestion from local templates and the actual decision facts: deriveFacts(), resolveAttention(), the derived feedRefusal and playRefusal, and the evolve event.",
        "need explanations match the selected attention rule R70-ATTENTION-PRIORITY and give one next action: hungry asks to tap Feed, mess asks to tap the mess and bored asks to tap Play; calm, egg, angel, sick, asleep, resting or supplied needs show no bubble.",
        "refusal explanations match the selected rule and actual outcome: too full Feed is R09-FEED, Play refused hungry is R31-REFUSE-PLAY (with R34-TRAIT-EFFECTS when Stubborn Streak raises the line to 33), Play cooldown is R42-PLAY-COOLDOWN, sick Play is R10-PLAY-ACTION, sleep is R27-SLEEP-EFFECTS, daycare is R60-DAYCARE; a refused action changes no Care, Joy, fullness, timer, grade or save.",
        "evolution explanations match R05-GROW-STAGE and R34-TRAIT-EFFECTS and report the actual trait outcome, including capped effects from Issue #40: the Shy Start Care cushion reports the applied Care change and marks capped or full when Care hits the cap at 100 instead of the nominal +2; no internal grade is shown as a judgment of the child.",
        "the Play screen shows one optional, non-blocking thought bubble (#gameThought) with a picture, one short kind sentence and a close/dismiss button; the player can ignore it and still play; it adds no sound, reward, gauge or save field; leaving Play, starting daycare, sickness, changing pet, loading or restoring a save, starting a new egg, a new need, refusal or evolution, or the short show time clears stale messages and no alert repeats.",
        "the bubble is never saved, so older saves and existing pets stay compatible; replay and UI agree, core play stays offline-first in plain JavaScript, no feed, Play, Care, Joy, timer, grade, sound or sprite changes are made (126 sprites), Sprite demo is unchanged, service worker cache is tamaphony-v63; test_friendly_explanations.js covers needs, refusals, capped evolution outcomes, #40, dismissal, stale clearing, old saves, replay parity and the child play check."
      ],
      "source": "simulation.js explainFriendly(), deriveFacts(), resolveAttention(), evolve(), step(); lcd-demo.html showThought(), hideThought(), thoughtStep(), renderGame(), showRefusalThought(), showEvolutionThought(), feed(), playWithPet(); test_friendly_explanations.js",
      "refs": [
        60,
        57,
        41
      ]
    }
  ]
};

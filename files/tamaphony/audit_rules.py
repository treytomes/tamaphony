#!/usr/bin/env python3
"""Audit Tamaphony's knowledge base: rules.json, generated files, copy and docs.

Run from the repository root:
  python3 files/tamaphony/audit_rules.py
"""
import html as html_lib
import json
import os
import re
import shutil
import subprocess
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import build_web

ERRORS = []


def check(ok, message):
    if not ok:
        ERRORS.append(message)


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def time_short(sec):
    if sec >= 60:
        m, r = divmod(int(sec), 60)
        return f"{m} min" + (f" {r} s" if r else "")
    return f"{sec} s"


def time_long(sec):
    if sec >= 60:
        m, r = divmod(int(sec), 60)
        text = f"{m} minute" + ("" if m == 1 else "s")
        if r:
            text += f" {r} seconds"
        return text
    return f"{sec} seconds"


def expected_rules_js(rules):
    return (
        "// Generated from rules.json by build_sprites.py. Do not edit by hand.\n"
        "window.TamaphonyRules = "
        + json.dumps(rules, indent=2, ensure_ascii=False)
        + ";\n"
    )


def element_text(html, element_id):
    pattern = r'<[^>]*\bid="' + re.escape(element_id) + r'"[^>]*>(.*?)</(?:p|div|span|b|small|button)>'
    match = re.search(pattern, html, re.S)
    if not match:
        return None
    return html_lib.unescape(re.sub(r"<[^>]+>", "", match.group(1))).strip()


def input_attrs(html, element_id):
    match = re.search(r'<input[^>]*\bid="' + re.escape(element_id) + r'"[^>]*>', html)
    if not match:
        return {}
    return dict(re.findall(r'([a-zA-Z-]+)="([^"]*)"', match.group(0)))


def main():
    rules_path = os.path.join(HERE, "rules.json")
    manifest_path = os.path.join(HERE, "manifest.json")
    rules_js_path = os.path.join(HERE, "rules.js")
    sim_path = os.path.join(HERE, "simulation.js")
    html_path = os.path.join(HERE, "lcd-demo.html")
    chart_path = os.path.join(HERE, "evolution-chart.svg")
    sw_path = os.path.join(HERE, "sw.js")
    sfx_path = os.path.join(HERE, "sfx.js")
    rules_md_path = os.path.join(HERE, "RULES.md")
    backlog_path = os.path.join(HERE, "BACKLOG.md")
    readme_path = os.path.join(ROOT, "README.md")
    android_dir = os.path.join(ROOT, "files", "android")
    android_readme_path = os.path.join(android_dir, "README.md")
    android_privacy_path = os.path.join(android_dir, "PRIVACY.md")
    android_html_path = os.path.join(HERE, "android.html")
    android_workflow_path = os.path.join(ROOT, ".github", "workflows", "android.yml")
    pages_workflow_path = os.path.join(ROOT, ".github", "workflows", "pages.yml")
    web_workflow_path = os.path.join(ROOT, ".github", "workflows", "web.yml")
    build_web_path = os.path.join(HERE, "build_web.py")
    test_web_path = os.path.join(HERE, "test_web_build.py")

    for path in (rules_path, manifest_path, rules_js_path, sim_path, html_path, chart_path, sw_path, sfx_path,
                 rules_md_path, backlog_path, readme_path, android_readme_path, android_privacy_path,
                 android_html_path, android_workflow_path, pages_workflow_path, web_workflow_path,
                 build_web_path, test_web_path):
        check(os.path.isfile(path), f"missing file: {os.path.relpath(path, ROOT)}")
    if ERRORS:
        return report()

    rules = json.loads(read(rules_path))
    manifest = json.loads(read(manifest_path))
    html = read(html_path)
    chart = read(chart_path)
    sw = read(sw_path)
    sfx = read(sfx_path)
    rules_md = read(rules_md_path)
    backlog = read(backlog_path)
    readme = read(readme_path)
    rules_js = read(rules_js_path)
    sim_src = read(sim_path)
    android_md = read(android_readme_path)
    android_privacy = read(android_privacy_path)
    android_html = read(android_html_path)
    android_workflow = read(android_workflow_path)
    pages_workflow = read(pages_workflow_path)
    web_workflow = read(web_workflow_path)

    facts = rules["facts"]
    stages = facts["stages"]
    progression = facts["progression"]
    grades = facts["grades"]
    gauges = facts["gauges"]
    mess = facts["mess"]
    call = facts["attentionCall"]
    stomach = facts["stomach"]
    stuffy = facts["stuffy"]
    gentle_play = facts["gentlePlay"]
    pet_profiles = facts.get("petProfiles", {})
    pet_history = facts.get("petHistory", {})
    pet_preferences = facts.get("petPreferences", {})
    rhythm = facts["rhythm"]
    play_limit = facts["playLimit"]
    checkpoints = facts["checkpoints"]
    memories = facts["memories"]
    path_check = facts["pathCheck"]
    playtest = facts["playtest"]
    android_app = facts["androidApp"]
    sleep = facts["sleep"]
    reactions = facts["reactions"]
    dreams = facts["dreams"]
    offline = facts["offline"]
    lineages = facts["lineages"]
    favorites = facts["favorites"]
    sprites = manifest["sprites"]
    sprite_ids = {s["id"]: s for s in sprites}
    ev = manifest["evolution"]

    # ---- 1. knowledge base shape ------------------------------------------
    check(rules.get("schema") == "tamaphony-rules/1", "rules.json schema must be tamaphony-rules/1")
    check(isinstance(rules.get("facts"), dict) and isinstance(rules.get("rules"), list), "rules.json needs facts and rules")
    rule_ids = []
    for rule in rules["rules"]:
        rid = rule.get("id", "?")
        check(bool(re.match(r"^R\d{2}-[A-Z0-9-]+$", rid)), f"rule id {rid!r} must look like R01-NAME")
        check(rid not in rule_ids, f"duplicate rule id: {rid}")
        rule_ids.append(rid)
        check(rule.get("scope") in ("play", "demo", "both"), f"{rid}: scope must be play, demo or both")
        for field in ("when", "then"):
            value = rule.get(field)
            check(isinstance(value, list) and value and all(isinstance(x, str) and x.strip() for x in value),
                  f"{rid}: {field} must be a non-empty list of strings")
        check(isinstance(rule.get("source"), str) and rule["source"].strip(), f"{rid}: missing source")
    check(rule_ids == sorted(rule_ids), "rules should stay in id order")
    added_rules = [
        "R19-MESS-APPEAR", "R20-MESS-DRAIN", "R21-CLEAN-MESS",
        "R22-ATTENTION-CALL", "R23-CALL-ANSWER", "R24-CALL-SULK",
        "R25-DIGEST", "R26-SLEEP-START", "R27-SLEEP-EFFECTS", "R28-SLEEP-WAKE",
        "R29-OFFLINE-PROGRESS", "R30-HAPPY-BOUNCE", "R31-REFUSE-PLAY", "R32-SLEEPY-FACE",
        "R33-DREAM-WAKE", "R34-TRAIT-EFFECTS", "R35-FAVORITE-LINEAGE", "R36-STUFFY-TUMMY",
        "R37-RHYTHM-PLAY", "R38-GROWTH-CHECKPOINT", "R39-MEMORY-ANGEL", "R40-PATH-CHECK",
        "R41-PLAYTEST-PASS", "R42-PLAY-COOLDOWN", "R43-ANDROID-APP", "R44-GRADE-LINE",
        "R45-LIVE-AVERAGE", "R46-ADULT-WARNING", "R47-OFFLINE-GROWTH", "R48-ROOM-PROPS",
        "R49-PET-MOVEMENT", "R50-MESS-ROOM", "R51-LINE-HOME", "R52-FLOOR-ROOM",
        "R53-ALIGN-GRID", "R54-SLEEP-DIM", "R55-APP-SHELL", "R56-MESS-CALL",
        "R57-PET-IDENTITY", "R58-SAVE-FILES", "R59-DISCOVERY-ALBUM", "R60-DAYCARE",
        "R61-HOBBY", "R62-ROOM-TOY", "R63-GENTLE-PLAY", "R64-PET-PROFILES",
        "R65-PET-HISTORY", "R66-PET-PREFERENCES", "R67-PET-EMOTIONS", "R68-PET-INITIATIVE", "R69-DERIVED-FACTS",
        "R70-ATTENTION-PRIORITY", "R71-FRIENDLY-EXPLANATIONS",
    ]
    check(rule_ids[-len(added_rules):] == added_rules,
          "rules must end with the mess, call, stomach, sleep, offline, reaction, dream, trait, favorite, stuffy, rhythm, checkpoint, memory, path check, playtest, play cooldown, Android app, grade line, live average, adult warning, offline growth, room props, pet movement, mess room, line home, floor room, align grid sleep dim, app shell, mess call, pet identity, save file, discovery album, daycare, hobby, room toy, gentle play, pet profiles, pet history, pet preferences, pet emotions, pet initiative, attention priority and friendly explanations rules R19-R71")
    for rule in rules["rules"]:
        if rule["id"] in added_rules:
            want_scope = "both" if rule["id"] in ("R40-PATH-CHECK", "R41-PLAYTEST-PASS", "R43-ANDROID-APP", "R44-GRADE-LINE", "R55-APP-SHELL") else "play"
            check(rule["scope"] == want_scope, f"{rule['id']}: scope must be {want_scope}")
    for rid in rule_ids:
        check(rid in rules_md, f"RULES.md rule map is missing {rid}")
    for done in ("Mess", "Attention call", "Full stomach", "Sleep", "Shorter Play timers", "Mixed grade threshold 40", "Reactions to care", "Dreams after sleep", "Trait effects", "Favorites by lineage", "Overweight / tummy ache", "Music / rhythm toy", "Growth checkpoints", "Memories after an angel", "Check every growth path", "Offline angel rule",
                "Human playtesting", "Sick clock carries over a new stage", "Play limit", "Independent Android app", "Feed-only grade line",
                "Show the live stage Care average", "Adult status hides hungry and bored warnings",
                "Offline time skips growth stages", "Add props as the pet grows", "Let the pet move around the screen",
                "Show the mess in the room", "A home for each pet line", "Pixel floor in the extra room",
                "Align the screen grid with the pet pixels", "Dim the screen during sleep",
                "Redesign the app shell for a normal Android app look", "Call after 100 dirty awake seconds",
                "Optional pet naming", "Save files, preview and recovery copies", "Voluntary daycare",
                "Adult hobby and keepsakes", "Make room objects interactive without crowding Play",
                "Add a low-pressure alternative to the rhythm game",
                "Support multiple local pet profiles with one active pet",
                "Infer expressive emotions from needs, context and experience"):
        check(done in backlog, f"BACKLOG.md must record the done task: {done}")
    check(len(re.findall(r"- \[ \] (.+)", backlog)) == 0,
          "BACKLOG.md must not keep built ideas as open checkboxes")

    # ---- 2. stage and progression facts -----------------------------------
    check(list(stages.keys()) == progression["order"] + ["angel"],
          "stages must be progression.order plus angel")
    check(progression["tickOrder"] == ["decay", "mess", "digest", "growth", "sick", "angel", "sleep", "call"],
          "tick order must be decay -> mess -> digest -> growth -> sick -> angel -> sleep -> call")
    graded = [k for k, v in stages.items() if v["graded"]]
    trait_stages = [k for k, v in stages.items() if v["teachesTrait"]]
    check(graded == progression["gradedStages"], "gradedStages must match stages with graded=true")
    check(trait_stages == progression["traitStages"], "traitStages must match stages with teachesTrait=true")
    check(graded == ["baby", "child", "teen"], "only baby, child and teen are graded")
    check(progression["routeLengthByStage"] == {"egg": 0, "baby": 0, "child": 1, "teen": 2, "adult": 3},
          "route lengths must be egg 0, baby 0, child 1, teen 2, adult 3")
    for i, stage_key in enumerate(progression["order"]):
        stage = stages[stage_key]
        nxt = progression["order"][i + 1] if i + 1 < len(progression["order"]) else None
        check(stage["next"] == nxt, f"{stage_key}: next must be {nxt!r}")
        check(isinstance(stage["label"], str) and stage["label"], f"{stage_key}: missing label")
        if stage_key == "adult":
            check(stage["playSeconds"] is None and stage["demoSeconds"] is None, "adult has no stage timer")
            check(stage.get("final") is True, "adult must be marked final")
        else:
            check(isinstance(stage["playSeconds"], (int, float)) and stage["playSeconds"] > 0, f"{stage_key}: bad Play seconds")
            check(isinstance(stage["demoSeconds"], (int, float)) and stage["demoSeconds"] > 0, f"{stage_key}: bad demo seconds")
        if stage_key in graded:
            check(stage["careDecays"] and stage["canBeSick"] and stage["feedAllowed"] and stage["playAllowed"],
                  f"{stage_key}: growing stage flags must allow care, sickness, feed and play")
        if stage_key == "egg":
            check(not stage["careDecays"] and not stage["canBeSick"] and not stage["feedAllowed"] and not stage["playAllowed"],
                  "egg: must have no decay, sickness, feed or play")
        if stage_key == "angel":
            check(stage.get("terminal") is True, "angel must be terminal")
            check(not any(stage[k] for k in ("careDecays", "canBeSick", "feedAllowed", "playAllowed", "graded", "teachesTrait")),
                  "angel: must freeze care and disable actions")
    check(stages["adult"]["careDecays"] and stages["adult"]["canBeSick"], "adult must still decay and be able to get sick")
    play_seconds = [stages[k]["playSeconds"] for k in ("egg", "baby", "child", "teen")]
    check(play_seconds == [10, 30, 60, 90],
          "Play stage timers must be egg 10, baby 30, child 60, teen 90 (190 s total)")
    check(sum(play_seconds) == 190, "a full Play egg-to-adult run must take 190 seconds")
    demo_seconds = [stages[k]["demoSeconds"] for k in ("egg", "baby", "child", "teen")]
    check(demo_seconds == [4, 10, 12, 14],
          "Sprite demo timers must stay egg 4, baby 10, child 12, teen 14")

    # ---- 3. gauges, rates, timers, grades ---------------------------------
    for key, gauge in gauges.items():
        check(gauge["min"] < gauge["max"], f"{key}: bad gauge range")
        check(gauge["min"] <= gauge["colorLowBelow"] <= gauge["colorWarnBelow"] <= gauge["max"], f"{key}: bad color bands")
        check(gauge["min"] <= gauge["warnBelow"] <= gauge["max"], f"{key}: bad warning threshold")
        check(gauge["min"] <= gauge["playStart"] <= gauge["max"], f"{key}: bad Play start")
    check(gauges["care"]["min"] <= gauges["care"]["demoStart"] <= gauges["care"]["max"], "care: bad demo start")
    play, demo = facts["play"], facts["demo"]
    check(play["careDecayPerSecond"] > 0 and play["joyDecayPerSecond"] > 0, "Play decay rates must be positive")
    check(play["feed"]["joyGain"] > 0, "Play feed joy gain must be positive")
    check("careGain" not in play["feed"], "Play feed must not add Care at once; R25 digestion adds it")
    check(stomach["capacity"] >= 3 * stomach["mealSize"] and stomach["capacity"] < 4 * stomach["mealSize"],
          "stomach capacity must let three quick meals fit and refuse a fourth")
    check(stomach["mealSize"] > 0 and stomach["digestPerSecond"] > 0, "stomach meal and digestion must be positive")
    check(abs(stomach["mealSize"] / stomach["digestPerSecond"] - 5) < 1e-9,
          "one meal must digest in 5 seconds")
    check(stomach["mealSize"] * 2 < stuffy.get("fullnessAtLeast", 0) <= stomach["capacity"],
          "stuffy.fullnessAtLeast must sit above two quick meals and within the stomach capacity")
    check(stuffy.get("fullnessAtLeast") == 80, "stuffy.fullnessAtLeast must be 80 so three quick meals start it")
    check(stuffy.get("seconds") == 12, "stuffy.seconds must be 12")
    check(stuffy.get("feedJoyGain") == 1, "stuffy.feedJoyGain must be 1")
    check(0 < stuffy["feedJoyGain"] < play["feed"]["joyGain"],
          "stuffy Feed Joy must be lower than normal Feed Joy and positive")
    check(stuffy.get("statusNote") == "Tummy ache: Feed gives less Joy.",
          "stuffy.statusNote must state the tummy ache")
    check(isinstance(rhythm.get("beats"), int) and rhythm["beats"] == 3,
          "rhythm.beats must be 3 hops")
    check(0 < rhythm["leadInSeconds"] < rhythm["beatSeconds"],
          "rhythm lead-in must be shorter than a beat")
    check(0 < rhythm["hitWindowSeconds"] < rhythm["beatSeconds"],
          "rhythm hit window must be shorter than a beat")
    check(rhythm["goodJoyGain"] > rhythm["missJoyGain"] > 0,
          "a good rhythm hit must give more Joy than a miss")
    check(rhythm["beats"] * rhythm["goodJoyGain"] == 30,
          "three good rhythm hits must give 30 Joy")
    check((rhythm["beats"] - 1) * rhythm["goodJoyGain"] + rhythm["missJoyGain"] == play["play"]["joyGain"] == 24,
          "two good rhythm hits and one miss must give the old flat 24 Joy")
    check(rhythm["beats"] * rhythm["missJoyGain"] == 12,
          "three rhythm misses must give 12 Joy")
    check(play["play"]["joyGain"] + facts["favorites"]["joyBonus"] == 28,
          "a favorite Play with one miss must still give 28 Joy")
    check(isinstance(rhythm.get("prompt"), str) and rhythm["prompt"].strip(),
          "rhythm.prompt must be text")
    check(play_limit.get("cooldownSeconds") == 8, "playLimit.cooldownSeconds must be 8")
    check(play_limit.get("startOn") == "round start", "playLimit.startOn must be round start")
    check(play_limit.get("roundSeconds") == 2.9, "playLimit.roundSeconds must be 2.9")
    check(play_limit.get("message") == "Catch your breath!", "playLimit.message must be Catch your breath!")
    check(abs(play_limit["cooldownSeconds"] - play_limit["roundSeconds"] - 5.1) < 1e-9,
          "the Play cooldown must leave about 5.1 s after a full round")
    check(0 < play_limit["roundSeconds"] < play_limit["cooldownSeconds"] < sleep.get("sleepyAfterAwakeSeconds", 0),
          "a Play round must be shorter than its cooldown, and the cooldown shorter than the nap line")
    check(isinstance(play_limit.get("note"), str) and "playCooldown" in play_limit["note"] and
          "Catch your breath!" in play_limit["note"] and "offline" in play_limit["note"] and
          "Sprite demo" in play_limit["note"],
          "playLimit.note must cover playCooldown, the message, offline and Sprite demo")
    check(checkpoints.get("events") == ["feed", "play", "fullCare", "clean"],
          "checkpoints.events must be feed, play, fullCare and clean")
    check(checkpoints.get("messages") == {
        "feed": "First Feed! ★", "play": "First Play! ★",
        "fullCare": "Care is full! ★", "clean": "First Clean! ★",
    }, "checkpoints.messages must hold the four celebration messages")
    check(checkpoints.get("tip") ==
          "First Feed, first Play, first clean and first full Care each flash a one-time celebration.",
          "checkpoints.tip must describe the four one-time celebrations")
    check(isinstance(checkpoints.get("note"), str) and "new egg" in checkpoints["note"] and
          "#gameMsg" in checkpoints["note"] and "Sprite demo" in checkpoints["note"],
          "checkpoints.note must cover the new egg, flash area and Sprite demo")
    check(memories.get("storageKey") == "tamaphony-angels-v1", "memories.storageKey must be tamaphony-angels-v1")
    check(memories.get("version") == 1, "memories.version must be 1")
    check(memories.get("maxEntries") == 5, "memories.maxEntries must be 5")
    check(memories.get("headStartJoy") == 5, "memories.headStartJoy must be 5")
    check(memories.get("memoryTitle") == "In memory of", "memories.memoryTitle must be In memory of")
    check(memories.get("tip") ==
          "Each pet that becomes an angel goes into a short memory list, and the next new egg starts with +5 Joy and an \"In memory of...\" flash.",
          "memories.tip must describe the memory list and the head start")
    check(isinstance(memories.get("note"), str) and "tamaphony-angels-v1" in memories["note"] and
          "#gameMemory" in memories["note"] and "Sprite demo" in memories["note"] and "age" in memories["note"],
          "memories.note must cover the list key, memory card, age and Sprite demo")
    for key in ("sleepyAfterAwakeSeconds", "playAddsSleepySeconds", "sleepSeconds",
                "joyRefillPerSecond", "wakeJoyLoss"):
        check(isinstance(sleep.get(key), (int, float)) and sleep[key] > 0, f"sleep.{key} must be positive")
    check(0 < sleep["careDecayMultiplier"] < 1, "sleep Care decay multiplier must be between 0 and 1")
    check(sleep["playAddsSleepySeconds"] < sleep["sleepyAfterAwakeSeconds"],
          "one Play must add less sleepiness than the full nap threshold")
    check(play["play"]["joyGain"] > 0 and play["play"]["careCost"] > 0, "Play action amounts must be positive")
    check(play["autosaveMs"] > 0, "autosave interval must be positive")
    slider = demo["careDecaySlider"]
    check(slider["min"] <= demo["careDecayDefaultPerSecond"] <= slider["max"], "demo decay default must fit its slider")
    check(demo["feed"]["careGain"] > 0, "demo feed gain must be positive")
    check(facts["timers"]["sickToAngelSeconds"] > 0, "sick-to-angel seconds must be positive")
    check(isinstance(mess["feedsPerMess"], int) and mess["feedsPerMess"] >= 1,
          "mess.feedsPerMess must be a positive integer")
    check(mess["joyDecayExtraPerSecond"] > 0, "mess extra Joy decay must be positive")
    check(mess.get("callAfterAwakeSeconds") == 100, "mess.callAfterAwakeSeconds must be 100")
    mess_call = facts.get("messCall", {})
    check(mess_call.get("issue") == 30, "messCall must record Issue #30")
    check(mess_call.get("rule") == "R56-MESS-CALL", "messCall.rule must name R56-MESS-CALL")
    for key in ("answerJoyGain", "giveUpSeconds", "sulkJoyLoss", "cooldownSeconds"):
        check(isinstance(call.get(key), (int, float)) and call[key] > 0, f"attentionCall.{key} must be positive")
    check(call.get("reasons") == ["hungry", "bored", "mess"],
          "attention call reasons must be hungry, bored and mess")
    happy = reactions.get("happyBounce", {})
    refuse = reactions.get("refusePlay", {})
    sleepy = reactions.get("sleepyFace", {})
    check(happy.get("careAtLeast") == 90 and happy.get("message") == "Yum! So happy!",
          "reactions.happyBounce must trigger at Care 90 or more with the message Yum! So happy!")
    check(refuse.get("careBelow") == gauges["care"]["warnBelow"] and refuse.get("message") == "Too hungry...",
          "reactions.refusePlay must refuse Play under the HUNGRY line with Too hungry...")
    check(sleepy.get("showSeconds") == 2, "reactions.sleepyFace.showSeconds must be 2")
    check(dreams.get("events") == ["dream", "joy", "hint"], "dreams.events must be dream, joy and hint")
    check(dreams.get("joyGain") == 5 and dreams.get("showSeconds") == 3,
          "dreams must add 5 Joy and show the bubble for 3 seconds")
    for key in ("dreamText", "joyMessage", "hintLabel", "adultHint"):
        check(isinstance(dreams.get(key), str) and dreams[key].strip(), f"dreams.{key} must be text")
    check(facts["save"]["offlineProgress"] is True, "offline progress must be documented as true")
    check(facts["save"].get("savedAtField") == "savedAt", "save.savedAtField must be savedAt")
    check(isinstance(offline.get("maxSeconds"), (int, float)) and offline["maxSeconds"] > 0 and
          offline["maxSeconds"] % 3600 == 0, "offline.maxSeconds must be a positive whole number of hours")
    check(isinstance(offline.get("stepSeconds"), (int, float)) and 0 < offline["stepSeconds"] <= 0.1,
          "offline.stepSeconds must be positive and at most the live tick cap of 0.1 s")
    check(offline.get("pauseSickClock") is False,
          "offline.pauseSickClock must be false so the sick clock runs offline (R29)")
    check(offline.get("careDecayMultiplier") == 0.1,
          "offline.careDecayMultiplier must be 0.1 (Care decays 10 times slower offline)")
    check(isinstance(offline.get("note"), str) and "angel" in offline["note"] and "0.1" in offline["note"] and
          "pauseSickClock" in offline["note"] and "R39" in offline["note"],
          "offline.note must explain the slower Care decay, offline angels and the R39 memory")
    check(grades["scale"] == ["good", "mixed", "poor"], "grade scale must be good, mixed, poor")
    mins = grades["minimumAverageCare"]
    check(set(mins) == set(grades["scale"]), "grade thresholds must match the grade scale")
    check(mins["good"] > mins["mixed"] > mins["poor"] >= 0, "grade thresholds must descend")
    check(mins["poor"] == 0, "poor threshold must be 0 so every average has a grade")
    check(mins["good"] == 65 and mins["mixed"] == 45,
          "grade thresholds must be good 65, mixed 45, poor 0 (R44)")

    # ---- 4. lineages, sprites and traits ----------------------------------
    check(len(lineages) == 3, "expected 3 lineages")
    for lin, cfg in lineages.items():
        for field, expected_stage in (("egg", "egg"), ("baby", "baby")):
            sid = cfg[field]
            check(sid in sprite_ids, f"lineage {lin}: unknown {field} sprite {sid}")
            if sid in sprite_ids:
                check(sprite_ids[sid]["stage"] == expected_stage, f"{sid}: stage must be {expected_stage}")
        ml = ev["lineages"].get(lin)
        check(bool(ml), f"manifest missing lineage {lin}")
        if ml:
            for field in ("label", "tone", "egg", "baby"):
                check(ml.get(field) == cfg.get(field), f"manifest lineage {lin}.{field} must equal rules.json")
    check(ev.get("start") == {cfg["egg"]: cfg["baby"] for cfg in lineages.values()}, "manifest start must match rules lineages")

    # R35: one favorite action per lineage, with a small Joy bonus and its own message.
    check(isinstance(favorites.get("joyBonus"), (int, float)) and 0 < favorites["joyBonus"] <= 5,
          "favorites.joyBonus must be a small positive bonus (at most 5)")
    fav_lin = favorites.get("byLineage", {})
    check(set(fav_lin) == set(lineages), "favorites.byLineage must cover exactly the three lineages")
    expected_favorites = {"dawn": ("feed", "the sunrise snack"), "moss": ("play", "leaf chase"), "star": ("play", "star tag")}
    for lin, (action, label) in expected_favorites.items():
        cfg = fav_lin.get(lin, {})
        lab = lineages.get(lin, {}).get("label", lin.title())
        check(cfg.get("action") == action, f"favorites.byLineage.{lin}.action must be {action!r}")
        check(cfg.get("label") == label, f"favorites.byLineage.{lin}.label must be {label!r}")
        check(cfg.get("message") == f"{lab} loves {label}! +{favorites.get('joyBonus')} Joy",
              f"favorites.byLineage.{lin}.message must state the lineage, label and bonus")
    check(1 <= sum(1 for a, _ in expected_favorites.values() if a == "feed") <= 2 and
          1 <= sum(1 for a, _ in expected_favorites.values() if a == "play") <= 2,
          "favorites must include both a Feed favorite and a Play favorite")

    check(set(facts["traits"]) == set(progression["traitStages"]), "traits must exist for each trait stage")
    trait_names = []
    for stage_key, by_grade in facts["traits"].items():
        check(set(by_grade) == set(grades["scale"]), f"traits.{stage_key} must cover every grade")
        for grade in grades["scale"]:
            trait = by_grade.get(grade, {})
            check(isinstance(trait.get("name"), str) and trait["name"].strip(), f"traits.{stage_key}.{grade}: missing name")
            check(isinstance(trait.get("lesson"), str) and trait["lesson"].strip(), f"traits.{stage_key}.{grade}: missing lesson")
            trait_names.append(trait.get("name"))
    check(len(trait_names) == len(set(trait_names)) == 9, "there must be 9 unique trait names")

    # R34: each trait carries one small effect; a careful audit of every effect's number and text.
    base_refuse = reactions["refusePlay"]["careBelow"]
    base_giveup = call["giveUpSeconds"]
    base_nap = sleep["sleepSeconds"]
    play_joy = play["play"]["joyGain"]
    play_cost = play["play"]["careCost"]
    expected_effects = {
        "baby": {
            "good": {"type": "firstPlayJoyBonus", "amount": 2,
                     "text": "First Play each stage: +2 Joy."},
            "mixed": {"type": "careCushion", "amount": 2,
                      "text": "Gives +2 Care until the first Play."},
            "poor": {"type": "playJoyDelta", "amount": -2,
                     "text": "Play gives 2 less Joy."},
        },
        "child": {
            "good": {"type": "playCareCostDelta", "amount": -1,
                     "text": "Play costs 1 less Care."},
            "mixed": {"type": "sleepSecondsDelta", "amount": 3,
                      "text": f"Each nap lasts 3 seconds longer ({base_nap + 3} s instead of {base_nap} s)."},
            "poor": {"type": "playRefuseDelta", "amount": 3,
                     "text": f"Play is refused under Care {base_refuse + 3} (instead of {base_refuse})."},
        },
        "teen": {
            "good": {"type": "gift", "intervalSeconds": 30, "joyGain": 3, "message": "A small gift! +3 Joy",
                     "text": "Finds a small gift of +3 Joy every 30 seconds."},
            "mixed": {"type": "callGiveUpDelta", "amount": 2,
                      "text": f"Calls wait 2 extra seconds before the pet sulks ({base_giveup + 2} s instead of {base_giveup} s)."},
            "poor": {"type": "joyDecayDelta", "amount": 0.2,
                     "text": "Joy drains 0.2 per second faster while awake."},
        },
    }
    effect_types = []
    for stage_key, by_grade in expected_effects.items():
        for grade, expected in by_grade.items():
            effect = facts["traits"][stage_key][grade].get("effect", {})
            check(set(effect) == set(expected),
                  f"traits.{stage_key}.{grade}.effect must have exactly the keys {sorted(expected)}")
            for key, value in expected.items():
                check(effect.get(key) == value, f"traits.{stage_key}.{grade}.effect.{key} must be {value!r}")
            effect_types.append(effect.get("type"))
    check(len(effect_types) == len(set(effect_types)) == 9, "there must be 9 unique trait effect types")
    check(0 < play_joy + expected_effects["baby"]["poor"]["amount"] < play_joy,
          "Tough Start must lower Play Joy and keep it positive")
    check(0 < play_cost + expected_effects["child"]["good"]["amount"] < play_cost,
          "Bright Spark must lower Play Care cost and keep it positive")
    check(0 < play["joyDecayPerSecond"] + expected_effects["teen"]["poor"]["amount"] <= play["joyDecayPerSecond"] + 0.5,
          "Wild Streak must add a small awake Joy decay")
    check(f"+{expected_effects['teen']['good']['joyGain']} Joy" in expected_effects["teen"]["good"]["message"],
          "Kind Heart gift message must state its Joy gain")
    r34 = next((r for r in rules["rules"] if r["id"] == "R34-TRAIT-EFFECTS"), {})
    r34_text = json.dumps(r34)
    for name in trait_names:
        check(name in r34_text, f"R34-TRAIT-EFFECTS must describe the effect of {name}")
    for rid in ("R05-GROW-STAGE", "R07-LEARN-TRAIT", "R08-DECAY", "R10-PLAY-ACTION",
                "R22-ATTENTION-CALL", "R26-SLEEP-START", "R29-OFFLINE-PROGRESS", "R31-REFUSE-PLAY"):
        rule = next((r for r in rules["rules"] if r["id"] == rid), {})
        check("R34" in json.dumps(rule), f"{rid} must note its R34 trait modifier")
    r35 = next((r for r in rules["rules"] if r["id"] == "R35-FAVORITE-LINEAGE"), {})
    r35_text = json.dumps(r35)
    for lin in expected_favorites:
        check(favorites["byLineage"][lin]["message"] in r35_text,
              f"R35-FAVORITE-LINEAGE must state the {lin} favorite message")
    for rid in ("R09-FEED", "R10-PLAY-ACTION", "R30-HAPPY-BOUNCE"):
        rule = next((r for r in rules["rules"] if r["id"] == rid), {})
        check("R35" in json.dumps(rule), f"{rid} must note its R35 favorite modifier")
    check(play["feed"]["joyGain"] + favorites["joyBonus"] == 7 and
          play["play"]["joyGain"] + favorites["joyBonus"] == 28,
          "a favorite Feed must give 7 Joy and a favorite Play must give 28 Joy")
    r36 = next((r for r in rules["rules"] if r["id"] == "R36-STUFFY-TUMMY"), {})
    r36_text = json.dumps(r36)
    for token in ("stuffy.feedJoyGain (1)", "stuffy.fullnessAtLeast (80)", "stuffy.seconds (12)",
                  "Tummy ache: Feed gives less Joy.", "stuffyTimer", "stuffy face", "1 + 4 = 5"):
        check(token in r36_text, f"R36-STUFFY-TUMMY must state: {token}")
    for rid in ("R09-FEED", "R14-ADULT", "R16-MOOD-STATUS", "R18-DEMO-BENCH",
                "R29-OFFLINE-PROGRESS", "R35-FAVORITE-LINEAGE"):
        rule = next((r for r in rules["rules"] if r["id"] == rid), {})
        check("R36" in json.dumps(rule), f"{rid} must note its R36 stuffy modifier")
    check(stuffy["feedJoyGain"] + favorites["joyBonus"] == 5,
          "a favorite Feed while stuffy must give 5 Joy")
    r37 = next((r for r in rules["rules"] if r["id"] == "R37-RHYTHM-PLAY"), {})
    r37_text = json.dumps(r37)
    for token in ("rhythm.beats (3)", "rhythm.leadInSeconds (0.6 s)", "rhythm.beatSeconds (1 s)",
                  "rhythm.hitWindowSeconds (0.3 s)", "rhythm.goodJoyGain (10)", "rhythm.missJoyGain (4)",
                  "three good hits give 30", "two good hits and one miss give 24", "three misses give 12",
                  "30 + 4 = 34", "24 + 4 = 28", "Tap when the pet hops!", "Wheee!", "no rhythm round",
                  "not saved", "gameRhythm", "Sprite demo"):
        check(token in r37_text, f"R37-RHYTHM-PLAY must state: {token}")
    for rid in ("R01-START-EGG", "R03-EGG-QUIET", "R05-GROW-STAGE", "R10-PLAY-ACTION", "R12-ANGEL",
                "R17-SAVE", "R18-DEMO-BENCH", "R26-SLEEP-START", "R29-OFFLINE-PROGRESS",
                "R31-REFUSE-PLAY", "R34-TRAIT-EFFECTS", "R35-FAVORITE-LINEAGE"):
        rule = next((r for r in rules["rules"] if r["id"] == rid), {})
        check("R37" in json.dumps(rule), f"{rid} must note its R37 rhythm toy modifier")
    r42 = next((r for r in rules["rules"] if r["id"] == "R42-PLAY-COOLDOWN"), {})
    r42_text = json.dumps(r42, ensure_ascii=False)
    for token in ("playLimit", "cooldownSeconds 8", "startOn 'round start'", "Catch your breath!",
                  "about 2.9 s", "about 5 s", "no R38 checkpoint flag", "playCooldown", "Too weak...",
                  "Too hungry...", "carries across growth stages", "new egg", "angel", "offline catch-up",
                  "Sprite demo", "R01", "R05", "R10", "R12", "R17", "R18", "R29", "R31", "R37"):
        check(token in r42_text, f"R42-PLAY-COOLDOWN must state: {token}")
    for rid in ("R01-START-EGG", "R05-GROW-STAGE", "R10-PLAY-ACTION", "R12-ANGEL", "R17-SAVE",
                "R18-DEMO-BENCH", "R29-OFFLINE-PROGRESS", "R31-REFUSE-PLAY", "R37-RHYTHM-PLAY"):
        rule = next((r for r in rules["rules"] if r["id"] == rid), {})
        check("R42" in json.dumps(rule), f"{rid} must note its R42 Play cooldown modifier")
    r38 = next((r for r in rules["rules"] if r["id"] == "R38-GROWTH-CHECKPOINT"), {})
    r38_text = json.dumps(r38, ensure_ascii=False)
    for token in ("checkpoints.events", "checkpoints.messages[name]", "First Feed! ★", "First Play! ★",
                  "Care is full! ★", "First Clean! ★", "gold cheer", "#gameMsg", ".cheer", "checkpoints",
                  "new egg", "offline catch-up", "Sprite demo", "stay the same", "refused",
                  "first accepted Feed", "first accepted Play", "first clean"):
        check(token in r38_text, f"R38-GROWTH-CHECKPOINT must state: {token}")
    for rid in ("R01-START-EGG", "R09-FEED", "R10-PLAY-ACTION", "R17-SAVE", "R18-DEMO-BENCH",
                "R21-CLEAN-MESS", "R25-DIGEST", "R29-OFFLINE-PROGRESS", "R34-TRAIT-EFFECTS",
                "R37-RHYTHM-PLAY"):
        rule = next((r for r in rules["rules"] if r["id"] == rid), {})
        check("R38" in json.dumps(rule), f"{rid} must note its R38 growth checkpoint modifier")
    r39 = next((r for r in rules["rules"] if r["id"] == "R39-MEMORY-ANGEL"), {})
    r39_text = json.dumps(r39, ensure_ascii=False)
    for token in ("memories.storageKey", "tamaphony-angels-v1", "memories.maxEntries", "memories.headStartJoy",
                  "70 + 5 = 75", "In memory of", "lifespanSeconds", "traits", "#gameMemory", "#gameMsg",
                  "new egg", "one egg only", "validated", "age", "memorial", "offline catch-up", "Sprite demo"):
        check(token in r39_text, f"R39-MEMORY-ANGEL must state: {token}")
    check(memories["headStartJoy"] + gauges["joy"]["playStart"] == 75,
          "the memory head start must start a new egg at 75 Joy")
    for rid in ("R01-START-EGG", "R07-LEARN-TRAIT", "R12-ANGEL", "R17-SAVE", "R18-DEMO-BENCH",
                "R29-OFFLINE-PROGRESS"):
        rule = next((r for r in rules["rules"] if r["id"] == rid), {})
        check("R39" in json.dumps(rule), f"{rid} must note its R39 memory modifier")
    check("adds one memory the same way" in json.dumps(r39),
          "R39-MEMORY-ANGEL must state that an offline angel adds one memory")
    r29 = next((r for r in rules["rules"] if r["id"] == "R29-OFFLINE-PROGRESS"), {})
    r29_text = json.dumps(r29, ensure_ascii=False)
    for token in ("offline.careDecayMultiplier 0.1", "0.1 per second awake, 0.03 per second asleep",
                  "offline.pauseSickClock is false", "sick clock runs offline", "becomes an angel",
                  "catch-up stops at the angel", "adds one R39 memory", "about 16 min 48 s",
                  "about 13 min 8 s", "no flash or sound", "growth timers pause offline",
                  "offline.pauseGrowth is true", "R47", "egg left closed stays an egg"):
        check(token in r29_text, f"R29-OFFLINE-PROGRESS must state: {token}")
    r08 = next((r for r in rules["rules"] if r["id"] == "R08-DECAY"), {})
    r08_text = json.dumps(r08)
    check("offline.careDecayMultiplier" in r08_text and "R29" in r08_text,
          "R08-DECAY must note its R29 slower offline Care decay")
    check(offline["careDecayMultiplier"] * play["careDecayPerSecond"] == 0.1,
          "offline Care decay must be 0.1 per second awake")
    check(round(offline["careDecayMultiplier"] * play["careDecayPerSecond"] * sleep["careDecayMultiplier"], 2) == 0.03,
          "offline Care decay must be 0.03 per second asleep")
    sick_s = facts["timers"]["sickToAngelSeconds"]
    check(round(78 / (offline["careDecayMultiplier"] * play["careDecayPerSecond"]) + sick_s) == 788,
          "a Care 78 pet must become an angel about 788 s (13 min 8 s) into an offline break")
    check(round(100 / (offline["careDecayMultiplier"] * play["careDecayPerSecond"]) + sick_s) == 1008,
          "a full-Care pet must become an angel about 1008 s (16 min 48 s) into an offline break")
    r13 = next((r for r in rules["rules"] if r["id"] == "R13-GROWTH-BEFORE-ANGEL"), {})
    r13_text = json.dumps(r13, ensure_ascii=False)
    for token in ("growth (R05) happens first", "sick clock keeps counting across the stage change",
                  "a new stage does not clear it", "becomes an angel on the same tick",
                  "its R39 memory uses the new form", "Shy Start care cushion",
                  "decay -> mess -> digest -> growth -> sick -> angel -> sleep -> call"):
        check(token in r13_text, f"R13-GROWTH-BEFORE-ANGEL must state: {token}")
    r12 = next((r for r in rules["rules"] if r["id"] == "R12-ANGEL"), {})
    r12_text = json.dumps(r12, ensure_ascii=False)
    check("a new stage does not reset it" in r12_text and "on a new egg (R01)" in r12_text,
          "R12-ANGEL must state that only Care > 0 or a new egg resets the sick clock")
    r05 = next((r for r in rules["rules"] if r["id"] == "R05-GROW-STAGE"), {})
    r05_text = json.dumps(r05, ensure_ascii=False)
    check("carries over to the new stage (R13)" in r05_text and "reset stage averages and the sick clock" not in r05_text,
          "R05-GROW-STAGE must carry the sick clock over to the new stage (R13)")
    r11 = next((r for r in rules["rules"] if r["id"] == "R11-SICK"), {})
    check("sick clock carries over a new stage (R13)" in json.dumps(r11, ensure_ascii=False),
          "R11-SICK must note that the sick clock carries over a new stage (R13)")
    r04 = next((r for r in rules["rules"] if r["id"] == "R04-EGG-HATCH"), {})
    check("sick clock starts at 0" in json.dumps(r04, ensure_ascii=False),
          "R04-EGG-HATCH must state that the new baby's sick clock starts at 0")
    check("carries over a new stage" in json.dumps(progression, ensure_ascii=False),
          "progression.note must state that the sick clock carries over a new stage")
    check("no stage change happens offline" in json.dumps(r29, ensure_ascii=False) and
          "R47" in json.dumps(r29, ensure_ascii=False),
          "R29-OFFLINE-PROGRESS must state that no stage change happens offline (R47)")
    r40 = next((r for r in rules["rules"] if r["id"] == "R40-PATH-CHECK"), {})
    r40_text = json.dumps(r40)
    for token in ("27 grade routes per egg line", "81 adult routes", "adult-monarch",
                  "child-<lineage>-<baby grade>", "teen-<lineage>-<baby grade>-<child grade>",
                  "adult-<lineage>-<baby grade>-<child grade>-<teen grade>",
                  "trait name", "lesson", "126 manifest sprites", "all good", "all mixed",
                  "all poor", "mixed route", "audit_rules.py", "Sprite demo", "egg hatches"):
        check(token in r40_text, f"R40-PATH-CHECK must state: {token}")

    # ---- 5b. growth path check (R40) --------------------------------------
    scale = grades["scale"]
    check(path_check.get("lineages") == 3, "pathCheck.lineages must be 3")
    check(path_check.get("routesByStage") == {"child": 3, "teen": 9, "adult": 27},
          "pathCheck.routesByStage must be child 3, teen 9, adult 27")
    check(path_check.get("adultRoutesTotal") == 81, "pathCheck.adultRoutesTotal must be 81")
    check(path_check.get("secretMonarch") == 1, "pathCheck.secretMonarch must be 1")
    check(path_check.get("stagesChecked") == ["baby", "child", "teen", "adult"],
          "pathCheck.stagesChecked must be baby, child, teen and adult")
    check(path_check.get("mainPaths") == [
        {"label": "all good", "path": ["good", "good", "good"], "adult": "Monarch"},
        {"label": "all mixed", "path": ["mixed", "mixed", "mixed"]},
        {"label": "all poor", "path": ["poor", "poor", "poor"]},
        {"label": "mixed route", "path": ["good", "mixed", "poor"]},
    ], "pathCheck.mainPaths must be all good, all mixed, all poor and good / mixed / poor")
    check(path_check.get("checks") == ["sprite", "trait name", "lesson", "voice"],
          "pathCheck.checks must be sprite, trait name, lesson and voice")
    check(isinstance(path_check.get("note"), str) and "audit_rules.py" in path_check["note"] and
          "81 adult routes" in path_check["note"] and "Monarch" in path_check["note"] and
          "Sprite demo" in path_check["note"],
          "pathCheck.note must cover the 81 routes, Monarch, audit_rules.py and Sprite demo")

    # ---- 5c. playtest pass (R41) ------------------------------------------
    r41 = next((r for r in rules["rules"] if r["id"] == "R41-PLAYTEST-PASS"), {})
    r41_text = json.dumps(r41, ensure_ascii=False)
    for token in ("190-second", "egg-to-adult", "hand-style player policies", "Care and Joy feel",
                  "nap length", "mess and attention calls", "Feed-only grades in child and teen",
                  "poor line of 40", "thresholds 20, 25, 30 and 35", "offline returns",
                  "facts.playtest", "GitHub issues", "read-only", "real person", "Sprite demo"):
        check(token in r41_text, f"R41-PLAYTEST-PASS must state: {token}")
    check(playtest.get("issue") == 12, "playtest.issue must be 12")
    check(playtest.get("runSeconds") == 190, "playtest.runSeconds must be 190")
    check(playtest.get("checkSeconds") == 230, "playtest.checkSeconds must be 230")
    check(playtest.get("readOnly") is True, "playtest.readOnly must be true")
    check(playtest.get("checks") == [
        "care and joy feel",
        "nap length and how often the pet sleeps",
        "mess and attention calls",
        "feed-only grades in child and teen",
        "offline returns after a short break and a long break",
    ], "playtest.checks must list the five checks from Issue #12")
    style_want = {
        "attentive": (["mixed", "mixed", "mixed"], [63.4, 62.8, 62.2], 5, 5, 2, 0, 0),
        "attentiveEarlyFeed": (["good", "good", "good"], [74, 75, 73.3], 6, 5, 2, 0, 0),
        "casual": (["mixed", "mixed", "mixed"], [63.3, 52.7, 52], 5, 6, 2, 0, 0),
        "slow": (["mixed", "mixed", "good"], [65.1, 63.5, 65.6], 5, 9, 2, 0, 0),
        "feedOnly20": (["mixed", "poor", "poor"], [63.5, 34.6, 34.4], 4, 0, 1, 4, 0),
        "feedOnly25": (["mixed", "poor", "poor"], [63.5, 37.5, 39.6], 4, 0, 1, 4, 0),
        "feedOnly30": (["mixed", "mixed", "mixed"], [63.5, 42.3, 43.3], 4, 0, 1, 4, 0),
        "feedOnly35": (["mixed", "mixed", "mixed"], [63.5, 47.7, 46.9], 4, 0, 1, 4, 0),
    }
    styles = playtest.get("styles", {})
    check(set(styles) == set(style_want), "playtest.styles must hold the eight playtest runs")
    for key, (want_grades, want_avgs, feeds, plays, naps, sulks, calls) in style_want.items():
        st = styles.get(key, {})
        check(st.get("grades") == want_grades, f"playtest.styles.{key}.grades must be {want_grades}")
        check(st.get("averages") == want_avgs, f"playtest.styles.{key}.averages must be {want_avgs}")
        check(st.get("feeds") == feeds and st.get("plays") == plays,
              f"playtest.styles.{key}: feeds must be {feeds} and plays {plays}")
        check(st.get("naps") == naps and st.get("sulks") == sulks and st.get("calls") == calls,
              f"playtest.styles.{key}: naps {naps}, sulks {sulks} and calls {calls} must match the run")
    check(styles.get("attentive", {}).get("feedBelow") == 50 and
          styles.get("attentiveEarlyFeed", {}).get("feedBelow") == 60,
          "playtest must record the attentive feeding thresholds 50 and 60")
    for key, th in (("feedOnly20", 20), ("feedOnly25", 25), ("feedOnly30", 30), ("feedOnly35", 35)):
        check(styles.get(key, {}).get("feedBelow") == th, f"playtest.styles.{key}.feedBelow must be {th}")
    check(styles.get("feedOnly25", {}).get("averages") == [63.5, 37.5, 39.6] and
          styles.get("feedOnly30", {}).get("grades") == ["mixed", "mixed", "mixed"],
          "playtest must record the Feed-only poor line margin at feeding thresholds 25 and 30")
    rr = playtest.get("rhythmReaction", {})
    check(rr == {"hitAtOrBelowMs": 300, "missAtOrAboveMs": 340, "goodHits": 3, "missJoyPerRound": 12},
          "playtest.rhythmReaction must be 300 ms hit, 340 ms miss, 3 good hits and 12 Joy per missed round")
    off = playtest.get("offline", {})
    check(off.get("shortBreak") == {"seconds": 120, "fromStage": "baby", "toStage": "teen",
                                    "care": 64, "joy": 15, "note": "bored call waiting"},
          "playtest.offline.shortBreak must record the 2-minute baby to teen return")
    check(off.get("midBreak") == {"seconds": 300, "fromStage": "baby", "toStage": "adult",
                                  "care": 47, "joy": 0},
          "playtest.offline.midBreak must record the 5-minute baby to adult return")
    check(off.get("longBreak") == {"seconds": 600, "fromStage": "adult", "care": 2,
                                   "joy": 0, "angel": False},
          "playtest.offline.longBreak must record the 10-minute adult return at Care 2")
    check(off.get("angelBreak") == {"seconds": 900, "fromStage": "adult", "angel": True,
                                    "memory": "Moody Aurora", "lifespanSeconds": 816},
          "playtest.offline.angelBreak must record the 15-minute angel return")
    findings = playtest.get("findings", [])
    check(isinstance(findings, list) and len(findings) == 7,
          "playtest.findings must list the seven findings")
    for token in ("Issue #16", "Issue #15", "Issue #18", "Issue #17",
                  "naps", "calls feel rare", "rhythm toy"):
        check(any(token in f for f in findings), f"playtest.findings must cover: {token}")
    check(playtest.get("followUps") == [
        {"issue": 15, "title": "Feed-only grade line at the hunger threshold"},
        {"issue": 16, "title": "Show the live stage Care average"},
        {"issue": 17, "title": "Adult status hides hungry and bored warnings"},
        {"issue": 18, "title": "Offline time skips growth stages"},
    ], "playtest.followUps must list issues 15 to 18")
    check(isinstance(playtest.get("note"), str) and "real Play page" in playtest["note"] and
          "virtual clock" in playtest["note"] and "not a real person" in playtest["note"] and
          "read-only" in playtest["note"] and "Sprite demo" in playtest["note"],
          "playtest.note must cover the real Play page, virtual clock, the real-person limit, read-only and Sprite demo")

    # Every manifest sprite must exist as an SVG file with its name, and have its own voice.
    sprite_dir = os.path.join(HERE, "sprites")
    svg_files = sorted(f for f in os.listdir(sprite_dir) if f.endswith(".svg")) if os.path.isdir(sprite_dir) else []
    manifest_files = sorted(s["id"] + ".svg" for s in sprites)
    check(svg_files == manifest_files,
          "sprites/ must hold exactly the 126 manifest SVG files (no missing or extra sprite)")
    sprite_names = [s["name"] for s in sprites]
    check(len(sprite_names) == len(set(sprite_names)), "every manifest sprite needs its own name")
    for sp in sprites:
        sid = sp["id"]
        check(sp.get("file") == f"sprites/{sid}.svg", f"{sid}: manifest file must be sprites/{sid}.svg")
        svg_path = os.path.join(sprite_dir, sid + ".svg")
        if os.path.isfile(svg_path):
            svg = read(svg_path)
            check(svg.startswith("<svg") and 'viewBox="0 0 16 16"' in svg,
                  f"{sid}: SVG must be a 16x16 sprite")
            check('aria-label="' + html_lib.escape(sp["name"], quote=True) + '"' in svg,
                  f"{sid}: SVG aria-label must be the manifest name {sp['name']!r}")

    # sfx.js voice rules: parse constants and interaction branches must cover every sprite.
    src_lineages = re.search(r"const LINEAGE_WORD = \[(.*?)\];", sfx)
    src_babies = re.search(r"const BABY_LINEAGE = \{(.*?)\}\;", sfx)
    src_interactions = re.search(r"const INTERACTIONS = \[(.*?)\];", sfx)
    sfx_lineages = set(re.findall(r'"([a-z]+)"', src_lineages.group(1))) if src_lineages else set()
    sfx_babies = dict(re.findall(r'(\w+):\s*"([a-z]+)"', src_babies.group(1))) if src_babies else {}
    sfx_interactions = re.findall(r'"([a-z]+)"', src_interactions.group(1)) if src_interactions else []
    check(sfx_lineages == set(lineages), "sfx.js LINEAGE_WORD must cover the three lineages")
    check(set(sfx_babies.values()) == set(lineages) and len(sfx_babies) == 3,
          "sfx.js BABY_LINEAGE must map the 3 lineage babies")
    check(sfx_interactions == ["pet", "select", "feed", "play", "hatch", "fresh", "evolve", "sick", "angel"],
          "sfx.js INTERACTIONS must list the 9 sounds")
    for action in sfx_interactions:
        check(f'action === "{action}"' in sfx, f"sfx.js patternFor must have a {action} sound")
    for token in ("const PROFILE_CACHE = new Map();",
                  "const rnd = mulberry32(hashString(info.id) ^ 0xa53c9e17);",
                  "PROFILE_CACHE.set(info.id, profile);", "function parseSprite(id)"):
        check(token in sfx, f"sfx.js must seed each sprite id's own voice: {token}")

    def sfx_voice_ok(sp):
        """Mirror sfx.js parseSprite; the fallback voice means the sprite has no voice of its own."""
        sid = sp["id"]
        stage = sp["stage"]
        parts = sid.split("-")
        grades = sp.get("path", [])
        if sid in ("state-sick", "state-angel"):
            return stage == "state" and "lineage" not in sp and len(parts) == 2
        if parts[0] == "egg":
            lin = parts[1] if len(parts) == 2 else ""
            return (stage == "egg" and lin in sfx_lineages and
                    any(cfg["egg"] == sid for cfg in lineages.values()))
        if parts[0] == "baby":
            lin = sfx_babies.get(parts[1]) if len(parts) == 2 else None
            return (stage == "baby" and lin in lineages and lineages[lin]["baby"] == sid)
        if sid == "adult-monarch":
            return stage == "adult" and sp.get("lineage") == "secret" and not grades
        if parts[0] in ("child", "teen", "adult"):
            return (stage == parts[0] and sp.get("lineage") in sfx_lineages and
                    parts[1] == sp.get("lineage") and list(parts[2:]) == list(grades) and
                    all(g in scale for g in grades) and
                    len(grades) == progression["routeLengthByStage"][stage])
        return False

    def check_route_sprite(sid, stage, lin, path, secret=False):
        sp = sprite_ids.get(sid)
        check(sp is not None, f"route sprite missing from manifest: {sid}")
        if sp is None:
            return
        check(sp["stage"] == stage, f"{sid}: stage must be {stage}")
        if secret:
            check(sp.get("lineage") == "secret" and sp["name"] == "Monarch",
                  f"{sid}: secret Monarch entry must be the Monarch")
        elif stage in ("child", "teen", "adult"):
            check(sp.get("lineage") == lin, f"{sid}: lineage must be {lin}")
            check(sp.get("path") == list(path), f"{sid}: path must be {list(path)}")
            expected_traits = [facts["traits"][st][g]["name"]
                               for st, g in zip(("baby", "child", "teen"), path)][:len(path)]
            check(sp.get("traits") == expected_traits,
                  f"{sid}: manifest traits must match rules.json traits for {path}")
        check(sp.get("file") == f"sprites/{sid}.svg", f"{sid}: file must be sprites/{sid}.svg")
        check(os.path.isfile(os.path.join(sprite_dir, sid + ".svg")), f"{sid}: SVG file is missing")
        check(sfx_voice_ok(sp), f"{sid}: sfx.js has no voice of its own for this sprite id")

    route_count = 0
    for lin, cfg in lineages.items():
        check_route_sprite(cfg["egg"], "egg", lin, [])
        check_route_sprite(cfg["baby"], "baby", lin, [])
        for g1 in scale:
            check_route_sprite(f"child-{lin}-{g1}", "child", lin, [g1])
            for g2 in scale:
                check_route_sprite(f"teen-{lin}-{g1}-{g2}", "teen", lin, [g1, g2])
                for g3 in scale:
                    route_count += 1
                    path = [g1, g2, g3]
                    if path == ["good", "good", "good"]:
                        check_route_sprite(facts["special"]["monarch"]["sprite"], "adult", lin, path, secret=True)
                    else:
                        check_route_sprite(f"adult-{lin}-{g1}-{g2}-{g3}", "adult", lin, path)
                    for st, g in zip(("baby", "child", "teen"), path):
                        info = facts["traits"][st][g]
                        check(bool(info["name"].strip()) and bool(info["lesson"].strip()) and
                              bool(info["effect"]["text"].strip()),
                              f"route {lin} {'/'.join(path)}: {st} {g} needs trait name, lesson and effect text")
    check(route_count == 81 == path_check.get("adultRoutesTotal"),
          "the path check must cover all 81 adult routes (27 per egg line)")

    # Deep voice check with the real sfx.js when node is available.
    node = shutil.which("node")
    if node:
        probe = (
            "const s=require(process.argv[1]);const ids=JSON.parse(process.argv[2]);"
            "const bad=[];const seen=new Set();"
            "for(const id of ids){const info=s.parseSprite(id),p=s.profileFor(id);"
            "if(info.id!==id||p.id!==id)bad.push('parse '+id);"
            "const k=[p.base,p.wave,p.duty,p.bits,p.noise,p.noiseHz,p.lenScale,p.detune].join('|');"
            "if(seen.has(k))bad.push('dup voice '+id);seen.add(k);"
            "for(const a of s.INTERACTIONS){if(!s.patternFor(id,a).events.length)bad.push('no '+a+' '+id);}}"
            "process.stdout.write(JSON.stringify(bad));"
        )
        try:
            out = subprocess.run([node, "-e", probe, sfx_path, json.dumps([s["id"] for s in sprites])],
                                 capture_output=True, text=True, timeout=30)
            if out.returncode == 0:
                bad = json.loads(out.stdout or "[]")
                check(bad == [], f"sfx.js voice check failed: {bad[:5]}")
            else:
                check(False, "sfx.js voice check could not run: " + (out.stderr.strip()[:200] or "node error"))
        except Exception as exc:
            check(False, f"sfx.js voice check could not run: {exc}")

    for special_sprite in (facts["states"]["sickSprite"], facts["states"]["angelSprite"]):
        check(special_sprite in sprite_ids, f"unknown state sprite {special_sprite}")
        if special_sprite in sprite_ids:
            check(sprite_ids[special_sprite]["stage"] == "state", f"{special_sprite}: stage must be state")
    check(sprite_ids.get(facts["special"]["monarch"]["sprite"], {}).get("id") == "adult-monarch",
          "monarch sprite must exist in manifest")

    # ---- 5. manifest evolution tree ---------------------------------------
    sprite_counts = Counter(
        s["stage"] for s in sprites
        if not (s["stage"] == "adult" and s.get("lineage") == "secret")
    )
    expected_counts = {
        "eggs": sprite_counts.get("egg", 0),
        "babies": sprite_counts.get("baby", 0),
        "children": sprite_counts.get("child", 0),
        "teens": sprite_counts.get("teen", 0),
        "adults": sprite_counts.get("adult", 0),
        "secret": 1,
        "states": sprite_counts.get("state", 0),
    }
    check(ev.get("counts") == expected_counts, f"manifest counts must be {expected_counts}")
    check(len(sprites) == 126, "manifest must hold 126 sprites")
    check(expected_counts == {"eggs": 3, "babies": 3, "children": 9, "teens": 27, "adults": 81, "secret": 1, "states": 2},
          "sprite tree counts must stay 3/3/9/27/81 + 1 secret + 2 states")
    check("adult-monarch" in sprite_ids, "manifest must contain adult-monarch")

    scale = grades["scale"]
    expected_transitions = {}
    expected_forms = {lin: {} for lin in lineages}
    for lin, cfg in lineages.items():
        children = [f"child-{lin}-{g}" for g in scale]
        teens = [f"teen-{lin}-{g1}-{g2}" for g1 in scale for g2 in scale]
        adults = [f"adult-{lin}-{g1}-{g2}-{g3}" for g1 in scale for g2 in scale for g3 in scale]
        expected_forms[lin] = {"child": children, "teen": teens, "adult": adults}
        ml = ev["lineages"].get(lin, {})
        check(ml.get("forms") == expected_forms[lin], f"manifest forms for {lin} must match the grade routes")
        for sid in children + teens + adults:
            check(sid in sprite_ids, f"manifest missing sprite {sid}")
        expected_transitions[cfg["baby"]] = {g: f"child-{lin}-{g}" for g in scale}
        for g1 in scale:
            expected_transitions[f"child-{lin}-{g1}"] = {g2: f"teen-{lin}-{g1}-{g2}" for g2 in scale}
        for g1 in scale:
            for g2 in scale:
                expected_transitions[f"teen-{lin}-{g1}-{g2}"] = {
                    g3: f"adult-{lin}-{g1}-{g2}-{g3}" for g3 in scale
                }
    check(ev.get("transitions") == expected_transitions,
          "manifest transitions must match the 39 parents x 3 grades from rules.json")
    all_good_adults = [f"adult-{lin}-good-good-good" for lin in lineages]
    check(ev["special"] == {
        "rule": "all three growing-stage grades (baby, child, teen) are 'good'",
        "replaces": all_good_adults,
        "becomes": facts["special"]["monarch"]["sprite"],
    }, "manifest special rule must match rules.json")

    # ---- 6. manifest wording and generated sync ---------------------------
    check(ev["grade_rule"] == {
        "good": f"average care >= {mins['good']}",
        "mixed": f"average care >= {mins['mixed']} and < {mins['good']}",
        "poor": f"average care < {mins['mixed']}",
    }, "manifest grade_rule must match rules.json thresholds")
    check(ev.get("average_basis") == grades["basis"], "manifest average_basis must match rules.json")
    summary = (
        "Pick an egg. The egg fixes the lineage and the baby. Each baby, child and teen has 3 next "
        "forms. At the end of each growing stage (baby, child, teen), the time-weighted average "
        "care grade picks the next form: good -> first, mixed -> second, poor -> third. So each egg "
        "grows into 3 children, 9 teens and 27 adults. If all three growing-stage grades are 'good', "
        "the adult becomes the secret Monarch. Joy does not affect growth."
    )
    check(ev.get("summary") == summary, "manifest summary is stale; run build_sprites.py")
    check(ev["traits"].get("byStage") == facts["traits"], "manifest traits must equal rules.json traits")
    check(ev["traits"].get("rule") == (
        "Each growing stage adds one named trait from its time-weighted average care grade: "
        "baby care -> baby trait, child care -> child trait, teen care -> teen trait."
    ), "manifest trait rule is stale; run build_sprites.py")
    sick_s = facts["timers"]["sickToAngelSeconds"]
    check(ev["states"] == {
        "sick": facts["states"]["sickSprite"],
        "angel": facts["states"]["angelSprite"],
        "note": f"care level 0 -> state-sick; zero care for {sick_s} s -> state-angel (game over). "
                f"Feeding before {sick_s} s revives; an egg cannot get sick.",
    }, "manifest states must match rules.json")
    for bad in ("Each form has 3 next forms", "Each stage adds one named trait", "Each stage teaches"):
        check(bad not in json.dumps(manifest), f"manifest has overbroad wording: {bad}")

    check(ev.get("grades") == scale, "manifest grades must match rules.json")
    for lin, ml in ev["lineages"].items():
        check(list(ml["forms"]) == ["child", "teen", "adult"], f"manifest forms for {lin} must be child/teen/adult")
        for stage_key, ids in ml["forms"].items():
            if lin in lineages:
                check(ids == expected_forms[lin].get(stage_key), f"manifest {lin}.{stage_key} forms out of order")

    check(rules_js == expected_rules_js(rules), "rules.js is stale; run build_sprites.py")
    check(chart.count("Each form has 3 next forms") == 0, "chart still has overbroad 'Each form has 3 next forms'")
    check("Each baby, child and teen has 3 next forms" in chart, "chart must say baby, child and teen have 3 next forms")
    check(f"(avg ≥ {mins['good']})" in chart and f"(≥ {mins['mixed']})" in chart and f"(under {mins['mixed']})" in chart,
          "chart grade thresholds must match rules.json")
    check(f"{sick_s} s at 0 → angel" in chart, "chart must state the sick-to-angel timer")

    # ---- 7. page wiring and copy ------------------------------------------
    rules_tag = '<script src="rules.js"></script>'
    sim_tag = '<script src="simulation.js"></script>'
    sfx_tag = '<script src="sfx.js"></script>'
    check(html.count(rules_tag) == 1, "lcd-demo.html must load rules.js once")
    check(html.count(sim_tag) == 1, "lcd-demo.html must load simulation.js once")
    check(rules_tag in html and sim_tag in html and sfx_tag in html,
          "lcd-demo.html must load rules.js, simulation.js and sfx.js")
    if rules_tag in html and sim_tag in html and sfx_tag in html:
        first_inline = html.find("<script>")
        check(html.find(rules_tag) < html.find(sim_tag) < html.find(sfx_tag) < first_inline,
              "rules.js must load before simulation.js, sfx.js and the game scripts")
    check(html.count("window.TamaphonyRules") == 2, "both game scripts must read window.TamaphonyRules")
    check(html.count("window.TamaphonySimulation") == 1, "the Play script must read window.TamaphonySimulation")
    for bad in ("const TRAITS = {", "const PLAY_TIME = {", "const STAGES = {", "avg >= 65",
                "CARE_DECAY = 1", "ANGEL_AFTER = 8", "let care = 78", "let joy = 70"):
        check(bad not in html, f"lcd-demo.html still hardcodes a rule value: {bad}")

    g = mins
    care_warn = gauges["care"]["warnBelow"]
    joy_warn = gauges["joy"]["warnBelow"]
    call_text = (
        f"Care or Joy under {care_warn} → the pet calls; tap the pet to answer."
        if care_warn == joy_warn else
        f"Care under {care_warn} or Joy under {joy_warn} → the pet calls; tap the pet to answer."
    )
    def guide_norm(text):
        return re.sub(r"\s+", " ", html_lib.unescape(re.sub(r"<[^>]+>", " ", text))).strip()

    guide_view = html.split('id="guideView"')[1].split('id="demoView"')[0]
    guide_text = guide_norm(guide_view)
    stage_order_text = " ".join(
        stages[key]["label"] + (
            " " + time_short(stages[key]["playSeconds"])
            if isinstance(stages[key].get("playSeconds"), int) else ""
        )
        for key in facts["progression"]["order"]
    )
    favorite_text = ", ".join(
        cfg["label"] + " loves " + favorites["byLineage"][lin]["label"] +
        " (" + ("Feed" if favorites["byLineage"][lin]["action"] == "feed" else "Play") + ")"
        for lin, cfg in lineages.items()
    )
    total_seconds = sum(
        stages[key]["playSeconds"] for key in facts["progression"]["order"]
        if isinstance(stages[key].get("playSeconds"), int)
    )
    offline_text = (
        "If the page is closed, the pet stays in its stage and its growth timers pause (up to " +
        str(offline["maxSeconds"] // 3600) + " hours), but it still loses Care at " +
        f"{offline['careDecayMultiplier'] * play['careDecayPerSecond']:g} per second (" +
        f"{round(1 / offline['careDecayMultiplier'])} times slower) and can become an angel while you are away."
    )
    expected_guide_phrases = [
        "New pets start as an egg. A full egg-to-adult run takes " + time_short(total_seconds) + ".",
        stage_order_text,
        facts["appShell"]["tip"],
        "Open the cards below for Feed, Play, growth, sleep, offline time and the room.",
        "Feed fills the stomach; digestion adds Care over time.",
        "Three quick Feeds make a " + str(stuffy["seconds"]) + " s tummy ache: Feed gives +" +
        str(stuffy["feedJoyGain"]) + " Joy instead of +" + str(play["feed"]["joyGain"]) + " until it passes.",
        "Feed " + str(mess["feedsPerMess"]) + " times → mess; tap the mess to clean it.",
        "Play starts a " + str(rhythm["beats"]) + "-hop rhythm toy: tap the pet or Play when it hops.",
        "A good hit gives +" + str(rhythm["goodJoyGain"]) + " Joy; a miss gives +" + str(rhythm["missJoyGain"]) + " Joy.",
        "Play has an " + str(play_limit["cooldownSeconds"]) + " s cooldown from the start of each round: Play is refused with \"" +
        play_limit["message"] + "\" until it ends.",
        "Ball is a calm Play choice: tap Ball, pat the pet while the ball rolls, and tap Stop any time to go back.",
        "A pat gives +" + str(gentle_play["joyPerPat"]) + " Joy, with " + str(gentle_play["patJoyCooldownSeconds"]) +
        " s between Joy pats and up to " + str(gentle_play["maxJoyPerSession"]) +
        " Joy per session. Ball costs no Care and adds no sleepiness.",
        gentle_play["tip"],
        "Each growing stage teaches 1 named trait from its time-weighted average care: good ≥ " +
        str(g["good"]) + ", mixed ≥ " + str(g["mixed"]) + ", poor < " + str(g["mixed"]) + ".",
        "All three good → secret Monarch.",
        "Each trait also changes one small number.",
        facts["liveAverage"]["tip"],
        "Each lineage has a favorite: " + favorite_text + ".",
        "A favorite gives +" + str(favorites["joyBonus"]) + " Joy and a happy bounce.",
        checkpoints["tip"],
        memories["tip"],
        pet_profiles["tip"],
        pet_preferences["tip"],
        call_text,
        f"After {sleep['sleepyAfterAwakeSeconds']} s awake, a {sleep['sleepSeconds']} s nap: Care drains slower, Joy refills; tap to wake.",
        facts["sleepDim"]["tip"],
        offline_text,
        facts["roomProps"]["tip"],
        facts["roomToy"]["tip"],
        facts["petMovement"]["tip"],
        facts["messRoom"]["tip"],
        facts["lineHome"]["tip"],
        facts["floor"]["tip"],
        facts["grid"]["tip"],
        facts["daycare"]["tip"],
        facts["hobby"]["tip"],
    ]
    for phrase in expected_guide_phrases:
        check(guide_norm(phrase) in guide_text, f"Guide copy is missing or stale: {phrase[:80]}")
    for token in (
        'class="guide-list" id="gameTip"',
        '<details class="guide-card" open>',
        'class="guide-stages"',
        'class="guide-points"',
        'class="guide-section"',
        'class="guide-heading"',
        '<summary>How to play</summary>',
        '<summary>Feed</summary>',
        '<summary>Play</summary>',
        '<summary>Growth, traits and memories</summary>',
        '<summary>Calls, sleep and offline time</summary>',
        '<summary>The room</summary>',
        '+ care over time, + a little joy',
        '+ joy, costs a little care',
    ):
        check(token in guide_view, f"Guide view must contain: {token}")
    check(guide_view.count('<details class="guide-card"') == 6, "Guide must have 6 expandable cards")
    check(guide_view.count('<details class="guide-card" open>') == 1, "Guide must open only How to play by default")
    for token in (
        '$("gameTip").innerHTML',
        'class="guide-points"',
        'class="guide-stages"',
        'LIVE_AVG.tip',
        'CHECKPOINTS.tip',
        'MEMORIES.tip',
        'APP_SHELL.tip',
        'ROOM_PROPS.tip',
        'MOVE.tip',
        'MESS_ROOM.tip',
        'HOME.tip',
        'FLOOR.tip',
        'GRID.tip',
        'SLEEP_DIM.tip',
        'DAYCARE.tip',
        'HOBBY.tip',
        'GENTLE.tip',
        'PROFILES.tip',
    ):
        check(token in html, f"Guide renderer must contain: {token}")

    expected_hint = (
        "Pick an egg. Each baby, child and teen has 3 next forms, picked by the time-weighted "
        "average care grade: good, mixed or poor. One egg grows into 3 children, 9 teens and 27 "
        "adults. Care drains over time; at 0 the pet is sick. Every sprite has its own sound; tap "
        "the screen to hear it."
    )
    expected_note = (
        "Stage grade from time-weighted average care: good ≥ " + str(g["good"]) +
        " · mixed ≥ " + str(g["mixed"]) + " · poor < " + str(g["mixed"]) +
        ". Route shows baby → child → teen care grades. Perfect care (all three good) → Monarch."
    )
    check(element_text(html, "demoHint") == expected_hint, "demo hint copy is stale; match rules.json")
    check(element_text(html, "gradesNote") == expected_note, "demo grade note copy is stale; match rules.json")
    check(element_text(html, "feed") == "Feed +" + str(demo["feed"]["careGain"]),
          "demo Feed button label must match demo.feed.careGain")
    decay_attrs = input_attrs(html, "decay")
    check(decay_attrs.get("value") == str(demo["careDecayDefaultPerSecond"]),
          "demo decay slider default must match rules.json")
    check(decay_attrs.get("min") == str(slider["min"]) and decay_attrs.get("max") == str(slider["max"]) and
          decay_attrs.get("step") == str(slider["step"]), "demo decay slider range must match rules.json")
    care_attrs = input_attrs(html, "care")
    check(care_attrs.get("value") == str(gauges["care"]["demoStart"]), "demo Care slider default must match rules.json")
    options = set(re.findall(r'<option value="([^"]+)"', html.split("<!-- SPRITE_OPTIONS_START -->")[1].split("<!-- SPRITE_OPTIONS_END -->")[0]))
    check(options == set(sprite_ids), "demo sprite options must list every manifest sprite exactly")
    check(html.count("R13") >= 2, "both clocks should point at the shared tick priority rule R13")
    check("F.demo.feed.careGain" in html and "paintRuleText" in html and "minimumAverageCare" in html,
          "page must derive actions and copy from rules.js facts")
    # Issue #33 moved these decay, digest, cooldown and growth details into
    # simulation.js. Accept the plain module's names for the moved checks.
    sim_wiring = {
        "STOMACH.digestPerSecond": "facts.stomach.digestPerSecond",
        "SLEEP.careDecayMultiplier": "facts.sleep.careDecayMultiplier",
        "OFFLINE.careDecayMultiplier": "facts.offline.careDecayMultiplier",
        "F.mess.joyDecayExtraPerSecond": "facts.mess.joyDecayExtraPerSecond",
        'traitBonus("joyDecayDelta")': 'traitBonus(pet, facts, "joyDecayDelta")',
        "g.memorial = null": "pet.memorial = null",
        "if (g.playCooldown < 1e-6) g.playCooldown = 0;": "if (pet.playCooldown < 1e-6) pet.playCooldown = 0;",
        "memorial: g.memorial": "memorial: pet.memorial",
        "playCooldown: g.playCooldown": "playCooldown: pet.playCooldown",
        "SLEEP.joyRefillPerSecond": "facts.sleep.joyRefillPerSecond",
        "CALL.sulkJoyLoss": "facts.attentionCall.sulkJoyLoss",
        'traitBonus("sleepSecondsDelta")': 'traitBonus(pet, facts, "sleepSecondsDelta")',
        'traitBonus("callGiveUpDelta")': 'traitBonus(pet, facts, "callGiveUpDelta")',
        'traitEffect("gift")': 'traitEffectFor(pet, facts, "gift")',
        "GIFT.joyGain": "const nominalJoyGain = gift.joyGain || 0",
        "DREAMS.events": "dreams.events",
        "DREAMS.joyGain": "dreams.joyGain",
        "REACTIONS.refusePlay.careBelow": "facts.reactions.refusePlay.careBelow",
        'traitBonus("playRefuseDelta")': 'traitBonus(pet, facts, "playRefuseDelta")',
        "g.playCooldown > 0": "playCooldown > 0",
    }
    for token in ("F.mess.feedsPerMess", "F.mess.joyDecayExtraPerSecond", "const CALL = F.attentionCall",
                  "const MESS_CALL_AFTER = F.mess.callAfterAwakeSeconds", "const MESS_CALL = F.messCall",
                  "MESS_CALL.tip",
                  "CALL.answerJoyGain", "CALL.giveUpSeconds", "CALL.sulkJoyLoss", "CALL.cooldownSeconds",
                  'id="gameMess"', 'id="gameCall"', "function cleanMess", "function clearCallIfSatisfied",
                  "Tap the pet to answer.", "Clean the mess!",
                  "F.play.careDecayPerSecond", "const STOMACH = F.stomach", "STOMACH.capacity",
                  "STOMACH.mealSize", "STOMACH.digestPerSecond", "const SLEEP = F.sleep",
                  "SLEEP.sleepyAfterAwakeSeconds", "SLEEP.playAddsSleepySeconds", "SLEEP.sleepSeconds",
                  "SLEEP.careDecayMultiplier", "SLEEP.joyRefillPerSecond", "SLEEP.wakeJoyLoss",
                  'id="gameZzz"', "Too full...", "Grumble...", "Good morning!", "Zzz...", "ASLEEP",
                  "g.asleep", "g.fullness", "g.sleepTimer", "g.sleepiness",
                  "const OFFLINE = F.offline", "OFFLINE.maxSeconds", "OFFLINE.stepSeconds",
                  "OFFLINE.careDecayMultiplier", "function applyOffline", "function stepGame", "offline = true",
                  "savedAt: savedAt,", "s.savedAt", "Welcome back! ", "offline.pauseSickClock",
                  "const REACTIONS = F.reactions", "REACTIONS.happyBounce.careAtLeast",
                  "REACTIONS.refusePlay.careBelow", "REACTIONS.refusePlay.message",
                  "REACTIONS.happyBounce.message", "REACTIONS.sleepyFace.showSeconds",
                  "function happyBounce", "function showSleepyFace", 'id="gameFace"',
                  "g-happy", "g-face-in", "const DREAMS = F.dreams", "DREAMS.events",
                  "DREAMS.joyGain", "DREAMS.showSeconds", "DREAMS.dreamText", "DREAMS.joyMessage",
                  "DREAMS.hintLabel", "DREAMS.adultHint", "function dreamWake", "function showDream",
                  'id="gameDream"', "dreamWake(event.dream)", "showDream(hint)", "is the final form", "g-dream-in",
                  "const TRAIT_EFFECTS", "effectAmount", "SLEEP_MAX", "CALL_GIVE_UP_MAX",
                  "function traitEffect", "function traitBonus", "traitBonus(\"firstPlayJoyBonus\")",
                  "traitBonus(\"playJoyDelta\")", "traitBonus(\"playCareCostDelta\")",
                  "traitBonus(\"sleepSecondsDelta\")", "traitBonus(\"playRefuseDelta\")",
                  "traitBonus(\"callGiveUpDelta\")", "traitBonus(\"joyDecayDelta\")",
                  "traitEffect(\"gift\")", "traitEffect(\"careCushion\")", "GIFT.intervalSeconds",
                  "GIFT.joyGain", "GIFT.message", "g.stagePlayed", "g.shyBonus", "giftTimer: pet.giftTimer",
                  "info.effect.text", "Each trait also changes one small number.",
                  "const FAVORITES = F.favorites", "const favoriteFor = ()", "const isFavorite = (action)",
                  "isFavorite(\"feed\")", "isFavorite(\"play\")", "FAVORITES.joyBonus",
                  "favoriteFor().message", "happy || favorite",
                  "const STUFFY = F.stuffy", "STUFFY.fullnessAtLeast", "STUFFY.feedJoyGain",
                  "STUFFY.seconds", "STUFFY.statusNote", 'id="gameStuffy"', "g-stuffy", "g.stuffyTimer",
                  "const RHYTHM = F.rhythm", "RHYTHM.beats", "RHYTHM.leadInSeconds", "RHYTHM.beatSeconds",
                  "RHYTHM.hitWindowSeconds", "RHYTHM.goodJoyGain", "RHYTHM.missJoyGain", "RHYTHM.prompt",
                  "function startRhythm", "function rhythmStep", "function rhythmTap", "function rhythmResolve",
                  "function finishRhythm", "function cancelRhythm", "function hopPet", "function renderRhythm",
                  'id="gameRhythm"', "g-rhythm", "g-beat-hop", "game-pet.beat", "rhythmResolve(rhythm.open > 0)",
                  "rhythmResolve(false)", "finishRhythm()", "cancelRhythm()", "r.favorite", "if (favorite) {",
                  "rhythmDots.replaceChildren", "rhythm = { elapsed: 0", "nextHopAt", "nextHopAt += RHYTHM.beatSeconds",
                  "const CHECKPOINTS = F.checkpoints", "CHECKPOINTS.events", "CHECKPOINTS.messages.feed",
                  "CHECKPOINTS.messages.play", "CHECKPOINTS.messages.fullCare", "CHECKPOINTS.messages.clean",
                  "CHECKPOINTS.tip", "freshCheckpoints", "function markCheckpoint",
                  "markCheckpoint(\"feed\")", "markCheckpoint(\"play\")", "markCheckpoint(\"fullCare\")",
                  "markCheckpoint(\"clean\")", "flashGame(text, cheer)",
                  "el.classList.toggle(\"cheer\", !!cheer)", ".gmsg.cheer", "g-msg-cheer",
                  "g.checkpoints", "s.checkpoints", "const MEMORIES = F.memories", "MEMORIES.storageKey",
                  "MEMORIES.version", "MEMORIES.maxEntries", "MEMORIES.headStartJoy", "MEMORIES.memoryTitle",
                  "MEMORIES.tip", "function loadMemories", "function saveMemories", "function recordMemory",
                  "function takeMemory", "function defaultAge", "function formatLifespan", "function memoryFlash",
                  "function memoryCard", 'id="gameMemory"', "g.age", "g.memorial", "s.memorial", "s.age",
                  "memorial: g.memorial", "recordMemory()", "takeMemory()", "defaultAge(s.stage, timer)",
                  "g.memorial = null", "An egg!", "const PLAY_LIMIT = F.playLimit",
                  "PLAY_LIMIT.cooldownSeconds", "PLAY_LIMIT.message", "g.playCooldown = PLAY_LIMIT.cooldownSeconds",
                  "g.playCooldown > 0", "if (g.playCooldown < 1e-6) g.playCooldown = 0;",
                  "playCooldown: 0", "playCooldown: g.playCooldown", "s.playCooldown",
                  "const LIVE_AVG = F.liveAverage", "LIVE_AVG.showsIn.includes(st)",
                  "LIVE_AVG.label", "LIVE_AVG.separator", "LIVE_AVG.tip", "Math.floor(stageAvg)",
                  "stage-avg", ".stat-meta .stage-avg", 'id="gameStageAvg"', "LIVE_AVG.hiddenText",
                  "avgEl.textContent !== LIVE_AVG.hiddenText"):
        check(token in html or (token in sim_wiring and sim_wiring[token] in sim_src),
              f"lcd-demo.html or simulation.js is missing stomach, sleep, mess, call, offline, reaction, dream, trait, favorite or live average wiring: {token}")
    check('$("gamePlay").disabled = !F.stages[st].playAllowed || care <= 0 || g.asleep' not in html,
          "Play button must stay enabled under Care 30 so the refusal message can show (R31)")
    check('$("gamePlay").disabled = !d.playEnabled' in html,
          "Play button must be disabled from shared derived facts for egg, angel, asleep, daycare and resting (R31, R60, R69)")
    for field, load_expr in (("dirty", "s.dirty === true"), ("feedCount", "s.feedCount"),
                             ("messAwakeTime", "s.messAwakeTime"),
                             ("callReason", "s.callReason"), ("callTime", "s.callTime"),
                             ("callCooldown", "s.callCooldown"), ("fullness", "s.fullness"),
                             ("asleep", "s.asleep === true"), ("sleepTimer", "s.sleepTimer"),
                             ("sleepiness", "s.sleepiness"), ("stagePlayed", "s.stagePlayed === true"),
                             ("shyBonus", "s.shyBonus === true"), ("giftTimer", "s.giftTimer"),
                             ("stuffyTimer", "s.stuffyTimer"), ("playCooldown", "s.playCooldown"),
                             ("checkpoints", "s.checkpoints"),
                             ("age", "s.age"), ("memorial", "s.memorial")):
        check(f"{field}: g.{field}" in html or f"{field}: pet.{field}" in html, f"saveGame must store {field}")
        check(load_expr in html, f"loadGame must read {field} with a safe default")

    # ---- 8. service worker and docs ---------------------------------------
    core_match = re.search(r"const CORE = \[(.*?)\];", sw, re.S)
    check(bool(core_match) and '"./rules.js"' in core_match.group(1) and
          '"./simulation.js"' in core_match.group(1),
          "sw.js CORE must cache ./rules.js and ./simulation.js")
    check(re.search(r'const CACHE = "tamaphony-v\d+"', sw) is not None, "sw.js must name its cache version")
    check("VOICE_STAGES" in sfx and "const STAGES = {" not in sfx,
          "sfx.js voice blocks must use VOICE_STAGES, not the growth-stage word STAGES")

    care_decay = play["careDecayPerSecond"]
    care_decay_unit = "point" if care_decay == 1 else "points"
    digest_seconds = stomach["mealSize"] / stomach["digestPerSecond"]
    sleep_rate = round(play["careDecayPerSecond"] * sleep["careDecayMultiplier"], 3)
    sleep_pct = int(round(sleep["careDecayMultiplier"] * 100))
    readme_tokens = [
        "rules.json", "rules.js", "simulation.js", "save_files.js", "test_save_files.js", "test_simulation.js", "replay_interface.js", "test_replay.js", "test_trace.js", "test_r20_rule.js", "Sim.createTrace", "RULES.md", "audit_rules.py",
        "Play timers: egg " + time_long(stages["egg"]["playSeconds"]) +
        " · baby " + time_long(stages["baby"]["playSeconds"]) +
        " · child " + time_long(stages["child"]["playSeconds"]) +
        " · teen " + time_long(stages["teen"]["playSeconds"]) + ".",
        "A full egg-to-adult Play run takes " + time_long(sum(play_seconds)) +
        f" ({sum(play_seconds)} seconds).",
        "Sprite demo timers: egg " + time_long(stages["egg"]["demoSeconds"]) +
        " · baby " + time_long(stages["baby"]["demoSeconds"]) +
        " · child " + time_long(stages["child"]["demoSeconds"]) +
        " · teen " + time_long(stages["teen"]["demoSeconds"]) + ".",
        f"Care starts at {gauges['care']['playStart']} and Joy starts at {gauges['joy']['playStart']}.",
        f"Care drains {care_decay} {care_decay_unit} per second. Joy drains {play['joyDecayPerSecond']} points per second.",
        f"Feed: fills the hidden stomach by {stomach['mealSize']} and adds +{play['feed']['joyGain']} joy.",
        f"If the meal would push fullness over {stomach['capacity']}, Feed shows \"Too full...\" and the pet shows a sleepy face for {sleepy['showSeconds']} seconds; nothing else changes.",
        f"An accepted Feed at Care {happy['careAtLeast']} or more makes the pet do a happy bounce and flashes \"{happy['message']}\"",
        f"Play needs Care {refuse['careBelow']} or more: at Care 1 to {refuse['careBelow'] - 1} the pet refuses with \"{refuse['message']}\" and nothing changes (no Joy, no Care cost, no sleepiness).",
        "At Care 0 Play shows \"Too weak...\".",
        "It has no mess, calls, stomach, stuffy tummy, sleep, reactions to care, dreams, trait effects, rhythm toy, play cooldown, favorites, checkpoints or memories.",
        "Play has an 8 s cooldown from the start of each round: Play is refused with \"Catch your breath!\" and nothing changes until it ends (about 5 s after a full round).",
        "The cooldown counts down awake or asleep, carries across stages, resets on a new egg and at the angel, counts down offline, and is saved as `playCooldown`; older saves load it as 0.",
        "play cooldown, sleep state", "play cooldown, sleep,",
        "growth checkpoints", "memories after an angel",
        "Growth checkpoints: each pet gets four one-time small celebrations: first Feed, first Play, first clean, and the first time Care reaches 100.",
        "They flash a gold message in the flash area (\"First Feed! ★\", \"First Play! ★\", \"First Clean! ★\", \"Care is full! ★\") instead of that action's normal flash for that one time.",
        "They are pure feedback: they do not change Care, Joy, fullness, sounds or grades.",
        "They reset on a new egg, are saved as `checkpoints`, and older saves load with all four flags false.",
        "Offline catch-up does not fire them. Sprite demo has none.",
        "Memories after an angel: when a pet becomes an angel, the game adds a short memory of its name, traits and lifespan to a local list (`tamaphony-angels-v1`, newest 5 kept).",
        "Starting the next new egg shows \"In memory of...\" and gives that egg +5 starting Joy once (Joy 75 instead of 70, cap 100); an egg screen card shows the remembered pet's name, lifespan and traits until it hatches.",
        "an egg screen card shows the remembered pet's name, lifespan and traits until it hatches",
        "Three quick Feeds make a 12-second tummy ache: Feed gives +1 joy instead of +3 until it passes",
        "a favorite Feed gives +1 + 4 = 5",
        "stuffy face badge", "Tummy ache: Feed gives less Joy.", "stuffy timer",
        "lineage favorites", "Lineage favorites: each lineage has one favorite action.",
        "Dawn loves Feed (the sunrise snack); Moss loves Play (leaf chase); Star loves Play (star tag).",
        "A favorite gives +4 Joy on top of the normal gain, does the happy bounce and flashes its own message; other actions give the normal amount.",
        "traits with their effects", "Each trait also changes one small number",
        "Sunny Start (baby good): the first Play each stage gives +2 Joy.",
        "Shy Start (baby mixed): +2 Care when learned; the first Play takes the 2 Care back.",
        "Tough Start (baby poor): Play gives 2 less Joy.",
        "Bright Spark (child good): Play costs 1 less Care.",
        "Daydreamer (child mixed): each nap lasts 3 seconds longer.",
        "Stubborn Streak (child poor): Play is refused under Care 33 instead of 30.",
        "Kind Heart (teen good): every 30 seconds awake, the pet finds a small gift of +3 Joy.",
        "Quiet Step (teen mixed): attention calls wait 2 extra seconds before the pet sulks.",
        "Wild Streak (teen poor): Joy drains 0.2 points per second faster while awake.",
        "Trait effects do not change grades or sickness.", "trait timers",
        f"When a full nap ends, the pet wakes with one random small event: a dream bubble for {dreams['showSeconds']} seconds, "
        f"+{dreams['joyGain']} Joy, or a hint about its next stage",
        f"Digestion adds that {stomach['mealSize']} as Care at {stomach['digestPerSecond']} per second "
        f"(about {digest_seconds:g} seconds), even during sleep.",
        f"Play starts a {rhythm['beats']}-hop rhythm round: tap the pet or Play within {rhythm['hitWindowSeconds']} seconds of a hop for a good hit (+{rhythm['goodJoyGain']} Joy); a tap between hops or no tap is a miss (+{rhythm['missJoyGain']} Joy).",
        f"Three good hits give {rhythm['beats'] * rhythm['goodJoyGain']} Joy, two good hits and one miss give {play['play']['joyGain']}, and three misses give {rhythm['beats'] * rhythm['missJoyGain']}.",
        f"A round costs {play['play']['careCost']} Care and adds {sleep['playAddsSleepySeconds']} seconds of sleepiness when it starts.",
        "A favorite Play adds +4 once per round: 30 + 4 = 34 with three good hits, or 24 + 4 = 28 with one miss.",
        "A round ends early, with no more beats, if the pet sleeps, gets sick, grows, becomes an angel, starts a new egg, loads a save or leaves Play (Pet, Guide or Sprite demo); rounds are not saved.",
        f"Sleep: while awake and healthy, sleepiness grows 1 second per second; each Play adds {sleep['playAddsSleepySeconds']} seconds.",
        f"At {sleep['sleepyAfterAwakeSeconds']} seconds of sleepiness, if Care is at least {care_warn}, "
        f"the pet sleeps for {sleep['sleepSeconds']} seconds.",
        f"While asleep, Care drains at {sleep_rate:g} points per second ({sleep_pct}% of normal), "
        f"Joy stops draining and refills at {sleep['joyRefillPerSecond']} points per second, "
        f"Feed and Play are off, and attention calls stop.",
        f"Tap a sleeping pet to wake it early: {sleep['wakeJoyLoss']} Joy is lost and it grumbles.",
        f"time-weighted average care over the baby, child or teen stage: good ≥ {g['good']}, "
        f"mixed ≥ {g['mixed']}, poor < {g['mixed']}.",
        f"After {sick_s} consecutive seconds at care 0 → angel (game over).",
        f"up to {offline['maxSeconds'] // 3600} hours", "time-weighted",
        "Offline Care decays 10 times slower than online: 0.1 per second awake and 0.03 per second asleep (Joy still drains at the normal rate).",
        "The sick clock runs offline, so a pet left closed for long becomes an angel while the page is closed: a pet awake at Care 100 lasts about 16 min 48 s, and at Care 78 about 13 min 8 s.",
        "An offline angel adds its memory to the local list with no flash or sound, and the next new egg can use it for the +5 Joy head start.",
        "A save with no savedAt timestamp gets no offline progress.",
        "savedAt time",
        f"Mess: every {mess['feedsPerMess']} Feeds (while the pet is clean) it makes a mess.",
        f"An awake dirty pet loses Joy {mess['joyDecayExtraPerSecond']} point per second faster.",
        f"Attention call: an awake healthy baby, child, teen or adult calls when Care is under {care_warn}, "
        f"or else when Joy is under {joy_warn}.",
        "The save also stores mess (including `messAwakeTime`), attention call, stomach, stuffy timer, play cooldown, sleep state, trait timers, age, the memory card and the savedAt time; older saves load with clean defaults and no offline progress.",
        "While it is asleep, a tap wakes it early.",
        f"Tap the pet within {call['giveUpSeconds']} seconds to answer: +{call['answerJoyGain']} Joy, "
        f"then a {call['cooldownSeconds']}-second cooldown.",
        f"If ignored for {call['giveUpSeconds']} seconds, the pet sulks: -{call['sulkJoyLoss']} Joy, "
        f"then the same cooldown.",
        "`R01` to `R71`", "BACKLOG.md",
        "gradeLine, liveAverage, adultStatus, offlineGrowth, roomProps, roomToy, gentlePlay, petMovement, messRoom, messCall, lineHome, floor, grid, sleepDim, appShell, petIdentity, petProfiles, petHistory, petPreferences, petEmotions, petInitiative, derivedFacts, saveFiles, discoveryAlbum, daycare, hobby, rulePilot, grades",
        "The `saveFiles` fact block records the save file format, preview, recovery copies and Android/browser handoff (Issue #44).",
        "The `discoveryAlbum` fact block records the optional discovery album (Issue #45).",
        "The `daycare` fact block records voluntary daycare (Issue #46).",
        "The `hobby` fact block records the adult painting hobby (Issue #48).",
        "The `gradeLine` fact block records the Feed-only grade line change (Issue #15), the re-graded playtest runs and the 230-second simulation rerun.",
        "The `liveAverage` fact block records the live stage average display (Issue #16).",
        "The `adultStatus` fact block records the adult warning status order (Issue #17).",
        "The `offlineGrowth` fact block records the paused offline growth timers (Issue #18).",
        "The `roomProps` fact block records the room props that grow with the pet (Issue #19).",
        "The `roomToy` fact block records the interactive potted-plant room toy (Issue #49).",
        "The `gentlePlay` fact block records the gentle Ball play (Issue #50).",
        "The `petProfiles` fact block records local pet profiles (Issue #51).",
        "The `petHistory` fact block records the bounded per-pet history of meaningful experiences (Issue #53).",
        "The `petPreferences` fact block records the learned pet preferences (Issue #54).",
        "The `petEmotions` fact block records the derived expressive emotions (Issue #55).",
        "The `petMovement` fact block records the pet movement (Issue #20).",
        "The `messRoom` fact block records the mess pile on the floor of the display (Issue #21).",
        "The `messCall` fact block records the persistent mess call after 100 dirty awake seconds (Issue #30).",
        "The `lineHome` fact block records the simple room for each pet line (Issue #22).",
        "The `floor` fact block records the pixel floor strip and its room items (Issue #23).",
        "The `grid` fact block records the pet-pixel Play screen grid and the floor and props aligned to it (Issue #24).",
        "The `sleepDim` fact block records the dimmed sleeping screen (Issue #25).",
        "The `appShell` fact block records the normal Android app shell (Issue #26).",
        "The egg and stage timers pause while the page is closed: the pet does not hatch or change stage",
        "a 2-minute break from a 14-second baby save stays a baby with 0:16 left",
        "an egg left closed stays an egg and cannot become an angel offline",
        "a 2-minute break from a Care 74 baby shows \"Avg 68 · good\"; a 5-minute break shows \"Avg 60 · mixed\"",
        "a full-Care adult left closed with naps becomes an angel after about 18 min 12 s",
        "Live status and warnings: the live pill and status line follow egg → angel → sick → asleep → HUNGRY (Care under 30) → BORED (Joy under 30) → adult (GROWN UP) → happy.",
        "Live stage average: while the pet is in a growing stage (baby, child or teen), the Care card's hint line (`#gameStageAvg`) shows the live stage average and grade, like \"Avg 63 · mixed\" (green good, amber mixed, red poor): the current time-weighted stage Care average rounded down and the grade it would get (good ≥ 65, mixed ≥ 45, poor < 45).",
        "growth path check", "playtest",
        "The `playtest` fact block records the hand-style playtest runs and their findings.",
        "Growth path check: every egg line has 3 children, 9 teens and 27 adults, so there are 81 adult routes (plus the secret Monarch).",
        "The audit checks all routes for the right sprite file, trait names, lessons and seeded voice, and that no sprite or voice is missing.",
        "The four main paths (all good, all mixed, all poor, and the mixed route good / mixed / poor) are also checked on the real Play page.",
    ]
    for token in readme_tokens:
        check(token in readme, f"README is missing or contradicts a rule fact: {token!r}")
    check("### Tuned in this pass (shorter Play timers)" in rules_md,
          "RULES.md must record the shorter Play timers pass")
    check("190 seconds" in rules_md, "RULES.md must state the 190-second full Play run")
    check("### Tuned in this pass (mixed grade threshold)" in rules_md,
          "RULES.md must record the mixed grade threshold pass")
    check("raised from 35 to 40" in rules_md,
          "RULES.md must state that the mixed grade line was raised from 35 to 40")
    check("### Added in this pass (reactions to care)" in rules_md,
          "RULES.md must record the reactions to care pass")
    for rid in ("R30-HAPPY-BOUNCE", "R31-REFUSE-PLAY", "R32-SLEEPY-FACE"):
        check(rid in rules_md, f"RULES.md must describe {rid}")
    check("tamaphony-v13" in rules_md, "RULES.md must state the reactions to care cache version tamaphony-v13")
    check("Too hungry..." in rules_md and "Yum! So happy!" in rules_md and "sleepy face" in rules_md,
          "RULES.md must state the reaction messages and the sleepy face")
    check("### Added in this pass (dreams after sleep)" in rules_md,
          "RULES.md must record the dreams after sleep pass")
    check("R33-DREAM-WAKE" in rules_md, "RULES.md must describe R33-DREAM-WAKE")
    check("tamaphony-v14" in rules_md, "RULES.md must state the dreams after sleep cache version tamaphony-v14")
    check("Dream hint:" in rules_md and "Sweet dream! +5 Joy" in rules_md,
          "RULES.md must state the dream messages")
    check("### Added in this pass (trait effects)" in rules_md,
          "RULES.md must record the trait effects pass")
    check("tamaphony-v15" in rules_md, "RULES.md must state the trait effects cache version tamaphony-v15")
    for token in ("R34-TRAIT-EFFECTS", "traitBonus", "shyBonus", "stagePlayed", "giftTimer",
                  "Each trait also changes one small number.", "Sunny Start", "Shy Start", "Tough Start",
                  "Bright Spark", "Daydreamer", "Stubborn Streak", "Kind Heart", "Quiet Step", "Wild Streak"):
        check(token in rules_md, f"RULES.md must describe the trait effect details: {token}")
    check("### Added in this pass (favorites by lineage)" in rules_md,
          "RULES.md must record the favorites by lineage pass")
    check("tamaphony-v16" in rules_md, "RULES.md must state the favorites cache version tamaphony-v16")
    for token in ("R35-FAVORITE-LINEAGE", "favorites.joyBonus", "Dawn loves the sunrise snack",
                  "Moss loves leaf chase", "Star loves star tag"):
        check(token in rules_md, f"RULES.md must describe the favorites details: {token}")
    check("### Added in this pass (stuffy tummy)" in rules_md,
          "RULES.md must record the stuffy tummy pass")
    check("tamaphony-v17" in rules_md, "RULES.md must state the stuffy tummy cache version tamaphony-v17")
    for token in ("R36-STUFFY-TUMMY", "stuffy.fullnessAtLeast", "stuffy.feedJoyGain", "stuffy.seconds",
                  "Tummy ache: Feed gives less Joy.", "stuffyTimer", "stuffy face"):
        check(token in rules_md, f"RULES.md must describe the stuffy tummy details: {token}")
    check("### Added in this pass (rhythm toy)" in rules_md,
          "RULES.md must record the rhythm toy pass")
    check("tamaphony-v18" in rules_md, "RULES.md must state the rhythm toy cache version tamaphony-v18")
    for token in ("R37-RHYTHM-PLAY", "rhythm.beats", "rhythm.goodJoyGain", "rhythm.missJoyGain",
                  "Tap when the pet hops!", "gameRhythm", "g-beat-hop", "3-hop rhythm round"):
        check(token in rules_md, f"RULES.md must describe the rhythm toy details: {token}")
    check("growth checkpoints" in rules_md, "RULES.md must list growth checkpoints in the facts")
    check("### Added in this pass (growth checkpoints)" in rules_md,
          "RULES.md must record the growth checkpoints pass")
    check("tamaphony-v19" in rules_md, "RULES.md must state the growth checkpoints cache version tamaphony-v19")
    for token in ("R38-GROWTH-CHECKPOINT", "checkpoints.messages", "First Feed! ★", "First Play! ★",
                  "Care is full! ★", "First Clean! ★", "g-msg-cheer", "checkpoints", "new egg"):
        check(token in rules_md, f"RULES.md must describe the growth checkpoint details: {token}")
    check("memories after an angel" in rules_md, "RULES.md must list memories after an angel in the facts")
    check("### Added in this pass (memories after an angel)" in rules_md,
          "RULES.md must record the memories after an angel pass")
    check("tamaphony-v20" in rules_md, "RULES.md must state the memories cache version tamaphony-v20")
    for token in ("R39-MEMORY-ANGEL", "tamaphony-angels-v1", "memories.headStartJoy", "memories.maxEntries",
                  "In memory of", "gameMemory", "lifespan", "traits", "Sprite demo"):
        check(token in rules_md, f"RULES.md must describe the memories details: {token}")
    check("`R01` to `R71`" in rules_md, "RULES.md must number the rules R01 to R70")
    check("growth path check" in rules_md, "RULES.md must list growth path check in the facts")
    check("### Added in this pass (growth path check)" in rules_md,
          "RULES.md must record the growth path check pass")
    check("tamaphony-v21" in rules_md, "RULES.md must state the growth path check cache version tamaphony-v21")
    for token in ("R40-PATH-CHECK", "81 adult routes", "27 grade routes", "adult-monarch",
                  "audit_rules.py", "all good", "all mixed", "all poor", "mixed route",
                  "voice", "126"):
        check(token in rules_md, f"RULES.md must describe the growth path check details: {token}")
    check("### Tuned in this pass (offline angel rule)" in rules_md,
          "RULES.md must record the offline angel rule pass")
    check("tamaphony-v22" in rules_md, "RULES.md must state the offline angel rule cache version tamaphony-v22")
    for token in ("R29-OFFLINE-PROGRESS", "offline.careDecayMultiplier", "0.1", "0.03", "pauseSickClock",
                  "offline angel", "13 min 8 s", "16 min 48 s", "Issue #10", "0.1 per second"):
        check(token in rules_md, f"RULES.md must describe the offline angel rule details: {token}")
    check("### Tuned in this pass (sick clock carries over)" in rules_md,
          "RULES.md must record the sick clock carries over pass")
    check("tamaphony-v23" in rules_md, "RULES.md must state the sick clock cache version tamaphony-v23")
    for token in ("R13-GROWTH-BEFORE-ANGEL", "sick clock carries over a new stage", "Issue #11",
                  "does not reset it", "Shy Start care cushion", "same tick", "tamaphony-v23"):
        check(token in rules_md, f"RULES.md must describe the sick clock over stage changes: {token}")
    check("The sick clock carries over a new stage: growth does not reset it." in readme,
          "README must state that the sick clock carries over a new stage")
    check("A new stage resets the sick clock" not in readme and "A new stage resets the sick clock" not in rules_md,
          "README and RULES.md must not say that a new stage resets the sick clock")
    check("new stage resets the sick clock" not in html,
          "page copy must not say that a new stage resets the sick clock")
    check("function evolveGame(event)" in html and "tick.events.forEach(evolveGame)" in html,
          "growth state changes come from simulation.js and the page applies their UI effects")
    check("const tick = Sim.step({ pet: g, care, joy }, F, dt, { offline: offline, trace: trace, random: Math.random });" in html,
          "the Play clock must use simulation.js for the growth slice")
    check(sim_src.count("pet.zeroTime = 0") == 2,
          "simulation.js must reset the sick clock only at egg hatch and on Care > 0 recovery, not at a stage change (R13)")
    check("life.careTime = 0;\n    // R13: the sick clock keeps counting across a stage change; only the egg has no sick clock.\n    if (prevStage === \"egg\") life.zeroTime = 0;" in html,
          "demo evolve must keep the sick clock across a stage change and reset it only for the egg (R13)")
    check("R13: the sick clock keeps counting across a stage change" in html,
          "page and demo clocks must note the R13 sick clock carry-over")
    check("playtest" in rules_md, "RULES.md must list playtest in the facts")
    check("### Playtest pass (Issue #12)" in rules_md, "RULES.md must record the playtest pass")
    check("tamaphony-v24" in rules_md, "RULES.md must state the playtest cache version tamaphony-v24")
    for token in ("R41-PLAYTEST-PASS", "Issue #12", "read-only", "not a real person", "63.4", "62.2",
                  "74 / 75 / 73.3", "34.6", "39.6", "42.3", "47.7", "2-minute", "5-minute",
                  "10-minute", "15-minute", "Moody Aurora", "#15", "#16", "#17", "#18",
                  "rhythm toy", "12 Joy per round"):
        check(token in rules_md, f"RULES.md must describe the playtest details: {token}")

    check("### Tuned in this pass (Play cooldown)" in rules_md,
          "RULES.md must record the Play cooldown pass")
    check("tamaphony-v25" in rules_md, "RULES.md must state the Play cooldown cache version tamaphony-v25")
    for token in ("R42-PLAY-COOLDOWN", "playLimit", "playLimit.cooldownSeconds", "playLimit.message",
                  "Catch your breath!", "playLimit.roundSeconds", "playCooldown", "Issue #13",
                  "8 s cooldown", "2.9 s", "about 5 s", "75.7 / 76.8 / 74.5", "49.1 / 50.6",
                  "37.1 / 39.2", "at 0, 8, 16 and 24 s", "play cooldown"):
        check(token in rules_md, f"RULES.md must describe the Play cooldown details: {token}")
    check("the play cooldown" in rules_md.lower(), "RULES.md must describe the Play cooldown facts")
    check("Play limit" in backlog and "[#13](https://github.com/treytomes/tamaphony/issues/13)" in backlog,
          "BACKLOG.md must record the Play limit task with Issue #13")
    check("- [ ] **Play limit**" not in backlog, "BACKLOG.md must not keep Play limit in the open ideas")

    # ---- Android app (R43, Issue #14) --------------------------------------
    for key in ("issue", "name", "package", "versionName", "versionCode", "shell", "shellClass",
                "bundled", "origin", "entry", "assetRoot", "excludedFromAssets", "minSdk", "targetSdk",
                "compileSdk", "permissions", "internetPermission", "allowBackup", "domStorage",
                "mediaPlaybackRequiresUserGesture", "signing", "publish", "note"):
        check(key in android_app, f"androidApp fact is missing {key}")
    check(android_app.get("issue") == 14, "androidApp must record Issue #14")
    check(android_app.get("name") == "Tamaphony" and android_app.get("package") == "com.treytomes.tamaphony",
          "androidApp must name Tamaphony with package com.treytomes.tamaphony")
    check(android_app.get("versionName") == "2.1.0" and android_app.get("versionCode") == 7,
          "androidApp version must be 2.1.0 (versionCode 7)")
    check(android_app.get("shell") == "WebView" and android_app.get("shellClass") == "MainActivity",
          "androidApp shell must be the WebView MainActivity")
    check(android_app.get("minSdk") == 24 and android_app.get("targetSdk") == 35 and android_app.get("compileSdk") == 35,
          "androidApp SDK levels must be minSdk 24, targetSdk 35, compileSdk 35")
    check(android_app.get("bundled") is True, "androidApp must bundle the game files")
    check(android_app.get("origin") == "https://appassets.androidplatform.net" and android_app.get("entry") == "/lcd-demo.html",
          "androidApp must use the local https origin https://appassets.androidplatform.net and entry /lcd-demo.html")
    check(android_app.get("assetRoot") == "assets/www", "androidApp assetRoot must be assets/www")
    check(android_app.get("excludedFromAssets") == ["sw.js", "android.html"],
          "androidApp must leave sw.js and android.html out of the APK assets")
    check(android_app.get("permissions") == [] and android_app.get("internetPermission") is False,
          "androidApp must ask for no permissions and have no INTERNET permission")
    check(android_app.get("allowBackup") is False, "androidApp allowBackup must be false")
    check(android_app.get("domStorage") is True and android_app.get("mediaPlaybackRequiresUserGesture") is True,
          "androidApp must turn on DOM storage and require a user gesture for sound")
    signing = android_app.get("signing", {})
    publish = android_app.get("publish", {})
    old_signer = "c8ff93666f558bdbb89fb9fe77ee26e8c0e9975a2226ff6446a482ae12ffc4e7"
    check(signing.get("status") in ("pending owner key creation", "configured"),
          "androidApp signing status must be pending owner key creation or configured")
    check("outside the repository" in signing.get("storage", ""),
          "androidApp signing storage must be outside the repository")
    check(signing.get("environment") == "release", "androidApp signing must use the protected release environment")
    check(signing.get("secrets") == ["ANDROID_KEYSTORE_BASE64", "ANDROID_KEYSTORE_PASSWORD", "ANDROID_KEY_PASSWORD"],
          "androidApp signing secrets must list the three release environment secrets")
    check(signing.get("signerVariable") == "ANDROID_RELEASE_SIGNER_SHA256",
          "androidApp signing must use ANDROID_RELEASE_SIGNER_SHA256")
    check(signing.get("alias") == "tamaphony-release-v2" and signing.get("scheme") == "APK Signature Scheme v2",
          "androidApp signing must use alias tamaphony-release-v2 and APK Signature Scheme v2")
    check(signing.get("signerSha256", "") != old_signer, "androidApp must not record the retired signer")
    signing_text = json.dumps(signing)
    check("files/android/keystore" not in signing_text and "keystore.properties" not in signing_text,
          "androidApp signing must not point at a repository keystore or properties file")
    check("compromised" in signing.get("oldKeyStatus", "").lower(),
          "androidApp signing must record the old key as compromised")
    check(publish.get("decision") == "direct APK download now; Google Play later",
          "androidApp publish decision must be direct APK download now; Google Play later")
    check(publish.get("directApk") is True and publish.get("googlePlay") is False,
          "androidApp must publish the direct APK now and Google Play later")
    check(publish.get("releaseTag") == "v2.1.0" and publish.get("releaseAsset") == "tamaphony-2.1.0.apk"
          and publish.get("downloadUrl") == "https://github.com/treytomes/tamaphony/releases/download/v2.1.0/tamaphony-2.1.0.apk",
          "androidApp must give the v2.1.0 release asset and download URL")
    check(publish.get("downloadPage") == "android.html" and publish.get("gameLink") == "android.html",
          "androidApp download page and game link must be android.html")
    check(publish.get("status") in ("awaiting new signing key", "published"),
          "androidApp publish status must be awaiting new signing key or published")
    check(publish.get("oldApksRemoved") is True, "androidApp publish must record that old APKs were removed")
    store = publish.get("storeNeeds", {})
    for key in ("appName", "icon", "screenshots", "privacyNote", "signingKey", "blockers"):
        check(key in store and store[key], f"androidApp storeNeeds is missing {key}")
    for shot in store.get("screenshots", []):
        check(os.path.isfile(os.path.join(HERE, os.path.basename(shot))),
              f"androidApp store screenshot is missing: {shot}")
    key_files = []
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in (".git", "node_modules", "build", ".gradle")]
        for fname in files:
            if fname.endswith((".keystore", ".jks", ".p12")) or fname in ("keystore.properties", "signing.properties"):
                key_files.append(os.path.relpath(os.path.join(base, fname), ROOT))
    check(not key_files, "signing key files must not be in the repository: " + ", ".join(key_files))
    check(not os.path.exists(os.path.join(android_dir, "keystore")),
          "the old Android keystore directory must be removed")
    check(not os.path.exists(os.path.join(android_dir, "keystore.properties")),
          "the old keystore.properties file must be removed")
    android_gitignore = read(os.path.join(android_dir, ".gitignore"))
    for token in ("*.keystore", "*.jks", "*.p12", "keystore.properties", "signing.properties"):
        check(token in android_gitignore, f"files/android/.gitignore must ignore {token}")

    r43 = next((r for r in rules["rules"] if r["id"] == "R43-ANDROID-APP"), {})
    r43_text = json.dumps(r43, ensure_ascii=False)
    check(r43.get("scope") == "both", "R43-ANDROID-APP must have scope both")
    for token in ("androidApp", "com.treytomes.tamaphony", "versionName 2.1.0", "versionCode 7", "minSdk 24", "targetSdk 35",
                  "WebView", "MainActivity", "assets/www", "https://appassets.androidplatform.net",
                  "files/tamaphony", "sw.js and android.html are not bundled", "no permissions",
                  "no INTERNET permission", "offline play", "Web Audio starts after the first tap",
                  "DOM storage", "localStorage", "immersive", "pagehide", "allowBackup is false",
                  "in-android-app", "APK Signature Scheme v2", "publish_apk.py", "BUILD-INFO.json",
                  "direct APK download now", "Google Play later", "Play App Signing", "Play Console account",
                  "tamaphony-v48", "store items", "aapt2", "apksigner", "126 sprites", "5 icons", "R01-R42",
                  "version 2.0.0", "tamaphony-2.0.0.apk", "v2.0.0", "version 2.1.0", "tamaphony-2.1.0.apk", "v2.1.0", "137 assets", "simulation.js", "clean-key release",
                  "no migration", "uninstalled", "outside the repository", "protected release environment",
                  "ANDROID_KEYSTORE_BASE64", "ANDROID_RELEASE_SIGNER_SHA256", "tamaphony-release-v2",
                  "compromised"):
        check(token in r43_text, f"R43-ANDROID-APP must state: {token}")

    build_info_path = os.path.join(android_dir, "dist", "BUILD-INFO.json")
    apk_path = os.path.join(android_dir, "dist", publish.get("releaseAsset", "tamaphony-2.1.0.apk"))
    dist_dir = os.path.join(android_dir, "dist")
    has_build_info = os.path.isfile(build_info_path)
    has_apk = os.path.isfile(apk_path)
    expected_env = os.environ.get("TAMAPHONY_EXPECTED_SIGNER_SHA256", "").strip().lower().replace(":", "")
    configured_signer = str(signing.get("signerSha256", "")).strip().lower().replace(":", "")
    expected_signer = expected_env or configured_signer
    old_apks = []
    if os.path.isdir(dist_dir):
        old_apks = sorted(f for f in os.listdir(dist_dir)
                          if f.endswith(".apk") and f != publish.get("releaseAsset"))
    check(not old_apks, "old APKs must not remain in files/android/dist: " + ", ".join(old_apks))
    check(not os.path.exists(os.path.join(dist_dir, "tamaphony-1.4.0.apk")),
          "the retired tamaphony-1.4.0.apk must not be in files/android/dist")
    stray_apks = []
    apk_rel = os.path.relpath(apk_path, ROOT)
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in (".git", "node_modules", "build", ".gradle")]
        for fname in files:
            if fname.endswith(".apk"):
                rel = os.path.relpath(os.path.join(base, fname), ROOT)
                if rel != apk_rel:
                    stray_apks.append(rel)
    check(not stray_apks, "old or stray APKs must not be in the repository: " + ", ".join(sorted(stray_apks)))
    site_public = os.path.join(ROOT, "site", "public")
    for drift_error in build_web.site_drift_errors(ROOT, site_public):
        check(False, drift_error)
    check(not os.path.exists(os.path.join(site_public, "BUILD-INFO.json")),
          "site/public must not keep an old release BUILD-INFO.json")
    site_android_path = os.path.join(site_public, "android.html")
    if os.path.isfile(site_android_path):
        site_android = read(site_android_path)
        for old_token in ("tamaphony-1.4.0.apk", "tamaphony-1.3.0.apk", old_signer):
            check(old_token not in site_android, f"site/public/android.html must not show the old download: {old_token}")
    site_sw_path = os.path.join(site_public, "sw.js")
    if os.path.isfile(site_sw_path):
        check("tamaphony-v63" in read(site_sw_path), "site/public/sw.js must use tamaphony-v63")
    site_version_path = os.path.join(site_public, "version.json")
    if os.path.isfile(site_version_path):
        check(json.loads(read(site_version_path)).get("version") == "2.1.0",
              "site/public/version.json must show version 2.1.0")
    if expected_signer:
        check(expected_signer != old_signer, "the retired signer cannot be the expected release signer")
    if has_build_info or has_apk:
        check(has_build_info and has_apk, "both files/android/dist/BUILD-INFO.json and the release APK are needed")
        if has_build_info and has_apk:
            import hashlib
            import zipfile
            build_info = json.loads(read(build_info_path))
            with open(apk_path, "rb") as f:
                apk_bytes = f.read()
            check(build_info.get("file") == publish.get("releaseAsset"),
                  "BUILD-INFO.json file must match androidApp.publish.releaseAsset")
            check(build_info.get("package") == android_app["package"], "BUILD-INFO.json package must match androidApp")
            check(build_info.get("versionName") == android_app["versionName"]
                  and build_info.get("versionCode") == android_app["versionCode"],
                  "BUILD-INFO.json version must match androidApp")
            check(build_info.get("minSdk") == android_app["minSdk"] and build_info.get("targetSdk") == android_app["targetSdk"]
                  and build_info.get("compileSdk") == android_app["compileSdk"],
                  "BUILD-INFO.json SDK levels must match androidApp")
            check(build_info.get("bytes") == len(apk_bytes), "BUILD-INFO.json bytes must match the APK size")
            check(build_info.get("sha256") == hashlib.sha256(apk_bytes).hexdigest(),
                  "BUILD-INFO.json sha256 must match the APK")
            build_signer = str(build_info.get("signerSha256", "")).strip().lower().replace(":", "")
            check(build_signer != old_signer, "BUILD-INFO.json must not record the retired signer")
            check(bool(expected_signer) and build_signer == expected_signer,
                  "BUILD-INFO.json signer must match the expected new signing fingerprint")
            check(build_info.get("permissions") == [] and build_info.get("signingScheme") == "v2",
                  "BUILD-INFO.json must record no permissions and the v2 signature scheme")
            check(build_info.get("sprites") == 126 and build_info.get("icons") == 5,
                  "BUILD-INFO.json must record 126 sprites and 5 icons")
            with zipfile.ZipFile(apk_path) as z:
                names = z.namelist()
                check("AndroidManifest.xml" in names and "classes.dex" in names,
                      "the APK must hold AndroidManifest.xml and classes.dex")
                assets = sorted(n[len("assets/www/"):] for n in names if n.startswith("assets/www/"))
                check(len(assets) == 138, f"the APK must bundle 138 assets, found {len(assets)}")
                check(len([a for a in assets if a.startswith("sprites/") and a.endswith(".svg")]) == 126,
                      "the APK must bundle 126 sprites")
                check(len([a for a in assets if a.startswith("icons/") and a.endswith(".png")]) == 5,
                      "the APK must bundle 5 icons")
                for excluded in ("sw.js", "android.html"):
                    check(not any(a == excluded or a.endswith("/" + excluded) for a in assets),
                          f"the APK must not bundle {excluded}")
                check(not any(a.endswith(".apk") for a in assets), "the APK must not bundle an APK")
                compared = 0
                for asset in assets:
                    repo_file = os.path.join(HERE, asset)
                    if os.path.isfile(repo_file):
                        with open(repo_file, "rb") as f:
                            repo_hash = hashlib.sha256(f.read()).hexdigest()
                        apk_hash = hashlib.sha256(z.read("assets/www/" + asset)).hexdigest()
                        check(repo_hash == apk_hash,
                              f"the bundled APK asset differs from files/tamaphony: {asset}; rebuild the APK")
                        compared += 1
                check(compared == 138, f"the audit must compare all 138 bundled assets, compared {compared}")
                check(z.read("assets/www/lcd-demo.html").decode("utf-8") == html,
                      "the APK page must match files/tamaphony/lcd-demo.html; rebuild the APK after page edits")
            check(build_info.get("sha256") in android_html,
                  "android.html must show the APK SHA-256 from BUILD-INFO.json")
            check(f"{len(apk_bytes)} bytes" in android_html, "android.html must show the APK size in bytes")
            check(f"{len(apk_bytes) / 1048576:.2f}" in android_html, "android.html must show the APK size in MB")
            check(publish.get("downloadUrl", "") in android_html, "android.html must link to the v2.1.0 APK")
            for element_id in ("apkDownload", "apkFile"):
                tag = re.search(r'<[^>]*\bid="' + element_id + r'"[^>]*>', android_html)
                check(bool(tag) and " hidden" not in tag.group(0), f"android.html must show {element_id} after publishing")
            pending_tag = re.search(r'<[^>]*\bid="apkPending"[^>]*>', android_html)
            check(bool(pending_tag) and " hidden" in pending_tag.group(0),
                  "android.html must hide apkPending after publishing")
        for token in ("Tamaphony for Android", "Download Tamaphony 2.1.0 (APK)", publish.get("downloadUrl", ""),
                      publish.get("releaseUrl", ""), "Install steps", "Privacy note", "Google Play",
                      "Not on Google Play yet", "Play App Signing", "files/android/README.md", "Android 7.0 (API 24)",
                      "no internet permission", "no permissions", "signed release APK", "tamaphony-release-v2"):
            check(token in android_html, f"android.html must state: {token}")
    else:
        check(not has_build_info and not has_apk, "the pending page must not have stale dist files")
        check(not expected_signer, "an expected signer needs the signed release APK and BUILD-INFO.json")
        check(signing.get("signerSha256") == "", "signerSha256 must stay blank until the new signed APK exists")
        check(publish.get("status") == "awaiting new signing key",
              "publish status must be awaiting new signing key while no APK exists")
        check(not (os.path.isdir(dist_dir) and any(f.endswith(".apk") for f in os.listdir(dist_dir))),
              "files/android/dist must not hold any APK while the new key is pending")
        for token in ("Tamaphony for Android", "Version 2.1.0", "signing pending", "Signing is being prepared",
                      "Download Tamaphony 2.1.0 (APK)", publish.get("downloadUrl", ""), publish.get("releaseUrl", ""),
                      "Uninstall the old Tamaphony app first", "tamaphony-release-v2", "Install steps", "Privacy note",
                      "Google Play", "Not on Google Play yet", "Play App Signing", "files/android/README.md",
                      "Android 7.0 (API 24)", "no internet permission", "no permissions"):
            check(token in android_html, f"pending android.html must state: {token}")
        for element_id in ("apkDownload", "apkFile"):
            tag = re.search(r'<[^>]*\bid="' + element_id + r'"[^>]*>', android_html)
            check(bool(tag) and " hidden" in tag.group(0), f"pending android.html must hide {element_id}")
        pending_tag = re.search(r'<[^>]*\bid="apkPending"[^>]*>', android_html)
        check(bool(pending_tag) and " hidden" not in pending_tag.group(0),
              "pending android.html must show apkPending")
        for old_token in ("tamaphony-1.4.0.apk", "v1.4.0 GitHub release", old_signer,
                          "9587d1da5ba600056b5705a23412e499d07423438996c8025f659b1b18017610"):
            check(old_token not in android_html, f"pending android.html must not show the old download: {old_token}")
    check("__APK_" not in android_html, "android.html must not keep size or hash placeholders")

    java_path = os.path.join(android_dir, "app", "src", "main", "java", "com", "treytomes", "tamaphony",
                             "MainActivity.java")
    manifest_path2 = os.path.join(android_dir, "app", "src", "main", "AndroidManifest.xml")
    app_gradle = read(os.path.join(android_dir, "app", "build.gradle"))
    check(os.path.isfile(java_path) and os.path.isfile(manifest_path2),
          "missing MainActivity.java or AndroidManifest.xml")
    if os.path.isfile(java_path) and os.path.isfile(manifest_path2):
        java_src = read(java_path)
        manifest_src = read(manifest_path2)
        for token in ("appassets.androidplatform.net", "shouldInterceptRequest", "setJavaScriptEnabled(true)",
                      "setDomStorageEnabled(true)", "setMediaPlaybackRequiresUserGesture(true)",
                      "setAllowFileAccess(false)", "SYSTEM_UI_FLAG_IMMERSIVE_STICKY", "enterImmersive()",
                      "getDecorView().getWindowInsetsController()", "dispatchEvent(new Event('pagehide'))",
                      "in-android-app", "FLAG_DEBUGGABLE", "webView.destroy()"):
            check(token in java_src, f"MainActivity.java must contain: {token}")
        check(java_src.index("setContentView(webView)") < java_src.index("enterImmersive();\n        if (savedInstanceState"),
              "MainActivity must enter full screen after setContentView (API 30 crash fix)")
        check("uses-permission" not in manifest_src and "INTERNET" not in manifest_src,
              "AndroidManifest.xml must not request any permission, including INTERNET")
        for token in ('android:allowBackup="false"', 'android:name=".MainActivity"', 'android:exported="true"',
                      'android:usesCleartextTraffic="false"', 'android:label="@string/app_name"'):
            check(token in manifest_src, f"AndroidManifest.xml must contain: {token}")
    for token in ('applicationId "com.treytomes.tamaphony"', "versionCode 7", 'versionName "2.1.0"',
                  "minSdk 24", "targetSdk 35", "compileSdk 35", "syncWebAssets",
                  'include "lcd-demo.html", "rules.js", "rules.json", "simulation.js", "save_files.js", "sfx.js", "manifest.webmanifest"',
                  'include "icons/**"', 'include "sprites/**"', 'exclude "sw.js"',
                  "TAMAPHONY_KEYSTORE", "TAMAPHONY_KEYSTORE_PASSWORD", "TAMAPHONY_KEY_ALIAS",
                  "TAMAPHONY_KEY_PASSWORD", "hasReleaseSigning", "if (hasReleaseSigning)"):
        check(token in app_gradle, f"app/build.gradle must contain: {token}")
    check('"android.html"' not in app_gradle, "app/build.gradle must not bundle android.html in the APK")
    check("keystore.properties" not in app_gradle and "tamaphony-release.keystore" not in app_gradle,
          "app/build.gradle must not read a committed keystore or properties file")
    check("TamaphonyAndroid/2.1.0" in java_src, "MainActivity.java must use the 2.1.0 user agent")

    release_workflow = read(os.path.join(ROOT, ".github", "workflows", "release.yml"))
    check("secrets." not in android_workflow and "environment: release" not in android_workflow,
          "android.yml must not use release secrets or the protected release environment")
    for token in ("assembleDebug", "outputs/apk/debug", "versionCode='7'", "versionName='2.1.0'",
                  "apksigner", "audit_rules.py", "upload-artifact"):
        check(token in android_workflow, f"android.yml must contain: {token}")
    for token in ("build_sprites.py", "test_web_build.py", "audit_rules.py",
                  "build_web.py --out _site"):
        check(token in pages_workflow, f"pages.yml must contain: {token}")
    for token in ("build_sprites.py", "test_web_build.py", "audit_rules.py",
                  "build_web.py --out _site"):
        check(token in web_workflow, f"web.yml must contain: {token}")
    for token in ("environment: release", "secrets.ANDROID_KEYSTORE_BASE64",
                  "secrets.ANDROID_KEYSTORE_PASSWORD", "secrets.ANDROID_KEY_PASSWORD",
                  "vars.ANDROID_KEY_ALIAS", "vars.ANDROID_RELEASE_SIGNER_SHA256",
                  "OLD_SIGNER_SHA256", old_signer, "assembleRelease", "--print-certs",
                  "publish_apk.py", "audit_rules.py", "if: always()",
                  "build_sprites.py", "test_web_build.py", "build_web.py --out _site"):
        check(token in release_workflow, f"release.yml must contain: {token}")
    publish_src = read(os.path.join(android_dir, "publish_apk.py"))
    for token in ("OLD_SIGNER_SHA256", old_signer, "apksigner", "--print-certs",
                  "TAMAPHONY_EXPECTED_SIGNER_SHA256", "set_hidden", "apkPending"):
        check(token in publish_src, f"publish_apk.py must contain: {token}")
    check("keystore.properties" not in publish_src and "keytool" not in publish_src,
          "publish_apk.py must not read a repository keystore")

    for token in ("WebView shell", "Trusted Web Activity", "Google Play", "v2.0.0", "tamaphony-2.0.0.apk",
                  "v2.1.0", "tamaphony-2.1.0.apk",
                  "PRIVACY.md", "outside the repository", "tamaphony-release-v2", "Play App Signing",
                  "assembleDebug", "assembleRelease", "publish_apk.py", "com.treytomes.tamaphony",
                  "No permissions", "offline", "full screen", "API 30", "not completed",
                  "files/tamaphony", "Android 7.0", "keystore"):
        check(token in android_md, f"files/android/README.md must state: {token}")
    for token in ("Tamaphony", "does not collect, store or share personal data", "no internet permission",
                  "no ads", "no third-party services", "on your device"):
        check(token in android_privacy, f"files/android/PRIVACY.md must state: {token}")
    check("### Clean-key preparation (fresh v2.0.0 release)" in rules_md,
          "RULES.md must record the clean-key preparation pass")
    check("### Added in this pass (Android app)" in rules_md, "RULES.md must keep the Android app history")
    check("Android app" in rules_md.split("## Audit findings")[0], "RULES.md must list Android app in the facts")
    for token in ("clean-key", "2.0.0", "versionCode 6", "outside the repository", "protected release environment",
                  "TAMAPHONY_KEYSTORE", "ANDROID_RELEASE_SIGNER_SHA256", "no migration", "uninstalled",
                  "tamaphony-2.0.0.apk", "tamaphony-v48", "publish_apk.py", "apksigner",
                  "old APK", "not built yet"):
        check(token in rules_md, f"RULES.md must describe the clean-key preparation: {token}")
    for token in ("R43-ANDROID-APP", "Issue #14", "PRIVACY.md", "136 assets", "126 sprites", "API 30",
                  "not completed", "BUILD-INFO.json", "R55-APP-SHELL"):
        check(token in rules_md, f"RULES.md must keep the Android app details: {token}")
    check("Independent Android app" in backlog and "[#14](https://github.com/treytomes/tamaphony/issues/14)" in backlog,
          "BACKLOG.md must record the Android app task with Issue #14")
    check("- [ ] **Independent Android app**" not in backlog,
          "BACKLOG.md must not keep the Android app in the open ideas")
    for token in ("files/android/", "files/tamaphony/android.html", "independent Android app", "WebView shell",
                  "no INTERNET permission", "Google Play", "Play App Signing", "PRIVACY.md",
                  "outside the repository", "androidApp", "`R01` to `R71`", "tamaphony-2.0.0.apk", "v2.0.0",
                  "tamaphony-2.1.0.apk", "v2.1.0", "build_web.py", "test_web_build.py", "web.yml", "--sync-site"):
        check(token in readme, f"README is missing the Android app fact: {token!r}")
    check('"./android.html"' in sw and "tamaphony-v63" in sw,
          "sw.js must cache ./android.html under tamaphony-v63")
    for token in ('id="gameAndroidLink"', 'href="android.html"', ".in-android-app .game-android"):
        check(token in html, f"lcd-demo.html must contain: {token}")

    # ---- Feed-only grade line (R44, Issue #15) -----------------------------
    grade_line = facts.get("gradeLine", {})
    for key in ("issue", "goodLine", "mixedLine", "previousMixedLine", "poorLine", "basis", "reason",
                "feedOnly", "otherStyles", "simulation", "note"):
        check(key in grade_line, f"gradeLine fact is missing {key}")
    check(grade_line.get("issue") == 15, "gradeLine must record Issue #15")
    check(grades["minimumAverageCare"] == {"good": 65, "mixed": 45, "poor": 0},
          "grade thresholds must be good 65, mixed 45, poor 0 (R44)")
    check(grade_line.get("goodLine") == 65 and grade_line.get("mixedLine") == 45 and
          grade_line.get("previousMixedLine") == 40 and grade_line.get("poorLine") == 0,
          "gradeLine must state good 65, mixed 45, previous 40 and poor 0")
    want_feed_only = [
        {"feedBelow": 20, "averages": [63.5, 34.6, 34.4], "grades": ["mixed", "poor", "poor"]},
        {"feedBelow": 25, "averages": [63.5, 37.5, 39.6], "grades": ["mixed", "poor", "poor"]},
        {"feedBelow": 30, "averages": [63.5, 42.3, 43.3], "grades": ["mixed", "poor", "poor"]},
        {"feedBelow": 35, "averages": [63.5, 47.7, 46.9], "grades": ["mixed", "mixed", "mixed"]},
    ]
    check(grade_line.get("feedOnly") == want_feed_only,
          "gradeLine.feedOnly must re-grade the four playtest thresholds with the line 45")
    want_other = [
        {"style": "attentive feed under 50", "averages": [63.4, 62.8, 62.2], "grades": ["mixed", "mixed", "mixed"]},
        {"style": "attentive feed under 60", "averages": [74, 75, 73.3], "grades": ["good", "good", "good"]},
        {"style": "casual", "averages": [63.3, 52.7, 52.0], "grades": ["mixed", "mixed", "mixed"]},
        {"style": "slow", "averages": [65.1, 63.5, 65.6], "grades": ["mixed", "mixed", "good"]},
    ]
    check(grade_line.get("otherStyles") == want_other,
          "gradeLine.otherStyles must record the playtest styles that keep their grades")
    sim = grade_line.get("simulation", {})
    check(sim.get("runSeconds") == 230 and sim.get("stepSeconds") == 0.1 and sim.get("seed") == 2,
          "gradeLine.simulation must record the 230-second run, 0.1 s steps and seed 2")
    check(sim.get("attentive", {}).get("averageCare") == [75.7, 76.8, 74.5] and
          sim.get("attentive", {}).get("grades") == ["good", "good", "good"] and
          sim.get("casual", {}).get("averageCare") == [63.0, 47.4, 47.3] and
          sim.get("casual", {}).get("grades") == ["mixed", "mixed", "mixed"] and
          sim.get("bareMinimum", {}).get("averageCare") == [63.0, 37.1, 39.2] and
          sim.get("bareMinimum", {}).get("grades") == ["mixed", "poor", "poor"] and
          sim.get("idle", {}).get("angelAt") == 98.2,
          "gradeLine.simulation must record the four styles with the same grades")
    check(sim.get("feedOnly30", {}).get("averageCare") == [63.0, 42.0, 43.0] and
          sim.get("feedOnly30", {}).get("grades") == ["mixed", "poor", "poor"],
          "gradeLine.simulation.feedOnly30 must record the Feed-only run under Care 30 as mixed / poor / poor")
    check(isinstance(grade_line.get("note"), str) and "45" in grade_line["note"] and "40" in grade_line["note"] and
          "Sprite demo" in grade_line["note"],
          "gradeLine.note must cover the move from 40 to 45 and Sprite demo")
    r44 = next((r for r in rules["rules"] if r["id"] == "R44-GRADE-LINE"), {})
    r44_text = json.dumps(r44, ensure_ascii=False)
    check(r44.get("scope") == "both", "R44-GRADE-LINE must have scope both")
    for token in ("gradeLine", "Issue #15", "mixed >= 45", "raised from 40 to 45", "42.3 and 43.3",
                  "mixed / poor / poor", "75.7 / 76.8 / 74.5", "63.0 / 47.4 / 47.3", "63.0 / 37.1 / 39.2",
                  "98.2 s", "63.0 / 42.0 / 43.0", "Sprite demo"):
        check(token in r44_text, f"R44-GRADE-LINE must state: {token}")
    check("### Tuned in this pass (Feed-only grade line)" in rules_md,
          "RULES.md must record the Feed-only grade line pass")
    check("tamaphony-v27" in rules_md, "RULES.md must state the Feed-only grade line cache version tamaphony-v27")
    for token in ("R44-GRADE-LINE", "gradeLine", "Issue #15", "mixed line", "42.3 / 43.3",
                  "75.7 / 76.8 / 74.5", "63.0 / 47.4 / 47.3", "63.0 / 37.1 / 39.2", "98.2 s",
                  "63.0 / 42.0 / 43.0", "mixed / poor / poor"):
        check(token in rules_md, f"RULES.md must describe the Feed-only grade line details: {token}")
    check("Feed-only grade line" in backlog and "[#15](https://github.com/treytomes/tamaphony/issues/15)" in backlog,
          "BACKLOG.md must record the Feed-only grade line task with Issue #15")
    check("- [ ] **Feed-only grade line at the hunger threshold**" not in backlog,
          "BACKLOG.md must not keep the Feed-only grade line in the open ideas")

    # ---- Live stage Care average (R45, Issue #16) --------------------------
    live_avg = facts.get("liveAverage", {})
    for key in ("issue", "element", "label", "separator", "hiddenText", "showsIn", "hideIn", "rounding",
                "showGrade", "readOnly", "format", "tip", "note"):
        check(key in live_avg, f"liveAverage fact is missing {key}")
    check(live_avg.get("issue") == 16, "liveAverage must record Issue #16")
    check(live_avg.get("element") == "gameStageAvg" and live_avg.get("label") == "Avg" and
          live_avg.get("hiddenText") == "Shapes growth",
          "liveAverage must name element gameStageAvg, label 'Avg' and hiddenText 'Shapes growth'")
    check(live_avg.get("separator") == " · " and live_avg.get("format") == "Avg <n> · <grade>",
          "liveAverage must format as 'Avg <n> · <grade>'")
    check(live_avg.get("showsIn") == ["baby", "child", "teen"] and
          live_avg.get("hideIn") == ["egg", "adult", "angel"],
          "liveAverage must show in baby, child and teen and hide in egg, adult and angel")
    check(live_avg.get("rounding") == "floor" and live_avg.get("showGrade") is True and
          live_avg.get("readOnly") is True,
          "liveAverage must be read-only, show the grade and round down")
    check("While a stage grows, the Care card shows its live stage average and grade: good ≥ 65, mixed ≥ 45, poor < 45."
          == live_avg.get("tip"), "liveAverage.tip must state the live Care card line")
    for token in ("#gameStageAvg", "hint line", "Shapes growth", "careSum", "careTime", "rounded down",
                  "no grade, timer, Care or Joy", "no sprite", "126", "Sprite demo"):
        check(token in live_avg.get("note", ""), f"liveAverage.note must state: {token}")
    r45 = next((r for r in rules["rules"] if r["id"] == "R45-LIVE-AVERAGE"), {})
    r45_text = json.dumps(r45, ensure_ascii=False)
    check(r45.get("scope") == "play", "R45-LIVE-AVERAGE must have scope play")
    for token in ("liveAverage", "Issue #16", "#gameStageAvg", "Avg <n> · <grade>", "hint line",
                  "Shapes growth", "rounded down", "read-only", "no sprite", "126", "Sprite demo"):
        check(token in r45_text, f"R45-LIVE-AVERAGE must state: {token}")
    check('id="gameStageAvg"' in html and "const LIVE_AVG = F.liveAverage" in html and
          "LIVE_AVG.showsIn.includes(st)" in html and "Math.floor(stageAvg)" in html and
          "LIVE_AVG.label + \" \" + Math.floor(stageAvg) + LIVE_AVG.separator + avgGrade" in html and
          'avgEl.className = "stage-avg " + avgGrade' in html,
          "Play page must show the live stage average from liveAverage facts (R45)")
    check("paintRuleText" in html and "LIVE_AVG.tip" in html,
          "Play tip must add the liveAverage.tip sentence at runtime (R45)")
    check("### Added in this pass (live stage average)" in rules_md,
          "RULES.md must record the live stage average pass")
    check("tamaphony-v28" in rules_md, "RULES.md must state the live stage average cache version tamaphony-v28")
    for token in ("R45-LIVE-AVERAGE", "liveAverage", "Issue #16", "#gameStageAvg", "Avg 63 · mixed",
                  "Shapes growth", "hint line", "rounded down", "read-only", "no sprite", "126",
                  "Sprite demo", "tamaphony-v28"):
        check(token in rules_md, f"RULES.md must describe the live stage average details: {token}")
    check("Show the live stage Care average" in backlog and
          "[#16](https://github.com/treytomes/tamaphony/issues/16)" in backlog,
          "BACKLOG.md must record the live stage average task with Issue #16")
    check("- [ ] **Show the live stage Care average**" not in backlog,
          "BACKLOG.md must not keep the live stage average in the open ideas")

    # ---- Adult warnings (R46, Issue #17) ----------------------------------
    adult_status = facts.get("adultStatus", {})
    for key in ("issue", "warnBelowCare", "warnBelowJoy", "order", "previousOrder", "adultPill",
                "warnPills", "adultStatus", "monarchStatus", "hungryStatus", "boredStatus", "note"):
        check(key in adult_status, f"adultStatus fact is missing {key}")
    check(adult_status.get("issue") == 17, "adultStatus must record Issue #17")
    check(adult_status.get("warnBelowCare") == gauges["care"]["warnBelow"] and
          adult_status.get("warnBelowJoy") == gauges["joy"]["warnBelow"] == 30,
          "adultStatus warn lines must match gauges care and joy warnBelow 30")
    check(adult_status.get("order") == ["egg", "angel", "sick", "asleep", "hungry", "bored", "adult", "happy"] and
          adult_status.get("previousOrder") == ["egg", "angel", "sick", "asleep", "adult", "hungry", "bored", "happy"],
          "adultStatus must move hungry and bored before adult")
    check(adult_status.get("adultPill") == "GROWN UP" and
          adult_status.get("warnPills") == {"hungry": "HUNGRY", "bored": "BORED"},
          "adultStatus pills must be GROWN UP, HUNGRY and BORED")
    for token in ("Issue #17", "all grown up", "GROWN UP", "very hungry. Feed it!", "bored. Play with it!",
                  "Monarch", "display only", "no grade, timer, Care or Joy", "no new sprite", "126", "Sprite demo"):
        check(token in adult_status.get("note", ""), f"adultStatus.note must state: {token}")
    r46 = next((r for r in rules["rules"] if r["id"] == "R46-ADULT-WARNING"), {})
    r46_text = json.dumps(r46, ensure_ascii=False)
    check(r46.get("scope") == "play", "R46-ADULT-WARNING must have scope play")
    for token in ("adultStatus", "Issue #17", "HUNGRY (Care < 30)", "BORED (Joy < 30)", "GROWN UP",
                  "all grown up", "Monarch", "no grade, timer, Care or Joy", "no sprite", "126", "Sprite demo"):
        check(token in r46_text, f"R46-ADULT-WARNING must state: {token}")
    for rid in ("R14-ADULT", "R16-MOOD-STATUS"):
        rule = next((r for r in rules["rules"] if r["id"] == rid), {})
        check("R46" in json.dumps(rule), f"{rid} must note its R46 adult warning modifier")
    r16 = next((r for r in rules["rules"] if r["id"] == "R16-MOOD-STATUS"), {})
    r16_text = json.dumps(r16, ensure_ascii=False)
    check("asleep (ASLEEP) -> adult (GROWN UP) -> care <" not in r16_text and
          "asleep (ASLEEP) -> care < gauges.care.warnBelow (HUNGRY) -> joy < gauges.joy.warnBelow (BORED) -> adult (GROWN UP) -> HAPPY" in r16_text,
          "R16-MOOD-STATUS must list the new priority order (R46)")
    check("const ADULT_STATUS = F.adultStatus" in html and
          "ADULT_STATUS.warnPills.hungry" in html and "ADULT_STATUS.warnPills.bored" in html and
          "ADULT_STATUS.adultPill" in html,
          "Play page must read the adult warning facts (R46)")
    r46_warn = html.find("    } else if (d.hungry) {\n      // R46: the HUNGRY and BORED warnings come before the adult status")
    r46_adult = html.find('    } else if (st === "adult") {\n      live = ADULT_STATUS.adultPill;')
    check(r46_warn != -1 and r46_adult != -1 and r46_warn < r46_adult,
          "renderGame must put the HUNGRY and BORED warnings before the adult status (R46)")
    check('    } else if (st === "adult") {\n      live = "GROWN UP"' not in html,
          "renderGame must not keep the old adult-before-warning order (R46)")
    check("### Fixed in this pass (adult warnings)" in rules_md,
          "RULES.md must record the adult warnings pass")
    check("tamaphony-v29" in rules_md, "RULES.md must state the adult warnings cache version tamaphony-v29")
    for token in ("R46-ADULT-WARNING", "adultStatus", "Issue #17", "HUNGRY", "BORED", "GROWN UP",
                  "all grown up", "Monarch", "no sprite", "126", "Sprite demo", "tamaphony-v29"):
        check(token in rules_md, f"RULES.md must describe the adult warnings details: {token}")
    check("Adult status hides hungry and bored warnings" in backlog and
          "[#17](https://github.com/treytomes/tamaphony/issues/17)" in backlog,
          "BACKLOG.md must record the adult warnings task with Issue #17")
    check("- [ ] **Adult status hides hungry and bored warnings**" not in backlog,
          "BACKLOG.md must not keep the adult warnings in the open ideas")

    # ---- Offline growth (R47, Issue #18) -----------------------------------
    offline_growth = facts.get("offlineGrowth", {})
    for key in ("issue", "decision", "pauseGrowth", "pausedTimers", "keptOffline", "checks", "note"):
        check(key in offline_growth, f"offlineGrowth fact is missing {key}")
    check(offline_growth.get("issue") == 18, "offlineGrowth must record Issue #18")
    check(offline_growth.get("pauseGrowth") is True and offline.get("pauseGrowth") is True,
          "offlineGrowth.pauseGrowth and offline.pauseGrowth must be true (R47)")
    check(offline_growth.get("pausedTimers") == ["egg", "baby", "child", "teen"] and
          offline.get("pausedTimers") == ["egg", "baby", "child", "teen"],
          "offlineGrowth must pause the egg, baby, child and teen timers")
    check(offline.get("maxSeconds") == 28800 and offline.get("stepSeconds") == 0.1 and
          offline.get("careDecayMultiplier") == 0.1 and offline.get("pauseSickClock") is False,
          "offline maxSeconds, stepSeconds, careDecayMultiplier and pauseSickClock must not change (R47)")
    checks = offline_growth.get("checks", {})
    check(checks.get("shortBreak") == {"seconds": 120, "stage": "baby", "timer": 16, "care": 63.4,
                                       "joy": 19.9, "asleep": True, "ageSeconds": 134,
                                       "liveAverage": "Avg 68 · good"},
          "offlineGrowth.checks.shortBreak must record the 2-minute baby return")
    check(checks.get("midBreak") == {"seconds": 300, "stage": "baby", "timer": 16, "care": 46.8,
                                     "joy": 0, "ageSeconds": 314, "liveAverage": "Avg 60 · mixed"},
          "offlineGrowth.checks.midBreak must record the 5-minute baby return")
    check(checks.get("tenMin") == {"seconds": 600, "stage": "baby", "timer": 16, "care": 19.6,
                                   "joy": 0, "ageSeconds": 614, "status": "hungry"},
          "offlineGrowth.checks.tenMin must record the 10-minute baby return")
    check(checks.get("fifteenMinBaby") == {"seconds": 900, "result": "angel", "stage": "angel",
                                           "ageSeconds": 818, "offlineSeconds": 804,
                                           "memoryLifespanSeconds": 818},
          "offlineGrowth.checks.fifteenMinBaby must record the 15-minute baby angel")
    check(checks.get("fifteenMinAdult") == {"seconds": 900, "stage": "adult", "care": 18.4,
                                            "joy": 0, "ageSeconds": 1030},
          "offlineGrowth.checks.fifteenMinAdult must record the 15-minute adult return")
    check(checks.get("twentyMinAdult") == {"seconds": 1200, "result": "angel", "ageSeconds": 1222,
                                           "offlineSeconds": 1092, "memoryLifespanSeconds": 1222},
          "offlineGrowth.checks.twentyMinAdult must record the 20-minute adult angel")
    check(checks.get("eggTenMin") == {"seconds": 600, "stage": "egg", "timer": 5, "care": 65,
                                      "joy": 65, "ageSeconds": 603},
          "offlineGrowth.checks.eggTenMin must record the 10-minute egg return")
    check("online, a baby at timer 1 s grows to child and an egg at timer 1 s hatches to a baby"
          in checks.get("online", ""), "offlineGrowth.checks.online must record online growth")
    for token in ("Issue #18", "egg timer", "stage timers pause", "still run", "2-minute break",
                  "0:16 left", "63.4", "46.8", "Avg 68 · good", "Avg 60 · mixed", "age 818 s",
                  "egg left closed", "1092 s offline", "18 min 12 s", "do not change", "no sprite",
                  "126", "Sprite demo", "growth timers pause"):
        check(token in offline_growth.get("note", ""), f"offlineGrowth.note must state: {token}")
    r47 = next((r for r in rules["rules"] if r["id"] == "R47-OFFLINE-GROWTH"), {})
    r47_text = json.dumps(r47, ensure_ascii=False)
    check(r47.get("scope") == "play", "R47-OFFLINE-GROWTH must have scope play")
    for token in ("offlineGrowth", "Issue #18", "offline.pauseGrowth true", "egg timer", "does not hatch",
                  "0:16 left", "Avg 68 · good", "Avg 60 · mixed", "an egg left closed stays an egg",
                  "still run offline", "angel at age 818 s", "1092 s offline", "Welcome back!",
                  "no sprite", "126", "Sprite demo"):
        check(token in r47_text, f"R47-OFFLINE-GROWTH must state: {token}")
    check(sim_src.count("if (!offline || !facts.offline.pauseGrowth)") == 2 and
          "const OFFLINE = F.offline" in html and "Sim.step({ pet: g, care, joy }, F, dt, { offline: offline, trace: trace, random: Math.random })" in html,
          "Play page and simulation.js must pause the egg and stage timers offline from OFFLINE.pauseGrowth (R47)")
    check("the pet stays in its stage and its growth timers pause" in html and
          "The egg and stage timers pause while the page is closed" in readme,
          "Play tip and README must say the growth timers pause offline (R47)")
    check("### Fixed in this pass (offline growth)" in rules_md,
          "RULES.md must record the offline growth pass")
    check("tamaphony-v30" in rules_md, "RULES.md must state the offline growth cache version tamaphony-v30")
    for token in ("R47-OFFLINE-GROWTH", "offlineGrowth", "Issue #18", "0:16 left", "Avg 68 · good",
                  "Avg 60 · mixed", "age 818 s", "1092 s offline", "18 min 12 s", "126", "Sprite demo",
                  "tamaphony-v30"):
        check(token in rules_md, f"RULES.md must describe the offline growth details: {token}")
    check("Offline time skips growth stages" in backlog and
          "[#18](https://github.com/treytomes/tamaphony/issues/18)" in backlog,
          "BACKLOG.md must record the offline growth task with Issue #18")
    check("- [ ] **Offline time skips growth stages**" not in backlog,
          "BACKLOG.md must not keep the offline growth idea in the open ideas")

    # ---- Room props (R48, Issue #19) ----------------------------------------
    room_props = facts.get("roomProps", {})
    for key in ("issue", "unlock", "props", "levelByStage", "positions", "visualOnly", "tip", "note"):
        check(key in room_props, f"roomProps fact is missing {key}")
    check(room_props.get("issue") == 19, "roomProps must record Issue #19")
    check(room_props.get("props") == ["rattle", "plant", "window"],
          "roomProps.props must be rattle, plant and window")
    check(room_props.get("levelByStage") == {"egg": 0, "baby": 1, "child": 2, "teen": 3, "adult": 3, "angel": 0},
          "roomProps.levelByStage must unlock one prop per stage and keep all three for adult (egg and angel 0)")
    check(room_props.get("unlock") == [
        {"stage": "baby", "prop": "rattle", "label": "Rattle"},
        {"stage": "child", "prop": "plant", "label": "Potted plant"},
        {"stage": "teen", "prop": "window", "label": "Window"},
    ], "roomProps.unlock must list rattle (baby), potted plant (child) and window (teen)")
    check(room_props.get("positions") == {"rattle": "bottom-left", "plant": "bottom-right", "window": "top-right"},
          "roomProps.positions must sit rattle bottom-left, plant bottom-right and window top-right")
    check(room_props.get("visualOnly") is False,
          "roomProps must record that the potted plant is no longer visual only after R62")
    check("Props grow with the pet: a rattle as a baby, a potted plant as a child and a window as a teen; an adult keeps all three."
          in room_props.get("tip", ""), "roomProps.tip must state the prop unlock sentence")
    for token in ("Issue #19", "rattle", "potted plant", "window", "adult keeps all three",
                  "egg and an angel show no props", "inline pixel-art", "pointer-events none",
                  "R62-ROOM-TOY", "sleep", "sick blink", "no sprite is added", "126", "Sprite demo is unchanged"):
        check(token in room_props.get("note", ""), f"roomProps.note must state: {token}")
    r48 = next((r for r in rules["rules"] if r["id"] == "R48-ROOM-PROPS"), {})
    r48_text = json.dumps(r48, ensure_ascii=False)
    check(r48.get("scope") == "play", "R48-ROOM-PROPS must have scope play")
    for token in ("roomProps", "Issue #19", "baby rattle", "potted plant", "window",
                  "adult keeps all three", "egg and an angel show no props", "#gameProps",
                  "rattle bottom-left", "plant bottom-right", "window top-right", "R62-ROOM-TOY",
                  "sleep", "sick blink", "visual only", "no sprite is added", "126", "Sprite demo is unchanged"):
        check(token in r48_text, f"R48-ROOM-PROPS must state: {token}")
    for token in ('id="gameLcd" data-props="0"', 'id="gameProps"', 'class="prop prop-rattle"',
                  'class="prop prop-plant"', 'class="prop prop-window"',
                  "const ROOM_PROPS = F.roomProps;", "ROOM_PROPS.levelByStage[st] || 0",
                  "lcd.dataset.props = String(propLevel);", "ROOM_PROPS.tip",
                  ".game-props {", ".game-props > svg.prop {",
                  ".prop-rattle { left: calc(50% - var(--px, 12px) * 22); bottom: calc(var(--floor-bottom, 0px) + var(--px, 12px) * 2); }",
                  "right: calc(50% - var(--px, 12px) * 22); bottom: calc(var(--floor-bottom, 0px) + var(--px, 12px) * 2);",
                  ".prop-window { right: calc(50% - var(--px, 12px) * 22); top: calc(var(--grid-y, 0px) - var(--px, 12px) * 5); }",
                  '.game-lcd[data-props="1"] .prop-rattle',
                  '.game-lcd[data-props="2"] .prop-rattle, .game-lcd[data-props="2"] .prop-plant',
                  '.game-lcd[data-props="3"] .prop-rattle, .game-lcd[data-props="3"] .prop-plant,',
                  '.game-lcd[data-props="3"] .prop-window { display: block; }'):
        check(token in html, f"Play page must implement the room props wiring: {token}")
    check("### Added in this pass (room props)" in rules_md,
          "RULES.md must record the room props pass")
    check("tamaphony-v32" in rules_md, "RULES.md must state the room props cache version tamaphony-v32")
    for token in ("R48-ROOM-PROPS", "roomProps", "Issue #19", "data-props", "rattle", "potted plant",
                  "window", "adult keeps all three", "egg and an angel show no props", "126",
                  "Sprite demo is unchanged", "tamaphony-v32"):
        check(token in rules_md, f"RULES.md must describe the room props details: {token}")
    check("Add props as the pet grows" in backlog and
          "[#19](https://github.com/treytomes/tamaphony/issues/19)" in backlog,
          "BACKLOG.md must record the room props task with Issue #19")
    check("- [ ] **Add props as the pet grows**" not in backlog,
          "BACKLOG.md must not keep the room props idea in the open ideas")

    # ---- Pet movement (R49, Issue #20) --------------------------------------
    pet_movement = facts.get("petMovement", {})
    for key in ("issue", "idleSpots", "idleIntervalSeconds", "happyWander", "smallScreenRange", "stopsWhen",
                "pausesDuringRhythm", "respectsReducedMotion", "visualOnly", "tip", "note"):
        check(key in pet_movement, f"petMovement fact is missing {key}")
    check(pet_movement.get("issue") == 20, "petMovement must record Issue #20")
    check(pet_movement.get("idleSpots") == [
        {"name": "center", "x": 0, "y": 0},
        {"name": "left", "x": -18, "y": 0},
        {"name": "right", "x": 18, "y": 0},
        {"name": "up-left", "x": -11, "y": -8},
        {"name": "up-right", "x": 11, "y": -8},
    ], "petMovement.idleSpots must list the center and four nearby hop spots")
    check(pet_movement.get("idleIntervalSeconds") == 6,
          "petMovement.idleIntervalSeconds must be 6")
    check(pet_movement.get("happyWander") == {"route": ["left", "up-right", "right", "center"], "stepSeconds": 0.4},
          "petMovement.happyWander must record the short happy wander route and step time")
    check(pet_movement.get("smallScreenRange") == {"x": 0.45, "y": 0.3},
          "petMovement.smallScreenRange must shrink the offsets on small screens")
    check(pet_movement.get("stopsWhen") == ["egg", "angel", "asleep", "sick"],
          "petMovement.stopsWhen must be egg, angel, asleep and sick")
    check(pet_movement.get("pausesDuringRhythm") is True and pet_movement.get("respectsReducedMotion") is True,
          "petMovement must pause during a rhythm round and respect reduced motion")
    check(pet_movement.get("visualOnly") is True, "petMovement must be visual only")
    check("hops between a few spots near the middle and takes a short wander when happy"
          in pet_movement.get("tip", ""), "petMovement.tip must state the movement sentence")
    for token in ("Issue #20", "visual only", "--pet-x", "--pet-y", "idle", "wander",
                  "small screen", "sleep", "sick blink", "rhythm", "taps and keys still work",
                  "prefers-reduced-motion: reduce", "not saved", "no sprite is added", "126",
                  "Sprite demo is unchanged"):
        check(token in pet_movement.get("note", ""), f"petMovement.note must state: {token}")
    r49 = next((r for r in rules["rules"] if r["id"] == "R49-PET-MOVEMENT"), {})
    r49_text = json.dumps(r49, ensure_ascii=False)
    check(r49.get("scope") == "play", "R49-PET-MOVEMENT must have scope play")
    for token in ("petMovement", "Issue #20", "#gamePetWrap", "idle hop spots", "6 s", "happyWander",
                  "small screen", "egg, angel, sleep and the sick blink", "rhythm round pauses movement",
                  "prefers-reduced-motion: reduce", "visual only and is not saved", "no sprite is added",
                  "126", "Sprite demo is unchanged"):
        check(token in r49_text, f"R49-PET-MOVEMENT must state: {token}")
    for token in ("const MOVE = F.petMovement;", "--pet-x", "--pet-y", "transition: transform .22s ease;",
                  "@media (prefers-reduced-motion: reduce)", ".game-pet { transform: none; transition: none; }",
                  ".game-pet { --pet-range-x: 0.45; --pet-range-y: 0.3; }",
                  "function setPetSpot(index)", "function resetMovement()", "function startHappyWander()",
                  "function movementStep(dt)", "startHappyWander(); // R49: a happy pet takes a short wander.",
                  "resetMovement(); // R49: a new egg starts at the center.",
                  "if (!offline) movementStep(dt);", "const MOVE = F.petMovement;", "MOVE.tip,"):
        check(token in html, f"Play page must implement the pet movement wiring: {token}")
    check("### Added in this pass (pet movement)" in rules_md,
          "RULES.md must record the pet movement pass")
    check("tamaphony-v34" in rules_md, "RULES.md must state the pet movement cache version tamaphony-v34")
    for token in ("R49-PET-MOVEMENT", "petMovement", "Issue #20", "--pet-x", "idle", "wander",
                  "reduced motion", "126", "Sprite demo is unchanged", "tamaphony-v34"):
        check(token in rules_md, f"RULES.md must describe the pet movement details: {token}")
    check("Let the pet move around the screen" in backlog and
          "[#20](https://github.com/treytomes/tamaphony/issues/20)" in backlog,
          "BACKLOG.md must record the pet movement task with Issue #20")

    # ---- Mess in the room (R50, Issue #21) ----------------------------------
    mess_room = facts.get("messRoom", {})
    for key in ("issue", "position", "placement", "size", "hitArea", "art", "visibleWhen",
                "sameMessRules", "respectsReducedMotion", "visualOnly", "tip", "note"):
        check(key in mess_room, f"messRoom fact is missing {key}")
    check(mess_room.get("issue") == 21, "messRoom must record Issue #21")
    check(mess_room.get("position") == "floor bottom-left",
          "messRoom.position must put the mess on the floor at bottom-left")
    check(mess_room.get("placement") == {"left": "19%", "bottom": "10%"},
          "messRoom.placement must sit the pile at left 19% and bottom 10%")
    check(mess_room.get("size") == {"minPx": 26, "scale": "6.2%", "maxPx": 48},
          "messRoom.size must be clamp(26px, 6.2%, 48px)")
    check(mess_room.get("hitArea") == {"smallScreenMinPx": 44},
          "messRoom.hitArea must keep a 44 px button hit area on small screens")
    check(mess_room.get("visibleWhen") == "dirty and stage is baby, child, teen or adult",
          "messRoom.visibleWhen must match the existing mess show rule")
    check(mess_room.get("sameMessRules") == {
        "feedsPerMess": 3, "messDrain": True, "calls": "R22-R24 unchanged", "clean": "R21 unchanged"
    }, "messRoom.sameMessRules must record that the mess rules do not change")
    check(mess.get("cleanGesture") == "tap the mess pile on the floor of the display",
          "mess.cleanGesture must say tap the mess pile on the floor of the display")
    check(mess_room.get("respectsReducedMotion") is True and mess_room.get("visualOnly") is True,
          "messRoom must respect reduced motion and be visual only")
    check("tap the pile to clean it" in mess_room.get("tip", ""),
          "messRoom.tip must state the tap-the-pile sentence")
    for token in ("Issue #21", "pixel pile on the floor", "#gameLcd", "left 19%, bottom 10%",
                  "clamp(26px, 6.2%, 48px)", "corner badge card (cream background, ink border, shadow) is gone",
                  "every LCD color", "sick blink", "#gameMess button", "44 px", "full button-sized tap target",
                  "behind the pet", "prefers-reduced-motion: reduce", "every 3 Feeds", "R19", "R20", "R21",
                  "R22-R24", "no Care, Joy, timer, grade, save field, sound or sprite change", "no sprite is added",
                  "126", "Sprite demo is unchanged"):
        check(token in mess_room.get("note", ""), f"messRoom.note must state: {token}")
    r50 = next((r for r in rules["rules"] if r["id"] == "R50-MESS-ROOM"), {})
    r50_text = json.dumps(r50, ensure_ascii=False)
    check(r50.get("scope") == "play", "R50-MESS-ROOM must have scope play")
    for token in ("messRoom", "Issue #21", "pixel pile on the floor", "#gameMess", "#gameLcd",
                  "ink outline and multiply blend", "every LCD color and during the sick blink",
                  "corner badge card is gone", "behind the pet", "full button-sized tap target",
                  "tap-to-clean (R21)", "R19, R20, R22-R24", "3 Feeds while clean",
                  "prefers-reduced-motion: reduce", "visual only", "no sprite is added", "126",
                  "Sprite demo is unchanged"):
        check(token in r50_text, f"R50-MESS-ROOM must state: {token}")
    for token in ('<!-- R50: mess pile on the floor of the display (shown while the pet is dirty); tap to clean. -->',
                  'left: 19%; bottom: 10%;', 'width: clamp(26px, 6.2%, 48px); aspect-ratio: 1;',
                  'background: none; border: 0; border-radius: 8px;',
                  '.g-mess::before { content: ""; position: absolute; inset: -6px; }',
                  '.g-mess { width: 28px; }', '.g-mess::before { inset: -8px; }',
                  '@media (prefers-reduced-motion: reduce) { .g-mess svg { animation: none; } }',
                  'class="g-mess" id="gameMess" aria-label="Clean the mess"',
                  'const MESS_ROOM = F.messRoom;',
                  '// R50: the mess pile on the floor shows while the pet is dirty (same rule as before).',
                  'MESS_ROOM.tip,'):
        check(token in html, f"Play page must implement the mess room wiring: {token}")
    check(html.count('class="g-mess" id="gameMess"') == 1, "the mess button must appear once in the page")
    check('class="g-mess" id="gameMess"' in html and 'id="gamePetWrap"' in html and
          html.find('class="g-mess" id="gameMess"') < html.find('id="gamePetWrap"'),
          "the mess pile must sit in the room scene before the pet in the display")
    for old_mess in ('.g-mess:hover { background: #fff; }', 'background: rgba(255, 248, 236, .85)'):
        check(old_mess not in html, f"the old mess badge card style must be gone: {old_mess}")
    check("### Added in this pass (mess in the room)" in rules_md,
          "RULES.md must record the mess in the room pass")
    check("tamaphony-v35" in rules_md, "RULES.md must state the mess in the room cache version tamaphony-v35")
    for token in ("R50-MESS-ROOM", "messRoom", "Issue #21", "left 19%, bottom 10%", "44 px",
                  "tap the pile", "sick blink", "R19", "R20", "R21", "R22-R24", "126",
                  "Sprite demo is unchanged", "tamaphony-v35"):
        check(token in rules_md, f"RULES.md must describe the mess in the room details: {token}")
    check("Show the mess in the room" in backlog and
          "[#21](https://github.com/treytomes/tamaphony/issues/21)" in backlog,
          "BACKLOG.md must record the mess room task with Issue #21")

    # ---- A home for each pet line (R51, Issue #22) --------------------------
    line_home = facts.get("lineHome", {})
    for key in ("issue", "element", "attribute", "byLineage", "viewBox", "placement", "blend", "layerOrder",
                "stageRange", "static", "visualOnly", "tip", "note"):
        check(key in line_home, f"lineHome fact is missing {key}")
    check(line_home.get("issue") == 22, "lineHome must record Issue #22")
    check(line_home.get("element") == "gameHome" and line_home.get("attribute") == "data-lineage",
          "lineHome must use #gameHome and data-lineage")
    check(line_home.get("byLineage") == {
        "dawn": {"label": "Sunrise hill", "art": "a pale sun over a low hill on the floor"},
        "moss": {"label": "Meadow with a plant", "art": "green grass and a small flower"},
        "star": {"label": "Night sky with a moon and stars", "art": "a crescent moon, stars and a low night hill"},
    }, "lineHome.byLineage must give Dawn a sunrise hill, Moss a meadow with a plant and Star a night sky with a moon and stars")
    check(line_home.get("viewBox") == "0 0 44 40", "lineHome.viewBox must be 0 0 44 40")
    check(line_home.get("blend") == "multiply", "lineHome.blend must be multiply")
    check(line_home.get("layerOrder") == ["home", "props", "mess", "pet"],
          "lineHome.layerOrder must put the home behind the props, mess and pet")
    check(line_home.get("static") is True and line_home.get("visualOnly") is True,
          "lineHome must be static and visual only")
    check("Each pet line has its own room: Dawn a sunrise hill, Moss a meadow with a plant, and Star a night sky with a moon and stars."
          in line_home.get("tip", ""), "lineHome.tip must state the room sentence")
    for token in ("Issue #22", "pixel-art room", "#gameHome", "data-lineage", "egg to adult",
                  "edges and floor", "multiply blend", "every LCD color", "sick blink", "angel keeps its line room",
                  "static", "visual only", "no sprite is added", "126", "Sprite demo is unchanged"):
        check(token in line_home.get("note", ""), f"lineHome.note must state: {token}")
    r51 = next((r for r in rules["rules"] if r["id"] == "R51-LINE-HOME"), {})
    r51_text = json.dumps(r51, ensure_ascii=False)
    check(r51.get("scope") == "play", "R51-LINE-HOME must have scope play")
    for token in ("lineHome", "Issue #22", "#gameHome", "Dawn a sunrise hill", "Moss a meadow with a plant",
                  "Star a night sky with a moon and stars", "data-lineage", "44x40", "edges and floor",
                  "multiply blend", "every LCD color", "sick blink", "egg to adult", "static", "visual only",
                  "no sprite is added", "126", "Sprite demo is unchanged"):
        check(token in r51_text, f"R51-LINE-HOME must state: {token}")
    for token in ('id="gameLcd" data-props="0" data-lineage="dawn"',
                  '<!-- R51: each pet line has its own simple pixel room behind the props, mess and pet. -->',
                  'class="game-home" id="gameHome" aria-hidden="true"',
                  '<svg class="home home-dawn" viewBox="0 0 44 40" preserveAspectRatio="none" aria-hidden="true">',
                  '<svg class="home home-moss" viewBox="0 0 44 40" preserveAspectRatio="none" aria-hidden="true">',
                  '<svg class="home home-star" viewBox="0 0 44 40" preserveAspectRatio="none" aria-hidden="true">',
                  'fill="#ffdc8a"', 'fill="#5c9c52"', 'fill="#ffdf70"',
                  ".game-home {", "position: absolute; inset: 0; z-index: 0; pointer-events: none;",
                  "mix-blend-mode: multiply;",
                  '.game-lcd[data-lineage="dawn"] .home-dawn,',
                  '.game-lcd[data-lineage="moss"] .home-moss,',
                  '.game-lcd[data-lineage="star"] .home-star { display: block; }',
                  "const HOME = F.lineHome;",
                  'const homeLine = HOME.byLineage[g.lineage] ? g.lineage : "dawn";',
                  "if (lcd.dataset.lineage !== homeLine) lcd.dataset.lineage = homeLine;",
                  'HOME.tip,'):
        check(token in html, f"Play page must implement the line home wiring: {token}")
    check(html.count('class="game-home" id="gameHome"') == 1, "the room layer must appear once in the page")
    check('class="game-home" id="gameHome"' in html and 'id="gameProps"' in html and
          html.find('class="game-home" id="gameHome"') < html.find('id="gameProps"'),
          "the room layer must sit behind the props in the display")
    check("### Added in this pass (a home for each pet line)" in rules_md,
          "RULES.md must record the line home pass")
    check("tamaphony-v36" in rules_md, "RULES.md must state the line home cache version tamaphony-v36")
    for token in ("R51-LINE-HOME", "lineHome", "Issue #22", "data-lineage", "sunrise hill",
                  "meadow with a plant", "night sky with a moon and stars", "44x40", "multiply blend",
                  "egg to adult", "126", "Sprite demo is unchanged", "tamaphony-v36"):
        check(token in rules_md, f"RULES.md must describe the line home details: {token}")
    check("A home for each pet line" in backlog and
          "[#22](https://github.com/treytomes/tamaphony/issues/22)" in backlog,
          "BACKLOG.md must record the line home task with Issue #22")
    check("- [ ] **A home for each pet line**" not in backlog,
          "BACKLOG.md must not keep the line home idea in the open ideas")

    # ---- Pixel floor in the extra room (R52, Issue #23) ---------------------
    floor = facts.get("floor", {})
    for key in ("issue", "element", "position", "strip", "items", "bowlSeconds", "attributes", "art",
                "blend", "layerOrder", "respectsReducedMotion", "visualOnly", "tip", "note"):
        check(key in floor, f"floor fact is missing {key}")
    check(floor.get("issue") == 23, "floor must record Issue #23")
    check(floor.get("element") == "gameFloor", "floor must use #gameFloor")
    check(floor.get("position") == "strip along the bottom of the pixel display",
          "floor.position must put the floor strip along the bottom of the display")
    check(floor.get("strip") == {
        "viewBox": "0 0 44 5", "cellsWide": 44, "cellsHigh": 5,
        "rows": "bottom 5 rows of the 44x40 room grid (rows 35 to 39)",
        "colors": {"sand": "#f3e1b4", "rim": "#e6cc94", "pebble": "#d9bd85", "glint": "#fbf0d0"},
        "base": "#e6cc94",
    }, "floor.strip must describe the pale sand strip on the bottom 5 rows of the room grid (now 44 x 5 pet-pixel cells, R53)")
    check(floor.get("items") == [
        {"key": "bowl", "label": "Food bowl", "showsDuring": "Feed",
         "when": "accepted Feed for bowlSeconds, then hides", "position": "floor bottom-right",
         "placement": {"rightCellsFromCenter": 12, "bottomCells": 3, "sizeCells": 4,
                       "phone": {"rightCellsFromCenter": 10, "sizeCells": 3}}},
        {"key": "pillow", "label": "Pillow", "showsDuring": "nap time",
         "when": "asleep (not egg, angel or sick)", "position": "floor bottom-center",
         "placement": {"leftCellsFromCenter": 3, "bottomCells": 3, "sizeCells": 5,
                       "phone": {"leftCellsFromCenter": 2, "sizeCells": 3}}},
        {"key": "ball", "label": "Ball", "showsDuring": "Play", "when": "an active rhythm round",
         "position": "floor bottom-left-center",
         "placement": {"leftCellsFromCenter": 7, "bottomCells": 3, "sizeCells": 3,
                       "phone": {"leftCellsFromCenter": 5, "sizeCells": 2}}},
    ], "floor.items must list the food bowl (Feed), pillow (nap time) and ball (Play) in pet-pixel cells (R53)")
    check(floor.get("bowlSeconds") == 2.5, "floor.bowlSeconds must be 2.5")
    check(floor.get("attributes") == {"bowl": "data-bowl", "pillow": "data-pillow", "ball": "data-ball"},
          "floor.attributes must use data-bowl, data-pillow and data-ball")
    check(floor.get("blend") == "multiply", "floor.blend must be multiply")
    check(floor.get("layerOrder") == ["home", "floor", "props", "mess", "pet"],
          "floor.layerOrder must put the floor above the home and behind the props, mess and pet")
    check(floor.get("respectsReducedMotion") is True and floor.get("visualOnly") is True,
          "floor must respect reduced motion and be visual only")
    check("a food bowl shows during Feed, a pillow at nap time and a ball during Play" in floor.get("tip", ""),
          "floor.tip must state the floor and item sentence")
    for token in ("Issue #23", "pixel floor", "#gameFloor", "44x40", "crisp", "phones", "every LCD color",
                  "sick blink", "food bowl", "pillow", "ball", "Feed", "nap time", "Play rhythm round",
                  "multiply blend", "prefers-reduced-motion: reduce", "visual only",
                  "no Care, Joy, timer, grade, growth rule, save field, sound or sprite change",
                  "no sprite is added", "126", "Sprite demo is unchanged"):
        check(token in floor.get("note", ""), f"floor.note must state: {token}")
    r52 = next((r for r in rules["rules"] if r["id"] == "R52-FLOOR-ROOM"), {})
    r52_text = json.dumps(r52, ensure_ascii=False)
    check(r52.get("scope") == "play", "R52-FLOOR-ROOM must have scope play")
    for token in ("floor", "Issue #23", "#gameFloor", "pixel floor strip", "44x40", "crisp on phones",
                  "every LCD color", "sick blink", "food bowl", "pillow", "ball", "2.5 s", "nap time",
                  "rhythm round", "data-bowl", "data-pillow", "data-ball", "not saved",
                  "prefers-reduced-motion: reduce", "visual only", "no sprite is added", "126",
                  "Sprite demo is unchanged"):
        check(token in r52_text, f"R52-FLOOR-ROOM must state: {token}")
    for token in ('id="gameLcd" data-props="0" data-lineage="dawn" data-bowl="0" data-pillow="0" data-ball="0" data-asleep="0" data-daycare="0"',
                  '<!-- R52: pixel floor strip along the bottom of the room, with a bowl (Feed), pillow (nap) and ball (Play) (visual only). -->',
                  'class="game-floor" id="gameFloor" aria-hidden="true"',
                  '<svg class="floor-strip" viewBox="0 0 44 5" preserveAspectRatio="none" aria-hidden="true">',
                  'class="floor-item floor-bowl"', 'class="floor-item floor-pillow"',
                  'class="floor-item floor-ball"', 'fill="#f3e1b4"', 'fill="#ef6b6b"',
                  'fill="#dbe7ff"', 'fill="#8466d6"',
                  ".game-floor {", "position: absolute; inset: 0; z-index: 1; pointer-events: none;",
                  ".floor-strip { position: absolute; left: 50%; bottom: var(--floor-bottom, 0px); width: calc(var(--px, 12px) * 44); height: calc(var(--px, 12px) * 5); transform: translateX(-50%); display: block; }",
                  ".floor-bowl { right: calc(50% - var(--px, 12px) * 12); bottom: calc(var(--floor-bottom, 0px) + var(--px, 12px) * 3); width: calc(var(--px, 12px) * 4); }",
                  ".floor-pillow { left: calc(50% - var(--px, 12px) * 3); bottom: calc(var(--floor-bottom, 0px) + var(--px, 12px) * 3); width: calc(var(--px, 12px) * 5); }",
                  ".floor-ball { left: calc(50% - var(--px, 12px) * 7); bottom: calc(var(--floor-bottom, 0px) + var(--px, 12px) * 3); width: calc(var(--px, 12px) * 3); }",
                  '.game-lcd[data-bowl="1"] .floor-bowl { display: block; }',
                  '.game-lcd[data-pillow="1"] .floor-pillow { display: block; }',
                  '.game-lcd[data-ball="1"] .floor-ball { display: block; transform-origin: 50% 100%; animation: g-ball-hop .6s ease-in-out infinite; }',
                  "@keyframes g-ball-hop",
                  '@media (prefers-reduced-motion: reduce) { .game-lcd[data-ball="1"] .floor-ball { animation: none; } }',
                  "const FLOOR = F.floor;", "let bowlTimer = 0;",
                  "// R52: floor items are visual only: a food bowl after Feed, a pillow while asleep and a ball during a rhythm round.",
                  'const showBowl = !resting && bowlTimer > 0 && st !== "egg" && st !== "angel";',
                  "const showPillow = asleep;", 'const showBall = !resting && !!rhythm && st !== "egg" && st !== "angel";',
                  'lcd.dataset.bowl = showBowl ? "1" : "0";', 'lcd.dataset.pillow = showPillow ? "1" : "0";',
                  'lcd.dataset.ball = showBall ? "1" : "0";',
                  "bowlTimer = FLOOR.bowlSeconds; // R52: the food bowl shows for a moment after an accepted Feed.",
                  "bowlTimer = 0; // R52: a new egg starts with no floor item.",
                  "// R52: the food bowl timer runs online only and is not saved.",
                  "if (!offline && bowlTimer > 0) bowlTimer = Math.max(0, bowlTimer - dt);",
                  'FLOOR.tip,'):
        check(token in html, f"Play page must implement the floor room wiring: {token}")
    check(html.count('class="game-floor" id="gameFloor"') == 1, "the floor layer must appear once in the page")
    check('class="game-floor" id="gameFloor"' in html and 'id="gameHome"' in html and 'id="gameProps"' in html and
          html.find('id="gameHome"') < html.find('class="game-floor" id="gameFloor"') < html.find('id="gameProps"'),
          "the floor layer must sit above the line room and behind the props in the display")
    check("### Added in this pass (pixel floor in the room)" in rules_md,
          "RULES.md must record the pixel floor pass")
    check("tamaphony-v37" in rules_md, "RULES.md must state the pixel floor cache version tamaphony-v37")
    for token in ("R52-FLOOR-ROOM", "floor", "Issue #23", "gameFloor", "food bowl", "pillow", "ball",
                  "data-bowl", "data-pillow", "data-ball", "126", "Sprite demo is unchanged", "tamaphony-v37"):
        check(token in rules_md, f"RULES.md must describe the pixel floor details: {token}")
    check("Pixel floor in the extra room" in backlog and
          "[#23](https://github.com/treytomes/tamaphony/issues/23)" in backlog,
          "BACKLOG.md must record the pixel floor task with Issue #23")
    check("- [ ] **Pixel floor in the extra room**" not in backlog,
          "BACKLOG.md must not keep the pixel floor idea in the open ideas")


    # ---- Align the screen grid with the pet pixels (R53, Issue #24) ---------
    grid = facts.get("grid", {})
    for key in ("issue", "element", "unit", "formula", "petCells", "petCapPx", "desktopPx", "phonePx", "line",
                "alignedTo", "vars", "layoutFunction", "floor", "floorItems", "props", "ui", "visualOnly",
                "tip", "note"):
        check(key in grid, f"grid fact is missing {key}")
    check(grid.get("issue") == 24, "grid must record Issue #24")
    check(grid.get("element") == "gameLcd", "grid must use #gameLcd")
    check(grid.get("unit") == "pet pixel" and grid.get("formula") == "pet width / 16" and
          grid.get("petCells") == 16 and grid.get("petCapPx") == 192,
          "grid must size one cell to pet width / 16 with a 16-cell pet and a 192 px cap")
    check(grid.get("desktopPx") == 12 and grid.get("phonePx") == 11.61,
          "grid must record 12 px on desktop and 11.61 px on a 390 x 844 phone")
    check(grid.get("line") == "1 px rgba(43, 47, 58, .07)", "grid.line must keep the faint 1 px lines")
    check(grid.get("alignedTo") == "the pet's resting top-left pixel edge",
          "grid.alignedTo must name the pet's resting top-left pixel edge")
    check(grid.get("vars") == ["--px", "--grid-x", "--grid-y", "--floor-bottom"],
          "grid must use the --px, --grid-x, --grid-y and --floor-bottom variables")
    check(grid.get("layoutFunction") == "layoutGrid()", "grid must be laid out by layoutGrid()")
    check(grid.get("floor") == {"cellsWide": 44, "cellsHigh": 5, "base": "#e6cc94"},
          "grid.floor must give the 44 x 5 pet-pixel floor strip and its rim base")
    check(grid.get("floorItems") == {"bottomCells": 3,
                                     "desktopCells": {"bowl": 4, "pillow": 5, "ball": 3},
                                     "phoneCells": {"bowl": 3, "pillow": 3, "ball": 2}},
          "grid.floorItems must give the bowl, pillow and ball cell sizes")
    check(grid.get("props") == {"desktopCells": 4, "phoneCells": 3,
                                "rattleLeftCellsFromCenter": {"desktop": 22, "phone": 14},
                                "plantRightCellsFromCenter": {"desktop": 22, "phone": 13},
                                "windowRightCellsFromCenter": {"desktop": 22, "phone": 13},
                                "bottomCells": 2, "windowTopCellsAbovePetTop": {"desktop": 5, "phone": 0}},
          "grid.props must give the prop cell sizes and lattice slots")
    check(grid.get("ui") == {"gridLines": "even at every display size and at the pet's 192 px cap",
                             "rhythmDots": "sit cleanly on the grid", "careMeter": "sits cleanly on the grid",
                             "cornerButtons": "sit cleanly on the grid"},
          "grid.ui must state the grid line and layout checks")
    check(grid.get("visualOnly") is True, "grid must be visual only")
    check("The screen grid now matches the pet's pixels: each grid cell is one pet pixel, and the floor and props sit on the same grid."
          in grid.get("tip", ""), "grid.tip must state the grid sentence")
    for token in ("Issue #24", "pet width / 16", "192 px pet cap", "11.61", "rgba(43, 47, 58, .07)",
                  "resting top-left pixel edge", "layoutGrid()", "#gameLcd::after", "floor strip", "44 x 5",
                  "rim base", "bowl", "pillow", "ball", "props", "stand on the floor", "rhythm dots",
                  "care meter", "corner badges", "visual only", "no sprite is added", "126",
                  "Sprite demo is unchanged"):
        check(token in grid.get("note", ""), f"grid.note must state: {token}")
    r53 = next((r for r in rules["rules"] if r["id"] == "R53-ALIGN-GRID"), {})
    r53_text = json.dumps(r53, ensure_ascii=False)
    check(r53.get("scope") == "play", "R53-ALIGN-GRID must have scope play")
    for token in ("grid", "Issue #24", "pet width / 16", "192 px pet cap", "11.61", "faint 1 px lines",
                  "resting top-left pixel edge", "layoutGrid()", "--px", "--grid-x", "--grid-y",
                  "--floor-bottom", "#gameLcd::after", "44 x 5 pet-pixel cells", "rim base", "bowl 4",
                  "pillow 5", "ball 3", "3, 3 and 2 on phones", "props", "stand on the floor",
                  "rhythm dots", "care meter", "corner badges", "visual only", "no sprite is added", "126",
                  "Sprite demo is unchanged"):
        check(token in r53_text, f"R53-ALIGN-GRID must state: {token}")
    for token in ('id="gameLcd" data-props="0" data-lineage="dawn" data-bowl="0" data-pillow="0" data-ball="0" data-asleep="0" data-daycare="0"',
                  "/* R53: the Play screen grid is one pet pixel per cell, lined up with the pet's resting pixels (visual only). */",
                  ".game-lcd::after {",
                  "background-size: var(--px, 12px) var(--px, 12px);",
                  "background-position: var(--grid-x, 0px) var(--grid-y, 0px);",
                  "linear-gradient(180deg, rgba(43, 47, 58, .07) 1px, transparent 1px),",
                  "linear-gradient(90deg, rgba(43, 47, 58, .07) 1px, transparent 1px);",
                  "/* R53: the floor and its items use whole pet-pixel cells on the screen grid. */",
                  ".game-floor::after {",
                  "height: var(--floor-bottom, 0px); background: #e6cc94;",
                  "/* R53: the props sit on whole pet-pixel cells and stand on the floor. */",
                  "position: absolute; display: none; width: calc(var(--px, 12px) * 4); height: auto;",
                  ".floor-bowl { right: calc(50% - var(--px, 12px) * 10); width: calc(var(--px, 12px) * 3); }",
                  ".floor-pillow { left: calc(50% - var(--px, 12px) * 2); width: calc(var(--px, 12px) * 3); }",
                  ".floor-ball { left: calc(50% - var(--px, 12px) * 5); width: calc(var(--px, 12px) * 2); }",
                  ".game-props .prop { width: calc(var(--px, 12px) * 3); }",
                  ".prop-rattle { left: calc(50% - var(--px, 12px) * 14); }",
                  ".prop-plant, .prop-window { right: calc(50% - var(--px, 12px) * 13); }",
                  ".prop-window { top: var(--grid-y, 0px); }",
                  "const GRID = F.grid;",
                  "// R53: the Play screen grid is one pet pixel per cell, lined up with the pet's resting pixels, the floor and the props.",
                  "function layoutGrid() {",
                  "const petW = Math.min(contentW * 0.6, GRID.petCapPx);",
                  "const px = petW / GRID.petCells;",
                  'lcd.style.setProperty("--px", px.toFixed(3) + "px");',
                  'lcd.style.setProperty("--grid-x", gridX.toFixed(3) + "px");',
                  'lcd.style.setProperty("--grid-y", gridY.toFixed(3) + "px");',
                  'lcd.style.setProperty("--floor-bottom", floorBottom.toFixed(3) + "px");',
                  "layoutGrid(); // R53: the screen grid follows the display size.",
                  "layoutGrid(); // R53: size the screen grid to the pet's pixels.",
                  'window.addEventListener("resize", layoutGrid);',
                  "if (window.ResizeObserver) new ResizeObserver(layoutGrid).observe(lcd);",
                  'GRID.tip,'):
        check(token in html, f"Play page must implement the align grid wiring: {token}")
    check(html.count("function layoutGrid()") == 1, "layoutGrid() must appear once in the page")
    check(html.find("function layoutGrid()") < html.find("function renderGame()"),
          "layoutGrid() must be defined before renderGame()")
    check(html.count("linear-gradient(180deg, rgba(43, 47, 58, .07) 1px, transparent 1px)") == 1,
          "the Play grid lines must appear once in the page")
    check("### Added in this pass (align the screen grid with the pet pixels)" in rules_md,
          "RULES.md must record the align grid pass")
    check("tamaphony-v38" in rules_md, "RULES.md must state the align grid cache version tamaphony-v38")
    for token in ("R53-ALIGN-GRID", "grid", "Issue #24", "pet pixel", "192 px pet cap", "11.61",
                  "layoutGrid()", "--px", "--grid-x", "--grid-y", "--floor-bottom", "#gameLcd::after",
                  "44 x 5", "rim base", "floor items", "props", "stand on the floor", "rhythm dots",
                  "care meter", "corner badges", "visual only", "126", "Sprite demo is unchanged",
                  "tamaphony-v38"):
        check(token in rules_md, f"RULES.md must describe the align grid details: {token}")
    check("Align the screen grid with the pet pixels" in backlog and
          "[#24](https://github.com/treytomes/tamaphony/issues/24)" in backlog,
          "BACKLOG.md must record the align grid task with Issue #24")
    check("- [ ] **Align the screen grid with the pet pixels**" not in backlog,
          "BACKLOG.md must not keep the align grid idea in the open ideas")

    # ---- Dim the screen during sleep (R54, Issue #25) ----------------------
    sleep_dim = facts.get("sleepDim", {})
    for key in ("issue", "element", "attribute", "showsWhen", "veil", "veilZIndex", "veilBackground", "veilBlend",
                "layers", "meterZIndex", "zzzZIndex", "transition", "respectsReducedMotion", "ui", "visualOnly",
                "tip", "note"):
        check(key in sleep_dim, f"sleepDim fact is missing {key}")
    check(sleep_dim.get("issue") == 25, "sleepDim must record Issue #25")
    check(sleep_dim.get("element") == "gameLcd" and sleep_dim.get("attribute") == "data-asleep",
          "sleepDim must use #gameLcd and data-asleep")
    check("not sick" in sleep_dim.get("showsWhen", "") and "Zzz" in sleep_dim.get("showsWhen", ""),
          "sleepDim.showsWhen must use the asleep check shared with the pillow and the Zzz mark")
    check(sleep_dim.get("veil") == ".game-lcd::before" and sleep_dim.get("veilZIndex") == 3,
          "sleepDim must draw the night veil on .game-lcd::before at z-index 3")
    check(sleep_dim.get("veilBackground") ==
          "radial-gradient(circle at 50% 46%, rgba(22, 32, 66, .08) 0, rgba(22, 32, 66, .22) 100%)",
          "sleepDim.veilBackground must give the soft night radial gradient")
    check(sleep_dim.get("veilBlend") == "multiply", "sleepDim.veilBlend must be multiply")
    check(sleep_dim.get("layers") == {"grid": 0.5, "room": 0.55, "floor": 0.55, "props": 0.55},
          "sleepDim.layers must dim the grid to .5 and the room, floor and props to .55")
    check(sleep_dim.get("meterZIndex") == 4 and sleep_dim.get("zzzZIndex") == 4,
          "sleepDim must keep the care meter and Zzz mark above the veil at z-index 4")
    check(sleep_dim.get("transition") == "opacity .7s ease", "sleepDim.transition must be opacity .7s ease")
    check(sleep_dim.get("respectsReducedMotion") is True and sleep_dim.get("visualOnly") is True,
          "sleepDim must respect reduced motion and be visual only")
    check(sleep_dim.get("ui") == {
          "zzz": "stays visible above the night veil",
          "sickBlink": "stays clear: a sick pet is not asleep, so the dim hides and the red border blink is unchanged",
          "lcdColors": "soft on every LCD color",
          "reducedMotion": "instant dim with no transition; the Zzz float and sleep breathe turn off"},
          "sleepDim.ui must state the Zzz, sick blink, LCD color and reduced motion checks")
    check("When the pet sleeps, the screen dims like a night light: the grid and room go soft, the Zzz mark stays visible, and the screen comes back when the pet wakes."
          in sleep_dim.get("tip", ""), "sleepDim.tip must state the sleep dim sentence")
    for token in ("Issue #25", "#gameLcd", "data-asleep", "night veil", ".game-lcd::before", "z-index 3",
                  "multiply blend", "rgba(22, 32, 66, .08)", "rgba(22, 32, 66, .22)", "opacity .5", ".55",
                  "Zzz mark", "care meter", "z-index 4", "comes back to normal", "egg", "angel", "sick blink",
                  "red border blink", "every LCD color", "prefers-reduced-motion: reduce", "Zzz float",
                  "sleep breathe", "visual only", "no sleep timer, Care, Joy, grade, growth, save field, sound or sprite change",
                  "no sprite is added", "126", "Sprite demo is unchanged"):
        check(token in sleep_dim.get("note", ""), f"sleepDim.note must state: {token}")
    r54 = next((r for r in rules["rules"] if r["id"] == "R54-SLEEP-DIM"), {})
    r54_text = json.dumps(r54, ensure_ascii=False)
    check(r54.get("scope") == "play", "R54-SLEEP-DIM must have scope play")
    for token in ("sleepDim", "Issue #25", "data-asleep", "#gameLcd", "not sick", "Zzz mark", "night veil",
                  ".game-lcd::before", "z-index 3", "multiply blend", "rgba(22, 32, 66, .08)", "rgba(22, 32, 66, .22)",
                  "#gameLcd::after", "opacity .5", ".55", "care meter", "z-index 4", "comes back to normal",
                  "egg", "angel", "sick blink", "red border blink", "every LCD color",
                  "prefers-reduced-motion: reduce", "Zzz float", "sleep breathe", "visual only",
                  "no sleep timer, Care, Joy, grade, growth, save field, sound or sprite change",
                  "no sprite is added", "126", "Sprite demo is unchanged"):
        check(token in r54_text, f"R54-SLEEP-DIM must state: {token}")
    for token in ('data-props="0" data-lineage="dawn" data-bowl="0" data-pillow="0" data-ball="0" data-asleep="0" data-daycare="0">',
                  "/* R54: the screen dims during sleep (visual only). The night veil sits above the pet and below the Zzz mark and care meter. */",
                  ".game-lcd::before {",
                  "z-index: 3; pointer-events: none;",
                  "background: radial-gradient(circle at 50% 46%, rgba(22, 32, 66, .08) 0, rgba(22, 32, 66, .22) 100%);",
                  "mix-blend-mode: multiply; opacity: 0; transition: opacity .7s ease;",
                  ".game-lcd::after, .game-home, .game-floor, .game-props { transition: opacity .7s ease; }",
                  '.game-lcd[data-asleep="1"]::before { opacity: 1; }',
                  '.game-lcd[data-asleep="1"]::after { opacity: .5; }',
                  '.game-lcd[data-asleep="1"] .game-home,',
                  '.game-lcd[data-asleep="1"] .game-floor,',
                  '.game-lcd[data-asleep="1"] .game-props { opacity: .55; }',
                  "background: rgba(255, 248, 236, .55); overflow: hidden; z-index: 4;",
                  "/* R54: reduced motion turns the dim transition, the Zzz float and the sleep breathe off. */",
                  ".game-lcd::before, .game-lcd::after, .game-home, .game-floor, .game-props { transition: none; }",
                  ".g-zzz { animation: none; }",
                  ".game-pet.sleeping img { animation: none; }",
                  "const SLEEP_DIM = F.sleepDim;",
                  "// R54: the display dims while the pet sleeps (visual only; a sick, egg or angel pet is never dimmed).",
                  'const asleepNow = asleep ? "1" : "0";',
                  "lcd.dataset.asleep = asleepNow;",
                  'SLEEP_DIM.tip,'):
        check(token in html, f"Play page must implement the sleep dim wiring: {token}")
    check(html.count("const SLEEP_DIM = F.sleepDim;") == 1, "SLEEP_DIM must be read once from the facts")
    check(html.find("const asleepNow = asleep") > html.find("const asleep = g.asleep") and
          html.find("const asleepNow = asleep") < html.find("petWrap.classList.toggle(\"sleeping\", asleep)"),
          "renderGame must set data-asleep right after the asleep check")
    check("### Added in this pass (dim the screen during sleep)" in rules_md,
          "RULES.md must record the sleep dim pass")
    check("tamaphony-v39" in rules_md, "RULES.md must state the sleep dim cache version tamaphony-v39")
    for token in ("R54-SLEEP-DIM", "sleepDim", "Issue #25", "data-asleep", "night veil", "Zzz",
                  "sick blink", "every LCD color", "reduced motion", "126", "Sprite demo is unchanged",
                  "tamaphony-v39"):
        check(token in rules_md, f"RULES.md must describe the sleep dim details: {token}")
    check("Dim the screen during sleep" in backlog and
          "[#25](https://github.com/treytomes/tamaphony/issues/25)" in backlog,
          "BACKLOG.md must record the sleep dim task with Issue #25")
    check("- [ ] **Dim the screen during sleep**" not in backlog,
          "BACKLOG.md must not keep the sleep dim idea in the open ideas")

    # ---- Version 1.3.0 release and room props ------------------------------
    check("### Version 1.3.0 (release tag)" in rules_md,
          "RULES.md must record the v1.3.0 release")
    for token in ("Version bump for release v1.3.0", "versionCode` is 4", "TamaphonyAndroid/1.3.0",
                  "tamaphony-1.3.0.apk", "v1.3.0", "tamaphony-v33", "room props",
                  "136 bundled assets"):
        check(token in rules_md, f"RULES.md must describe the v1.3.0 release details: {token}")

    # ---- Version 1.2.0 release and Play screen look -------------------------
    check("### Version 1.2.0 (release tag)" in rules_md,
          "RULES.md must record the v1.2.0 release")
    check("tamaphony-v31" in rules_md, "RULES.md must state the v1.2.0 cache version tamaphony-v31")
    for token in ("Version bump for release v1.2.0", "versionCode` is 3", "TamaphonyAndroid/1.2.0",
                  "tamaphony-1.2.0.apk", "v1.2.0", "tamaphony-v31", "pink toy shell",
                  "136 bundled assets"):
        check(token in rules_md, f"RULES.md must describe the v1.2.0 release details: {token}")
    check("Play screen: border back, pink toy shell gone" in rules_md,
          "RULES.md must describe the Play screen look in v1.2.0")
    for token in ("558 px", "338 px", "192 px", "4 px", "14 px", "12 px", "alarm",
                  "#b84141", "Sprite demo is unchanged", "126"):
        check(token in rules_md, f"RULES.md must describe the Play screen look details: {token}")
    for token in (".game-device .keys { display: none; }",
                  "background: none; border: 0; border-radius: 0; box-shadow: none;",
                  "border: 4px solid var(--ink); border-radius: 14px;",
                  "box-shadow: inset 0 4px 0 rgba(43, 47, 58, .16), inset 0 0 0 3px rgba(255, 255, 255, .3);",
                  ".game-lcd.sick { animation: alarm .5s steps(2, end) infinite; }",
                  "width: min(60%, 192px);",
                  "border: 4px solid var(--ink); border-radius: 12px;"):
        check(token in html, f"Play page must keep the v1.2.0 display rules: {token}")
    check("alarm-screen" not in html, "Play page must use the border alarm, not the removed alarm-screen blink")
    check("the pink toy shell and its keys are gone" in readme,
          "README must describe the v1.2.0 Play screen look")

    # ---- Normal Android app shell (R55, Issue #26) --------------------------
    app_shell = facts.get("appShell", {})
    for key in ("issue", "topBarPx", "bottomBarPx", "tapTargetPx", "tabs", "menu", "portraitMaxPx", "wideMaxPx",
                "play", "pet", "guide", "angelAction", "confirmBeforeClearingLivingPet", "spriteDemo", "clock",
                "visualOnly", "tip", "note"):
        check(key in app_shell, f"appShell fact is missing {key}")
    check(app_shell.get("issue") == 26, "appShell must record Issue #26")
    check(app_shell.get("tabs") == ["Play", "Pet", "Guide"], "appShell tabs must be Play, Pet and Guide")
    check(app_shell.get("topBarPx") == 56 and app_shell.get("bottomBarPx") == 64 and app_shell.get("tapTargetPx") == 48,
          "appShell bars must be 56 px and 64 px with 48 px tap targets")
    check(app_shell.get("portraitMaxPx") == 560 and app_shell.get("wideMaxPx") == 960,
          "appShell content widths must be 560 px portrait and 960 px wide")
    check(app_shell.get("menu") == ["Sprite demo", "Download for Android"],
          "appShell menu must hold Sprite demo and Download for Android")
    r55 = next((r for r in rules["rules"] if r["id"] == "R55-APP-SHELL"), {})
    check(r55.get("scope") == "both", "R55-APP-SHELL must have scope both")
    r55_text = json.dumps(r55, ensure_ascii=False)
    for token in ("appShell (Issue #26)", "56 px top bar", "64 px bottom bar", "3 tabs (Play, Pet, Guide)",
                  "48 px tap targets", "560 px", "960 px", "in-android-app", "#menuBtn", "#appMenu",
                  "Sprite demo", "Download for Android",
                  "does not scroll at 360 x 640, 390 x 844, 412 x 915 or 640 x 360 landscape",
                  "Start fresh", "New egg", "confirm", "Guide screen", "Hatch a new egg",
                  "only Sprite demo pauses the clock", "leaving Play ends an active rhythm round", "126"):
        check(token in r55_text, f"R55-APP-SHELL must state: {token}")
    play_html = html.split('id="playView"')[1].split('id="petView"')[0]
    guide_html = html.split('id="guideView"')[1].split('id="demoView"')[0]
    for token in ('id="playView" class="view screen"', 'id="petView" class="view screen"',
                  'id="guideView" class="view screen"', 'id="demoView" class="view screen"',
                  'id="tabPlay"', 'id="tabPet"', 'id="tabGuide"', 'id="menuBtn"', 'id="appMenu"',
                  'id="menuDemo"', 'id="gameAndroidLink"', 'href="android.html"', 'class="menu-item game-android"',
                  'id="gameHatch"', 'id="newEggConfirm"', 'id="newEggCancel"', 'id="newEggOk"',
                  'id="petMemories"', 'id="gameTraitBaby"', 'id="gameTraitChild"', 'id="gameTraitTeen"',
                  'id="gameFresh"', 'data-game-egg="egg-dawn"', 'data-game-egg="egg-moss"', 'data-game-egg="egg-star"',
                  'id="gameLesson"', 'id="gameMemory"', 'id="gameStageAvg"', 'id="petSummary"', 'id="petAge"',
                  'id="petMemoriesEmpty"', 'id="gameStageAvg"', 'id="gameStatus"',
                  'function fitStage()', '--device-w', 'function showView(name)', 'body.classList.toggle("in-demo"',
                  'function renderMemories()', 'function askNewEgg(',
                  "Use the Play, Pet and Guide tabs at the bottom; Sprite demo and the Android download are in the top menu."):
        check(token in html, f"lcd-demo.html must contain: {token}")
    for token in ('id="gameTip"', 'id="gameLesson"', 'id="gameMemory"', 'id="gameFresh"', 'class="game-egg',
                  'class="menu-item game-android"', 'id="gameAndroidLink"'):
        check(token not in play_html, f"Play view must not show: {token}")
    check('id="gameTip"' in guide_html, "the Guide view must hold the full tip")
    for token in ('class="guide-card"', 'id="gameTip"', "+ care over time, + a little joy", "+ joy, costs a little care"):
        check(token in guide_html, f"Guide view must contain: {token}")
    for token in (".in-android-app .game-android { display: none !important; }", "body.in-demo .bottombar { display: none; }",
                  "height: var(--topbar-h);", "height: var(--bottombar-h);", "grid-auto-rows: max-content;"):
        check(token in html, f"lcd-demo.html must keep the app shell style: {token}")
    check("### Started in this pass (optional decision trace, Issue #35)" in rules_md,
          "RULES.md must record the optional decision trace pass")
    for token in ("Sim.createTrace", "context.trace", "test_trace.js", "descriptive", "evaluated"):
        check(token in rules_md, f"RULES.md must describe the decision trace: {token}")
    check("### Started in this pass (simulation slice, Issue #33)" in rules_md,
          "RULES.md must record the simulation slice pass")
    for token in ("simulation.js", "Sim.step", "Care sampling", "growth", "coincide"):
        check(token in rules_md, f"RULES.md must describe the simulation slice: {token}")
    check("### Started in this pass (Play tick slice, Issue #33)" in rules_md,
          "RULES.md must record the second simulation slice pass")
    for token in ("second slice", "sickness", "angel", "sleep", "gift", "attention call",
                  "events", "tamaphony-v48"):
        check(token in rules_md, f"RULES.md must describe the Play tick slice: {token}")
    for token in ("R11-SICK", "R12-ANGEL", "R26-SLEEP-START", "R24-CALL-SULK", "R22-ATTENTION-CALL",
                  "facts.sleep.joyRefillPerSecond", "facts.attentionCall.giveUpSeconds",
                  "traitEffectFor", "sick-recovered"):
        check(token in sim_src, f"simulation.js must own the Play tick phase: {token}")
    for token in ("g.zeroTime += dt", "g.sleepiness + dt", "recordPageTrace"):
        check(token not in html, f"the Play page must not keep the old tick implementation: {token}")
    for token in ("second slice", "tamaphony-v48"):
        check(token in readme, f"README must describe the Play tick slice: {token}")
    check("### Added in this pass (one web build, Issue #29)" in rules_md,
          "RULES.md must record the one web build pass")
    for token in ("build_web.py", "--sync-site", "--check", "test_web_build.py", "web.yml", "tamaphony-v48"):
        check(token in rules_md, f"RULES.md must describe the one web build details: {token}")
    check("### Added in this pass (normal Android app shell)" in rules_md,
          "RULES.md must record the normal Android app shell pass")
    check("tamaphony-v48" in rules_md, "RULES.md must state the current cache version tamaphony-v48")
    for token in ("R55-APP-SHELL", "appShell", "Issue #26", "56 px top bar", "64 px bottom bar",
                  "Play, Pet and Guide", "Hatch a new egg", "#newEggConfirm", "tamaphony-v48"):
        check(token in rules_md, f"RULES.md must describe the app shell details: {token}")
    check("Redesign the app shell for a normal Android app look" in backlog and
          "[#26](https://github.com/treytomes/tamaphony/issues/26)" in backlog,
          "BACKLOG.md must record the app shell task with Issue #26")
    for token in ("R55-APP-SHELL", "appShell", "Issue #26", "tamaphony-v48", "Play, Pet and Guide", "normal Android app"):
        check(token in readme, f"README must describe the app shell: {token}")
    for token in ("- App shell:", "Hatch a new egg", "chapter" if False else "Sprite demo opens only from the menu"):
        check(token in readme, f"README must describe the app shell use: {token}")

    # ---- Executable rule pilot (R20, Issue #36) ----------------------------
    pilot = facts.get("rulePilot", {})
    for key in ("issue", "rule", "definition", "phase", "order", "canonicalRate",
                "operations", "traceRuleRef", "outcome", "note"):
        check(key in pilot, f"rulePilot fact is missing {key}")
    check(pilot.get("issue") == 36, "rulePilot must record Issue #36")
    check(pilot.get("rule") == "R20-MESS-DRAIN", "rulePilot must name R20-MESS-DRAIN")
    check(pilot.get("definition") == "simulation.js", "rulePilot definition must be simulation.js")
    check(pilot.get("phase") == "mess", "rulePilot phase must be mess")
    check(pilot.get("order") == ["decay", "mess", "digest"],
          "rulePilot order must be decay, mess and digest")
    check(pilot.get("canonicalRate") == "mess.joyDecayExtraPerSecond",
          "rulePilot canonicalRate must be mess.joyDecayExtraPerSecond")
    check(pilot.get("operations") == ["isTrue", "isFalse", "oneOf", "gt", "subtractClamped"],
          "rulePilot operations must be the fixed small operation set")
    check(pilot.get("traceRuleRef") == "executable", "rulePilot traceRuleRef must be executable")
    check("clearer and easier to test" in pilot.get("outcome", ""),
          "rulePilot.outcome must record that the pilot is clearer and easier to test")
    r20 = next((r for r in rules["rules"] if r["id"] == "R20-MESS-DRAIN"), {})
    r20_text = json.dumps(r20, ensure_ascii=False)
    check(r20.get("phase") == "mess" and r20.get("executable") == "simulation.js",
          "R20-MESS-DRAIN must record its mess phase and simulation.js executable definition")
    for token in ("pet.dirty is true", "pet.asleep is false",
                  "pet.stage is one of baby, child, teen, adult",
                  "joy > facts.gauges.joy.min (0)",
                  "phase mess: joy -= facts.mess.joyDecayExtraPerSecond (1) * elapsed, clamped at facts.gauges.joy.min (0), after decay and before digest",
                  "simulation.js (structured rule R20-MESS-DRAIN)"):
        check(token in r20_text, f"R20-MESS-DRAIN must state the structured rule detail: {token}")
    for token in ('"R20-MESS-DRAIN"', 'phase: "mess"', 'after: "decay"', 'before: "digest"',
                  'rate: "facts.mess.joyDecayExtraPerSecond"', 'floor: "facts.gauges.joy.min"',
                  'op: "subtractClamped"', 'ruleRef: "executable"', "function evaluateRule",
                  "function applyRuleEffect", "function describeRule"):
        check(token in sim_src, f"simulation.js must define the executable R20 rule detail: {token}")
    check("new Function" not in sim_src and "eval(" not in sim_src and "require(" not in sim_src,
          "simulation.js must not use eval, new Function or a new dependency")
    check("MESS_JOY_DECAY" not in html,
          "the Play page must not keep a second mess drain implementation")
    check("### Started in this pass (executable rule pilot, Issue #36)" in rules_md,
          "RULES.md must record the executable rule pilot pass")
    for token in ("R20-MESS-DRAIN", "RULE_DEFINITIONS", "evaluateRule", "describeRule",
                  'ruleRef: "executable"', "Clearer and easier to test", "test_r20_rule.js",
                  "MESS_JOY_DECAY", "tamaphony-v48"):
        check(token in rules_md, f"RULES.md must describe the executable rule pilot: {token}")
    check("Pilot one executable JavaScript rule using the existing dirty-pet Joy penalty" in backlog and
          "[#36](https://github.com/treytomes/tamaphony/issues/36)" in backlog,
          "BACKLOG.md must record the executable rule pilot task with Issue #36")
    for token in ("test_r20_rule.js", "rulePilot", "Issue #36", "structured executable rule", "tamaphony-v48"):
        check(token in readme, f"README must describe the executable rule pilot: {token}")

    # ---- Version 2.1.0 release ---------------------------------------------
    check("### Version 2.1.0 (release tag)" in rules_md,
          "RULES.md must record the v2.1.0 release")
    for token in ("Version bump for release v2.1.0", "versionCode` is 7", "TamaphonyAndroid/2.1.0",
                  "tamaphony-2.1.0.apk", "v2.1.0", "tamaphony-v48", "137 assets"):
        check(token in rules_md, f"RULES.md must describe the v2.1.0 release details: {token}")

    # ---- Version 1.4.0 release (app shell) ---------------------------------
    check("### Version 1.4.0 (release tag)" in rules_md,
          "RULES.md must record the v1.4.0 release")
    for token in ("Version bump for release v1.4.0", "versionCode` is 5", "TamaphonyAndroid/1.4.0",
                  "tamaphony-1.4.0.apk", "v1.4.0", "tamaphony-v40", "app shell",
                  "136 bundled assets"):
        check(token in rules_md, f"RULES.md must describe the v1.4.0 release details: {token}")

    # ---- Persistent mess call (R56, Issue #30) ------------------------------
    for key in ("issue", "rule", "priority", "persistent", "clearsOn", "noSulk", "noAnswer", "saveField", "tip", "note"):
        check(key in mess_call, f"messCall fact is missing {key}")
    check(mess_call.get("priority") == ["hungry", "mess", "bored"],
          "messCall.priority must be hungry, mess, bored")
    check(mess_call.get("persistent") is True, "messCall.persistent must be true")
    check(mess_call.get("noSulk") is True and mess_call.get("noAnswer") is True,
          "messCall must record no sulk and no answer")
    check(mess_call.get("saveField") == "messAwakeTime", "messCall.saveField must be messAwakeTime")
    check("100 s awake" in mess_call.get("tip", "") and "clean" in mess_call.get("tip", ""),
          "messCall.tip must describe the mess call")
    for token in ("Issue #30", "messAwakeTime", "hungry > mess > bored", "R21", "R20", "offline", "Sprite demo"):
        check(token in mess_call.get("note", ""), f"messCall.note must state: {token}")
    r56 = next((r for r in rules["rules"] if r["id"] == "R56-MESS-CALL"), {})
    r56_text = json.dumps(r56, ensure_ascii=False)
    check(r56.get("scope") == "play", "R56-MESS-CALL must have scope play")
    for token in ("R56-MESS-CALL", "mess.callAfterAwakeSeconds (100)", "messAwakeTime",
                  "priority", "hungry", "bored", "attentionCall.giveUpSeconds", "never sulks",
                  "R21", "R29", "replay_interface.js"):
        check(token in r56_text, f"R56-MESS-CALL must state: {token}")
    for token in ("pet.messAwakeTime", "facts.mess.callAfterAwakeSeconds", "R56-MESS-CALL",
                  "facts.gauges.care.warnBelow", "facts.gauges.joy.warnBelow"):
        check(token in sim_src, f"simulation.js must implement the mess call detail: {token}")
    for token in ('const MESS_CALL_AFTER = F.mess.callAfterAwakeSeconds', 'const MESS_CALL = F.messCall',
                  'MESS_CALL.tip', 'messAwakeTime: pet.messAwakeTime', 's.messAwakeTime',
                  'g.messAwakeTime = 0', 'clearCallIfSatisfied()',
                  'callNote = calling && g.callReason !== "mess"',
                  'if (g.callReason === "hungry" || g.callReason === "bored")',
                  'if (callReason === "mess" && (!dirty || messAwakeTime < MESS_CALL_AFTER)) callReason = "";'):
        check(token in html, f"lcd-demo.html must implement the mess call detail: {token}")
    replay_src = read(os.path.join(HERE, "replay_interface.js"))
    for token in ('"messAwakeTime"', "facts.mess.callAfterAwakeSeconds",
                  "must be 0 while the pet is clean", "must be 0 in stage",
                  "cannot be mess", "must be 0 during a mess call"):
        check(token in replay_src, f"replay_interface.js must implement the mess call detail: {token}")
    for fname, token in (("test_simulation.js", "persistent mess call starts at 100 dirty awake seconds"),
                         ("test_trace.js", "R56-MESS-CALL"),
                         ("test_replay.js", "dirty mess call snapshot replays"),
                         ("test_gameplay.js", "persistent mess call on the real Play page")):
        check(token in read(os.path.join(HERE, fname)), f"{fname} must test the persistent mess call")
    check("### Started in this pass (mess call, Issue #30)" in rules_md,
          "RULES.md must record the mess call pass")
    for token in ("R56-MESS-CALL", "messCall", "Issue #30", "messAwakeTime", "hungry > mess > bored",
                  "100 s awake", "Sprite demo", "tamaphony-v48"):
        check(token in rules_md, f"RULES.md must describe the mess call details: {token}")
    check("Call after 100 dirty awake seconds" in backlog and
          "[#30](https://github.com/treytomes/tamaphony/issues/30)" in backlog,
          "BACKLOG.md must record the mess call task with Issue #30")
    for token in ("R56-MESS-CALL", "messCall", "Issue #30", "messAwakeTime", "hungry > mess > bored",
                  "tamaphony-v48"):
        check(token in readme, f"README must describe the mess call: {token}")
    check("tamaphony-v63" in sw, "sw.js must use the current cache tamaphony-v63")

    # ---- Optional pet naming (R57, Issue #43) -----------------------------
    pet_identity = facts.get("petIdentity", {})
    for key in ("issue", "maxNameLength", "maxIdLength", "defaults", "fallbackName",
                "nameAtHatch", "nameOnPetScreen", "forcedPrompt", "tip", "note"):
        check(key in pet_identity, f"petIdentity fact is missing {key}")
    check(pet_identity.get("issue") == 43, "petIdentity must record Issue #43")
    check(pet_identity.get("maxNameLength") == 20 and pet_identity.get("maxIdLength") == 64,
          "petIdentity must cap names at 20 characters and ids at 64")
    check(pet_identity.get("defaults") == {"egg-dawn": "Dawn", "egg-moss": "Moss", "egg-star": "Star"},
          "petIdentity defaults must be Dawn, Moss and Star")
    check(pet_identity.get("fallbackName") == "Friend", "petIdentity fallback name must be Friend")
    check(pet_identity.get("nameAtHatch") is True and pet_identity.get("nameOnPetScreen") is True and
          pet_identity.get("forcedPrompt") is False,
          "petIdentity must offer Name at hatch and on the Pet screen with no forced prompt")
    for token in ("Issue #43", "optional", "Dawn", "Moss", "Star", "Name button", "hatch",
                  "Pet screen", "Skip", "no prompt", "petId", "name", "separate", "growth",
                  "reload", "memories", "angel", "Older saves", "export", "Sprite demo",
                  "tamaphony-v49"):
        check(token in pet_identity.get("note", ""), f"petIdentity.note must state: {token}")
    r57 = next((r for r in rules["rules"] if r["id"] == "R57-PET-IDENTITY"), {})
    r57_text = json.dumps(r57, ensure_ascii=False)
    check(r57.get("scope") == "play", "R57-PET-IDENTITY must have scope play")
    for token in ("R57-PET-IDENTITY", "petIdentity", "Issue #43", "petId", "name",
                  "separate from egg, sprite, lineage, stage and path", "Dawn", "Moss", "Star",
                  "No prompt", "Name button", "Pet screen", "Save and Skip", "20", "Older saves",
                  "replay_interface.js", "Sprite demo", "tamaphony-v49"):
        check(token in r57_text, f"R57-PET-IDENTITY must state: {token}")
    for token in ('const IDENTITY = F.petIdentity;', 'let petIdSeq = 0;', 'let nameOpen = false;',
                  'function defaultPetName(egg)', 'function cleanPetName(raw)', 'function normalizePetName(raw, egg)',
                  'function newPetId(egg)', 'function currentPetName()', 'function openNameEditor()',
                  'function closeNameEditor()', 'function savePetName()', 'name: currentPetName(),',
                  'petId: pet.petId,', 'name: pet.name,', 'cleanPetName(s.name) || shortName(sprite)',
                  'petId: newPetId(id),', 'name: defaultPetName(id),', 'currentPetName();',
                  'id="gameNameBtn"', 'id="petNameBtn"', 'id="nameEditor"', 'id="nameInput"',
                  'id="nameSave"', 'id="nameSkip"', 'class="name-pop"', 'class="name-btn"',
                  'R57: pet identity'):
        check(token in html, f"lcd-demo.html must implement the pet identity wiring: {token}")
    check(html.count('id="nameEditor"') == 1, "the name editor must appear once in the page")
    for token in ('"petId"', '"name"', 'const identity = facts.petIdentity;', 'cleanedPetId',
                  'cleanedName', 'identity.maxNameLength', 'identity.maxIdLength'):
        check(token in replay_src, f"replay_interface.js must implement the identity detail: {token}")
    for fname, token in (("test_gameplay.js", "optional name at hatch and on the Pet screen"),
                         ("test_gameplay.js", "new eggs get distinct petIds"),
                         ("test_replay.js", "long name"),
                         ("test_replay.js", "legacy save keeps its current visible short form name"),
                         ("test_trace.js", "pet-dawn-trace"),
                         ("test_r20_rule.js", "pet-dawn-r20")):
        check(token in read(os.path.join(HERE, fname)), f"{fname} must test pet identity: {token}")
    check("### Started in this pass (optional pet naming, Issue #43)" in rules_md,
          "RULES.md must record the optional pet naming pass")
    for token in ("R57-PET-IDENTITY", "petIdentity", "Issue #43", "optional", "Dawn", "Moss", "Star",
                  "Name button", "Pet screen", "Skip", "no prompt", "petId", "name", "growth", "reload",
                  "memories", "angel", "older saves", "export", "Sprite demo", "126", "tamaphony-v49"):
        check(token in rules_md, f"RULES.md must describe the pet identity details: {token}")
    check("Optional pet naming" in backlog and
          "[#43](https://github.com/treytomes/tamaphony/issues/43)" in backlog,
          "BACKLOG.md must record the optional pet naming task with Issue #43")
    for token in ("R57-PET-IDENTITY", "petIdentity", "Issue #43", "optional pet naming", "petId",
                  "name", "Name button", "hatch", "Pet screen", "Skip", "no prompt", "older saves",
                  "export", "Sprite demo", "tamaphony-v49"):
        check(token in readme, f"README must describe the optional pet naming: {token}")

    # ---- Save files, preview and recovery copies (R58, Issue #44) ----------
    sf_src = read(os.path.join(HERE, "save_files.js"))
    test_sf_src = read(os.path.join(HERE, "test_save_files.js"))
    main_java = read(os.path.join(android_dir, "app", "src", "main", "java", "com", "treytomes", "tamaphony", "MainActivity.java"))
    save_facts = facts.get("saveFiles", {})
    check(save_facts.get("format") == "tamaphony-save" and save_facts.get("formatVersion") == 1,
          "saveFiles format must be tamaphony-save version 1")
    check(save_facts.get("maxFileBytes") == 262144 and save_facts.get("maxSnapshots") == 3,
          "saveFiles must cap files at 262144 bytes and keep at most 3 recovery copies")
    check(save_facts.get("recoveryKey") == "tamaphony-recovery-v1" and
          save_facts.get("pendingKey") == "tamaphony-save-pending-v1",
          "saveFiles must name the recovery store and pending marker")
    for token in ("Issue #44", "Grown-up area", "tamaphony-save", "Cancel", "Replace pet",
                  "tamaphony-recovery-v1", "tamaphony-save-pending-v1", "interrupted write",
                  "unavailable storage", "Android", "offline", "126", "tamaphony-v50"):
        check(token in save_facts.get("note", ""), f"saveFiles.note must state: {token}")
    r58 = next((r for r in rules["rules"] if r["id"] == "R58-SAVE-FILES"), {})
    r58_text = json.dumps(r58, ensure_ascii=False)
    check(r58.get("scope") == "play", "R58-SAVE-FILES must have scope play")
    for token in ("R58-SAVE-FILES", "saveFiles", "Issue #44", "tamaphony-save", "formatVersion",
                  "tamaphony-recovery-v1", "tamaphony-save-pending-v1", "Grown-up area", "Cancel",
                  "Replace pet", "preview", "interrupted write", "unavailable storage", "MainActivity.java",
                  "save_files.js", "test_save_files.js", "126", "tamaphony-v50"):
        check(token in r58_text, f"R58-SAVE-FILES must state: {token}")
    for token in ("tamaphony-save", "MAX_FILE_BYTES", "MAX_SNAPSHOTS", "parseExportText", "rotateRecovery",
                  "buildRecoverySnapshot", "exportFilename", "module.exports"):
        check(token in sf_src, f"save_files.js must contain: {token}")
    for token in ("localStorage", "document.", "window.", "fetch(", "XMLHttpRequest"):
        check(token not in sf_src, f"save_files.js must stay plain logic without: {token}")
    for token in ('<script src="save_files.js"></script>', 'id="menuGrownup"', 'id="grownupView"',
                  'id="savePreview"', 'id="savePreviewCancel"', 'id="savePreviewConfirm"',
                  'id="importFile"', 'id="recoveryList"', 'function exportSaveFile',
                  'function handleImportText', 'function openSavePreview', 'function confirmSavePreview',
                  'function captureRecovery', 'function recoverPendingWrite', "before-new-egg",
                  "before-import", "before-restore", "window.tamaphonyFileResult",
                  "tamaphony-recovery-v1", "tamaphony-save-pending-v1"):
        check(token in html, f"lcd-demo.html must implement the save file wiring: {token}")
    for token in ("versioned export round trip and preview before replacing",
                  "bad, oversized and cancelled files change nothing",
                  "older pet saves migrate inside an imported file",
                  "recovery copies rotate, stay bounded and show in the grown-up area",
                  "restore preview and confirm keep a backup of the current pet",
                  "interrupted writes roll back and recover on open",
                  "unavailable storage keeps the game playable and refuses replacement",
                  "Android bridge and browser handoff",
                  "save file helpers validate and bound recovery data"):
        check(token in test_sf_src, f"test_save_files.js must test: {token}")
    for token in ("onShowFileChooser", "ACTION_OPEN_DOCUMENT", "setAllowContentAccess(true)",
                  "TamaphonyFiles", "ACTION_CREATE_DOCUMENT", "saveFile", "onActivityResult",
                  "openOutputStream"):
        check(token in main_java, f"MainActivity.java must implement the save file handoff: {token}")
    check("save_files.js" in app_gradle and "save_files.js" in android_workflow and
          "test_save_files.js" in web_workflow,
          "Android and web builds must carry save_files.js and test_save_files.js")
    check("### Started in this pass (save files, Issue #44)" in rules_md,
          "RULES.md must record the save files pass")
    for token in ("R58-SAVE-FILES", "saveFiles", "Issue #44", "Grown-up area", "Cancel",
                  "Replace pet", "tamaphony-recovery-v1", "tamaphony-save-pending-v1",
                  "interrupted write", "unavailable storage", "save_files.js", "test_save_files.js",
                  "MainActivity.java", "tamaphony-v50"):
        check(token in rules_md, f"RULES.md must describe the save file details: {token}")
    check("Save files, preview and recovery copies" in backlog and
          "[#44](https://github.com/treytomes/tamaphony/issues/44)" in backlog,
          "BACKLOG.md must record the save file task with Issue #44")
    for token in ("R58-SAVE-FILES", "saveFiles", "Issue #44", "Grown-up area", "Cancel", "Replace pet",
                  "tamaphony-recovery-v1", "tamaphony-save-pending-v1", "save_files.js",
                  "test_save_files.js", "126", "tamaphony-v50"):
        check(token in readme, f"README must describe the save files: {token}")
    for token in ("Issue #44", "onShowFileChooser", "ACTION_OPEN_DOCUMENT", "TamaphonyFiles.saveFile",
                  "ACTION_CREATE_DOCUMENT", "No permission", "138 assets"):
        check(token in android_md, f"files/android/README.md must describe the save file handoff: {token}")

    # ---- Discovery album (R59, Issue #45) ---------------------------------
    album = facts.get("discoveryAlbum", {})
    for key in ("issue", "secretForm", "secretLabel", "secretFamily", "secretFamilyLabel",
                "title", "entryAtNewEgg", "entryAtHatch", "entryAtEvolve", "countOnReload",
                "countInSpriteDemo", "silhouettes", "picturesFirst", "optional", "noFailureWords",
                "totalForms", "perLineage", "tip", "note"):
        check(key in album, f"discoveryAlbum fact is missing {key}")
    check(album.get("issue") == 45, "discoveryAlbum must record Issue #45")
    check(album.get("secretForm") == "adult-monarch", "discoveryAlbum secretForm must be adult-monarch")
    check(album.get("totalForms") == 121 and album.get("perLineage") == 40,
          "discoveryAlbum must record 121 forms and 40 per lineage")
    check(album.get("entryAtNewEgg") is True and album.get("entryAtHatch") is True and
          album.get("entryAtEvolve") is True and album.get("countOnReload") is False and
          album.get("countInSpriteDemo") is False,
          "discoveryAlbum must count new egg, hatch and evolve, not reload or Sprite demo")
    check(album.get("silhouettes") is True and album.get("picturesFirst") is True and
          album.get("optional") is True and album.get("noFailureWords") is True,
          "discoveryAlbum must keep the album optional, pictures first, with silhouettes and no failure wording")
    for token in ("Issue #45", "optional", "once per visit", "reload", "imported or restored",
                  "Sprite demo", "repeat", "shared Monarch", "discovery date", "count", "lineage",
                  "traits", "family progress", "silhouettes", "secret", "surprise", "failure",
                  "tamaphony-collection-v1", "{v:1, forms}", "export", "recovery", "126", "tamaphony-v51"):
        check(token in album.get("note", ""), f"discoveryAlbum.note must state: {token}")
    r59 = next((r for r in rules["rules"] if r["id"] == "R59-DISCOVERY-ALBUM"), {})
    r59_text = json.dumps(r59, ensure_ascii=False)
    check(r59.get("scope") == "play", "R59-DISCOVERY-ALBUM must have scope play")
    for token in ("R59-DISCOVERY-ALBUM", "Issue #45", "optional", "121", "40 per lineage",
                  "once per visit", "reload", "imported or restored", "Sprite demo", "repeat",
                  "shared Monarch", "picture", "silhouettes", "secret", "surprise", "family progress",
                  "failure", "tamaphony-collection-v1", "{v:1, forms}", "test_discovery_album.js",
                  "126", "tamaphony-v51"):
        check(token in r59_text, f"R59-DISCOVERY-ALBUM must state: {token}")
    for token in ("MAX_VISIT_COUNT", "visits", "cleanCollection: cleanCollection", "raw.collection.visits"):
        check(token in sf_src, f"save_files.js must carry the discovery album data: {token}")
    for token in ('id="albumView"', 'id="albumFound"', 'id="albumFamilies"', 'id="albumSummary"',
                  'id="petAlbumBtn"', 'id="menuAlbum"', 'id="albumBack"', 'function buildAlbumForms()',
                  'function recordDiscovery(formId)', 'function renderAlbum()', 'function renderAlbumBadge()',
                  'function loadCollection()', 'function saveCollection(col)', 'ALBUM.tip',
                  'album-silhouette', 'Secret friend', 'petVisits = new Set();'):
        check(token in html, f"lcd-demo.html must implement the discovery album wiring: {token}")
    check("recordDiscovery(g.sprite)" in html, "new egg, hatch and evolve must record discoveries")
    test_da_src = read(os.path.join(HERE, "test_discovery_album.js"))
    for token in ("new egg counts once", "reload does not count", "repeat discoveries share one form",
                  "shared Monarch counts once across lineages", "backups keep discovery dates and counts",
                  "old collection lists migrate", "Sprite demo never counts", "pictures come first",
                  "album is optional", "no failure wording", "121 forms and 40 per lineage"):
        check(token in test_da_src, f"test_discovery_album.js must test: {token}")
    check("test_discovery_album.js" in web_workflow,
          "the web workflow must run test_discovery_album.js")
    check("### Started in this pass (discovery album, Issue #45)" in rules_md,
          "RULES.md must record the discovery album pass")
    for token in ("R59-DISCOVERY-ALBUM", "discoveryAlbum", "Issue #45", "once per visit",
                  "reload", "imported or restored", "Sprite demo", "repeat", "shared Monarch",
                  "discovery date", "family progress", "silhouettes", "secret", "surprise",
                  "failure", "tamaphony-collection-v1", "test_discovery_album.js", "121", "tamaphony-v51"):
        check(token in rules_md, f"RULES.md must describe the discovery album details: {token}")
    check("Discovery album" in backlog and
          "[#45](https://github.com/treytomes/tamaphony/issues/45)" in backlog,
          "BACKLOG.md must record the discovery album task with Issue #45")
    for token in ("R59-DISCOVERY-ALBUM", "discoveryAlbum", "Issue #45", "121", "40 per lineage",
                  "once per visit", "reload", "Sprite demo", "shared Monarch", "pictures first",
                  "silhouettes", "secret", "surprise", "family progress", "failure",
                  "tamaphony-collection-v1", "test_discovery_album.js", "126", "tamaphony-v51"):
        check(token in readme, f"README must describe the discovery album: {token}")

    # ---- Voluntary daycare (R60, Issue #46) ---------------------------------
    daycare_facts = facts.get("daycare", {})
    for key in ("issue", "saveField", "sinceField", "enterLabel", "resumeLabel",
                "restCue", "returnCue", "pauseNeeds", "pauseAge", "pauseGrowth",
                "pauseTimers", "pauseRewards", "pauseActions", "distinctFromSleep",
                "distinctFromOffline", "freshBaselineOnResume", "retroactiveDecay",
                "retroactiveRewards", "persistsAcrossReload", "optional", "shameFree",
                "tip", "note"):
        check(key in daycare_facts, f"daycare fact is missing {key}")
    check(daycare_facts.get("issue") == 46, "daycare must record Issue #46")
    check(daycare_facts.get("saveField") == "daycare" and daycare_facts.get("sinceField") == "daycareSince",
          "daycare must save as daycare and daycareSince")
    for key in ("pauseNeeds", "pauseAge", "pauseGrowth", "pauseTimers", "pauseRewards",
                "pauseActions", "distinctFromSleep", "distinctFromOffline",
                "freshBaselineOnResume", "persistsAcrossReload", "optional", "shameFree"):
        check(daycare_facts.get(key) is True, f"daycare.{key} must be true")
    check(daycare_facts.get("retroactiveDecay") is False and daycare_facts.get("retroactiveRewards") is False,
          "daycare must not grant retroactive decay or rewards")
    for token in ("Issue #46", "explicit", "reversible", "distinct", "sleep", "offline",
                  "freeze", "Care", "Joy", "age", "growth", "timers", "rewards", "reload",
                  "long absence", "retroactive", "fresh time baseline", "savedAt", "Welcome back!",
                  "shame", "Older saves", "existing pets", "new egg", "export", "recovery",
                  "Sprite demo", "126", "tamaphony-v52", "test_daycare.js", "Resume", "resting"):
        check(token in daycare_facts.get("note", ""), f"daycare.note must state: {token}")
    for token in ("Start daycare", "Resume", "Resting at daycare", "Welcome back!"):
        check(token in json.dumps(daycare_facts, ensure_ascii=False), f"daycare facts must state: {token}")
    r60 = next((r for r in rules["rules"] if r["id"] == "R60-DAYCARE"), {})
    r60_text = json.dumps(r60, ensure_ascii=False)
    check(r60.get("scope") == "play", "R60-DAYCARE must have scope play")
    for token in ("R60-DAYCARE", "Issue #46", "explicit", "reversible", "distinct", "sleep",
                  "offline", "freeze", "Care", "Joy", "age", "growth", "timers", "rewards",
                  "daycareSince", "reload", "long absence", "retroactive", "Resume",
                  "fresh time baseline", "Welcome back!", "shame", "existing pets", "older saves",
                  "new egg", "export", "recovery", "Sprite demo", "126", "tamaphony-v52",
                  "test_daycare.js"):
        check(token in r60_text, f"R60-DAYCARE must state: {token}")
    for token in ("pet.daycare === true", "R60"):
        check(token in sim_src, f"simulation.js must freeze a daycare pet: {token}")
    for token in ("daycare", "daycareSince", "OPTIONAL_SNAPSHOT_FIELDS"):
        check(token in replay_src, f"replay_interface.js must carry optional daycare snapshot fields: {token}")
    for token in ('id="gameDaycareBtn"', 'id="gameResume"', 'id="daycareCard"', 'id="petDaycareBtn"',
                  'id="gameDaycare"', 'data-daycare="0"', 'function setDaycare(on, opts)',
                  'function daycareActive()', 'g.daycare === true', 'g.daycare = true;',
                  'g.daycare = false;', 'daycare: pet.daycare === true', 'daycare: false,',
                  'daycare = s.daycare === true', '|| g.daycare === true', 'if (g.daycare !== true)',
                  'if (g.stage === "angel" || g.daycare === true) return;',
                  'if (!g || g.daycare === true) return 0;', 'DAYCARE.tip', 'Resting at daycare',
                  'Welcome back!', 'IN DAYCARE', 'Tap Resume when you are ready.', '"Paused"',
                  'resting', 'daycareCard.hidden', 'action.daycare', 'action.resume', '.g-daycare',
                  '.game-lcd[data-daycare="1"] .gmsg'):
        check(token in html, f"lcd-demo.html must implement the daycare wiring: {token}")
    check('data-daycare="1"' in html, "lcd-demo.html must style the daycare resting cue")
    test_daycare_src = read(os.path.join(HERE, "test_daycare.js"))
    for token in ("freezes needs, age, growth, timers and rewards", "rewards wait until Resume",
                  "persists across close/reopen with a fresh time baseline", "long absence",
                  "repeated toggles", "normal offline behavior outside daycare is unchanged",
                  "existing pets stay compatible", "clear resting and return cues, resume is obvious",
                  "never shames", "no retroactive", "egg through adult"):
        check(token in test_daycare_src, f"test_daycare.js must test: {token}")
    check("test_daycare.js" in web_workflow, "the web workflow must run test_daycare.js")
    check("### Started in this pass (daycare, Issue #46)" in rules_md,
          "RULES.md must record the daycare pass")
    for token in ("R60-DAYCARE", "daycare", "Issue #46", "explicit", "reversible", "distinct",
                  "sleep", "offline", "freeze", "long absence", "retroactive",
                  "fresh time baseline", "Welcome back!", "shame", "Resume", "resting",
                  "existing pets", "test_daycare.js", "tamaphony-v52", "126"):
        check(token in rules_md, f"RULES.md must describe the daycare details: {token}")
    check("Voluntary daycare" in backlog and
          "[#46](https://github.com/treytomes/tamaphony/issues/46)" in backlog,
          "BACKLOG.md must record the daycare task with Issue #46")
    for token in ("R60-DAYCARE", "daycare", "Issue #46", "explicit", "reversible", "distinct",
                  "sleep", "offline", "freeze", "long absence", "retroactive",
                  "fresh time baseline", "Welcome back!", "shame", "test_daycare.js",
                  "tamaphony-v52", "126"):
        check(token in readme, f"README must describe the daycare: {token}")

    # ---- Adult hobby and keepsakes (R61, Issue #48) --------------------------
    hobby_facts = facts.get("hobby", {})
    for key in ("issue", "kind", "name", "saveField", "unlockStage", "strokes",
                "strokeSeconds", "sessionSeconds", "keepsakeEvery", "keepsakeName",
                "joyGain", "startLabel", "pauseLabel", "continueLabel", "activeCue",
                "pausedCue", "doneMessage", "keepsakeMessage", "repeatable",
                "dailyStreak", "runOffline", "persistsAcrossReload", "duplicateRewards",
                "optional", "noMistakes", "tip", "note"):
        check(key in hobby_facts, f"hobby fact is missing {key}")
    check(hobby_facts.get("issue") == 48, "hobby must record Issue #48")
    check(hobby_facts.get("kind") == "paint" and hobby_facts.get("name") == "Painting",
          "hobby must be Painting")
    check(hobby_facts.get("saveField") == "hobby" and hobby_facts.get("unlockStage") == "adult",
          "hobby must save as hobby and unlock in adult")
    check(hobby_facts.get("strokes") == 3 and hobby_facts.get("strokeSeconds") == 3 and
          hobby_facts.get("sessionSeconds") == 9,
          "a painting must be 3 strokes of 3 s (9 s total)")
    check(hobby_facts.get("keepsakeEvery") == 3 and hobby_facts.get("joyGain") == 5,
          "a painting must give +5 Joy and a keepsake every 3 paintings")
    for key in ("repeatable", "persistsAcrossReload", "optional", "noMistakes"):
        check(hobby_facts.get(key) is True, f"hobby.{key} must be true")
    for key in ("dailyStreak", "runOffline", "duplicateRewards"):
        check(hobby_facts.get(key) is False, f"hobby.{key} must be false")
    for token in ("Issue #48", "Painting", "R61-HOBBY", "adult", "Hobby: Painting",
                  "9-second", "3 strokes", "easel", "dab", "no score", "no mistake",
                  "no penalty", "+5 Joy", "keepsake", "Keepsake: First painting",
                  "Pause painting", "Keep painting", "Feed", "normal care", "reload",
                  "duplicate", "retroactive", "offline catch-up", "no daily streak",
                  "Older saves", "existing pets", "export", "recovery", "new egg",
                  "angel", "Sprite demo", "126", "tamaphony-v53", "offline-first",
                  "test_hobby.js"):
        check(token in hobby_facts.get("note", ""), f"hobby.note must state: {token}")
    for token in ("Start painting", "Pause painting", "Keep painting", "A little masterpiece!",
                  "New keepsake: First painting!", "Painting paused"):
        check(token in json.dumps(hobby_facts, ensure_ascii=False), f"hobby facts must state: {token}")
    r61 = next((r for r in rules["rules"] if r["id"] == "R61-HOBBY"), {})
    r61_text = json.dumps(r61, ensure_ascii=False)
    check(r61.get("scope") == "play", "R61-HOBBY must have scope play")
    for token in ("R61-HOBBY", "Issue #48", "Painting", "adult", "Hobby: Painting",
                  "9-second", "3 strokes", "easel", "dab", "Pause painting", "Keep painting",
                  "Feed", "normal care", "no penalty", "+5 Joy", "keepsake",
                  "Keepsake: First painting", "no score", "no daily streak",
                  "A little masterpiece!", "New keepsake: First painting!", "hobby",
                  "active", "progress", "sessions", "reload", "duplicate",
                  "offline catch-up", "older saves", "export", "recovery", "new egg",
                  "angel", "126", "tamaphony-v53", "test_hobby.js"):
        check(token in r61_text, f"R61-HOBBY must state: {token}")
    for token in ("next.hobby = Object.assign({}, pet.hobby)", "R61"):
        check(token in sim_src, f"simulation.js must clone the hobby: {token}")
    for token in ("hobby", "OPTIONAL_SNAPSHOT_FIELDS", "hobby.progress", "hobby.active"):
        check(token in replay_src, f"replay_interface.js must carry the optional hobby: {token}")
    for token in ('id="hobbyCard"', 'id="hobbyArt"', 'id="hobbyStatus"', 'id="hobbyProgress"',
                  'id="hobbyKeepsake"', 'id="petHobbyBtn"', 'id="gameHobby"', 'id="gameHobbyCue"',
                  'data-strokes="0"', 'const HOBBY = F.hobby ||', 'function freshHobby()',
                  'function normalizeHobby(raw, stage)', 'function hobbyStrokes(progress)',
                  'function hobbyKeepsakes(sessions)', 'function ensureHobby()',
                  'function toggleHobby()', 'function hobbyReady()', 'function hobbyStep(dt)',
                  'function completeHobby()', 'if (stage !== "adult")', 'g.stage === "adult"',
                  'hobby: freshHobby(),', 'normalizeHobby(s.hobby, s.stage)',
                  'g.hobby.active = false', 'g.hobby.progress = 0',
                  'if (!offline) hobbyStep(dt);', 'lcd.dataset.hobby', 'HOBBY.tip',
                  'A little masterpiece!', 'Painting paused', 'Keep painting', 'Start painting',
                  '.g-hobby', '.g-hobby-cue', '.hobby-dab', 'min-height: 44px',
                  'Hobby: Painting'):
        check(token in html, f"lcd-demo.html must implement the hobby wiring: {token}")
    test_hobby_src = read(os.path.join(HERE, "test_hobby.js"))
    for token in ("adult-only hobby keeps every adult form playable",
                  "a complete adult activity gives one reward, repeats, and earns a keepsake",
                  "progress persists across reload with no duplicate or retroactive reward",
                  "interruption pauses safely and returns to normal care",
                  "no daily streak is required and keepsake progress survives days",
                  "existing pets stay compatible and save files keep the hobby",
                  "the pet demonstrates the activity and copy celebrates without scores",
                  "A little masterpiece!", "New keepsake: First painting!",
                  "Keepsake: First painting ★", "no penalty", "reload", "126",
                  "tamaphony-v53"):
        check(token in test_hobby_src, f"test_hobby.js must test: {token}")
    check("test_hobby.js" in web_workflow, "the web workflow must run test_hobby.js")
    check("### Started in this pass (adult hobby, Issue #48)" in rules_md,
          "RULES.md must record the adult hobby pass")
    for token in ("R61-HOBBY", "hobby", "Issue #48", "Painting", "adult", "Hobby: Painting",
                  "9-second", "3 strokes", "easel", "dab", "keepsake",
                  "Keepsake: First painting", "Pause painting", "Keep painting", "reload",
                  "duplicate", "offline catch-up", "no daily streak", "existing pets",
                  "test_hobby.js", "tamaphony-v53", "126"):
        check(token in rules_md, f"RULES.md must describe the hobby details: {token}")
    check("Adult hobby and keepsakes" in backlog and
          "[#48](https://github.com/treytomes/tamaphony/issues/48)" in backlog,
          "BACKLOG.md must record the hobby task with Issue #48")
    for token in ("R61-HOBBY", "hobby", "Issue #48", "Painting", "adult",
                  "Hobby: Painting", "9-second", "3 strokes", "easel", "keepsake",
                  "Keepsake: First painting", "Pause painting", "Keep painting", "reload",
                  "duplicate", "offline catch-up", "no daily streak", "existing pets",
                  "export", "recovery", "test_hobby.js", "tamaphony-v53", "126"):
        check(token in readme, f"README must describe the hobby: {token}")

    # ---- Interactive room toy (R62, Issue #49) ------------------------------
    room_toy = facts.get("roomToy", {})
    for key in ("issue", "prop", "label", "stages", "tapLabel", "invite", "reaction",
                "quietReaction", "message", "reactionMs", "hitAreaPx", "newToolbar",
                "gaugeChanges", "saveField", "offlineFirst", "respectsReducedMotion", "tip", "note"):
        check(key in room_toy, f"roomToy fact is missing {key}")
    check(room_toy.get("issue") == 49, "roomToy must record Issue #49")
    check(room_toy.get("prop") == "plant" and room_toy.get("label") == "Potted plant",
          "roomToy must turn the existing potted plant into the toy")
    check(room_toy.get("stages") == ["child", "teen", "adult"],
          "roomToy.stages must be child, teen and adult")
    check(room_toy.get("tapLabel") == "Tap the potted plant",
          "roomToy.tapLabel must invite a tap on the potted plant")
    check(room_toy.get("invite") == "sparkle" and room_toy.get("reaction") == "rustle" and
          room_toy.get("quietReaction") == "sway", "roomToy must use sparkle, rustle and sway")
    check(room_toy.get("message") == "The plant rustles!",
          "roomToy.message must be the kind rustle line")
    check(room_toy.get("reactionMs") == 650 and room_toy.get("hitAreaPx") == 44,
          "roomToy must keep a brief 650 ms reaction and a 44 px hit area")
    check(room_toy.get("newToolbar") is False and room_toy.get("gaugeChanges") is False and
          room_toy.get("saveField") is None and room_toy.get("offlineFirst") is True and
          room_toy.get("respectsReducedMotion") is True,
          "roomToy must be toolbar-free, gauge-free, save-free, offline-first and respect reduced motion")
    for token in ("Issue #49", "potted plant", "child", "teen", "adult", "button", "44 px",
                  "sparkle", "wiggle", "no new toolbar", "harmless", "The plant rustles!",
                  "quiet sway", "sleep", "sick", "daycare", "egg", "baby", "angel", "roomToy()",
                  "trace", "no save field", "existing pets", "offline-first", "126",
                  "Sprite demo", "tamaphony-v54", "test_room_toy.js"):
        check(token in room_toy.get("note", ""), f"roomToy.note must state: {token}")
    r62 = next((r for r in rules["rules"] if r["id"] == "R62-ROOM-TOY"), {})
    r62_text = json.dumps(r62, ensure_ascii=False)
    check(r62.get("scope") == "play", "R62-ROOM-TOY must have scope play")
    for token in ("R62-ROOM-TOY", "Issue #49", "potted plant", "rattle and window", "visual only",
                  "button", "44 px", "sparkle", "no new toolbar", "harmless", "wiggle",
                  "The plant rustles!", "quiet sway", "sleep", "sick", "daycare", "egg", "baby",
                  "angel", "roomToy(state, facts, plant, context)", "trace", "no save field",
                  "never takes taps", "offline-first", "126", "Sprite demo", "tamaphony-v54",
                  "test_room_toy.js"):
        check(token in r62_text, f"R62-ROOM-TOY must state: {token}")
    for token in ("function roomToy(state, facts, propId, context)", "roomToy: roomToy",
                  "R62-ROOM-TOY", "gaugesChanged: false", "quiet sway", "facts.roomToy.prop"):
        check(token in sim_src, f"simulation.js must implement the room toy report: {token}")
    for token in ('id="gamePlant"', '<button type="button" class="prop prop-plant" id="gamePlant"',
                  'aria-label="Tap the potted plant"', 'id="gameProps"',
                  "const ROOM_TOY = F.roomToy ||", 'function tapPlant(e)', 'function plantReaction(reaction)',
                  "Sim.roomToy({ pet: g, care: care, joy: joy }, F, ROOM_TOY.prop || \"plant\", { trace: trace })",
                  "ROOM_TOY.message || \"The plant rustles!\"", "ROOM_TOY.tip",
                  "plantBtn.dataset.state", "plantBtn.addEventListener(\"click\", tapPlant)",
                  ".prop-plant::before {", "min-width: 44px; min-height: 44px;", "width: calc(100% + 16px); height: calc(100% + 16px);",
                  ".prop-plant::after {", "@keyframes prop-invite", "@keyframes prop-wiggle",
                  ".prop-plant:focus-visible", "prefers-reduced-motion: reduce",
                  ".game-lcd[data-asleep=\"1\"] .prop-plant::after",
                  ".game-lcd[data-daycare=\"1\"] .prop-plant::after",
                  "pointer-events: auto", "R62: the potted plant is a real button"):
        check(token in html, f"lcd-demo.html must implement the room toy wiring: {token}")
    test_room_toy_src = read(os.path.join(HERE, "test_room_toy.js"))
    for token in ("every stage and room keeps the plant toy contextual",
                  "a stray tap is harmless and never steals taps from pet or mess",
                  "sleep, sickness, daycare and movement stay safe",
                  "the simulation report keeps gauges unchanged",
                  "existing pets stay compatible and core play stays offline-first",
                  "the sparkle invitation and generous hit area guide a child with kind copy",
                  "The plant rustles!", "quiet sway", "R62-ROOM-TOY", "roomToy", "44 px",
                  "sparkle", "test_room_toy.js", "tamaphony-v63", "126"):
        check(token in test_room_toy_src, f"test_room_toy.js must test: {token}")
    check("test_room_toy.js" in web_workflow, "the web workflow must run test_room_toy.js")
    check("### Started in this pass (room toy, Issue #49)" in rules_md,
          "RULES.md must record the room toy pass")
    for token in ("R62-ROOM-TOY", "roomToy", "Issue #49", "potted plant", "sparkle", "44 px",
                  "no new toolbar", "harmless", "The plant rustles!", "quiet sway", "sleep",
                  "sick", "daycare", "child", "teen", "adult", "egg", "baby", "angel",
                  "simulation.js", "trace", "no gauge", "no save field", "existing pets",
                  "offline-first", "126", "Sprite demo", "test_room_toy.js", "tamaphony-v54"):
        check(token in rules_md, f"RULES.md must describe the room toy details: {token}")
    check("Make room objects interactive without crowding Play" in backlog and
          "[#49](https://github.com/treytomes/tamaphony/issues/49)" in backlog,
          "BACKLOG.md must record the room toy task with Issue #49")
    for token in ("R62-ROOM-TOY", "roomToy", "Issue #49", "potted plant", "sparkle", "44 px",
                  "no new toolbar", "harmless", "The plant rustles!", "quiet sway", "sleep",
                  "sick", "daycare", "existing pets", "offline-first", "126", "Sprite demo",
                  "test_room_toy.js", "tamaphony-v54"):
        check(token in readme, f"README must describe the room toy: {token}")
    check("tamaphony-v63" in sw, "sw.js must use the current cache tamaphony-v63")

    # ---- Gentle Ball play (R63, Issue #50) ----------------------------------
    for key in ("issue", "id", "label", "startLabel", "stopLabel", "prompt", "stages",
                "joyPerPat", "maxJoyPerSession", "patJoyCooldownSeconds", "careCost", "sleepiness",
                "playCooldownSeconds", "timingWindow", "ballRollSeconds", "patMessage", "capMessage",
                "startMessage", "stopMessage", "tip", "note"):
        check(key in gentle_play, f"gentlePlay fact is missing {key}")
    check(gentle_play.get("issue") == 50, "gentlePlay must record Issue #50")
    check(gentle_play.get("id") == "ball" and gentle_play.get("label") == "Ball" and
          gentle_play.get("startLabel") == "Ball" and gentle_play.get("stopLabel") == "Stop",
          "gentlePlay must be the Ball activity with a plain Stop label")
    check(gentle_play.get("prompt") == "Pat the pet!", "gentlePlay.prompt must be Pat the pet!")
    check(gentle_play.get("stages") == ["baby", "child", "teen", "adult"],
          "gentlePlay.stages must be baby, child, teen and adult")
    check(gentle_play.get("joyPerPat") == 2 and gentle_play.get("maxJoyPerSession") == 6 and
          gentle_play.get("patJoyCooldownSeconds") == 2.5,
          "gentlePlay must give 2 Joy per pat, 2.5 s rest and 6 Joy per session")
    check(gentle_play.get("careCost") == 0 and gentle_play.get("sleepiness") == 0 and
          gentle_play.get("playCooldownSeconds") == 0 and gentle_play.get("timingWindow") is None,
          "gentlePlay must cost no Care, add no sleepiness, start no Play cooldown and have no timing window")
    check(gentle_play.get("ballRollSeconds", 0) > 0, "gentlePlay must keep a visual ball roll duration")
    for token in ("patMessage", "capMessage", "startMessage", "stopMessage"):
        check(isinstance(gentle_play.get(token), str) and gentle_play[token],
              f"gentlePlay.{token} must be a friendly flash line")
    for token in ("no timer", "no hurry", "Stop", "Stopping takes no Joy away"):
        check(token in gentle_play.get("tip", ""), f"gentlePlay.tip must state: {token}")
    gentle_note = gentle_play.get("note", "").lower()
    for token in ("issue #50", "gentleplay", "ball", "rhythm", "baby", "child", "teen", "adult",
                  "no timer", "timing window", "no score", "no need for sound or reading",
                  "joyperpat", "2.5 s", "maxjoypersession", "6", "stop", "keeps every joy earned",
                  "sleep", "sickness", "growth", "angel", "new egg", "daycare", "sprite demo",
                  "simulation.js gentleplay()", "never changes care", "trace", "no new save field",
                  "existing pets", "126 sprites", "offline-first", "reduced motion",
                  "tamaphony-v55", "test_gentle_play.js"):
        check(token in gentle_note, f"gentlePlay.note must state: {token}")
    r63 = next((r for r in rules["rules"] if r["id"] == "R63-GENTLE-PLAY"), {})
    r63_text = json.dumps(r63, ensure_ascii=False).lower()
    check(r63.get("scope") == "play", "R63-GENTLE-PLAY must have scope play")
    for token in ("r63-gentle-play", "issue #50", "gentleplay", "ball", "rhythm toy", "unchanged",
                  "baby", "child", "teen", "adult", "pat the pet!", "stop", "joyperpat", "2.5",
                  "maxjoypersession", "no timing window", "no need for sound or reading", "cap",
                  "keeps every joy earned", "no penalty", "sleep", "sickness", "growth", "angel",
                  "new egg", "daycare", "loading or importing a save", "sprite demo",
                  "simulation.js gentleplay()", "never mutates the input", "trace", "no save field",
                  "existing pets stay compatible", "126 sprites", "reduced motion", "offline-first",
                  "tamaphony-v55", "test_gentle_play.js"):
        check(token in r63_text, f"R63-GENTLE-PLAY must state: {token}")
    for token in ("function gentlePlay(state, facts, action, context)", "gentlePlay: gentlePlay",
                  'rule: "R63-GENTLE-PLAY"', 'phase: "gentle-play"', "facts.gentlePlay.joyPerPat",
                  "careChanged: false"):
        check(token in sim_src, f"simulation.js must implement the gentle play report: {token}")
    for token in ('id="gameBall"', 'id="gameBallStop"', 'id="gameGentle"', 'id="gameGentlePrompt"',
                  "repeat(4, minmax(0, 1fr))", ".action.ball", ".action.stop-ball", "g-ball-roll",
                  "data-gentle", "const GENTLE = F.gentlePlay ||", "function startGentlePlay()",
                  "function gentleTap()", "function stopGentlePlay()", "function cancelGentlePlay(opts)",
                  "function gentleStep(dt)", "GENTLE.tip", "prefers-reduced-motion: reduce",
                  "Sim.gentlePlay({ pet: g, care: care, joy: joy }, F, \"start\"",
                  "Sim.gentlePlay({ pet: g, care: care, joy: joy }, F, \"pat\"",
                  "Sim.gentlePlay({ pet: g, care: care, joy: joy }, F, \"stop\"",
                  "Sim.gentlePlay({ pet: g, care: care, joy: joy }, F, \"tick\""):
        check(token in html, f"lcd-demo.html must implement the gentle play wiring: {token}")
    test_gentle_src = read(os.path.join(HERE, "test_gentle_play.js"))
    for token in ("facts, rule, cache and page wiring describe gentle Ball play",
                  "every stage can roll, pat and Stop without penalty while rhythm Play stays available",
                  "pat rest, session cap, repeated taps and Joy cap are deterministic",
                  "Stop, leaving Play, daycare and a new egg keep earned Joy",
                  "sleep, sickness, evolution and the angel end the session safely",
                  "pure simulation and page outcomes are deterministic and non-mutating",
                  "existing pets stay compatible, core play stays offline-first and child cues stay kind",
                  "R63-GENTLE-PLAY", "gentlePlay", "2.5", "Stop", "tamaphony-v55", "126"):
        check(token in test_gentle_src, f"test_gentle_play.js must test: {token}")
    check("test_gentle_play.js" in web_workflow, "the web workflow must run test_gentle_play.js")
    check("### Started in this pass (gentle play, Issue #50)" in rules_md,
          "RULES.md must record the gentle play pass")
    for token in ("R63-GENTLE-PLAY", "gentlePlay", "Issue #50", "Ball", "rhythm toy", "Pat the pet!",
                  "2.5 s", "6 Joy", "Stop", "no timer", "no score", "no penalty", "early exit",
                  "sleep", "sickness", "growth", "angel", "new egg", "daycare", "simulation.js",
                  "trace", "no save field", "existing pets", "offline-first", "126",
                  "Sprite demo", "reduced motion", "test_gentle_play.js", "tamaphony-v55"):
        check(token in rules_md, f"RULES.md must describe the gentle play details: {token}")
    check("Add a low-pressure alternative to the rhythm game" in backlog and
          "[#50](https://github.com/treytomes/tamaphony/issues/50)" in backlog,
          "BACKLOG.md must record the gentle play task with Issue #50")
    for token in ("R63-GENTLE-PLAY", "gentlePlay", "Issue #50", "Ball", "rhythm toy", "Pat the pet!",
                  "2.5 s", "6 Joy", "Stop", "no timer", "no score", "simulation.js", "trace",
                  "existing pets", "offline-first", "126", "Sprite demo", "test_gentle_play.js",
                  "tamaphony-v55"):
        check(token in readme, f"README must describe the gentle play: {token}")

    # ---- Local pet profiles (R64, Issue #51) --------------------------------
    for key in ("issue", "version", "storageKey", "activeSaveKey", "activeMemoriesKey",
                "sharedCollectionKey", "maxProfiles", "oneActive", "inactiveFrozen", "resumeBaseline",
                "profileMemories", "sharedDiscoveries", "migratesSingleSave", "switchPreview",
                "switchKeepsBothPets", "recoverOtherProfiles", "offlineFirst", "plainJavaScript",
                "title", "activeLabel", "switchTitle", "confirmLabel", "cancelLabel", "fullMessage",
                "previewNote", "tip", "note"):
        check(key in pet_profiles, f"petProfiles fact is missing {key}")
    check(pet_profiles.get("issue") == 51, "petProfiles must record Issue #51")
    check(pet_profiles.get("version") == 1 and pet_profiles.get("maxProfiles") == 8,
          "petProfiles must use version 1 and allow up to 8 profiles")
    check(pet_profiles.get("storageKey") == "tamaphony-profiles-v1" and
          pet_profiles.get("activeSaveKey") == facts["save"]["key"] and
          pet_profiles.get("activeMemoriesKey") == memories["storageKey"] and
          pet_profiles.get("sharedCollectionKey") == facts["saveFiles"]["collectionKey"],
          "petProfiles must keep the active mirror keys and the shared collection key")
    check(pet_profiles.get("oneActive") is True and pet_profiles.get("inactiveFrozen") is True and
          pet_profiles.get("resumeBaseline") == "switch" and pet_profiles.get("profileMemories") is True and
          pet_profiles.get("sharedDiscoveries") is True and pet_profiles.get("migratesSingleSave") is True and
          pet_profiles.get("switchPreview") is True and pet_profiles.get("switchKeepsBothPets") is True and
          pet_profiles.get("recoverOtherProfiles") is True and pet_profiles.get("offlineFirst") is True and
          pet_profiles.get("plainJavaScript") is True,
          "petProfiles must be one-active, frozen, previewed, migratable, recoverable, offline-first and plain JavaScript")
    check(pet_profiles.get("title") == "My pets" and pet_profiles.get("activeLabel") == "Playing now" and
          pet_profiles.get("switchTitle") == "Switch to {name}?" and pet_profiles.get("confirmLabel") == "Switch pet" and
          pet_profiles.get("cancelLabel") == "Cancel",
          "petProfiles must use the child-friendly My pets and switch labels")
    for token in ("issue #51", "tamaphony-profiles-v1", "tamaphony-pet-v1", "tamaphony-angels-v1",
                  "tamaphony-collection-v1", "legacykey", "slot", "migrates", "suspended",
                  "no offline catch-up", "cancel", "escape", "switch pet", "never replaces or deletes",
                  "picked egg adds a new pet profile", "start fresh replaces the current pet",
                  "own memory list", "discovery album stays shared", "save files and recovery copies",
                  "other profiles", "pending write", "older saves", "existing pets", "offline-first",
                  "plain javascript", "126", "sprite demo", "tamaphony-v56", "test_pet_profiles.js"):
        check(token in pet_profiles.get("note", "").lower(), f"petProfiles.note must state: {token}")
    r64 = next((r for r in rules["rules"] if r["id"] == "R64-PET-PROFILES"), {})
    r64_text = json.dumps(r64, ensure_ascii=False).lower()
    check(r64.get("scope") == "play", "R64-PET-PROFILES must have scope play")
    for token in ("r64-pet-profiles", "issue #51", "tamaphony-profiles-v1", "tamaphony-pet-v1",
                  "tamaphony-angels-v1", "tamaphony-collection-v1", "one slot is active", "migrates",
                  "without data loss", "portrait and name", "cancel", "switch pet", "savedat",
                  "inactive elapsed time", "never replaces or deletes", "own memory list",
                  "discovery album stays shared", "other profiles", "pending-write recovery",
                  "offline-first", "plain javascript", "126 sprites", "sprite demo",
                  "tamaphony-v56", "test_pet_profiles.js"):
        check(token in r64_text, f"R64-PET-PROFILES must state: {token}")
    for token in ('id="profilesCard"', 'id="profileList"', 'id="profileCount"', 'id="profileMsg"',
                  'id="profileSwitch"', 'id="profileSwitchTitle"', 'id="profileSwitchCurrentImg"',
                  'id="profileSwitchIncomingImg"', 'id="profileSwitchCancel"',
                  'id="profileSwitchConfirm"', "function renderProfiles()",
                  "function openProfileSwitchPreview(slotId)", "function closeProfileSwitch()",
                  "function switchToProfile(slotId)", "function confirmProfileSwitch()",
                  "function suspendActiveProfile(now)", "normalizeProfileStore(raw)",
                  "PROFILES.tip", "tamaphony-profiles-v1", "stays safe in My pets",
                  "will be replaced by a new egg from the same line", "Switch pet",
                  "waits until you come back"):
        check(token in html, f"lcd-demo.html must implement the pet profile wiring: {token}")
    test_profiles_src = read(os.path.join(HERE, "test_pet_profiles.js"))
    for token in ("factsRuleCacheAndKindWiring", "migratesExistingSingleSaveWithoutDataLoss",
                  "newEggAddsProfileAndPreviewKeepsBothPets", "inactiveTimeIsFrozenAndIndependentProgress",
                  "profilesKeepMemoriesSeparateAndAlbumShared", "backupAndRecoveryKeepOtherProfilesSafe",
                  "R64-PET-PROFILES", "tamaphony-v63", "126", "Switch to Ada?", "Switch pet",
                  "Cancel", "stays safe in My pets", "will be replaced by a new egg",
                  "other profile", "shared Discovery album", "legacy save"):
        check(token in test_profiles_src, f"test_pet_profiles.js must test: {token}")
    check("test_pet_profiles.js" in web_workflow, "the web workflow must run test_pet_profiles.js")
    check("### Started in this pass (pet profiles, Issue #51)" in rules_md,
          "RULES.md must record the pet profiles pass")
    for token in ("R64-PET-PROFILES", "petProfiles", "Issue #51", "tamaphony-profiles-v1",
                  "tamaphony-pet-v1", "tamaphony-angels-v1", "tamaphony-collection-v1",
                  "portrait and name", "Cancel first", "Switch pet", "savedAt",
                  "inactive elapsed time", "never replaces or deletes", "own memory list",
                  "Discovery album stays shared", "other profiles", "pending-write recovery",
                  "older saves", "existing pets", "offline-first", "plain JavaScript", "126",
                  "Sprite demo", "test_pet_profiles.js", "tamaphony-v56"):
        check(token in rules_md, f"RULES.md must describe the pet profiles details: {token}")
    check("Support multiple local pet profiles with one active pet" in backlog and
          "[#51](https://github.com/treytomes/tamaphony/issues/51)" in backlog,
          "BACKLOG.md must record the pet profiles task with Issue #51")
    for token in ("R64-PET-PROFILES", "petProfiles", "Issue #51", "tamaphony-profiles-v1",
                  "tamaphony-pet-v1", "tamaphony-angels-v1", "tamaphony-collection-v1", "My pets",
                  "portrait and name", "Cancel", "Switch pet", "savedAt",
                  "inactive elapsed time", "never replaces or deletes", "own memory list",
                  "Discovery album", "other profiles", "plain JavaScript", "126", "Sprite demo",
                  "test_pet_profiles.js", "tamaphony-v57"):
        check(token in readme, f"README must describe the pet profiles: {token}")

    # ---- Bounded per-pet history (R65, Issue #53) ----------------------------
    for key in ("issue", "version", "saveField", "maxEntries", "maxCount", "maxAgeSeconds", "maxBytes",
                "separateFromAngelMemories", "offlineFirst", "plainJavaScript", "noPlayerInfo", "logsTicks",
                "onceKinds", "repeatKinds", "kinds", "recall", "tip", "note"):
        check(key in pet_history, f"petHistory fact is missing {key}")
    check(pet_history.get("issue") == 53, "petHistory must record Issue #53")
    check(pet_history.get("version") == 1 and pet_history.get("saveField") == "history",
          "petHistory must use version 1 and save field history")
    check(pet_history.get("maxEntries") == 14 and pet_history.get("maxCount") == 99 and
          pet_history.get("maxAgeSeconds") == 86400 and pet_history.get("maxBytes") == 2048,
          "petHistory must keep the stated entry, count, age and byte limits")
    check(pet_history.get("separateFromAngelMemories") is True and pet_history.get("offlineFirst") is True and
          pet_history.get("plainJavaScript") is True and pet_history.get("noPlayerInfo") is True and
          pet_history.get("logsTicks") is False,
          "petHistory must stay separate from angel memories, offline-first, plain JavaScript, free of player info and quiet on ticks")
    check(len(pet_history.get("kinds", {})) == 17 and len(pet_history.get("onceKinds", [])) == 9 and
          len(pet_history.get("repeatKinds", [])) == 8,
          "petHistory must define 17 kinds with 9 once kinds and 8 repeat kinds")
    all_kinds = sorted(pet_history.get("kinds", {}).keys())
    check(sorted(pet_history.get("onceKinds", []) + pet_history.get("repeatKinds", [])) == all_kinds,
          "petHistory once and repeat kinds must cover every kind once")
    for kind, info in pet_history.get("kinds", {}).items():
        check(isinstance(info.get("label"), str) and info.get("label") and isinstance(info.get("once"), bool) and
              info.get("group") in ("first", "enjoyable", "outcome"),
              f"petHistory kind {kind} must have a label, once flag and group")
    recall_cfg = pet_history.get("recall", {})
    check(recall_cfg.get("minStage") == "baby" and recall_cfg.get("firstAfterSeconds") == 12 and
          recall_cfg.get("everySeconds") == 45 and recall_cfg.get("showSeconds") == 3,
          "petHistory recall must use the baby stage with 12 s, 45 s and 3 s timings")
    check(sorted(recall_cfg.get("happyKinds", [])) == all_kinds,
          "petHistory recall must list every happy kind")
    for kind in recall_cfg.get("happyKinds", []):
        line = recall_cfg.get("lines", {}).get(kind, "")
        check(isinstance(line, str) and line.startswith("Remember") and len(line) <= 40,
              f"petHistory recall line for {kind} must recall a short shared moment")
    recall_copy = " ".join(list(recall_cfg.get("lines", {}).values()) + [pet_history.get("tip", "")]).lower()
    for bad in ("miss you", "missed", "lonely", "sorry", "guilt", "neglect", "shame", "bad pet", "punish"):
        check(bad not in recall_copy, f"petHistory recall copy must not shame the player: {bad}")
    for token in ("issue #53", "history", "{v:1, list:[{k, n, t}]}", "tamaphony-pet-v1", "tamaphony-angels-v1",
                  "separate", "17 kinds", "once kinds", "repeat kinds", "maxentries (14)", "maxcount (99)",
                  "86400", "maxbytes (2048)", "deterministic forgetting", "lowest count", "earliest first-seen age",
                  "oldest list slot", "never forgets a once entry", "older saves", "existing pets",
                  "no names", "player information", "no tick is logged", "isolated per profile", "new egg",
                  "angel", "recall", "firstafterseconds (12", "everyseconds (45", "showseconds (3", "calm",
                  "no sound", "reward", "gauge", "neglect", "plain javascript", "offline-first", "126 sprites",
                  "sprite demo", "tamaphony-v57", "test_pet_history.js"):
        check(token in pet_history.get("note", "").lower(), f"petHistory.note must state: {token}")
    r65 = next((r for r in rules["rules"] if r["id"] == "R65-PET-HISTORY"), {})
    r65_text = json.dumps(r65, ensure_ascii=False).lower()
    check(r65.get("scope") == "play", "R65-PET-HISTORY must have scope play")
    for token in ("r65-pet-history", "issue #53", "save field history", "{v:1, list:[{k, n, t}]}",
                  "tamaphony-angels-v1", "17 kinds", "maxcount (99)", "86400", "maxentries (14)",
                  "lowest count", "earliest first-seen age", "oldest list slot", "once entries are never forgotten",
                  "no names", "player information", "no tick is logged", "older saves", "existing pets",
                  "angel", "separate", "recall", "firstafterseconds (12 s)", "everyseconds (45 s)", "showseconds (3 s)",
                  "no sound", "reward", "offline-first", "plain javascript", "126 sprites", "sprite demo",
                  "tamaphony-v57", "test_pet_history.js"):
        check(token in r65_text, f"R65-PET-HISTORY must state: {token}")
    sim_history_src = read(os.path.join(HERE, "simulation.js"))
    for token in ("function freshHistory(facts)", "function normalizeHistory(raw, facts)",
                  "function recordExperience(history, facts, kind, context)", "function pickRecall(history, facts, cursor)",
                  'rule: "R65-PET-HISTORY"', "clonePet"):
        check(token in sim_history_src, f"simulation.js must implement the pet history engine: {token}")
    for token in ('id="gameRecall"', 'id="gameRecallText"', 'role="note" aria-live="polite" hidden',
                  "const HISTORY = F.petHistory || {", "function normalizePetHistory(raw, stage)",
                  "function resetRecall()", "function hideRecall()", "function showRecall(line)",
                  "function remember(kind)", "function clearHistory()", "function recallStep(dt)",
                  'g.history = normalizePetHistory(null, "egg")', "history: normalizePetHistory(pet.history, pet.stage)",
                  'remember("hatch")', 'remember("feed")', 'remember("clean")', 'remember("play")',
                  'remember("pat")', 'remember("toy")', 'remember("first-toy")', 'remember("paint")',
                  'remember("first-hobby")', 'remember("first-keepsake")', 'remember("daycare")',
                  'remember("first-daycare")', 'remember("first-ball")', 'remember("recovered")',
                  "remember(growthKind)", "clearHistory();", "recordMemory();", "recallStep(dt)",
                  "hideRecall();", "resetRecall();", "HISTORY.recall"):
        check(token in html, f"lcd-demo.html must implement the pet history wiring: {token}")
    check('id="petHistory"' not in html, "lcd-demo.html must not add a history log card")
    test_history_src = read(os.path.join(HERE, "test_pet_history.js"))
    for token in ("facts, rule, cache and kind wiring describe pet history",
                  "pure history summarizes, forgets deterministically and stays bounded",
                  "page records firsts, happy moments and outcomes without logging ticks",
                  "save, replay and old saves keep history compatible",
                  "history is isolated for each pet profile",
                  "an angel clears living history while angel memories stay separate",
                  "recall is an occasional kind visual reaction",
                  "R65-PET-HISTORY", "petHistory", "tamaphony-v57", "126", "deterministic",
                  "older", "isolated", "angel", "recovery", "no sound"):
        check(token in test_history_src, f"test_pet_history.js must test: {token}")
    check("test_pet_history.js" in web_workflow, "the web workflow must run test_pet_history.js")
    check("### Started in this pass (pet history, Issue #53)" in rules_md,
          "RULES.md must record the pet history pass")
    for token in ("R65-PET-HISTORY", "petHistory", "Issue #53", "history", "{v:1, list:[{k, n, t}]}",
                  "tamaphony-pet-v1", "tamaphony-angels-v1", "separate", "17 kinds", "once kinds", "repeat kinds",
                  "maxEntries (14)", "maxCount (99)", "maxAgeSeconds (86400)", "maxBytes (2048)",
                  "deterministic forgetting", "lowest count", "earliest first-seen age", "oldest list slot",
                  "never forgotten", "no tick is logged", "no names", "player information", "older saves",
                  "existing pets", "isolated per pet profile", "new egg", "angel", "recall", "calm", "no sound",
                  "no reward", "neglect", "offline-first", "plain JavaScript", "126", "Sprite demo",
                  "test_pet_history.js", "tamaphony-v57"):
        check(token in rules_md, f"RULES.md must describe the pet history details: {token}")
    check("Remember a bounded history of meaningful experiences for each living pet" in backlog and
          "[#53](https://github.com/treytomes/tamaphony/issues/53)" in backlog,
          "BACKLOG.md must record the pet history task with Issue #53")
    for token in ("R65-PET-HISTORY", "petHistory", "#53", "history", "{v:1, list:[{k, n, t}]}",
                  "tamaphony-pet-v1", "tamaphony-angels-v1", "separate", "17 kinds", "once", "repeat",
                  "maxEntries (14)", "maxCount (99)", "maxAgeSeconds (86400)", "maxBytes (2048)",
                  "deterministic forgetting", "lowest count", "earliest first-seen age", "oldest list slot",
                  "no tick is logged", "no names", "player information", "older saves", "existing pets",
                  "isolated per pet profile", "new egg", "angel", "recall", "calm", "no sound", "no reward",
                  "neglect", "offline-first", "plain JavaScript", "126", "Sprite demo",
                  "test_pet_history.js", "tamaphony-v57"):
        check(token in backlog, f"BACKLOG.md must describe the pet history: {token}")
    for token in ("R65-PET-HISTORY", "petHistory", "Issue #53", "history", "{v:1, list:[{k, n, t}]}",
                  "tamaphony-pet-v1", "tamaphony-angels-v1", "separate", "17 kinds", "once", "repeat",
                  "maxEntries (14)", "maxCount (99)", "maxAgeSeconds (86400)", "maxBytes (2048)",
                  "deterministic forgetting", "lowest count", "earliest first-seen age", "oldest list slot",
                  "no tick is logged", "no names", "player information", "older saves", "existing pets",
                  "isolated per profile", "new egg", "angel", "recall", "calm", "no sound", "no reward",
                  "neglect", "offline-first", "plain JavaScript", "126", "Sprite demo",
                  "test_pet_history.js", "tamaphony-v57"):
        check(token in readme, f"README must describe the pet history: {token}")

    # ---- Learned pet preferences (R66, Issue #54) ----------------------------
    for key in ("issue", "version", "saveField", "offlineFirst", "plainJavaScript", "showsScores",
                "changesLineage", "changesGrades", "startsFromLineageFavorites", "activities",
                "byLineage", "labels", "messages", "baseLove", "stepLove", "coolStep", "minLove",
                "maxLove", "maxBytes", "tip", "note"):
        check(key in pet_preferences, f"petPreferences fact is missing {key}")
    check(pet_preferences.get("issue") == 54, "petPreferences must record Issue #54")
    check(pet_preferences.get("version") == 1 and pet_preferences.get("saveField") == "preferences",
          "petPreferences must use version 1 and save field preferences")
    check(pet_preferences.get("activities") == ["feed", "play", "ball", "paint", "toy"],
          "petPreferences must define the five activities")
    check(pet_preferences.get("byLineage") == {"dawn": "feed", "moss": "play", "star": "play"},
          "petPreferences must start from the lineage favorites")
    check(pet_preferences.get("baseLove") == 2 and pet_preferences.get("stepLove") == 1 and
          pet_preferences.get("coolStep") == 1 and pet_preferences.get("minLove") == 0 and
          pet_preferences.get("maxLove") == 6 and pet_preferences.get("maxBytes") == 256,
          "petPreferences must keep the stated base, step, cool, love and byte limits")
    check(pet_preferences.get("offlineFirst") is True and pet_preferences.get("plainJavaScript") is True and
          pet_preferences.get("showsScores") is False and pet_preferences.get("changesLineage") is False and
          pet_preferences.get("changesGrades") is False and pet_preferences.get("startsFromLineageFavorites") is True,
          "petPreferences must stay offline-first, plain JavaScript, behavior-only and separate from lineage and grades")
    for activity in pet_preferences.get("activities", []):
        check(isinstance(pet_preferences.get("labels", {}).get(activity), str) and
              pet_preferences["labels"][activity], f"petPreferences label for {activity} must be text")
    for activity in ("feed", "play", "ball", "paint"):
        message = pet_preferences.get("messages", {}).get(activity, "")
        check("{name}" in message and not re.search(r"\d", message),
              f"petPreferences message for {activity} must be a kind line with no numbers")
    pref_copy = " ".join(list(pet_preferences.get("messages", {}).values()) +
                         [pet_preferences.get("labels", {}).get("toy", ""), pet_preferences.get("tip", "")]).lower()
    for bad in ("dislike", "hate", "refuse", "bad pet", "naughty", "score", "miss you", "guilty", "shame", "neglect"):
        check(bad not in pref_copy, f"petPreferences copy must stay welcoming: {bad}")
    for token in ("issue #54", "preferences ({v:1, love:{feed, play, ball, paint, toy}})", "5 activities",
                  "minlove (0)", "maxlove (6)", "baselove (2)", "steplove (1)", "coolstep (1)",
                  "lineage favorite", "reversible", "early preference", "ties keep the lineage favorite first",
                  "never change lineage", "grades", "no dislikes or refusals", "no numerical score",
                  "tamaphony-profiles-v1", "tamaphony-pet-v1", "save files", "recovery copies",
                  "isolated per profile", "new egg", "angel", "older saves", "existing pets",
                  "player information", "offline-first", "plain javascript", "126 sprites", "sprite demo",
                  "tamaphony-v58", "test_pet_preferences.js"):
        check(token in pet_preferences.get("note", "").lower(), f"petPreferences.note must state: {token}")
    r66 = next((r for r in rules["rules"] if r["id"] == "R66-PET-PREFERENCES"), {})
    r66_text = json.dumps(r66, ensure_ascii=False).lower()
    check(r66.get("scope") == "play", "R66-PET-PREFERENCES must have scope play")
    for token in ("issue #54", "pet save field preferences", "{v:1, love:{feed, play, ball, paint, toy}}",
                  "5 activities", "minlove (0)", "maxlove (6)", "baselove (2)", "steplove (1)",
                  "coolstep (1)", "ties keep the lineage favorite first", "no dislikes or refusals",
                  "never change lineage", "grades", "cleared when a pet becomes an angel", "older saves",
                  "offline-first", "plain javascript", "126 sprites", "sprite demo", "tamaphony-v58",
                  "test_pet_preferences.js"):
        check(token in r66_text, f"R66-PET-PREFERENCES must state: {token}")
    sim_pref_src = read(os.path.join(HERE, "simulation.js"))
    for token in ("function freshPreferences(facts, lineage)", "function normalizePreferences(raw, facts, lineage)",
                  "function preferredActivity(preferences, facts, lineage)",
                  "function recordPreference(preferences, facts, activity, lineage, context)",
                  'rule: "R66-PET-PREFERENCES"', "clonePet", "next.preferences"):
        check(token in sim_pref_src, f"simulation.js must implement R66 with: {token}")
    for token in ("const PREFERENCES = F.petPreferences || {",
                  "function normalizePetPreferences(raw, stage, lineage)", "function preferredActivity()",
                  "function prefer(activity)", "function favoriteMessage(activity)", "function clearPreferences()",
                  'prefer("feed")', 'prefer("play")', 'prefer("ball")', 'prefer("paint")', 'prefer("toy")',
                  "preferences: normalizePetPreferences(pet.preferences, pet.stage, pet.lineage)",
                  'preferences: normalizePetPreferences(null, "egg", info.lin)', "clearPreferences();",
                  "PREFERENCES.tip", 'preferredActivity() === "play"', "let ballFavorite = false;"):
        check(token in html, f"lcd-demo.html must implement the pet preferences wiring: {token}")
    check('id="petPreferences"' not in html, "lcd-demo.html must not add a preference score panel")
    test_pref_src = read(os.path.join(HERE, "test_pet_preferences.js"))
    for token in ("factsRuleCacheAndKindWiring", "purePreferencesAreBoundedDeterministicAndNonMutating",
                  "twoPetsWithSameGradesAndDifferentHistories", "behaviorOnlyCuesAndKindMessages",
                  "saveReplayOldSavesAndPersistence", "reversibilityAndEarlyPreferenceRecovery",
                  "preferencesAreIsolatedPerProfileAndNewEgg", "angelClearsPreferencesAndCorePlayStaysOfflineFirst",
                  "R66-PET-PREFERENCES", "petPreferences", "tamaphony-v58", "126", "deterministic",
                  "two pets with the same grades and different histories", "early preference",
                  "never in numbers", "Moss loves Ball!", "The plant rustles!"):
        check(token in test_pref_src, f"test_pet_preferences.js must test: {token}")
    check("test_pet_preferences.js" in web_workflow, "the web workflow must run test_pet_preferences.js")
    check("### Started in this pass (pet preferences, Issue #54)" in rules_md,
          "RULES.md must record the pet preferences pass")
    for token in ("R66-PET-PREFERENCES", "petPreferences", "Issue #54", "preferences",
                  "{v:1, love:{feed, play, ball, paint, toy}}", "baseLove (2)", "stepLove (1)", "coolStep (1)",
                  "maxLove (6)", "ties keep the lineage favorite first", "reversible", "early preference",
                  "never change lineage", "grades", "behavior only", "never a numerical score",
                  "no dislikes or refusals", "tamaphony-profiles-v1", "tamaphony-pet-v1", "save files",
                  "recovery copies", "isolated per pet profile", "new egg", "angel", "older saves",
                  "existing pets", "offline-first", "plain JavaScript", "126", "Sprite demo",
                  "test_pet_preferences.js", "tamaphony-v58"):
        check(token in rules_md, f"RULES.md must describe the pet preferences details: {token}")
    check("Let individual pets learn preferences from experience" in backlog and
          "[#54](https://github.com/treytomes/tamaphony/issues/54)" in backlog,
          "BACKLOG.md must record the pet preferences task with Issue #54")
    for token in ("R66-PET-PREFERENCES", "petPreferences", "#54", "preferences",
                  "{v:1, love:{feed, play, ball, paint, toy}}", "baseLove (2)", "stepLove (1)", "coolStep (1)",
                  "maxLove (6)", "reversible", "early preference", "never change lineage", "grades",
                  "never a numerical score", "no dislikes or refusals", "isolated per profile", "new egg",
                  "angel", "older saves", "offline-first", "plain JavaScript", "126", "Sprite demo",
                  "test_pet_preferences.js", "tamaphony-v58"):
        check(token in backlog, f"BACKLOG.md must describe the pet preferences: {token}")
    for token in ("R66-PET-PREFERENCES", "petPreferences", "Issue #54", "preferences",
                  "{v:1, love:{feed, play, ball, paint, toy}}", "baseLove (2)", "stepLove (1)", "coolStep (1)",
                  "maxLove (6)", "reversible", "early preference", "never change lineage", "grades",
                  "never a numerical score", "no dislikes or refusals", "isolated per profile", "new egg",
                  "angel", "older saves", "offline-first", "plain JavaScript", "126", "Sprite demo",
                  "test_pet_preferences.js", "tamaphony-v58"):
        check(token in readme, f"README must describe the pet preferences: {token}")

    # ---- Expressive pet emotions (R67, Issue #55) --------------------------
    pet_emotions = facts.get("petEmotions", {})
    for key in ("issue", "version", "offlineFirst", "plainJavaScript", "derivedOnly", "saved",
                "showsScores", "changesGrades", "masksUrgentCues", "emotions", "activeFavoriteActivities",
                "curiousFavoriteActivities", "excitedMinJoy", "curiousMinJoy", "poses", "words",
                "suppressedReasons", "precedence", "tip", "note"):
        check(key in pet_emotions, f"petEmotions fact is missing {key}")
    check(pet_emotions.get("issue") == 55, "petEmotions must record Issue #55")
    check(pet_emotions.get("derivedOnly") is True and pet_emotions.get("saved") is False,
          "petEmotions must be derived only and never saved")
    check(pet_emotions.get("offlineFirst") is True and pet_emotions.get("plainJavaScript") is True,
          "petEmotions must stay offline-first in plain JavaScript")
    check(pet_emotions.get("masksUrgentCues") is False and pet_emotions.get("changesGrades") is False and
          pet_emotions.get("showsScores") is False, "petEmotions must not mask cues, change grades or show scores")
    check(pet_emotions.get("emotions") == ["excited", "curious", "content"],
          "petEmotions emotions must be excited, curious and content")
    check(pet_emotions.get("activeFavoriteActivities") == ["play", "ball"],
          "petEmotions active favorites must be play and ball")
    check(pet_emotions.get("curiousFavoriteActivities") == ["toy"],
          "petEmotions curious favorite must be toy")
    check(pet_emotions.get("excitedMinJoy") == 60 and pet_emotions.get("curiousMinJoy") == 30,
          "petEmotions thresholds must be 60 and 30")
    check(pet_emotions.get("precedence") == ["egg", "angel", "daycare", "sick", "asleep", "hungry", "mess",
                                             "bored", "excited", "curious", "content"],
          "petEmotions precedence must list cues before emotions")
    for emotion in ("excited", "curious", "content"):
        word = pet_emotions.get("words", {}).get(emotion, "")
        check(isinstance(word, str) and word and not re.search(r"\d", word),
              f"petEmotions word for {emotion} must be short with no numbers")
        pose = pet_emotions.get("poses", {}).get(emotion, "")
        check(isinstance(pose, str) and pose, f"petEmotions pose for {emotion} must exist")
    emote_copy = " ".join(list(pet_emotions.get("words", {}).values()) +
                          [pet_emotions.get("tip", ""), pet_emotions.get("note", "")]).lower()
    for bad in ("sad", "angry", "upset", "cry", "naughty", "bad pet", "shame", "guilt", "lazy", "hate",
                "distress", "neglect"):
        check(bad not in emote_copy, f"petEmotions copy must avoid blame or distress: {bad}")
    for token in ("issue #55", "r67-pet-emotions", "inferemotion()", "excited", "curious", "content",
                  "no new care meter, save field, timer, clock, network or player information",
                  "precedence is egg, angel, daycare, sick, asleep, hungry, mess and bored, then excited, curious and content",
                  "keep their existing cues", "excitedminjoy (60)", "curiousminjoy (30)",
                  "gauges.joy.warnbelow (30)", "gauges.care.warnbelow (30)",
                  "no grades, care, joy, timers, sounds or sprites change", "126 sprites", "yay!, ooh?, nice.",
                  "visual only", "no sound", "reduced motion", "never saved", "older saves", "existing pets",
                  "replay", "fallback", "offline-first", "plain javascript", "sprite demo is unchanged",
                  "tamaphony-v59", "test_pet_emotions.js"):
        check(token in pet_emotions.get("note", "").lower(), f"petEmotions.note must state: {token}")
    r67 = next((r for r in rules["rules"] if r["id"] == "R67-PET-EMOTIONS"), {})
    r67_text = json.dumps(r67, ensure_ascii=False).lower()
    check(r67.get("scope") == "play", "R67-PET-EMOTIONS must have scope play")
    for token in ("issue #55", "r67-pet-emotions", "inferemotion()", "pure plain javascript",
                  "excited, curious or content",
                  "no new care meter, save field, timer, network or player information",
                  "precedence: egg, angel, daycare, sick, asleep, hungry, mess, bored, then excited, curious, content",
                  "urgent cues (sick, hungry, mess, bored) stay first", "excitedminjoy (60)", "curiousminjoy (30)",
                  "yay!, ooh?, nice.", "no sound", "reduced motion", "never saved", "older saves",
                  "existing pets", "replay", "fallback is clean", "offline-first", "plain javascript",
                  "126 sprites", "sprite demo unchanged", "tamaphony-v59", "test_pet_emotions.js"):
        check(token in r67_text, f"R67-PET-EMOTIONS must state: {token}")
    sim_emote_src = read(os.path.join(HERE, "simulation.js"))
    for token in ("function emotionFacts(facts)", "function inferEmotion(state, facts, context)",
                  'rule: "R67-PET-EMOTIONS"', "inferEmotion: inferEmotion",
                  "preferredActivity(pet.preferences, facts, lineage)", "saved: false",
                  "gradesChanged: false", "gaugesChanged: false"):
        check(token in sim_emote_src, f"simulation.js must implement R67 with: {token}")
    for token in ("const EMOTIONS = F.petEmotions || {", "function currentEmotion()",
                  "Sim.inferEmotion({ pet: g, care: care, joy: joy }, F)", "emotion-", "gameEmotion",
                  "gameEmotionWord", "EMOTIONS.tip", "g-mood-excited", "g-mood-curious", "g-mood-content",
                  "prefers-reduced-motion", "EMOTIONS.emotions"):
        check(token in html, f"lcd-demo.html must implement the pet emotions wiring: {token}")
    check('id="gameEmotion" aria-hidden="true" hidden' in html,
          "lcd-demo.html must keep the optional word hidden and decorative")
    check('id="petMood"' not in html and 'id="emotionPanel"' not in html,
          "lcd-demo.html must not add a mood panel or meter")
    test_emote_src = read(os.path.join(HERE, "test_pet_emotions.js"))
    for token in ("factsRuleCacheAndWiring", "pureDerivationPrecedenceAndBoundaries",
                  "stableDeterministicNonMutatingAndFallback", "pageShowsEmotionsAndNeverMasksCues",
                  "posesAndWordsAreOptionalMutedAndReducedMotion", "replayOfflineAndOldSavesStayCompatible",
                  "R67-PET-EMOTIONS", "petEmotions", "tamaphony-v59", "126", "excited", "curious", "content",
                  "Yay!", "Ooh?", "Nice.", "deterministic", "never saved", "replay", "older saves",
                  "reducedMotion", "add no sound", "cue stays"):
        check(token in test_emote_src, f"test_pet_emotions.js must test: {token}")
    check("test_pet_emotions.js" in web_workflow, "the web workflow must run test_pet_emotions.js")
    check("### Started in this pass (pet emotions, Issue #55)" in rules_md,
          "RULES.md must record the pet emotions pass")
    emote_doc_tokens = ("R67-PET-EMOTIONS", "petEmotions", "Issue #55", "inferEmotion()", "excited", "curious",
                        "content", "Precedence", "egg, angel, daycare, sick, asleep, hungry, mess",
                        "excitedMinJoy (60)", "curiousMinJoy (30)", "Yay!", "Ooh?", "Nice.", "never saved",
                        "older saves", "existing pets", "replay", "fallback", "grades", "cue",
                        "reduced motion", "no sound", "offline-first", "plain JavaScript", "126",
                        "Sprite demo", "test_pet_emotions.js", "tamaphony-v59")
    for token in emote_doc_tokens:
        check(token in rules_md, f"RULES.md must describe the pet emotions details: {token}")
    check("Infer expressive emotions from needs, context and experience" in backlog and
          "[#55](https://github.com/treytomes/tamaphony/issues/55)" in backlog,
          "BACKLOG.md must record the pet emotions task with Issue #55")
    for token in ("R67-PET-EMOTIONS", "petEmotions", "#55", "inferEmotion()", "excited", "curious", "content",
                  "Precedence", "egg, angel, daycare, sick, asleep, hungry, mess", "excitedMinJoy (60)",
                  "curiousMinJoy (30)", "Yay!", "Ooh?", "Nice.", "never saved", "older saves", "existing pets",
                  "replay", "fallback", "grades", "cue", "reduced motion", "no sound", "offline-first",
                  "plain JavaScript", "126", "Sprite demo", "test_pet_emotions.js", "tamaphony-v59"):
        check(token in backlog, f"BACKLOG.md must describe the pet emotions: {token}")
    for token in emote_doc_tokens:
        check(token in readme, f"README must describe the pet emotions: {token}")

    # ---- Pet-initiated optional activities (R68, Issue #56) ----------------
    pet_initiative = facts.get("petInitiative", {})
    for key in ("issue", "version", "rule", "offlineFirst", "plainJavaScript", "derivedOnly", "saved",
                "showsScores", "changesGrades", "changesGauges", "rewardsOnJoin", "intentions", "labels",
                "prompts", "messages", "exploreStages", "favoriteActivities", "baseScores", "favoriteBonus",
                "lowJoyBonus", "lowJoyBelow", "restSleepyRatio", "verySleepyRatio", "restExtraScore",
                "tieBreak", "urgentReasons", "suppressedReasons", "precedence", "firstAfterSeconds",
                "everySeconds", "showSeconds", "retrySeconds", "tip", "note"):
        check(key in pet_initiative, f"petInitiative fact is missing {key}")
    check(pet_initiative.get("issue") == 56, "petInitiative must record Issue #56")
    check(pet_initiative.get("rule") == "R68-PET-INITIATIVE", "petInitiative must name R68-PET-INITIATIVE")
    check(pet_initiative.get("derivedOnly") is True and pet_initiative.get("saved") is False,
          "petInitiative must be derived only and never saved")
    check(pet_initiative.get("offlineFirst") is True and pet_initiative.get("plainJavaScript") is True,
          "petInitiative must stay offline-first in plain JavaScript")
    check(pet_initiative.get("rewardsOnJoin") is False and pet_initiative.get("changesGauges") is False and
          pet_initiative.get("changesGrades") is False and pet_initiative.get("showsScores") is False,
          "petInitiative must give no reward, change no gauge or grade and show no scores")
    check(pet_initiative.get("intentions") == ["rest", "explore", "invite-play"],
          "petInitiative intentions must be rest, explore and invite-play")
    check(pet_initiative.get("exploreStages") == ["child", "teen", "adult"],
          "petInitiative explore stages must be child, teen and adult")
    check(pet_initiative.get("favoriteActivities") == {"explore": ["toy"], "invite-play": ["play", "ball"]},
          "petInitiative favorite activities must be toy for explore and play or ball for invite-play")
    check(pet_initiative.get("baseScores") == {"rest": 2, "explore": 1, "invite-play": 1},
          "petInitiative base scores must be 2, 1 and 1")
    check(pet_initiative.get("favoriteBonus") == 2 and pet_initiative.get("lowJoyBonus") == 1 and
          pet_initiative.get("lowJoyBelow") == 50, "petInitiative bonuses must be 2, 1 and below 50")
    check(pet_initiative.get("restSleepyRatio") == 0.6 and pet_initiative.get("verySleepyRatio") == 0.85 and
          pet_initiative.get("restExtraScore") == 1, "petInitiative rest thresholds must be 0.6, 0.85 and +1")
    check(pet_initiative.get("tieBreak") == ["rest", "explore", "invite-play"],
          "petInitiative tie-break must be rest, explore, invite-play")
    check(pet_initiative.get("urgentReasons") == ["sick", "hungry", "mess", "bored"],
          "petInitiative urgent reasons must be sick, hungry, mess and bored")
    check(pet_initiative.get("precedence") == ["egg", "angel", "daycare", "sick", "asleep", "hungry", "mess",
                                               "bored", "busy", "rest", "explore", "invite-play"],
          "petInitiative precedence must list cues before intentions")
    check(pet_initiative.get("firstAfterSeconds") == 10 and pet_initiative.get("everySeconds") == 30 and
          pet_initiative.get("showSeconds") == 5 and pet_initiative.get("retrySeconds") == 2,
          "petInitiative timings must be 10, 30, 5 and 2 seconds")
    for key in ("rest", "explore", "invite-play"):
        prompt = pet_initiative.get("prompts", {}).get(key, "")
        check(isinstance(prompt, str) and prompt.endswith("?") and not re.search(r"\d", prompt) and len(prompt) <= 10,
              f"petInitiative prompt for {key} must be a short optional question with no numbers")
        message = pet_initiative.get("messages", {}).get(key, "")
        check(isinstance(message, str) and message and not re.search(r"\d", message) and len(message) <= 20,
              f"petInitiative join message for {key} must be short, kind and number-free")
        check(isinstance(pet_initiative.get("labels", {}).get(key, ""), str) and
              pet_initiative.get("labels", {}).get(key), f"petInitiative label for {key} must exist")
    initiative_copy = " ".join(list(pet_initiative.get("prompts", {}).values()) +
                              list(pet_initiative.get("messages", {}).values()) +
                              [pet_initiative.get("tip", ""), pet_initiative.get("note", "")]).lower()
    for bad in ("sad", "angry", "upset", "cry", "naughty", "bad pet", "shame", "guilt", "lazy", "hate",
                "must ", "you should", "neglect", "distress"):
        check(bad not in initiative_copy, f"petInitiative copy must avoid blame or demand wording: {bad}")
    check("Tap the bubble to join" in pet_initiative.get("tip", "") and
          "Nothing is taken away" in pet_initiative.get("tip", ""),
          "petInitiative.tip must explain joining and that ignoring is safe")
    for token in ("issue #56", "r68-pet-initiative", "chooseintention()", "rest, explore and invite-play",
                  "tie-break order rest, explore, invite-play", "restsleepyratio (0.6)",
                  "verysleepyratio (0.85)", "basescores.rest (2)", "basescores.explore (1)",
                  "favoritebonus (2)", "lowjoybonus (1)", "lowjoybelow (50)",
                  "precedence is egg, angel, daycare, sick, asleep, hungry, mess, bored and busy",
                  "urgent cues (sick, hungry, mess, bored), sleep and quiet states keep priority",
                  "firstafterseconds 10", "everyseconds 30", "showseconds 5", "retryseconds 2",
                  "rest?, explore?, play?", "no demand", "join by tapping the bubble",
                  "ignore it or interrupt it", "without penalty", "joining gives no reward",
                  "no double reward", "never saved", "older saves", "existing pets", "fallback is clean",
                  "no scores show", "offline-first", "plain javascript", "126 sprites",
                  "sprite demo is unchanged", "tamaphony-v60", "test_pet_initiative.js"):
        check(token in pet_initiative.get("note", "").lower(), f"petInitiative.note must state: {token}")
    r68 = next((r for r in rules["rules"] if r["id"] == "R68-PET-INITIATIVE"), {})
    r68_text = json.dumps(r68, ensure_ascii=False).lower()
    check(r68.get("scope") == "play", "R68-PET-INITIATIVE must have scope play")
    for token in ("issue #56", "r68-pet-initiative", "chooseintention()", "pure plain javascript",
                  "3 intentions: rest, explore and invite-play",
                  "deterministic tie-break (rest, explore, invite-play)", "cooldown", "restsleepyratio (0.6)",
                  "verysleepyratio (0.85)", "basescores.rest (2)", "restextrascore (1)", "basescores.explore (1)",
                  "favoritebonus (2)", "basescores.invite-play (1)", "lowjoybonus (1)", "lowjoybelow (50)",
                  "precedence: egg, angel, daycare, sick, asleep, hungry, mess, bored, busy, then rest, explore, invite-play",
                  "urgent cues (sick, hungry, mess, bored), sleep and quiet states keep priority",
                  "firstafterseconds (10)", "everyseconds (30)", "showseconds (5)", "retryseconds (2)",
                  "rest?, explore?, play?", "invitation, not a demand",
                  "join by tapping the bubble, ignore it or interrupt it with any action without penalty",
                  "no reward and no double reward",
                  "no care, joy, timer, grade, preference, history, sound or save change",
                  "transient and never saved", "older saves", "existing pets", "fallback is clean",
                  "replay agrees", "no scores show", "offline-first", "plain javascript", "126 sprites",
                  "sprite demo unchanged", "tamaphony-v60", "test_pet_initiative.js"):
        check(token in r68_text, f"R68-PET-INITIATIVE must state: {token}")
    sim_initiative_src = read(os.path.join(HERE, "simulation.js"))
    for token in ("function initiativeFacts(facts)", "function chooseIntention(state, facts, context)",
                  'rule: "R68-PET-INITIATIVE"', "chooseIntention: chooseIntention", "saved: false",
                  "rewardsOnJoin: false", "gaugesChanged: false", "gradesChanged: false"):
        check(token in sim_initiative_src, f"simulation.js must implement R68 with: {token}")
    for token in ("const INITIATIVE = F.petInitiative || {", "function initiativeStep(dt)",
                  "function joinInvite()", "function interruptInitiative()", "function resetInitiative()",
                  "function hideInvite()", "function showInvite(result)",
                  "Sim.chooseIntention({ pet: g, care: care, joy: joy }, F", "INITIATIVE.tip",
                  "INITIATIVE.intentions", "INITIATIVE.messages", "INITIATIVE.prompts",
                  "INITIATIVE.everySeconds", "INITIATIVE.firstAfterSeconds", "INITIATIVE.showSeconds",
                  'type="button" class="g-invite" id="gameInvite"', 'id="gameInviteText"',
                  'id="gameInviteIcon"', "g-invite", "initiative-", "initiativeStep(dt)",
                  "resetInitiative()", "interruptInitiative()", "pointer-events: auto",
                  ".g-invite { animation: none; }", ".game-pet.initiative-rest img"):
        check(token in html, f"lcd-demo.html must implement the pet initiative wiring: {token}")
    check('id="gameInitiative"' not in html and 'id="initiativeScore"' not in html,
          "lcd-demo.html must not add an initiative score panel")
    test_initiative_src = read(os.path.join(HERE, "test_pet_initiative.js"))
    for token in ("factsRuleCacheAndWiring", "pureChoicePreferencesTieBreakAndBoundaries",
                  "urgentQuietAndSleepOverrides", "pageInvitationJoinIgnoreInterruptAndNoRewards",
                  "mutedReducedMotionAndOldSavesStayCompatible", "R68-PET-INITIATIVE", "petInitiative",
                  "tamaphony-v60", "126", "rest", "explore", "invite-play", "Rest?", "Explore?", "Play?",
                  "no double reward", "without penalty", "deterministic", "never saved", "replay",
                  "older saves", "reducedMotion", "add no sound", "cooldown", "urgent"):
        check(token in test_initiative_src, f"test_pet_initiative.js must test: {token}")
    check("test_pet_initiative.js" in web_workflow, "the web workflow must run test_pet_initiative.js")
    check("### Started in this pass (pet initiative, Issue #56)" in rules_md,
          "RULES.md must record the pet initiative pass")
    initiative_doc_tokens = ("R68-PET-INITIATIVE", "petInitiative", "Issue #56", "chooseIntention()", "rest",
                             "explore", "invite-play", "tie-break", "cooldown", "restSleepyRatio (0.6)",
                             "verySleepyRatio (0.85)", "baseScores.rest (2)", "favoriteBonus (2)",
                             "lowJoyBonus (1)", "lowJoyBelow (50)",
                             "egg, angel, daycare, sick, asleep, hungry, mess, bored and busy", "urgent cues",
                             "sleep", "firstAfterSeconds (10)", "everySeconds (30)", "showSeconds (5)",
                             "retrySeconds (2)", "Rest?", "Explore?", "Play?", "invitation, not a demand",
                             "join", "ignore", "interrupt", "without penalty", "no reward",
                             "no double reward", "never saved", "older saves", "existing pets", "replay",
                             "fallback", "offline-first", "plain JavaScript", "126", "Sprite demo",
                             "test_pet_initiative.js", "tamaphony-v60")
    for token in initiative_doc_tokens:
        check(token in rules_md, f"RULES.md must describe the pet initiative details: {token}")
    check("Let pets initiate optional activities based on needs and preferences" in backlog and
          "[#56](https://github.com/treytomes/tamaphony/issues/56)" in backlog,
          "BACKLOG.md must record the pet initiative task with Issue #56")
    for token in ("R68-PET-INITIATIVE", "petInitiative", "#56", "chooseIntention()", "rest", "explore",
                  "invite-play", "tie-break", "cooldown", "restSleepyRatio (0.6)", "verySleepyRatio (0.85)",
                  "baseScores.rest (2)", "favoriteBonus (2)", "lowJoyBonus (1)", "lowJoyBelow (50)",
                  "egg, angel, daycare, sick, asleep, hungry, mess, bored and busy", "urgent cues", "sleep",
                  "firstAfterSeconds (10)", "everySeconds (30)", "showSeconds (5)", "retrySeconds (2)",
                  "Rest?", "Explore?", "Play?", "invitation, not a demand", "join", "ignore", "interrupt",
                  "without penalty", "no reward", "no double reward", "never saved", "older saves",
                  "existing pets", "replay", "fallback", "offline-first", "plain JavaScript", "126",
                  "Sprite demo", "test_pet_initiative.js", "tamaphony-v60"):
        check(token in backlog, f"BACKLOG.md must describe the pet initiative: {token}")
    for token in initiative_doc_tokens:
        check(token in readme, f"README must describe the pet initiative: {token}")
    check("The `petInitiative` fact block records pet-initiated optional activities (Issue #56)." in readme,
          "README must mention the petInitiative fact block")
    check("The `derivedFacts` fact block records shared derived facts (Issue #58)." in readme,
          "README must mention the derivedFacts fact block")

    # ---- Shared derived facts (R69, Issue #58) --------------------------------
    derived = rules["facts"].get("derivedFacts", {})
    check(derived.get("rule") == "R69-DERIVED-FACTS", "derivedFacts must name R69-DERIVED-FACTS")
    check(derived.get("issue") == 58, "derivedFacts must record Issue #58")
    check(derived.get("saved") is False and derived.get("derivedOnly") is True,
          "derivedFacts must be derived only and never saved")
    check(derived.get("offlineFirst") is True and derived.get("plainJavaScript") is True,
          "derivedFacts must stay offline-first in plain JavaScript")
    check(derived.get("observed") == ["stage", "care", "joy", "asleep", "dirty", "resting", "fullness",
                                      "playCooldown", "sleepiness", "messAwakeTime", "stuffyTimer", "zeroTime"],
          "derivedFacts.observed must list the raw observed fields")
    check(derived.get("conclusions") == ["egg", "angel", "hatched", "resting", "sick", "sleeping", "awake",
                                         "hungry", "bored", "messy", "messReady", "stuffy", "tooFull",
                                         "feedEnabled", "canEat", "feedRefusal", "playEnabled", "canPlay",
                                         "playRefusal", "cue"],
          "derivedFacts.conclusions must list the inferred conclusions")
    check(derived.get("cues") == ["daycare", "egg", "angel", "sick", "asleep", "hungry", "bored", "adult", "happy"],
          "derivedFacts.cues must keep the cue priority")
    check(derived.get("feedRefusals") == ["resting", "locked", "sleeping", "full"],
          "derivedFacts.feedRefusals must list the Feed refusals")
    check(derived.get("playRefusals") == ["resting", "locked", "sleeping", "sick", "hungry", "cooldown"],
          "derivedFacts.playRefusals must list the Play refusals")
    for token in ("issue #58", "r69-derived-facts", "derivefacts()", "pure plain javascript",
                  "observed state", "inferred conclusions", "hungry", "bored", "awake", "caneat", "canplay",
                  "gauges.care.warnbelow", "gauges.joy.warnbelow", "stomach.mealsize (32)", "stomach.capacity (96)",
                  "reactions.refuseplay.carebelow", "playrefusedelta", "stubborn streak +3 = 33",
                  "playcooldown", "daycare, egg, angel, sick, asleep, hungry, bored, adult, happy",
                  "care 30 is not hungry and 29.9 is hungry", "joy 30 is not bored and 29.9 is bored",
                  "fullness 64 + 32 = 96 is allowed", "inferemotion()", "chooseintention()",
                  "play display", "replay_interface.js", "recomputed after every action, tick and wake reward (#38)",
                  "never persisted", "never saved as a pet field", "no new gauge", "no numbers",
                  "older saves", "existing pets", "fallback is clean", "replay and ui agree",
                  "one consistent story", "126 sprites", "sprite demo is unchanged", "offline-first",
                  "plain javascript", "tamaphony-v61", "test_pet_derived.js"):
        check(token in derived.get("note", "").lower(), f"derivedFacts.note must state: {token}")
    r69 = next((r for r in rules["rules"] if r["id"] == "R69-DERIVED-FACTS"), {})
    r69_text = json.dumps(r69, ensure_ascii=False).lower()
    check(r69.get("scope") == "play", "R69-DERIVED-FACTS must have scope play")
    for token in ("issue #58", "r69-derived-facts", "derivefacts()", "pure plain javascript",
                  "observed state", "inferred conclusions", "hungry", "bored", "awake", "caneat", "canplay",
                  "gauges.care.warnbelow (30)", "gauges.joy.warnbelow (30)", "stomach.mealsize (32)",
                  "stomach.capacity (96)", "reactions.refuseplay.carebelow (30)", "playrefusedelta",
                  "stubborn streak +3 = 33", "daycare, egg, angel, sick, asleep, hungry, bored, adult, happy",
                  "care 30 is not hungry and 29.9 is hungry", "joy 30 is not bored and 29.9 is bored",
                  "fullness 64 + 32 = 96 is allowed", "inferemotion()", "chooseintention()",
                  "rendergame() pill", "playwithpet()", "clearcallifsatisfied()",
                  "replay_interface.js validatesnapshot()", "recomputed after every action, tick and wake reward (#38)", "no save field is added",
                  "never persisted and never saved as a pet field", "older saves", "existing pets", "fallback is clean",
                  "replay and ui agree", "without exposing new gauges or numbers", "126 sprites",
                  "sprite demo is unchanged", "offline-first", "plain javascript", "tamaphony-v61",
                  "test_pet_derived.js"):
        check(token in r69_text, f"R69-DERIVED-FACTS must state: {token}")
    sim_derived_src = read(os.path.join(HERE, "simulation.js"))
    for token in ("function derivedFactsConfig(facts)", "function deriveFacts(state, facts, context)",
                  'rule: "R69-DERIVED-FACTS"', "deriveFacts: deriveFacts", "observed: observed",
                  "refusals: { feed: feedRefusal, play: playRefusal }", "saved: false", "gaugesChanged: false", "gradesChanged: false",
                  "hungry:", "bored:", "awake:", "canEat:", "canPlay:",
                  "feedRefusal:", "playRefusal:", "const derived = deriveFacts"):
        check(token in sim_derived_src, f"simulation.js must implement R69 with: {token}")
    for token in ("function currentDerived()", "Sim.deriveFacts({ pet: g, care: care, joy: joy }, F)",
                  "const d = currentDerived();", "const sick = d.sick;", "const asleep = d.sleeping;",
                  "const showMess = d.messy;", "d.hungry", "d.bored", "d.tooFull", "d.feedEnabled", "d.playEnabled"):
        check(token in html, f"lcd-demo.html must share the derived facts: {token}")
    check('id="derivedPanel"' not in html and 'id="derivedScore"' not in html,
          "lcd-demo.html must not add a derived facts panel or gauge")
    replay_derived_src = read(os.path.join(HERE, "replay_interface.js"))
    for token in ('require("./simulation.js")', "Sim.deriveFacts(", "derived.hungry", "derived.bored"):
        check(token in replay_derived_src, f"replay_interface.js must share the derived facts: {token}")
    test_derived_src = read(os.path.join(HERE, "test_pet_derived.js"))
    for token in ("factsRuleCacheAndWiring", "pureDerivationBoundariesObservedAndInferred",
                  "actionsAndWakeRewardsRecompute", "replayUiAndExplanationsAgree",
                  "offlineAndOldSavesStayCompatible", "R69-DERIVED-FACTS", "derivedFacts",
                  "tamaphony-v61", "126", "deriveFacts", "observed", "conclusions", "hungry", "bored",
                  "awake", "canEat", "canPlay", "replay", "wake rewards", "never saved", "older saves",
                  "existing pets", "no new gauge", "offline", "plain JavaScript", "Sprite demo"):
        check(token in test_derived_src, f"test_pet_derived.js must test: {token}")
    check("test_pet_derived.js" in web_workflow, "the web workflow must run test_pet_derived.js")
    check("### Started in this pass (derived facts, Issue #58)" in rules_md,
          "RULES.md must record the derived facts pass")
    derived_doc_tokens = ("R69-DERIVED-FACTS", "derivedFacts", "Issue #58", "deriveFacts()",
                          "observed state", "inferred conclusions", "hungry", "bored", "awake", "canEat",
                          "canPlay", "exact boundaries", "Care 30", "Joy 30", "wake rewards (#38)",
                          "replay and UI agree", "never saved", "older saves", "existing pets",
                          "no new gauge", "offline-first", "plain JavaScript", "126", "Sprite demo",
                          "test_pet_derived.js", "tamaphony-v61")
    for token in derived_doc_tokens:
        check(token in rules_md, f"RULES.md must describe the derived facts details: {token}")
    check("Share derived facts between simulation, display and explanations" in backlog and
          "[#58](https://github.com/treytomes/tamaphony/issues/58)" in backlog,
          "BACKLOG.md must record the derived facts task with Issue #58")
    for token in ("R69-DERIVED-FACTS", "derivedFacts", "#58", "deriveFacts()", "observed state",
                  "inferred conclusions", "hungry", "bored", "awake", "canEat", "canPlay",
                  "Care 30", "Joy 30", "wake rewards (#38)", "replay and UI agree", "never saved",
                  "older saves", "existing pets", "no new gauge", "offline-first", "plain JavaScript",
                  "126", "Sprite demo", "test_pet_derived.js", "tamaphony-v61"):
        check(token in backlog, f"BACKLOG.md must describe the derived facts: {token}")
    for token in derived_doc_tokens:
        check(token in readme, f"README must describe the derived facts: {token}")

    # ---- Attention priority (R70, Issue #59) --------------------------------
    attention_priority = rules["facts"].get("attentionPriority", {})
    check(attention_priority.get("issue") == 59, "attentionPriority must record Issue #59")
    check(attention_priority.get("version") == 1, "attentionPriority version must be 1")
    check(attention_priority.get("rule") == "R70-ATTENTION-PRIORITY",
          "attentionPriority must name R70-ATTENTION-PRIORITY")
    check(attention_priority.get("candidates") == ["hungry", "mess", "bored"],
          "attentionPriority candidates must be hungry, mess, bored")
    check(attention_priority.get("priority") == ["hungry", "mess", "bored"],
          "attentionPriority priority must be hungry > mess > bored")
    check(attention_priority.get("tieBreak") == ["hungry", "mess", "bored"],
          "attentionPriority tieBreak must be deterministic hungry, mess, bored")
    check(attention_priority.get("cooldownRequired") == ["hungry", "bored"],
          "attentionPriority cooldownRequired must be hungry and bored")
    check(attention_priority.get("ignoresCooldown") == ["mess"],
          "attentionPriority ignoresCooldown must be mess")
    check(attention_priority.get("persistent") == ["mess"] and
          attention_priority.get("noSulk") == ["mess"] and attention_priority.get("noAnswer") == ["mess"],
          "attentionPriority must record mess persistence and no sulk or answer")
    check(attention_priority.get("oneActionAtATime") is True and
          attention_priority.get("suppressCompeting") is True,
          "attentionPriority must show one action at a time and suppress competing conclusions")
    check(attention_priority.get("derivedFrom") == "derivedFacts",
          "attentionPriority must read shared derived facts")
    check(attention_priority.get("saved") is False and attention_priority.get("derivedOnly") is True,
          "attentionPriority must be derived only and never saved")
    check(attention_priority.get("offlineFirst") is True and
          attention_priority.get("plainJavaScript") is True,
          "attentionPriority must stay offline-first in plain JavaScript")
    for token in ("issue #59", "r70-attention-priority", "resolveattention()", "derivedfacts",
                  "hungry > mess > bored", "eligibility", "priority", "tie-break", "hungry, mess, bored",
                  "cooldown", "suppressed", "comes from", "callcooldown 0", "mess ignores callcooldown",
                  "cooling-down hungry need", "active lower call", "replaces bored without a sulk",
                  "never sulks", "cleaning", "sleep", "sickness", "daycare", "egg", "angel", "wake",
                  "recovery", "one understandable next action", "hungry asks to feed",
                  "messy asks to clean the mess", "bored asks to play", "prompts do not flicker",
                  "alerts do not repeat", "pure plain javascript", "never mutates inputs",
                  "never saves a field", "offline replay", "older saves", "existing pets",
                  "offline-first", "126 sprites", "sprite demo", "tamaphony-v62",
                  "test_attention_priority.js"):
        check(token in attention_priority.get("note", "").lower(),
              f"attentionPriority.note must state: {token}")
    r70 = next((r for r in rules["rules"] if r["id"] == "R70-ATTENTION-PRIORITY"), {})
    r70_text = json.dumps(r70, ensure_ascii=False).lower()
    check(r70.get("scope") == "play", "R70-ATTENTION-PRIORITY must have scope play")
    check(r70.get("refs") == [59, 57, 41], "R70-ATTENTION-PRIORITY must reference #59, #57 and #41")
    for token in ("issue #59", "r70-attention-priority", "resolveattention()", "narrow pilot",
                  "hungry > mess > bored", "no broad engine rewrite", "no new save field",
                  "eligibility comes from derivedfacts", "awake", "gauges.care.warnbelow (30)",
                  "mess.callafterawakeseconds (100)", "gauges.joy.warnbelow (30)",
                  "priority and tie-break", "hungry, mess, bored", "suppressed", "cooldown",
                  "callcooldown 0", "mess ignores callcooldown", "cooling-down hungry need",
                  "active lower call", "replaces bored without a sulk", "never sulks",
                  "attentioncall.giveupseconds", "cleaning", "sleep", "sickness (care <= 0)",
                  "daycare", "egg", "angel", "wake", "recovery", "prompts do not flicker",
                  "alerts do not repeat", "simulation.js step()", "opt-in r70 trace",
                  "why alternatives lost", "replay and ui agree", "one understandable next action",
                  "hungry asks to feed", "messy asks to clean the mess", "bored asks to play",
                  "new gauges", "no numbers", "offline-first", "existing pets", "older saves",
                  "126 sprites", "sprite demo", "test_attention_priority.js",
                  "parity with #30 and #39", "concurrent needs",
                  "cleaning, sleep, sickness, recovery, offline replay", "child play check"):
        check(token in r70_text, f"R70-ATTENTION-PRIORITY must state: {token}")
    sim_attention_src = read(os.path.join(HERE, "simulation.js"))
    for token in ("function attentionPriorityConfig(facts)",
                  "function resolveAttention(state, facts, context)",
                  'rule: cfg.rule || "R70-ATTENTION-PRIORITY"',
                  "resolveAttention: resolveAttention",
                  "const attention = resolveAttention(next, facts, { derived: derivedNow });",
                  "suppressed: suppressed.slice()", "selected: selected", "saved: false",
                  "gaugesChanged: false", "gradesChanged: false", "action = \"replace\"",
                  "action = \"persist\"", "action = \"clear\""):
        check(token in sim_attention_src, f"simulation.js must implement R70 with: {token}")
    check("fetch(" not in sim_attention_src and "localStorage" not in sim_attention_src,
          "attention priority must use no network or browser storage")
    for token in ("function currentAttention(derived)",
                  "Sim.resolveAttention({ pet: g, care: care, joy: joy }, F, { derived: d })",
                  "const attention = currentAttention(d);",
                  "const primaryReason = attention && attention.selected",
                  'live = "MESSY";', 'primaryReason === "mess"',
                  'const messNote = showMess && !sick && primaryReason !== "hungry" && primaryReason !== "bored"',
                  "if (attention && !attention.activeValid)"):
        check(token in html, f"lcd-demo.html must implement R70 with: {token}")
    check('id="attentionPanel"' not in html and 'id="gameAttention"' not in html,
          "lcd-demo.html must not add an attention gauge or panel")
    test_attention_src = read(os.path.join(HERE, "test_attention_priority.js"))
    for token in ("factsRuleCacheAndWiring", "pureEligibilityPriorityTieBreakCooldownAndSuppression",
                  "parityWithMessCallAndAwakeTime", "cleaningSleepSicknessRecoveryAndOfflineReplay",
                  "displayOneActionAtATimeAndNoFlicker", "R70-ATTENTION-PRIORITY",
                  "attentionPriority", "resolveAttention", "tamaphony-v63", "126", "hungry > mess > bored",
                  "tie-break", "cooldown", "suppressed", "concurrent needs", "cleaning", "sleep",
                  "sickness", "recovery", "offline replay", "why alternatives lost", "one next action",
                  "HUNGRY", "MESSY", "BORED", "no flicker", "repeated alerts", "never saved",
                  "older saves", "existing pets", "offline-first", "plain JavaScript", "Sprite demo"):
        check(token in test_attention_src, f"test_attention_priority.js must test: {token}")
    check("test_attention_priority.js" in web_workflow,
          "the web workflow must run test_attention_priority.js")
    check("### Started in this pass (attention priority, Issue #59)" in rules_md,
          "RULES.md must record the attention priority pass")
    check("The `attentionPriority` fact block records explicit attention priority (Issue #59)." in readme,
          "README must mention the attentionPriority fact block")
    attention_doc_tokens = ("R70-ATTENTION-PRIORITY", "attentionPriority", "Issue #59",
                            "resolveAttention()", "hungry > mess > bored", "eligibility", "priority",
                            "tie-break", "cooldown", "suppression", "suppressed", "concurrent needs",
                            "cleaning", "sleep", "sickness", "recovery", "offline replay",
                            "why alternatives lost", "one next action", "HUNGRY", "MESSY", "BORED",
                            "no flicker", "repeated alerts", "never saved", "older saves",
                            "existing pets", "offline-first", "plain JavaScript", "126", "Sprite demo",
                            "test_attention_priority.js", "tamaphony-v62")
    for token in attention_doc_tokens:
        check(token in rules_md, f"RULES.md must describe the attention priority details: {token}")
    check("Resolve competing attention rules with explicit priorities" in backlog and
          "[#59](https://github.com/treytomes/tamaphony/issues/59)" in backlog,
          "BACKLOG.md must record the attention priority task with Issue #59")
    for token in ("R70-ATTENTION-PRIORITY", "attentionPriority", "#59", "resolveAttention()",
                  "hungry > mess > bored", "eligibility", "priority", "tie-break", "cooldown",
                  "suppression", "suppressed", "concurrent needs", "cleaning", "sleep", "sickness",
                  "recovery", "offline replay", "why alternatives lost", "one next action", "HUNGRY",
                  "MESSY", "BORED", "no flicker", "repeated alerts", "never saved", "older saves",
                  "existing pets", "offline-first", "plain JavaScript", "126", "Sprite demo",
                  "test_attention_priority.js", "tamaphony-v62"):
        check(token in backlog, f"BACKLOG.md must describe the attention priority: {token}")
    for token in attention_doc_tokens:
        check(token in readme, f"README must describe the attention priority: {token}")

    # ---- Friendly explanations (R71, Issue #60) ------------------------------
    friendly = rules["facts"].get("friendlyExplanations", {})
    check(friendly.get("issue") == 60, "friendlyExplanations must record Issue #60")
    check(friendly.get("version") == 1, "friendlyExplanations version must be 1")
    check(friendly.get("rule") == "R71-FRIENDLY-EXPLANATIONS",
          "friendlyExplanations must name R71-FRIENDLY-EXPLANATIONS")
    check(friendly.get("kinds") == ["need", "refusal", "evolution"],
          "friendlyExplanations kinds must be need, refusal, evolution")
    check(friendly.get("optional") is True and friendly.get("dismissible") is True and
          friendly.get("dismissLabel") == "Dismiss thought",
          "friendlyExplanations must be optional and dismissible with a friendly label")
    check(friendly.get("maxSentences") == 1 and
          isinstance(friendly.get("maxTextLength"), int) and friendly.get("maxTextLength") <= 120,
          "friendlyExplanations must limit each bubble to one short sentence")
    check(friendly.get("showSeconds") == {"need": 8, "refusal": 5, "evolution": 9},
          "friendlyExplanations showSeconds must be need 8, refusal 5, evolution 9")
    check(friendly.get("staleClearing") is True and friendly.get("usesActualOutcome") is True and
          friendly.get("cappedEffectsReported") is True and friendly.get("gradesExposed") is False,
          "friendlyExplanations must clear stale text, report actual and capped outcomes and hide grades")
    check(friendly.get("network") is False and friendly.get("languageModel") is False and
          friendly.get("saved") is False,
          "friendlyExplanations must use no network or language model and never save")
    check(friendly.get("offlineFirst") is True and friendly.get("plainJavaScript") is True,
          "friendlyExplanations must stay offline-first in plain JavaScript")
    templates = friendly.get("templates", {})
    for key in ("need", "refusal", "evolution"):
        check(key in templates, f"friendlyExplanations templates must include {key}")
    for key in ("hungry", "mess", "bored"):
        check(key in templates.get("need", {}), f"friendlyExplanations need template missing {key}")
    for key in ("feed-full", "feed-sleeping", "feed-resting", "feed-locked-egg", "feed-locked-angel",
                "play-hungry", "play-cooldown", "play-sick", "play-sleeping", "play-resting",
                "play-locked-egg", "play-locked-angel"):
        check(key in templates.get("refusal", {}), f"friendlyExplanations refusal template missing {key}")
    for key in ("firstPlayJoyBonus", "playJoyDelta", "playCareCostDelta", "sleepSecondsDelta",
                "playRefuseDelta", "gift", "callGiveUpDelta", "joyDecayDelta", "adultMonarch", "default"):
        check(key in templates.get("evolution", {}), f"friendlyExplanations evolution template missing {key}")
    for key in ("applied", "capped", "full"):
        check(key in templates.get("evolution", {}).get("careCushion", {}),
              f"friendlyExplanations careCushion template missing {key}")
    for group in templates.values():
        for entry in group.values():
            if isinstance(entry, dict) and "text" in entry:
                check(entry.get("text", "").endswith("!") and entry.get("text", "").count("!") == 1,
                      "friendly explanations must be one short, kind sentence")
                check(bool(entry.get("suggestion")) and bool(entry.get("icon")),
                      "friendly explanations must include a picture and an actionable suggestion")
    for token in ("issue #60", "r71-friendly-explanations", "local templates", "actual decision facts",
                  "need", "refusal", "evolution", "one short, kind sentence", "picture",
                  "actionable suggestion", "explainfriendly()", "derivefacts()", "resolveattention()",
                  "selected rule", "actual outcome", "capped effects", "#40", "shy start care cushion",
                  "without a network", "language model", "extra simulation change", "optional",
                  "non-blocking", "dismissible", "ignore it and still play", "stale messages clear",
                  "never exposes internal grades", "no sound", "new gauge", "save field",
                  "126 sprites", "older saves", "existing pets", "offline-first", "plain javascript",
                  "replay and ui agree", "sprite demo", "tamaphony-v63", "test_friendly_explanations.js"):
        check(token in friendly.get("note", "").lower(),
              f"friendlyExplanations.note must state: {token}")
    r71 = next((r for r in rules["rules"] if r["id"] == "R71-FRIENDLY-EXPLANATIONS"), {})
    r71_text = json.dumps(r71, ensure_ascii=False).lower()
    check(r71.get("scope") == "play", "R71-FRIENDLY-EXPLANATIONS must have scope play")
    check(r71.get("refs") == [60, 57, 41], "R71-FRIENDLY-EXPLANATIONS must reference #60, #57 and #41")
    for token in ("issue #60", "r71-friendly-explanations", "optional", "local", "offline-first",
                  "plain javascript", "no network", "language model", "no extra simulation change",
                  "explainfriendly()", "one short, kind sentence", "picture", "actionable suggestion",
                  "derivefacts()", "resolveattention()", "feedrefusal", "playrefusal", "evolve event",
                  "need explanations", "r70-attention-priority", "hungry asks to tap feed",
                  "mess asks to tap the mess", "bored asks to tap play", "refusal explanations",
                  "r09-feed", "r31-refuse-play", "r34-trait-effects", "stubborn streak",
                  "r42-play-cooldown", "r10-play-action", "r27-sleep-effects", "r60-daycare",
                  "actual outcome", "changes no care", "evolution explanations", "r05-grow-stage",
                  "capped effects", "issue #40", "shy start care cushion", "actual trait outcome",
                  "cap at 100", "no internal grade", "gamethought", "non-blocking",
                  "close/dismiss button", "ignore it and still play", "no sound", "reward", "gauge",
                  "save field", "leaving play", "daycare", "sickness", "loading", "restoring",
                  "new egg", "no alert repeats", "never saved", "older saves", "existing pets",
                  "replay", "126 sprites", "sprite demo", "tamaphony-v63",
                  "test_friendly_explanations.js", "child play check"):
        check(token in r71_text, f"R71-FRIENDLY-EXPLANATIONS must state: {token}")
    for token in ("explainFriendly()", "deriveFacts()", "resolveAttention()", "evolve()", "step()",
                  "showThought()", "hideThought()", "thoughtStep()", "renderGame()",
                  "showRefusalThought()", "showEvolutionThought()", "feed()", "playWithPet()",
                  "test_friendly_explanations.js"):
        check(token in r71.get("source", ""), f"R71 source must name {token}")
    for token in ("function friendlyExplanationsConfig(facts)",
                  "function explainFriendly(state, facts, context)",
                  'rule: cfg.rule || "R71-FRIENDLY-EXPLANATIONS"',
                  "explainFriendly: explainFriendly",
                  'sourceRule = attention.rule || "R70-ATTENTION-PRIORITY"',
                  '"feed-full": ["R09-FEED", ["R09-FEED"]]',
                  '"play-hungry": ["R31-REFUSE-PLAY", ["R31-REFUSE-PLAY", "R10-PLAY-ACTION"]]',
                  '"play-cooldown": ["R42-PLAY-COOLDOWN", ["R42-PLAY-COOLDOWN", "R10-PLAY-ACTION"]]',
                  '"play-sick": ["R10-PLAY-ACTION", ["R10-PLAY-ACTION", "R31-REFUSE-PLAY"]]',
                  'rules.push("R34-TRAIT-EFFECTS")', 'sourceRule = "R05-GROW-STAGE"',
                  "careCapped: capped", "careApplied: applied", "gradesExposed: false",
                  "saved: false", "network: false", "languageModel: false",
                  "careBefore: careBeforeCushion", "careAfter: state.care",
                  "careNominal: learned.type === \"careCushion\" ? learned.amount : 0",
                  "careApplied: careApplied",
                  "careCapped: learned.type === \"careCushion\" && careApplied < learned.amount"):
        check(token in sim_src, f"simulation.js must implement R71 with: {token}")
    check("fetch(" not in sim_src and "localStorage" not in sim_src,
          "friendly explanations must use no network or browser storage")
    for token in ('id="gameThought"', 'id="gameThoughtPic"', 'id="gameThoughtText"',
                  'id="gameThoughtClose"', 'role="note" aria-live="polite"',
                  'aria-label="Dismiss thought"', "const EXPLANATIONS = F.friendlyExplanations ||",
                  'const thoughtEl = $("gameThought")', "let thought = { current:",
                  "function thoughtAllowed()", "function needThoughtAllowed()",
                  "function hideThought()", "function resetThought()", "function showThought(res)",
                  "function thoughtStep(dt)", "function showRefusalThought(action, refusal)",
                  "function showEvolutionThought(event)", "THOUGHT_PICS", "Sim.explainFriendly(",
                  ".g-thought {", ".g-thought[hidden]", ".g-thought-close::after", "inset: -8px",
                  "pointer-events: none", 'data-kind="refusal"', 'data-kind="evolution"',
                  'showRefusalThought("feed", d.feedRefusal || "full")',
                  'showRefusalThought("play", "hungry")',
                  'showRefusalThought("play", "cooldown")',
                  'showRefusalThought("play", "sick")', "showEvolutionThought(event)",
                  "if (!offline) thoughtStep(dt);", "if (thought.current) {",
                  "hideThought(); // R71: leaving Play hides the thought bubble and clears stale text.",
                  "hideThought(); // R71: daycare pauses play and clears a stale thought.",
                  "hideThought(); // R71: sickness clears a stale friendly thought.",
                  "hideThought(); // R71: sleep clears a stale friendly thought.",
                  "hideThought(); // R71: the angel clears any friendly thought.",
                  'thoughtCloseEl.addEventListener("click"', "EXPLANATIONS.tip",
                  'const thoughtNow = thought.current ? "1" : "0";',
                  '.game-lcd[data-thought="1"] .g-recall'):
        check(token in html, f"lcd-demo.html must implement R71 with: {token}")
    check('id="thoughtPanel"' not in html and 'id="thoughtGauge"' not in html,
          "lcd-demo.html must not add a thought panel or gauge")
    test_friendly_src = read(os.path.join(HERE, "test_friendly_explanations.js"))
    for token in ("factsRuleCacheAndWiring", "pureNeedExplanationsMatchSelectedAttention",
                  "refusalExplanationsMatchSelectedRuleAndOutcome",
                  "evolutionExplanationsUseActualOutcomeIncludingCap",
                  "pageBubbleIsOptionalDismissibleAndClearsStaleMessages",
                  "R71-FRIENDLY-EXPLANATIONS", "friendlyExplanations", "explainFriendly",
                  "tamaphony-v63", "126", "need", "refusal", "evolution", "capped", "#40",
                  "Shy Start", "dismiss", "stale", "older saves", "replay", "offline-first",
                  "plain JavaScript", "Sprite demo"):
        check(token in test_friendly_src, f"test_friendly_explanations.js must test: {token}")
    check("test_friendly_explanations.js" in web_workflow,
          "the web workflow must run test_friendly_explanations.js")
    check("### Started in this pass (friendly explanations, Issue #60)" in rules_md,
          "RULES.md must record the friendly explanations pass")
    check("The `friendlyExplanations` fact block records optional friendly explanations (Issue #60)." in readme,
          "README must mention the friendlyExplanations fact block")
    friendly_doc_tokens = ("R71-FRIENDLY-EXPLANATIONS", "friendlyExplanations", "Issue #60",
                           "explainFriendly()", "need", "refusal", "evolution", "selected rule",
                           "actual outcome", "capped effects", "#40", "Shy Start", "optional",
                           "dismissible", "stale", "one short, kind sentence", "picture",
                           "actionable suggestion", "grades", "126 sprites", "offline-first",
                           "plain JavaScript", "Sprite demo", "test_friendly_explanations.js",
                           "tamaphony-v63")
    for token in friendly_doc_tokens:
        check(token in rules_md, f"RULES.md must describe the friendly explanations details: {token}")
        check(token in readme, f"README must describe the friendly explanations: {token}")
    check("Show friendly explanations for needs, refusals and evolution" in backlog and
          "[#60](https://github.com/treytomes/tamaphony/issues/60)" in backlog,
          "BACKLOG.md must record the friendly explanations task with Issue #60")
    for token in ("R71-FRIENDLY-EXPLANATIONS", "friendlyExplanations", "#60", "explainFriendly()",
                  "need", "refusal", "evolution", "selected rule", "actual outcome",
                  "capped effects", "#40", "Shy Start", "optional", "dismissible", "stale",
                  "one short, kind sentence", "picture", "actionable suggestion", "grades",
                  "126 sprites", "offline-first", "plain JavaScript", "Sprite demo",
                  "test_friendly_explanations.js", "tamaphony-v63"):
        check(token in backlog, f"BACKLOG.md must describe the friendly explanations: {token}")

    return report()


def report():
    if ERRORS:
        print(f"RULES AUDIT FAILED: {len(ERRORS)} problem(s)")
        for error in ERRORS:
            print(" -", error)
        return 1
    print("Rules audit passed: rules.json, manifest, chart, rules.js, page copy, service worker and README agree.")
    print("Open balance note and audit findings are in files/tamaphony/RULES.md.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

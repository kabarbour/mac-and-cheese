"""
Word -> theme tags for the Semantics charts.

Base list is THEMES from data-collection/slot_analysis.py (Kaitlyn's).
EXTRA_TAGS holds words added on 2026-12-04 so ~83% of slot words get a theme;
two of them start new themes (Story/Performance, People/Kin).
Edit freely, then rerun scripts/build_data.py. First match wins, like the original.
"""

THEMES = {
    "Power/Royalty":      {"court","crown","throne","kingdom","realm","empire","king","queen","lord","duke","heir","reign", 
                           "power", "prince", "princess"},
    
    "Nature/Elements":    {"fire","ice","snow","storm","sea","stone","ash","ember","frost","wind","earth","water",
                         "thorn","rose","bloom","salt","smoke","mist","fog","rain","river","forest",
                         "sand","flame","dragon","raven"},
    
    "Darkness/Shadow":    {"shadow","shadows","darkness","night","dusk","death","void","dark","shade","ruin","wraith","decay"},
    
    "Light/Celestial":    {"star","stars","sun","moon","light","dawn","sky","silver","gold","ember","starlight"},

    "War/Conflict":       {"blade","sword","battle","war","wrath","fury","rage","iron","steel","arrow","shield","blood", 
                           "poison", "vengeance", "malice", "hate", "flesh", "tear", "greed", "dust", "betrayal", "bone",
                           "chaos", "echo", "saint", "siren", "cruel", "treason", "anarchy", "sin", "sinister", "thief"},

    "Abstract/Emotion":   {"soul","heart","fate","dream","desire","curse","sin","wish","sorrow","grief","hope", "vow", 
                           "love", "myth", "legend", "heartache", "passion", "lust", "envy", "scorn", "nightmare", "courage", 
                         "truth","lie","lies","secret","secrets","whisper","magic","glass","madness","deceit", "promise", "glory", "promise"},
    
    "Places": {"city", "house", "place", "ship", "island", "tower", "cathedral", "gate", "bridge", "road", "path", "wall", "forest", "river",},

    "Creatures/Beings":    {"beast", "monster", "demon", "angel", "god", "goddess", "fae", "witch", "wizard", "vampire", 
                            "werewolf", "ghost", "spirit", "giant", "siren", "saint"}
}

EXTRA_TAGS = {
    "Story/Performance": {"song", "dance", "game", "book", "tale", "ink", "ballad"},
    "People/Kin":        {"girl", "sister", "daughter", "child", "fellowship"},
    "Power/Royalty":     {"lady", "legacy", "silk"},
    "Creatures/Beings":  {"wing", "feather", "fang", "pack", "creature", "scale", "serpent"},
    "Light/Celestial":   {"day", "moonlight"},
    "Nature/Elements":   {"air", "breath", "vine", "pearl"},
    "Abstract/Emotion":  {"veil", "spell", "mask", "time", "silence"},
    "Places":            {"isle"},
    "War/Conflict":      {"fierce"},
    "Darkness/Shadow":   {"deadly"},
}


def label_theme(word):
    w = word.lower()
    for theme, keywords in THEMES.items():
        if w in keywords:
            return theme
    for theme, keywords in EXTRA_TAGS.items():
        if w in keywords:
            return theme
    return "Unthemed"

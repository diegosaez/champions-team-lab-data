// Generated from PokemonChampions/Engine/BattleSim.swift (SimMoves) by gen_tables.py: same move tables as the app engine.
export const T: any = {};
T.protect = new Set(["protect", "detect", "spikyshield", "banefulbunker", "kingsshield", "silktrap", "burningbulwark", "obstruct"]);
T.redirect = new Set(["followme", "ragepowder"]);
T.screens = new Set(["reflect", "lightscreen", "auroraveil"]);
T.recovery = {
        "recover": 0.5, "roost": 0.5, "slackoff": 0.5, "softboiled": 0.5, "milkdrink": 0.5, "shoreup": 0.5,
        "moonlight": 0.5, "morningsun": 0.5, "synthesis": 0.5, "junglehealing": 0.25, "lifedew": 0.25,
    };
T.setup = {
        "swordsdance": [2, 0, 0, 0, 0], "nastyplot": [0, 0, 2, 0, 0], "dragondance": [1, 0, 0, 0, 1],
        "calmmind": [0, 0, 1, 1, 0], "quiverdance": [0, 0, 1, 1, 1], "bulkup": [1, 1, 0, 0, 0],
        "shellsmash": [2, -1, 2, -1, 2], "irondefense": [0, 2, 0, 0, 0], "agility": [0, 0, 0, 0, 2],
        "coil": [1, 1, 0, 0, 0], "victorydance": [1, 1, 0, 0, 1], "curse": [1, 1, 0, 0, -1],
        "tailglow": [0, 0, 3, 0, 0], "growth": [1, 0, 1, 0, 0], "workup": [1, 0, 1, 0, 0],
        "honeclaws": [1, 0, 0, 0, 0], "amnesia": [0, 0, 0, 2, 0], "cosmicpower": [0, 1, 0, 1, 0],
        "acidarmor": [0, 2, 0, 0, 0], "cottonguard": [0, 3, 0, 0, 0], "bellydrum": [6, 0, 0, 0, 0],
        "rockpolish": [0, 0, 0, 0, 2], "autotomize": [0, 0, 0, 0, 2], "shiftgear": [1, 0, 0, 0, 2],
        "noretreat": [1, 1, 1, 1, 1], "clangoroussoul": [1, 1, 1, 1, 1], "filletaway": [2, 0, 2, 0, 2],
    };
T.debuff = {
        "partingshot": [-1, 0, -1, 0, 0], "nobleroar": [-1, 0, -1, 0, 0], "charm": [-2, 0, 0, 0, 0],
        "featherdance": [-2, 0, 0, 0, 0], "scaryface": [0, 0, 0, 0, -2], "faketears": [0, 0, 0, -2, 0],
        "screech": [0, -2, 0, 0, 0], "eerieimpulse": [0, 0, -2, 0, 0], "growl": [-1, 0, 0, 0, 0],
        "stringshot": [0, 0, 0, 0, -2], "cottonspore": [0, 0, 0, 0, -2], "tickle": [-1, -1, 0, 0, 0],
    };
T.statusMoves = {
        "willowisp": 'brn', "thunderwave": 'par', "glare": 'par', "stunspore": 'par',
        "spore": 'slp', "sleeppowder": 'slp', "hypnosis": 'slp', "lovelykiss": 'slp', "darkvoid": 'slp',
        "toxic": 'tox', "poisonpowder": 'psn', "toxicthread": 'psn',
    };
T.powder = new Set(["spore", "sleeppowder", "stunspore", "poisonpowder", "ragepowder"]);
T.weatherMoves = {"sunnyday": "sun", "raindance": "rain", "sandstorm": "sand", "snowscape": "snow", "chillyreception": "snow"};
T.terrainMoves = {"grassyterrain": "grassy", "psychicterrain": "psychic", "electricterrain": "electric", "mistyterrain": "misty"};
T.hitsAlly = new Set(["earthquake", "surf", "discharge", "bulldoze", "explosion", "selfdestruct", "mistyexplosion",
                                        "sludgewave", "lavaplume", "boomburst", "petalblizzard", "magnitude", "searingshot", "paraboliccharge", "synchronoise"]);
T.selfAfter = {
        "dracometeor": [0, 0, -2, 0, 0], "leafstorm": [0, 0, -2, 0, 0], "overheat": [0, 0, -2, 0, 0],
        "fleurcannon": [0, 0, -2, 0, 0], "psychoboost": [0, 0, -2, 0, 0], "makeitrain": [0, 0, -1, 0, 0],
        "closecombat": [0, -1, 0, -1, 0], "superpower": [-1, -1, 0, 0, 0], "headlongrush": [0, -1, 0, -1, 0],
        "armorcannon": [0, -1, 0, -1, 0], "dragonascent": [0, -1, 0, -1, 0], "hammerarm": [0, 0, 0, 0, -1],
        "icehammer": [0, 0, 0, 0, -1], "clangingscales": [0, -1, 0, 0, 0], "spinout": [0, 0, 0, 0, -2],
        "vcreate": [0, -1, 0, -1, -1], "torchsong": [0, 0, 1, 0, 0], "flamecharge": [0, 0, 0, 0, 1],
        "poweruppunch": [1, 0, 0, 0, 0], "trailblaze": [0, 0, 0, 0, 1], "aquastep": [0, 0, 0, 0, 1],
        "rapidspin": [0, 0, 0, 0, 1], "esperwing": [0, 0, 0, 0, 1], "chargebeam": [0, 0, 1, 0, 0],
        "meteormash": [1, 0, 0, 0, 0], "scaleshot": [0, -1, 0, 0, 1],
    };
T.dropTarget = {
        "icywind": [1, [0, 0, 0, 0, -1]], "electroweb": [1, [0, 0, 0, 0, -1]], "bulldoze": [1, [0, 0, 0, 0, -1]],
        "rocktomb": [1, [0, 0, 0, 0, -1]], "mudshot": [1, [0, 0, 0, 0, -1]], "lowsweep": [1, [0, 0, 0, 0, -1]],
        "snarl": [1, [0, 0, -1, 0, 0]], "strugglebug": [1, [0, 0, -1, 0, 0]], "skittersmack": [1, [0, 0, -1, 0, 0]],
        "mysticalfire": [1, [0, 0, -1, 0, 0]], "spiritbreak": [1, [0, 0, -1, 0, 0]], "lunge": [1, [-1, 0, 0, 0, 0]],
        "breakingswipe": [1, [-1, 0, 0, 0, 0]], "tropkick": [1, [-1, 0, 0, 0, 0]], "chillingwater": [1, [-1, 0, 0, 0, 0]],
        "bittermalice": [1, [-1, 0, 0, 0, 0]], "lumacrash": [1, [0, 0, 0, -2, 0]], "acidspray": [1, [0, 0, 0, -2, 0]],
        "moonblast": [0.3, [0, 0, -1, 0, 0]], "shadowball": [0.2, [0, 0, 0, -1, 0]], "psychic": [0.1, [0, 0, 0, -1, 0]],
        "earthpower": [0.1, [0, 0, 0, -1, 0]], "energyball": [0.1, [0, 0, 0, -1, 0]], "flashcannon": [0.1, [0, 0, 0, -1, 0]],
        "bugbuzz": [0.1, [0, 0, 0, -1, 0]], "focusblast": [0.1, [0, 0, 0, -1, 0]], "crunch": [0.2, [0, -1, 0, 0, 0]],
        "liquidation": [0.2, [0, -1, 0, 0, 0]], "playrough": [0.1, [-1, 0, 0, 0, 0]], "mistball": [0.5, [0, 0, -1, 0, 0]],
        "lusterpurge": [0.5, [0, 0, 0, -1, 0]], "triplearrows": [0.5, [0, -1, 0, 0, 0]],
    };
T.flinch = {
        "rockslide": 0.3, "airslash": 0.3, "ironhead": 0.3, "iciclecrash": 0.3, "zenheadbutt": 0.2, "bite": 0.3,
        "darkpulse": 0.2, "extrasensory": 0.1, "headbutt": 0.3, "waterfall": 0.2, "stomp": 0.3, "astonish": 0.3,
        "dragonrush": 0.2, "heartstamp": 0.3, "mountaingale": 0.3, "fierywrath": 0.2, "twister": 0.2,
    };
T.statusHit = {
        "scald": [0.3, 'brn'], "lavaplume": [0.3, 'brn'], "heatwave": [0.1, 'brn'], "flamethrower": [0.1, 'brn'],
        "fireblast": [0.1, 'brn'], "sacredfire": [0.5, 'brn'], "scorchingsands": [0.3, 'brn'], "matchagotcha": [0.2, 'brn'],
        "flareblitz": [0.1, 'brn'], "blazekick": [0.1, 'brn'], "firepunch": [0.1, 'brn'], "infernalparade": [0.3, 'brn'],
        "thunderbolt": [0.1, 'par'], "thunder": [0.3, 'par'], "discharge": [0.3, 'par'],
        "bodyslam": [0.3, 'par'], "nuzzle": [1, 'par'], "zapcannon": [1, 'par'], "thunderpunch": [0.1, 'par'],
        "spark": [0.3, 'par'], "dragonbreath": [0.3, 'par'], "forcepalm": [0.3, 'par'],
        "sludgebomb": [0.3, 'psn'], "poisonjab": [0.3, 'psn'], "sludgewave": [0.1, 'psn'], "gunkshot": [0.3, 'psn'],
        "mortalspin": [1, 'psn'], "malignantchain": [0.5, 'tox'], "barbbarrage": [0.5, 'psn'],
    };
T.drain = {
        "drainpunch": 0.5, "gigadrain": 0.5, "hornleech": 0.5, "drainingkiss": 0.75, "paraboliccharge": 0.5,
        "leechlife": 0.5, "matchagotcha": 0.5, "bitterblade": 0.5, "oblivionwing": 0.75,
    };
T.recoil = {
        "bravebird": 0.33, "flareblitz": 0.33, "wavecrash": 0.33, "doubleedge": 0.33, "woodhammer": 0.33,
        "headsmash": 0.5, "volttackle": 0.33, "wildcharge": 0.25, "takedown": 0.25, "submission": 0.25, "lightofruin": 0.5,
    };
T.alwaysCrit = new Set(["flowertrick", "wickedblow", "surgingstrikes", "frostbreath", "stormthrow"]);
T.sound = new Set(["hypervoice", "boomburst", "bugbuzz", "snarl", "overdrive", "clangingscales", "sparklingaria", "alluringvoice", "psychicnoise", "torchsong", "disarmingvoice", "uproar", "echoedvoice", "round"]);
T.punch = new Set(["drainpunch", "machpunch", "icepunch", "firepunch", "thunderpunch", "bulletpunch", "closecombat", "jetpunch", "ragefist", "shadowpunch", "skyuppercut", "hammerarm", "focuspunch", "poweruppunch", "wickedblow", "surgingstrikes", "meteormash", "dynamicpunch", "megapunch", "cometpunch", "dizzypunch", "plasmafists", "doubleironbash", "headlongrush"]);
T.slicing = new Set(["leafblade", "nightslash", "psychocut", "sacredsword", "xscissor", "slash", "aerialace", "aircutter", "airslash", "behemothblade", "bitterblade", "ceaselessedge", "crosspoison", "cut", "furycutter", "kowtowcleave", "populationbomb", "razorleaf", "razorshell", "secretsword", "solarblade", "stoneaxe", "tachyoncutter", "aquacutter", "mightycleave"]);
T.bite = new Set(["bite", "crunch", "firefang", "icefang", "thunderfang", "poisonfang", "psychicfangs", "hyperfang", "jawlock", "fishiousrend"]);
T.twoTurn = new Set(["solarbeam", "solarblade", "electroshot", "meteorbeam", "skyattack", "freezeshock", "iceburn", "geomancy", "razorwind", "skullbash"]);
T.useless = new Set(["disable", "imprison", "allyswitch", "endure",
                                       "roar", "whirlwind", "haze", "clearsmog", "sleeptalk", "rest", "transform", "yawn", "perishsong",
                                       "stealthrock", "spikes", "toxicspikes", "stickyweb", "defog", "courtchange", "tidyup", "teleport",
                                       "quickguard", "craftyshield", "matblock", "gravity", "magiccoat", "snatch", "safeguard", "mist",
                                       "luckychant", "aquaring", "ingrain", "focusenergy", "laserfocus", "destinybond", "painsplit",
                                       "babydolleyes", "confide", "instruct", "afteryou", "quash", "magicroom", "wonderroom", "skillswap",
                                       "entrainment", "worryseed", "simplebeam", "soak", "magicpowder", "powertrick", "guardsplit",
                                       "powersplit", "speedswap", "heartswap", "psychup", "spite", "grudge", "torment", "healbell",
                                       "aromatherapy", "wish", "healingwish", "lunardance", "memento", "decorate", "coaching", "doodle",
                                       "shedtail", "revivalblessing", "pollenpuff", "metronome", "copycat", "mefirst", "mirrormove",
                                       "assist", "naturepower", "celebrate", "splash", "holdhands", "happyhour", "attract", "captivate",
                                       "swagger", "flatter", "confuseray", "supersonic", "sweetkiss", "teeterdance", "embargo", "healblock",
                                       "telekinesis", "magnetrise", "lockon", "mindreader", "foresight", "odorsleuth", "miracleeye", "block",
                                       "meanlook", "spiderweb", "octolock", "noretreat", "stuffcheeks", "acupressure", "bestow", "recycle"]);

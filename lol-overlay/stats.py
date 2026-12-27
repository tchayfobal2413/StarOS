"""Calculs sur les réponses de Riot. Aucun accès réseau ici."""
from dataclasses import dataclass, field

TIERS = {
    "IRON": "Fer", "BRONZE": "Bronze", "SILVER": "Argent", "GOLD": "Or", "PLATINUM": "Platine",
    "EMERALD": "Émeraude", "DIAMOND": "Diamant", "MASTER": "Maître",
    "GRANDMASTER": "Grand Maître", "CHALLENGER": "Challenger",
}
NO_DIVISION = ("MASTER", "GRANDMASTER", "CHALLENGER")
REMAKE_SECONDS = 300


@dataclass
class Rank:
    tier: str = ""
    text: str = "Non classé"
    detail: str = ""


@dataclass
class Form:
    games: int = 0
    wins: int = 0
    kda: float = 0.0
    streak: int = 0  # positif : victoires de suite, négatif : défaites
    champ_games: int = 0
    champ_wins: int = 0
    champ_kda: float = 0.0


@dataclass
class Profile:
    state: str = "loading"  # loading, ok, hidden, bot, unavailable
    rank: Rank = None
    form: Form = None


@dataclass
class Player:
    name: str
    champion: str
    champion_id: int
    team: str
    position: str
    is_me: bool
    kills: int
    deaths: int
    assists: int
    cs: int
    vision: float
    level: int
    profile: Profile = field(default_factory=Profile)


@dataclass
class Snapshot:
    seconds: float
    players: list
    client_found: bool

    @property
    def me(self):
        return next((p for p in self.players if p.is_me), None)

    def kill_participation(self, player):
        total = sum(p.kills for p in self.players if p.team == player.team)
        return round(100 * (player.kills + player.assists) / total) if total else None


def percent(wins, games):
    return round(100 * wins / games) if games else None


def ratio(kills, deaths, assists):
    return (kills + assists) / max(deaths, 1)


def read_rank(data):
    queues = (data or {}).get("queueMap") or {}
    for queue, prefix in (("RANKED_SOLO_5x5", ""), ("RANKED_FLEX_SR", "Flex ")):
        q = queues.get(queue) or {}
        tier = (q.get("tier") or "").upper()
        if tier not in TIERS:
            continue
        division = "" if tier in NO_DIVISION else f" {q.get('division', '')}"
        wins, losses = q.get("wins") or 0, q.get("losses") or 0
        # Le client peut renvoyer 0 défaite pour les autres joueurs : 100 % serait faux.
        if losses:
            detail = f"{percent(wins, wins + losses)} % sur {wins + losses}"
        else:
            detail = f"{wins} victoires" if wins else ""
        text = f"{prefix}{TIERS[tier]}{division} {q.get('leaguePoints') or 0} LP"
        return Rank(tier, text, detail)
    return Rank()


def _own_participant(game, puuid):
    people = game.get("participants") or []
    for identity in game.get("participantIdentities") or []:
        if (identity.get("player") or {}).get("puuid") == puuid:
            for p in people:
                if p.get("participantId") == identity.get("participantId"):
                    return p
    return people[0] if len(people) == 1 else None


def read_form(data, puuid, champion_id, map_id=None):
    """Forme récente, sur la même carte que la partie en cours et sans les parties annulées."""
    games = ((data or {}).get("games") or {}).get("games") or []
    rows = []
    for g in sorted(games, key=lambda g: g.get("gameCreation") or 0, reverse=True):
        if map_id and g.get("mapId") != map_id:
            continue
        p = _own_participant(g, puuid)
        s = (p or {}).get("stats")
        if not s or (g.get("gameDuration") or 0) < REMAKE_SECONDS:
            continue
        rows.append((bool(s.get("win")), s.get("kills") or 0, s.get("deaths") or 0,
                     s.get("assists") or 0, p.get("championId")))
    form = Form()
    form.games, form.wins, form.kda = _sum(rows)
    form.champ_games, form.champ_wins, form.champ_kda = _sum([r for r in rows if r[4] == champion_id])
    for r in rows:
        if r[0] != rows[0][0]:
            break
        form.streak += 1 if r[0] else -1
    return form


def _sum(rows):
    if not rows:
        return 0, 0, 0.0
    k, d, a = (sum(r[i] for r in rows) for i in (1, 2, 3))
    return len(rows), sum(r[0] for r in rows), ratio(k, d, a)


def tags(form):
    """Étiquettes courtes : (texte, 'good' | 'bad' | 'info')."""
    out = []
    if not form or not form.games:
        return out
    if form.streak >= 3:
        out.append((f"{form.streak} victoires de suite", "good"))
    elif form.streak <= -3:
        out.append((f"{-form.streak} défaites de suite", "bad"))
    if form.games >= 10 and form.champ_games / form.games >= 0.6:
        out.append(("Spécialiste", "info"))
    elif form.games >= 10 and form.champ_games == 0:
        out.append(("Champion pas joué récemment", "bad"))
    return out

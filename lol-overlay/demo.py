"""Fausse partie, pour voir l'overlay sans lancer LoL : python main.py --demo"""
import random
import time

CHAMPS = ["Garen", "LeeSin", "Ahri", "Jinx", "Thresh", "Darius", "Viego", "Syndra", "Kaisa", "Nautilus"]
ROLES = ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"]
TIERS = ["EMERALD", "DIAMOND", "DIAMOND", "MASTER", "PLATINUM"]


class DemoLive:
    def __init__(self):
        self.start = time.time() - 600

    def all(self):
        t = time.time() - self.start
        players = []
        for i, champ in enumerate(CHAMPS):
            hidden = i == 7
            name = "" if hidden else f"Joueur {i + 1}"
            players.append({
                "riotId": f"{name}#DEMO" if name else champ, "riotIdGameName": name,
                "riotIdTagLine": "" if hidden else "DEMO", "championName": champ,
                "rawChampionName": f"game_character_displayname_{champ}", "isBot": False, "level": 9,
                "team": "ORDER" if i < 5 else "CHAOS", "position": ROLES[i % 5],
                "scores": {"kills": i % 4 + 1, "deaths": i % 3, "assists": (i * 3) % 7,
                           "creepScore": int(t / 60 * 7), "wardScore": 11.4},
            })
        return {"activePlayer": {"riotId": "Joueur 3#DEMO"}, "allPlayers": players,
                "gameData": {"gameTime": t, "mapNumber": 11}}


class DemoClient:
    def champions(self):
        return {c.lower(): i + 1 for i, c in enumerate(CHAMPS)}

    def icon(self, champion_id):
        return None

    def puuid(self, name, tag):
        time.sleep(0.3)
        return name.split()[-1]

    def ranked(self, puuid):
        i = int(puuid)
        if i == 5:
            return {"queueMap": {}}
        return {"queueMap": {"RANKED_SOLO_5x5": {
            "tier": TIERS[i % 5], "division": "II", "leaguePoints": 10 * i, "wins": 80 + i,
            "losses": 78 if i == 3 else 0}}}

    def matches(self, puuid, count=20):
        i = int(puuid)
        r = random.Random(i)
        games = []
        for n in range(count):
            win = i % 3 == 0 if n < 4 else r.random() < 0.5
            champ = i if r.random() < (0.8 if i % 4 == 0 else 0.0 if i == 6 else 0.4) else 99
            games.append({"mapId": 11, "gameDuration": 1800, "gameCreation": 1000 - n, "participants": [
                {"participantId": 1, "championId": champ, "stats": {
                    "win": win, "kills": r.randint(1, 12), "deaths": r.randint(1, 9),
                    "assists": r.randint(2, 14)}}]})
        return {"games": {"games": games}}

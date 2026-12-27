"""Boucle de fond : suit la partie et complète les profils, sans bloquer la fenêtre."""
import threading
from concurrent.futures import ThreadPoolExecutor

from stats import Player, Profile, Snapshot, read_form, read_rank

POLL_SECONDS = 2
MAX_TRIES = 3


class Engine:
    """`publish` reçoit un Snapshot, ou None hors partie. `connect` renvoie le client LoL ou None."""

    def __init__(self, live, connect, publish):
        self.live, self.connect, self.publish = live, connect, publish
        self.client = None
        self.champions = {}
        self.icons = {}
        self._profiles, self._tries, self._game = {}, {}, None
        self._pool = ThreadPoolExecutor(3)  # peu de requêtes à la fois : le client LoL sert aussi au joueur
        self._stop = threading.Event()

    def start(self):
        threading.Thread(target=self._run, daemon=True).start()

    def stop(self):
        self._stop.set()
        self._pool.shutdown(wait=False, cancel_futures=True)

    def _run(self):
        while not self._stop.is_set():
            try:
                self.publish(self.step())
            except Exception as e:  # une réponse inattendue de Riot ne doit pas arrêter le suivi
                print("Erreur de lecture :", repr(e), flush=True)
            self._stop.wait(POLL_SECONDS)

    def step(self):
        data = self.live.all()
        if not data:
            self._game = None
            self.client = None  # le client peut redémarrer entre deux parties
            return None
        if self.client is None:
            self.client = self.connect()
        if self.client and not self.champions:
            self.champions = self.client.champions()

        rows = data["allPlayers"]
        game = tuple(sorted((r.get("riotId") or "", r.get("rawChampionName") or "") for r in rows))
        if game != self._game:
            self._game, self._profiles, self._tries = game, {}, {}
        map_id = (data.get("gameData") or {}).get("mapNumber")
        me = (data.get("activePlayer") or {}).get("riotId")
        players = [self._player(i, r, me, map_id) for i, r in enumerate(rows)]
        return Snapshot((data.get("gameData") or {}).get("gameTime") or 0, players,
                        self.client is not None)

    def _player(self, index, row, me, map_id):
        alias = (row.get("rawChampionName") or "").rsplit("_", 1)[-1].lower()
        champion_id = self.champions.get(alias, 0)
        name, tag = row.get("riotIdGameName") or "", row.get("riotIdTagLine") or ""
        key = (index, name, tag)
        if key not in self._profiles:
            if row.get("isBot"):
                self._profiles[key] = Profile("bot")
            elif not (name and tag):
                # Pseudo masqué par le jeu : Riot interdit de chercher qui c'est.
                self._profiles[key] = Profile("hidden")
            elif self.client and self.champions:
                self._profiles[key] = Profile("loading")
                self._pool.submit(self._load, self._profiles, key, champion_id, map_id)
        s = row.get("scores") or {}
        return Player(
            name=name or "Pseudo masqué", champion=row.get("championName") or "?",
            champion_id=champion_id, team=row.get("team") or "", position=row.get("position") or "",
            is_me=bool(me) and row.get("riotId") == me,
            kills=s.get("kills") or 0, deaths=s.get("deaths") or 0, assists=s.get("assists") or 0,
            cs=s.get("creepScore") or 0, vision=s.get("wardScore") or 0, level=row.get("level") or 0,
            profile=self._profiles.get(key) or Profile("loading"),
        )

    def _load(self, profiles, key, champion_id, map_id):
        # `profiles` est celui de la partie du moment : une réponse tardive ne touche pas la suivante.
        client, (_, name, tag) = self.client, key
        try:
            if client and champion_id and champion_id not in self.icons:
                self.icons[champion_id] = client.icon(champion_id)
            puuid = client.puuid(name, tag) if client else None
            ranked = client.ranked(puuid) if puuid else None
            matches = client.matches(puuid) if puuid else None
            if ranked is not None or matches is not None:
                profiles[key] = Profile(
                    "ok",
                    read_rank(ranked) if ranked is not None else None,
                    read_form(matches, puuid, champion_id, map_id) if matches is not None else None,
                )
                return
        except Exception as e:
            print("Profil illisible :", repr(e), flush=True)
        tries = self._tries[key] = self._tries.get(key, 0) + 1
        if tries < MAX_TRIES:
            profiles.pop(key, None)  # nouvel essai au prochain passage
        else:
            profiles[key] = Profile("unavailable")

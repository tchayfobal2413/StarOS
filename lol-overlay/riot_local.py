"""Accès aux deux API que Riot ouvre sur le PC du joueur, en lecture seule.

- Live Client Data (port 2999) : la partie en cours.
- API du client LoL (« LCU ») : rang et historique. Port et mot de passe sont dans le fichier `lockfile`.

Rien n'est lu dans la mémoire du jeu : Riot le bloque depuis octobre 2026.
"""
import base64
import json
import os
import re
import ssl
import string
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


def _opener():
    # Certificat auto-signé de Riot : la vérification est coupée, mais uniquement ici, où l'adresse
    # est toujours 127.0.0.1. Le proxy éventuel du PC est ignoré pour la même raison.
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    return urllib.request.build_opener(
        urllib.request.ProxyHandler({}), urllib.request.HTTPSHandler(context=ctx)
    )


class LocalApi:
    def __init__(self, port, password=None, timeout=5):
        self.base = f"https://127.0.0.1:{port}"
        self.timeout = timeout
        self._open = _opener()
        self._headers = {}
        if password:
            token = base64.b64encode(f"riot:{password}".encode()).decode()
            self._headers["Authorization"] = f"Basic {token}"

    def raw(self, path):
        """Contenu de la réponse, ou None si l'API ne répond pas ou refuse."""
        req = urllib.request.Request(self.base + path, headers=self._headers)
        try:
            with self._open.open(req, timeout=self.timeout) as r:
                return r.read()
        except (urllib.error.URLError, OSError):
            return None

    def get(self, path):
        body = self.raw(path)
        try:
            return json.loads(body) if body else None
        except ValueError:
            return None


class LiveGame(LocalApi):
    def __init__(self, port=2999):
        super().__init__(port, timeout=3)

    def all(self):
        data = self.get("/liveclientdata/allgamedata")
        # Pendant l'écran de chargement, l'API répond sans la liste des joueurs.
        return data if isinstance(data, dict) and data.get("allPlayers") else None


class LeagueClient(LocalApi):
    @classmethod
    def connect(cls, folder=None):
        for path in lockfiles(folder):
            try:
                parts = path.read_text(encoding="utf-8").strip().split(":")
            except OSError:
                continue
            if len(parts) != 5:
                continue
            api = cls(int(parts[2]), parts[3])
            # Un lockfile peut rester après un plantage du client : on vérifie qu'il répond.
            if api.get("/lol-summoner/v1/current-summoner"):
                return api
        return None

    def puuid(self, name, tag):
        q = urllib.parse.urlencode({"gameName": name, "tagLine": tag})
        found = self.get(f"/lol-summoner/v1/alias/lookup?{q}")
        return found.get("puuid") if isinstance(found, dict) else None

    def ranked(self, puuid):
        return self.get(f"/lol-ranked/v1/ranked-stats/{puuid}")

    def matches(self, puuid, count=20):
        return self.get(
            f"/lol-match-history/v1/products/lol/{puuid}/matches?begIndex=0&endIndex={count - 1}"
        )

    def champions(self):
        """Nom interne en minuscules -> numéro du champion."""
        rows = self.get("/lol-game-data/assets/v1/champion-summary.json") or []
        return {c["alias"].lower(): c["id"] for c in rows if c.get("id", -1) > 0}

    def icon(self, champion_id):
        return self.raw(f"/lol-game-data/assets/v1/champion-icons/{champion_id}.png")


def lockfiles(folder=None):
    """Emplacements possibles du lockfile, du plus sûr au plus vague."""
    folders = [Path(folder)] if folder else []
    settings = Path(os.environ.get("PROGRAMDATA", "C:/ProgramData")) / (
        "Riot Games/Metadata/league_of_legends.live/league_of_legends.live.product_settings.yaml"
    )
    try:
        m = re.search(r'product_install_full_path:\s*"?([^"\r\n]+)', settings.read_text("utf-8"))
        if m:
            folders.append(Path(m.group(1).strip()))
    except (OSError, UnicodeDecodeError):
        pass
    if os.name == "nt":
        for letter in string.ascii_uppercase[2:]:
            for sub in ("Riot Games", "Jeux/Riot Games", "Games/Riot Games"):
                folders.append(Path(f"{letter}:/{sub}/League of Legends"))
    seen = []
    for f in folders:
        p = f / "lockfile"
        if p not in seen and p.is_file():
            seen.append(p)
    return seen

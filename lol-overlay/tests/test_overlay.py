import base64
import json
import ssl
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent.parent))
from demo import DemoClient, DemoLive
from engine import Engine
from riot_local import LeagueClient, LiveGame
from stats import Form, read_form, read_rank, tags


def game(win, champ=1, created=0, **kw):
    return {"mapId": 11, "gameDuration": 1800, "gameCreation": created, **kw, "participants": [
        {"participantId": 1, "championId": champ,
         "stats": {"win": win, "kills": 4, "deaths": 2, "assists": 6}}]}


def test_rank():
    solo = {"tier": "DIAMOND", "division": "II", "leaguePoints": 40, "wins": 60, "losses": 40}
    r = read_rank({"queueMap": {"RANKED_SOLO_5x5": solo}})
    assert (r.text, r.detail) == ("Diamant II 40 LP", "60 % sur 100")
    assert read_rank({"queueMap": {"RANKED_SOLO_5x5": {**solo, "losses": 0}}}).detail == "60 victoires"
    assert read_rank({"queueMap": {"RANKED_SOLO_5x5": {**solo, "tier": "MASTER", "division": "I"}}}).text == "Maître 40 LP"
    flex = read_rank({"queueMap": {"RANKED_SOLO_5x5": {"tier": "NONE"}, "RANKED_FLEX_SR": solo}})
    assert flex.text.startswith("Flex Diamant")
    assert read_rank({}).text == "Non classé"


def test_form_skips_remakes_and_other_maps():
    games = [game(True, created=5), game(True, 2, 4), game(False, created=3), game(True, created=2, mapId=12),
             game(False, created=9, gameDuration=120)]
    f = read_form({"games": {"games": games}}, "me", 1, 11)
    assert (f.games, f.wins, f.streak, f.champ_games, f.champ_wins, f.kda) == (3, 2, 2, 2, 1, 5.0)


def test_form_finds_player_among_ten():
    g = game(False)
    g["participants"].append({"participantId": 2, "championId": 7, "stats": {"win": True}})
    g["participantIdentities"] = [{"participantId": 1, "player": {"puuid": "x"}},
                                  {"participantId": 2, "player": {"puuid": "me"}}]
    assert read_form({"games": {"games": [g]}}, "me", 7).champ_wins == 1


def test_tags():
    assert tags(None) == [] and tags(Form()) == []
    assert tags(Form(games=20, streak=-4, champ_games=0))[0] == ("4 défaites de suite", "bad")


def settle(engine):
    for _ in range(60):
        snap = engine.step()
        if all(p.profile.state != "loading" for p in snap.players):
            return snap
        time.sleep(0.05)
    pytest.fail("profils jamais chargés")


def test_engine_never_looks_up_hidden_players():
    asked = []

    class Client(DemoClient):
        def puuid(self, name, tag):
            asked.append(name)
            return name.split()[-1]

    snap = settle(Engine(DemoLive(), Client, None))
    assert len(asked) == 9 and all(asked)
    assert [p.profile.state for p in snap.players].count("hidden") == 1
    assert snap.me.champion == "Ahri" and snap.kill_participation(snap.me) == 82


def test_engine_gives_up_after_three_tries():
    calls = []

    class Client(DemoClient):
        def puuid(self, name, tag):
            calls.append(name)

    snap = settle(Engine(DemoLive(), Client, None))
    assert snap.players[0].profile.state == "unavailable" and calls.count("Joueur 1") == 3


def test_engine_without_client():
    snap = Engine(DemoLive(), lambda: None, None).step()
    assert not snap.client_found and snap.me.kills == 3


def test_real_https(tmp_path):
    subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=rclient",
                    "-keyout", tmp_path / "k", "-out", tmp_path / "c"], check=True, capture_output=True)
    seen = []

    class H(BaseHTTPRequestHandler):
        def do_GET(self):
            seen.append((self.path, self.headers.get("Authorization")))
            routes = {"/lol-summoner/v1/current-summoner": {"puuid": "z"},
                      "/lol-summoner/v1/alias/lookup?gameName=L%C3%A9o+B&tagLine=EUW": {"puuid": "abc"}}
            body = routes.get(self.path)
            self.send_response(200 if body else 404)
            self.end_headers()
            self.wfile.write(json.dumps(body or {"allPlayers": []}).encode())

        def log_message(self, *a):
            pass

    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(tmp_path / "c", tmp_path / "k")
    srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    port = srv.server_port
    (tmp_path / "lockfile").write_text(f"LeagueClient:1:{port}:secret:https")
    api = LeagueClient.connect(tmp_path)
    assert api.puuid("Léo B", "EUW") == "abc"
    assert seen[0][1] == "Basic " + base64.b64encode(b"riot:secret").decode()
    assert LiveGame(port).all() is None
    srv.shutdown()
    srv.server_close()
    assert LeagueClient.connect(tmp_path) is None  # lockfile resté après un plantage

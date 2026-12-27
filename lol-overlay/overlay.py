"""Les deux fenêtres posées sur le jeu : le tableau des 10 joueurs et la barre de tes stats."""
import html

from PyQt6.QtCore import QPoint, QSettings, Qt
from PyQt6.QtGui import QPixmap
from PyQt6.QtWidgets import QApplication, QFrame, QGridLayout, QHBoxLayout, QLabel, QVBoxLayout, QWidget

from stats import percent, ratio, tags

STYLE = """
* { font-family: 'Segoe UI', 'DejaVu Sans'; font-size: 13px; color: #E8E6E1; }
#card { background: rgba(14, 17, 23, 232); border: 1px solid #2C3442; border-radius: 6px; }
#head { color: #8E98A8; font-size: 11px; }
#me { background: rgba(214, 178, 94, 34); border-radius: 4px; }
"""
GOOD, BAD, INFO, DIM = "#6FCF97", "#F2807B", "#E3C06B", "#8E98A8"
TIER_COLORS = {
    "IRON": "#A39A94", "BRONZE": "#C98D63", "SILVER": "#B9C6CF", "GOLD": "#E3C06B",
    "PLATINUM": "#5FC7BE", "EMERALD": "#4FC987", "DIAMOND": "#8FA9FF", "MASTER": "#C98BF0",
    "GRANDMASTER": "#F2807B", "CHALLENGER": "#8ED6FF",
}
STATES = {"loading": "Chargement…", "hidden": "Pseudo masqué par le jeu", "bot": "Bot",
          "unavailable": "Stats indisponibles"}
ORDER = {"TOP": 0, "JUNGLE": 1, "MIDDLE": 2, "BOTTOM": 3, "UTILITY": 4}


def color(text, c):
    return f'<span style="color:{c}">{html.escape(str(text))}</span>'


def win_text(wins, games):
    p = percent(wins, games)
    return color(f"{p} %", GOOD if p >= 55 else BAD if p <= 45 else "#E8E6E1")


class Overlay(QWidget):
    """Fenêtre transparente, au premier plan, qui laisse passer les clics."""

    def __init__(self, key):
        super().__init__()
        self.key = key
        self.locked = True
        self._drag = None
        self.setWindowFlags(
            Qt.WindowType.FramelessWindowHint | Qt.WindowType.WindowStaysOnTopHint
            | Qt.WindowType.Tool | Qt.WindowType.WindowTransparentForInput
        )
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        self.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating)
        self.setStyleSheet(STYLE)
        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)
        self.card = QFrame(objectName="card")
        outer.addWidget(self.card)

    def set_locked(self, locked):
        visible = self.isVisible()
        self.locked = locked
        self.setWindowFlag(Qt.WindowType.WindowTransparentForInput, locked)
        self.setVisible(visible)  # changer ce réglage cache la fenêtre

    def place(self):
        """Position choisie par le joueur, sinon celle par défaut. Toujours dans un écran."""
        self.adjustSize()
        saved = QSettings().value(f"pos/{self.key}")
        if isinstance(saved, QPoint) and QApplication.screenAt(saved):
            self.move(saved)
            return
        geo = QApplication.primaryScreen().geometry()
        x = geo.center().x() - self.width() // 2
        self.move(x, geo.top() + (90 if self.key == "panel" else 8))

    def mousePressEvent(self, e):
        self._drag = e.globalPosition().toPoint() - self.pos()

    def mouseMoveEvent(self, e):
        if self._drag is not None:
            self.move(e.globalPosition().toPoint() - self._drag)

    def mouseReleaseEvent(self, e):
        self._drag = None
        QSettings().setValue(f"pos/{self.key}", self.pos())


class Panel(Overlay):
    COLUMNS = ("", "Joueur", "Rang", "Récentes", "Sur ce champion", "À savoir")
    WIDTHS = (30, 170, 190, 130, 150, 200)

    def __init__(self, icons):
        super().__init__("panel")
        self.icons = icons
        self.pixmaps = {}
        self.grid = QGridLayout(self.card)
        self.grid.setContentsMargins(12, 10, 12, 10)
        self.grid.setHorizontalSpacing(12)
        self.grid.setVerticalSpacing(3)
        for i, w in enumerate(self.WIDTHS):
            self.grid.setColumnMinimumWidth(i, w)
        self._last = None

    def show_game(self, snap, hotkey):
        me = snap.me
        mine = me.team if me else "ORDER"
        teams = [[p for p in snap.players if (p.team == mine) == own] for own in (True, False)]
        content = [[(p, self._cells(p)) for p in sorted(t, key=lambda p: ORDER.get(p.position, 9))]
                   for t in teams]
        signature = repr([[(p.champion_id in self.icons, c) for p, c in t] for t in content]) + str(snap.client_found)
        if signature == self._last:
            return
        self._last = signature
        while self.grid.count():
            w = self.grid.takeAt(0).widget()
            w.hide()
            w.deleteLater()
        row = 0
        for title, team in zip(("Ton équipe", "Adversaires"), content):
            for col, name in enumerate(self.COLUMNS):
                self.grid.addWidget(QLabel(title if col == 1 else name, objectName="head"), row, col)
            row += 1
            for p, cells in team:
                if p.is_me:
                    self.grid.addWidget(QFrame(objectName="me"), row, 0, 1, len(self.COLUMNS))
                self.grid.addWidget(self._icon(p), row, 0)
                for col, text in enumerate(cells, 1):
                    label = QLabel(text)
                    label.setTextFormat(Qt.TextFormat.RichText)
                    self.grid.addWidget(label, row, col)
                row += 1
        note = (f"Récentes : 20 dernières parties au plus, même carte. {hotkey} : afficher ou masquer."
                if snap.client_found else
                "Client LoL introuvable : rang et historique indisponibles. Voir le LISEZMOI.")
        foot = QLabel(note, objectName="head")
        self.grid.addWidget(foot, row, 1, 1, len(self.COLUMNS) - 1)
        self.adjustSize()

    def _icon(self, p):
        label = QLabel()
        label.setFixedSize(28, 28)
        data = self.icons.get(p.champion_id)
        if data and p.champion_id not in self.pixmaps:
            pix = QPixmap()
            pix.loadFromData(data)
            self.pixmaps[p.champion_id] = pix
        if p.champion_id in self.pixmaps:
            label.setPixmap(self.pixmaps[p.champion_id])
            label.setScaledContents(True)
        return label

    @staticmethod
    def _cells(p):
        name = p.name if len(p.name) <= 18 else p.name[:17] + "…"
        first = f"{html.escape(name)}<br>{color(p.champion, DIM)}"
        prof = p.profile
        if prof.state != "ok":
            return [first, color(STATES[prof.state], DIM), "", "", ""]
        rank = color("Indisponible", DIM)
        if prof.rank:
            rank = color(prof.rank.text, TIER_COLORS.get(prof.rank.tier, DIM))
            if prof.rank.detail:
                rank += "<br>" + color(prof.rank.detail, DIM)
        f = prof.form
        if not f:
            return [first, rank, color("Indisponible", DIM), "", ""]
        recent = champ = color("Aucune partie", DIM)
        if f.games:
            recent = f"{win_text(f.wins, f.games)} sur {f.games}<br>" + color(f"KDA {f.kda:.1f}", DIM)
        if f.champ_games:
            champ = (f"{win_text(f.champ_wins, f.champ_games)} sur {f.champ_games}<br>"
                     + color(f"KDA {f.champ_kda:.1f}", DIM))
        colors = {"good": GOOD, "bad": BAD, "info": INFO}
        return [first, rank, recent, champ, "<br>".join(color(t, colors[k]) for t, k in tags(f))]


class Bar(Overlay):
    """Tes stats de la partie, toujours visibles."""

    def __init__(self):
        super().__init__("bar")
        row = QHBoxLayout(self.card)
        row.setContentsMargins(12, 5, 12, 5)
        self.label = QLabel()
        self.label.setTextFormat(Qt.TextFormat.RichText)
        row.addWidget(self.label)

    def show_game(self, snap):
        me = snap.me
        if not me:
            self.label.setText(color("Mode spectateur", DIM))
        else:
            minutes = max(snap.seconds / 60, 1)
            kp = snap.kill_participation(me)
            parts = [
                ("KDA", f"{me.kills}/{me.deaths}/{me.assists} ({ratio(me.kills, me.deaths, me.assists):.1f})"),
                ("CS", f"{me.cs} ({me.cs / minutes:.1f}/min)"),
                ("Participation", "–" if kp is None else f"{kp} %"),
                ("Vision", f"{me.vision:.0f}"),
            ]
            self.label.setText("&nbsp;&nbsp;&nbsp;".join(
                f"{color(k, DIM)} <b>{html.escape(v)}</b>" for k, v in parts))
        self.adjustSize()

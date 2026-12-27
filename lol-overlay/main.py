"""Overlay LoL : point d'entrée, icône près de l'horloge et raccourci clavier."""
import argparse
import sys

from PyQt6.QtCore import QAbstractNativeEventFilter, QObject, QSettings, Qt, pyqtSignal
from PyQt6.QtGui import QAction, QColor, QIcon, QPixmap
from PyQt6.QtWidgets import QApplication, QMenu, QSystemTrayIcon

from engine import Engine
from overlay import Bar, Panel
from riot_local import LeagueClient, LiveGame

HOTKEY = "Ctrl+F9"
PANEL_UNTIL = 90  # le tableau s'ouvre seul au début, puis se ferme à 1 min 30 de jeu


class Hotkey(QAbstractNativeEventFilter):
    """Raccourci déclaré à Windows (RegisterHotKey) : aucun espion de clavier, pas besoin d'être admin."""

    def __init__(self, callback):
        super().__init__()
        self.callback = callback
        self.ok = False
        if sys.platform == "win32":
            import ctypes
            MOD_CONTROL, MOD_NOREPEAT, VK_F9 = 0x2, 0x4000, 0x78
            self.ok = bool(ctypes.windll.user32.RegisterHotKey(None, 1, MOD_CONTROL | MOD_NOREPEAT, VK_F9))

    def nativeEventFilter(self, kind, message):
        if self.ok and kind in (b"windows_generic_MSG", b"windows_dispatcher_MSG"):
            from ctypes import wintypes
            if wintypes.MSG.from_address(int(message)).message == 0x0312:  # WM_HOTKEY
                self.callback()
                return True, 0
        return False, 0


class App(QObject):
    received = pyqtSignal(object)  # du fil de lecture vers la fenêtre

    def __init__(self, live, connect):
        super().__init__()
        self.engine = Engine(live, connect, self.received.emit)
        self.panel, self.bar = Panel(self.engine.icons), Bar()
        self.in_game = False
        self.panel_choice = None  # None : automatique, sinon le dernier choix du joueur
        self.snap = None
        self.received.connect(self.on_snapshot)
        self.hotkey = Hotkey(self.toggle_panel)
        QApplication.instance().installNativeEventFilter(self.hotkey)
        self._tray()
        self.engine.start()

    def on_snapshot(self, snap):
        self.snap = snap
        if snap is None:
            self.in_game, self.panel_choice = False, None
            self.panel.hide()
            self.bar.hide()
            self.tray.setToolTip("Overlay LoL : en attente d'une partie")
            return
        self.panel.show_game(snap, HOTKEY)
        self.bar.show_game(snap)
        if not self.in_game:
            self.in_game = True
            self.panel.place()
            self.bar.place()
            self.bar.show()
            self.tray.setToolTip("Overlay LoL : partie en cours")
        self._apply()

    def _apply(self):
        wanted = self.panel_choice if self.panel_choice is not None else self.snap.seconds < PANEL_UNTIL
        if wanted != self.panel.isVisible():
            self.panel.setVisible(wanted)

    def toggle_panel(self):
        if self.snap:
            self.panel_choice = not self.panel.isVisible()
            self._apply()

    def _tray(self):
        pix = QPixmap(32, 32)
        pix.fill(QColor("#E3C06B"))
        self.tray = QSystemTrayIcon(QIcon(pix), self)
        self.menu = QMenu()
        show = QAction(f"Afficher ou masquer le tableau ({HOTKEY})", self.menu)
        show.triggered.connect(self.toggle_panel)
        move = QAction("Déplacer les fenêtres à la souris", self.menu, checkable=True)
        move.toggled.connect(lambda on: [w.set_locked(not on) for w in (self.panel, self.bar)])
        leave = QAction("Quitter", self.menu)
        leave.triggered.connect(self.quit)
        self.menu.addActions([show, move, leave])
        self.tray.setContextMenu(self.menu)
        self.tray.show()
        if sys.platform == "win32" and not self.hotkey.ok:
            self.tray.showMessage("Overlay LoL", f"{HOTKEY} est déjà pris par une autre application.")

    def quit(self):
        self.engine.stop()
        self.tray.hide()
        QApplication.quit()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--demo", action="store_true", help="fausse partie, sans LoL")
    parser.add_argument("--dossier", help="dossier de League of Legends, s'il n'est pas trouvé tout seul")
    args = parser.parse_args()
    app = QApplication(sys.argv[:1])
    app.setOrganizationName("OverlayLoL")
    app.setApplicationName("OverlayLoL")
    app.setQuitOnLastWindowClosed(False)
    if args.dossier:
        QSettings().setValue("dossier", args.dossier)
    if args.demo:
        from demo import DemoClient, DemoLive
        controller = App(DemoLive(), DemoClient)
        controller.panel_choice = True
    else:
        folder = QSettings().value("dossier")
        controller = App(LiveGame(), lambda: LeagueClient.connect(folder))
    return app.exec()


if __name__ == "__main__":
    sys.exit(main())

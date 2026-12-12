"""Test de punta a punta con Playwright contra el servidor local.

Levanta dev/server.mjs con una base vacía y datos de pretemporada, y recorre:
registro -> pronóstico de temporada -> crear liga -> segundo usuario se une con el código ->
pronóstico de GP -> cierre (el servidor rechaza cambios) -> la liga revela los pronósticos.

Uso: python3 tests/e2e/run.py   (variable CHROME opcional con la ruta del navegador)
"""
import datetime, json, os, shutil, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PORT = 3200
B = f"http://localhost:{PORT}"
DB = "/tmp/gridroom-e2e"
CHROME = os.environ.get("CHROME", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome")
PRE = datetime.datetime(2027, 3, 1, 12, tzinfo=datetime.timezone.utc)
POST = datetime.datetime(2027, 3, 20, 12, tzinfo=datetime.timezone.utc)  # cerró la temporada y el GP 1


def set_server_now(dt):
    urllib.request.urlopen(urllib.request.Request(f"{B}/__dev/now", data=json.dumps({"now": dt.isoformat()}).encode(), method="POST"))


def api(path, body, token):
    req = urllib.request.Request(B + path, data=json.dumps(body).encode(), method="POST",
                                 headers={"content-type": "application/json", "authorization": f"Bearer {token}"})
    try:
        return urllib.request.urlopen(req).status, None
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())["error"]


def main():
    shutil.rmtree(DB, ignore_errors=True)
    env = {**os.environ, "STORE": "fs", "STORE_DIR": DB, "F1_FIXTURE": "tests/fixtures/preseason.json", "PORT": str(PORT), "OPENF1_OFF": "1"}
    srv = subprocess.Popen(["node", "dev/server.mjs"], cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    time.sleep(1.2)
    ok = []
    try:
        set_server_now(PRE)
        with sync_playwright() as p:
            br = p.chromium.launch(executable_path=CHROME)
            errors = []

            def new_page():
                ctx = br.new_context(viewport={"width": 390, "height": 844})
                pg = ctx.new_page()
                pg.clock.install(time=PRE)
                pg.on("pageerror", lambda e: errors.append(str(e)))
                return pg

            # 1. Registro
            a = new_page()
            a.goto(B + "/#/cuenta")
            a.fill("#a-user", "tati"); a.fill("#a-pin", "1234")
            a.click("button[value=register]")
            expect(a.locator("h1")).to_contain_text("Hola, tati")
            ok.append("registro")

            # PIN incorrecto se rechaza
            b = new_page()
            b.goto(B + "/#/cuenta")
            b.fill("#a-user", "tati"); b.fill("#a-pin", "9999")
            b.click("button[value=login]")
            expect(b.locator(".authf .msg")).to_contain_text("PIN incorrecto")
            ok.append("pin incorrecto rechazado")

            # 2. Pronóstico de temporada: mover Colapinto al 1.º con el teclado y guardar
            a.goto(B + "/#/pronosticos")
            first = a.locator("#sd li").first
            col = a.locator("#sd li", has_text="Franco Colapinto")
            col.locator(".grip").focus()
            for _ in range(11):
                a.keyboard.press("ArrowUp")
            expect(first).to_contain_text("Franco Colapinto")
            a.click("#psave")
            expect(a.locator("#pmsg")).to_contain_text("Guardado")
            ok.append("pronóstico de temporada (teclado + guardar)")

            # Arrastrar con el mouse: el 3.º al 1.º
            third_name = a.locator("#sd li").nth(2).locator(".nm").inner_text()
            grip = a.locator("#sd li").nth(2).locator(".grip").bounding_box()
            a.mouse.move(grip["x"] + 10, grip["y"] + 10); a.mouse.down()
            a.mouse.move(grip["x"] + 10, grip["y"] - 160, steps=8); a.mouse.up()
            expect(a.locator("#sd li").first).to_contain_text(third_name)
            ok.append("drag and drop")

            # 3. Crear liga
            a.goto(B + "/#/ligas")
            a.fill("#l-name", "Liga de prueba"); a.click("#lnew button")
            expect(a.locator("h1")).to_contain_text("Liga de prueba")
            a.click("[data-tab=members]")
            code = a.locator("#code").inner_text().strip()
            assert len(code) == 8, code
            ok.append("crear liga")

            # 4. Segundo usuario (nombre corto) se une con el código
            b.fill("#a-user", "lu"); b.fill("#a-pin", "4321")
            b.click("button[value=register]")
            expect(b.locator("h1")).to_contain_text("Hola, lu")
            b.goto(B + "/#/ligas")
            b.fill("#l-code", code.lower()); b.click("#ljoin button")
            expect(b.locator("h1")).to_contain_text("Liga de prueba")
            ok.append("unirse con código")

            # 5. Pronóstico de GP (Bahréin)
            b.goto(B + "/#/gp/1")
            b.select_option("#g-pole", "verstappen")
            b.select_option("#g-p0", "norris"); b.select_option("#g-p1", "piastri"); b.select_option("#g-p2", "leclerc")
            b.select_option("#g-sc", "1")
            b.click("#gpf button")
            expect(b.locator("#gmsg")).to_contain_text("Guardado")
            ok.append("pronóstico de GP")

            # Antes del cierre, la liga NO muestra los pronósticos ajenos
            a.reload()
            a.click("[data-tab=season]")
            expect(a.locator("#lv")).to_contain_text("se revelan cuando cierra")
            ok.append("pronósticos ocultos antes del cierre")

            # 6. Cierre: el servidor rechaza cambios aunque el navegador mienta la hora
            token = b.evaluate("localStorage.getItem('gr.token')")
            set_server_now(POST)
            st, err = api("/api/predict", {"type": "gp", "round": 1, "podium": ["piastri", "norris", "leclerc"], "winner": "piastri"}, token)
            assert st == 403 and "cerró" in err, (st, err)
            st, err = api("/api/predict", {"type": "season", "drivers": [], "teams": []}, token)
            assert st == 403, (st, err)
            ok.append("cierres validados en el servidor")

            # 7. Después del cierre la liga revela los pronósticos
            c = br.new_context(viewport={"width": 1280, "height": 900}).new_page()
            c.clock.install(time=POST)
            c.add_init_script(f"localStorage.setItem('gr.token', {json.dumps(token)})")
            c.goto(B + "/#/ligas")
            c.click(".lg")
            expect(c.locator("#lv")).to_contain_text("tati")
            c.click("[data-tab=rounds]")
            expect(c.locator("#lv")).to_contain_text("Bahréin")
            expect(c.locator("#lv")).to_contain_text("VER")
            ok.append("liga revela pronósticos después del cierre")

            assert not errors, errors
            ok.append("sin errores de JavaScript")
            br.close()
    finally:
        srv.terminate()
    for x in ok:
        print("ok -", x)
    print(f"{len(ok)} verificaciones OK")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print("FALLÓ:", e)
        sys.exit(1)

"""Run from the project root with Python, Playwright and its Chromium installed."""
import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
LIBRARY = json.loads((ROOT / 'data/templates/index.json').read_text(encoding='utf8'))


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, *args):
        try:
            super().copyfile(*args)
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            # Switching songs can cancel an in-progress audio request.
            pass


def check_recordings(page, base):
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('response', lambda r: errors.append(f'{r.status}: {r.url}') if r.status >= 400 else None)

    def local_only(route):
        request = route.request
        if request.url.startswith('https://webapi.amap.com/'):
            return route.abort()
        if not request.url.startswith(base) or request.method != 'GET':
            errors.append(f'{request.method} {request.url}')
            return route.abort()
        route.continue_()

    page.route('**/*', local_only)

    def visit(path):
        assert page.goto(base + path, wait_until='domcontentloaded').status == 200

    for track in LIBRARY['recordings']:
        visit('digital-human.html')
        page.locator('#chatInput').fill(f"我想听《{track['title']}》")
        page.locator('#chatInput').press('Enter')
        page.wait_for_url('**/listen.html?r=' + track['id'])
        audio = page.locator('#now audio')
        assert audio.get_attribute('src') == track['audio']
        page.locator('[data-recording][aria-pressed=true]').click()
        page.wait_for_function("document.querySelector('#now audio').currentTime > 0")
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    visit('map.html?p=p3')
    assert page.locator('.spot-audio').get_attribute('src') == 'data/audio/baigujing.mp3'
    visit('work.html?w=baigujing')
    page.get_by_text('听《三打白骨精》原声').click()
    assert page.locator('#now h2').inner_text() == '三打白骨精'

    visit('practice.html')
    page.wait_for_selector('#beatStrip i')
    for clip in LIBRARY['templates']:
        if not clip.get('recording'):
            continue
        page.locator('#recordingSelect').select_option(clip['recording'])
        page.locator(f'[data-template="{clip["id"]}"]').click()
        page.wait_for_function("!document.querySelector('#recordButton').disabled")
        assert page.locator('#templateAudio').get_attribute('src') == clip['audio']
        assert page.locator('#beatStrip i').count() == clip['beat_count']

    visit('listen.html?r=changzheng&part=2')
    page.wait_for_function("""() => {
        const a = document.querySelector('#now audio');
        return a && a.readyState >= 2 && !a.seeking && a.currentTime > 27;
    }""")
    page.locator('#loopPart').click()
    assert page.locator('#now audio').get_attribute('src') == 'data/audio/clips/KB-162.mp3'
    page.locator('#loopPart').click()
    page.locator('[data-start]').nth(2).click()
    page.wait_for_function("document.querySelector('#now audio').currentTime >= 54.13")
    page.locator('.cut a').nth(1).click()
    page.locator('#annotateLink[href$="KB-162"]').click()
    page.wait_for_selector('.beat-chip')
    assert page.locator('#segmentId').input_value() == 'KB-162'
    page.locator('#practiceCut').click()
    page.wait_for_selector('#beatStrip i')
    page.locator('#recordFile').set_input_files(ROOT / 'data/audio/clips/KB-162.mp3')
    page.locator('#makeReport').click()
    page.wait_for_selector('#offsetChart')
    report = page.evaluate("JSON.parse(localStorage.getItem('kb.lastReport'))")
    assert report['segment_id'] == 'KB-162'
    # Check codec/timeline consistency. This does not measure human onset recall.
    assert report['report']['completeness'] >= 0.95
    assert report['report']['offset_mean_ms'] <= 10
    page.get_by_text('再练一次').click()
    assert page.locator('.template-row.selected').get_attribute('data-template') == 'KB-162'
    assert not errors, errors


if __name__ == '__main__':
    handler = partial(StaticFiles, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = playwright.chromium.launch(headless=True)
        try:
            page = browser.new_page(viewport={'width': 375, 'height': 812})
            page.set_default_timeout(10000)
            check_recordings(page, f'http://127.0.0.1:{server.server_port}/')
            print('PASS: track requests, playback, map, practice clips, annotation and report retry')
        finally:
            browser.close()
            server.shutdown()

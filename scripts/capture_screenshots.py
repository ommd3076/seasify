import os
import subprocess
import time
import urllib.request
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SHOTS_DIR = os.path.join(ROOT, 'report_assets', 'screenshots')
JFLAP_DIR = os.path.join(ROOT, 'jflap')
os.makedirs(SHOTS_DIR, exist_ok=True)


def wait_for_server(url: str, timeout: float = 20.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.0) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.3)
    raise RuntimeError(f'Server did not become ready at {url}')


def render_jff_diagrams(page) -> None:
    # 1. Render DFA Diagram from seasify_tide_dfa.jff
    dfa_html = """<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{margin:0;background:#ffffff;font-family:'Segoe UI',Arial,sans-serif;display:flex;justify-content:center;align-items:center;padding:24px;}
    .frame{border:1.5px solid #cbd5e1;border-radius:10px;background:#ffffff;padding:18px 24px;width:920px;}
    .bar{font-size:12px;color:#475569;border-bottom:1px solid #e2e8f0;padding-bottom:8px;margin-bottom:14px;display:flex;justify-content:space-between;font-weight:600;}
    </style></head><body>
    <div class="frame">
      <div class="bar"><span>JFLAP 7.1 XML Model: seasify_tide_dfa.jff (Type-3 Finite Automaton)</span><span>3 States • 6 Transitions</span></div>
      <svg viewBox="0 0 860 270" width="860" height="270">
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#1e293b"/>
          </marker>
        </defs>
        <!-- Start triangle -->
        <polygon points="48,145 78,160 48,175" fill="#f8fafc" stroke="#1e293b" stroke-width="1.8"/>
        <!-- S0 self loop: Normal -->
        <path d="M 96 128 C 72 62, 148 62, 124 128" fill="none" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr)"/>
        <rect x="82" y="54" width="56" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="110" y="68" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Normal</text>
        <!-- S0 -> S1: Rise -->
        <line x1="146" y1="160" x2="365" y2="160" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr)"/>
        <rect x="234" y="134" width="44" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="256" y="148" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Rise</text>
        <!-- S1 self loop: Hold -->
        <path d="M 390 128 C 366 62, 442 62, 418 128" fill="none" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr)"/>
        <rect x="380" y="54" width="48" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="404" y="68" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Hold</text>
        <!-- S1 -> S2: Fall -->
        <line x1="440" y1="160" x2="655" y2="160" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr)"/>
        <rect x="526" y="134" width="42" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="547" y="148" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Fall</text>
        <!-- S2 self loop: Fall -->
        <path d="M 680 128 C 656 62, 732 62, 708 128" fill="none" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr)"/>
        <rect x="673" y="54" width="42" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="694" y="68" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Fall</text>
        <!-- S2 -> S0: Stabilize -->
        <path d="M 674 190 Q 404 265 134 190" fill="none" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr)"/>
        <rect x="366" y="220" width="76" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="404" y="234" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Stabilize</text>

        <!-- States (JFLAP yellow circles) -->
        <circle cx="110" cy="160" r="34" fill="#fef99c" stroke="#1e293b" stroke-width="2"/>
        <text x="110" y="157" text-anchor="middle" font-size="14" font-weight="700">S0</text>
        <text x="110" y="174" text-anchor="middle" font-size="10.5" fill="#334155">Normal</text>

        <circle cx="404" cy="160" r="34" fill="#fef99c" stroke="#1e293b" stroke-width="2"/>
        <text x="404" y="157" text-anchor="middle" font-size="14" font-weight="700">S1</text>
        <text x="404" y="174" text-anchor="middle" font-size="10.5" fill="#334155">Elevated</text>

        <circle cx="694" cy="160" r="34" fill="#fef99c" stroke="#1e293b" stroke-width="2"/>
        <circle cx="694" cy="160" r="28" fill="none" stroke="#1e293b" stroke-width="1.6"/>
        <text x="694" y="157" text-anchor="middle" font-size="14" font-weight="700">S2</text>
        <text x="694" y="174" text-anchor="middle" font-size="10.5" fill="#334155">Recovery</text>
      </svg>
    </div></body></html>"""
    page.set_viewport_size({'width': 1000, 'height': 360})
    page.set_content(dfa_html)
    page.locator('.frame').screenshot(path=os.path.join(SHOTS_DIR, 'diagram_dfa_jff.png'))

    # 2. Render PDA Diagram from seasify_surge_pda.jff
    pda_html = """<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{margin:0;background:#ffffff;font-family:'Segoe UI',Arial,sans-serif;display:flex;justify-content:center;align-items:center;padding:24px;}
    .frame{border:1.5px solid #cbd5e1;border-radius:10px;background:#ffffff;padding:18px 24px;width:960px;}
    .bar{font-size:12px;color:#475569;border-bottom:1px solid #e2e8f0;padding-bottom:8px;margin-bottom:14px;display:flex;justify-content:space-between;font-weight:600;}
    </style></head><body>
    <div class="frame">
      <div class="bar"><span>JFLAP 7.1 XML Model: seasify_surge_pda.jff (Type-2 Deterministic PDA)</span><span>4 States • 6 Transitions • L = { rⁿ h* fⁿ | n ≥ 1 }</span></div>
      <svg viewBox="0 0 900 250" width="900" height="250">
        <defs>
          <marker id="arr2" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#1e293b"/>
          </marker>
        </defs>
        <polygon points="44,145 74,160 44,175" fill="#f8fafc" stroke="#1e293b" stroke-width="1.8"/>

        <!-- q0 -> q1 -->
        <line x1="140" y1="160" x2="294" y2="160" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr2)"/>
        <rect x="180" y="133" width="76" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="218" y="147" text-anchor="middle" font-size="12" font-family="monospace" font-weight="700">r, Z ; XZ</text>

        <!-- q1 self loops -->
        <path d="M 314 127 C 276 54, 336 54, 332 121" fill="none" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr2)"/>
        <rect x="258" y="38" width="78" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="297" y="52" text-anchor="middle" font-size="12" font-family="monospace" font-weight="700">r, X ; XX</text>

        <path d="M 338 121 C 344 54, 404 54, 366 127" fill="none" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr2)"/>
        <rect x="348" y="38" width="72" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="384" y="52" text-anchor="middle" font-size="12" font-family="monospace" font-weight="700">h, X ; X</text>

        <!-- q1 -> q2 -->
        <line x1="370" y1="160" x2="524" y2="160" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr2)"/>
        <rect x="416" y="133" width="66" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="449" y="147" text-anchor="middle" font-size="12" font-family="monospace" font-weight="700">f, X ; ε</text>

        <!-- q2 self loop -->
        <path d="M 550 127 C 528 60, 598 60, 576 127" fill="none" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr2)"/>
        <rect x="530" y="38" width="66" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="563" y="52" text-anchor="middle" font-size="12" font-family="monospace" font-weight="700">f, X ; ε</text>

        <!-- q2 -> q3 -->
        <line x1="598" y1="160" x2="752" y2="160" stroke="#1e293b" stroke-width="1.8" marker-end="url(#arr2)"/>
        <rect x="644" y="133" width="66" height="20" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="677" y="147" text-anchor="middle" font-size="12" font-family="monospace" font-weight="700">ε, Z ; Z</text>

        <!-- Nodes -->
        <circle cx="106" cy="160" r="36" fill="#fef99c" stroke="#1e293b" stroke-width="2"/>
        <text x="106" y="156" text-anchor="middle" font-size="14" font-weight="700">q0</text>
        <text x="106" y="172" text-anchor="middle" font-size="8.2" fill="#334155">BASELINE</text>

        <circle cx="336" cy="160" r="36" fill="#fef99c" stroke="#1e293b" stroke-width="2"/>
        <text x="336" y="156" text-anchor="middle" font-size="14" font-weight="700">q1</text>
        <text x="336" y="172" text-anchor="middle" font-size="7.8" fill="#334155">SURGE_CLIMB</text>

        <circle cx="564" cy="160" r="36" fill="#fef99c" stroke="#1e293b" stroke-width="2"/>
        <text x="564" y="156" text-anchor="middle" font-size="14" font-weight="700">q2</text>
        <text x="564" y="172" text-anchor="middle" font-size="8.2" fill="#334155">EBB_DRAIN</text>

        <circle cx="792" cy="160" r="36" fill="#fef99c" stroke="#1e293b" stroke-width="2"/>
        <circle cx="792" cy="160" r="30" fill="none" stroke="#1e293b" stroke-width="1.6"/>
        <text x="792" y="156" text-anchor="middle" font-size="14" font-weight="700">q3</text>
        <text x="792" y="172" text-anchor="middle" font-size="7.6" fill="#334155">EQUILIBRIUM</text>
      </svg>
    </div></body></html>"""
    page.set_viewport_size({'width': 1040, 'height': 340})
    page.set_content(pda_html)
    page.locator('.frame').screenshot(path=os.path.join(SHOTS_DIR, 'diagram_pda_jff.png'))


def main() -> None:
    proc = subprocess.Popen(
        ['npx', 'vite', 'preview', '--port', '4173', '--strictPort'],
        cwd=ROOT,
        shell=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        wait_for_server('http://localhost:4173')
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            context = browser.new_context(
                viewport={'width': 1440, 'height': 900},
                device_scale_factor=2,
            )
            page = context.new_page()

            # Render formal .jff diagrams first
            render_jff_diagrams(page)

            # Reset viewport for app screenshots
            page.set_viewport_size({'width': 1440, 'height': 900})

            # 1. Overview screen
            page.goto('http://localhost:4173/overview', wait_until='networkidle')
            page.wait_for_timeout(800)
            page.screenshot(path=os.path.join(SHOTS_DIR, 'app_overview.png'))

            # 2. Pattern Engine - Layer 1 DFA
            page.goto('http://localhost:4173/pattern-engine', wait_until='networkidle')
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(SHOTS_DIR, 'app_dfa_lab.png'))

            # 3. Pattern Engine - Layer 2 PDA (Accepted rrhhff)
            page.get_by_test_id('tab-pda-layer').click()
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(SHOTS_DIR, 'app_pda_accept.png'))

            # 4. Layer 2 PDA mid-step (Reset -> Step x 2 so 2X stacked on LIFO tower)
            page.get_by_role('button', name='Reset').click()
            page.wait_for_timeout(150)
            step_btn = page.locator('button:has-text("Step (")')
            step_btn.click()
            step_btn.click()
            page.get_by_test_id('pda-state-svg').scroll_into_view_if_needed()
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(SHOTS_DIR, 'app_pda_step.png'))

            # 5. Layer 2 PDA Rejected (rrrhhhf)
            page.get_by_role('button', name='Run Full').click()
            page.get_by_test_id('pda-input').fill('rrrhhhf')
            page.get_by_test_id('pda-state-svg').scroll_into_view_if_needed()
            page.wait_for_timeout(350)
            page.screenshot(path=os.path.join(SHOTS_DIR, 'app_pda_reject.png'))

            # 6. Layer 2 PDA Official 12-Case Batch Suite (12/12 PASS)
            page.set_viewport_size({'width': 1440, 'height': 1080})
            page.get_by_test_id('pda-input').fill('rrhhff')
            page.get_by_test_id('pda-batch-tab').click()
            page.wait_for_timeout(350)
            page.locator('td:has-text("P12")').scroll_into_view_if_needed()
            page.wait_for_timeout(200)
            page.screenshot(path=os.path.join(SHOTS_DIR, 'app_pda_batch.png'))

            browser.close()
        print('Captured all screenshots to', SHOTS_DIR)
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


if __name__ == '__main__':
    main()

"""태블릿 빈 화면에 실제 놀이 화면을 원근 합성한다.

- 화면 테두리 네 점은 미리 구해 SLOTS에 적어 둔다.
- 밝기·색온도는 원본 사진의 '빈 흰 화면' 자체를 조명맵으로 삼아 곱한다
  (흰 화면이 곧 그 사진이 흰색을 담아낸 결과라, 유리 반사·그늘까지 같이 따라온다).
- 손·스타일러스처럼 화면을 가리는 것은 원본 픽셀을 위에 남긴다.
"""
import sys, os, cv2, numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
# 원본 사진 폴더. 다른 곳에 있으면 SRC 환경변수로 바꾼다.
SRC = os.environ.get("SRC", "/Volumes/Mac Mini SSD 990pro/Downloads")
G = "Gemini_Generated_Image_%s.png"

SLOTS = {
  # name: (사진, 넣을 화면, 네 꼭짓점 TL TR BR BL, 가림막 검출 여부, 결과 흐림 정도)
  "slot1": (G % "sn71ktsn71ktsn71", "assets/guide/screens/02-order.jpg",
            [[1688,875],[1890,890],[1850,1088],[1647,1072]], False, 0.0, "crop", 0.85, 1.0),
  "slot4": (G % "5z3apf5z3apf5z3a", "assets/guide/screens/01-start.jpg",
            [[1009,879],[1395,878],[1399,1169],[1007,1170]], False, 0.6, "pad", 1.0, 4/3),
  "slot5": (G % "5clfig5clfig5clf",    "assets/guide/survey/02-vote.jpg",
            [[565,975],[901,793],[1015,1130],[705,1357]],   True,  0.6, "pad", 1.0, 4/3),
  "slot6": (G % "dyobp5dyobp5dyob", "docs/redesign/capture-magic-eraser.jpg",
            [[1058,530],[1420,725],[1105,1097],[737,910]],  True,  0.8, "crop", 1.0, 3/4),
  "slot7": (G % "sns2xdsns2xdsns2",      "assets/guide/screens/02-order.jpg",
            [[1579,942],[1833,970],[1783,1169],[1527,1134]], False, 1.4, "pad", 1.0, 4/3),
}

def fit_to_aspect(img, w, h, mode="pad"):
    """16:9 캡처를 4:3 화면에 넣는다.

    pad  : 가로를 맞추고 모자란 위아래를 '배경이 이어진 것처럼' 메운다.
           가장자리 줄을 세로로 뭉갠 띠라, 거울 패딩과 달리 글자가 두 번 나오지 않는다.
    crop : 화면이 정사각형에 가까워 띠가 너무 커질 때는 가운데를 잘라 쓴다.
    """
    ih, iw = img.shape[:2]
    if mode == "crop":
        s = max(w / iw, h / ih)
        r = cv2.resize(img, (int(round(iw*s)), int(round(ih*s))), interpolation=cv2.INTER_AREA)
        y = (r.shape[0] - int(h)) // 2; x = (r.shape[1] - int(w)) // 2
        return r[y:y+int(h), x:x+int(w)]

    s = w / iw
    img = cv2.resize(img, (int(w), max(1, int(round(ih*s)))), interpolation=cv2.INTER_AREA)
    ih = img.shape[0]
    if ih >= h:
        y = (ih - int(h)) // 2
        return img[y:y+int(h)]
    top = int((h - ih) // 2); bot = int(h) - ih - top
    out = cv2.copyMakeBorder(img, top, bot, 0, 0, cv2.BORDER_REPLICATE)
    if top or bot:
        band = cv2.GaussianBlur(out, (0, 0), sigmaX=max(2, w*0.02), sigmaY=max(6, h*0.06))
        m = np.zeros(out.shape[:2], np.float32)
        m[:top+2] = 1.0; m[out.shape[0]-bot-2:] = 1.0
        m = cv2.GaussianBlur(m, (0, 0), max(3, h*0.012))[..., None]
        out = (band.astype(np.float32)*m + out.astype(np.float32)*(1-m)).astype(np.uint8)
    return out

def occluders(photo, screen_mask):
    """화면 안에서 손(살색)과, 주변보다 뚜렷이 어두운 것(스타일러스·그림자)을 찾는다."""
    ycc = cv2.cvtColor(photo, cv2.COLOR_BGR2YCrCb)
    cr, cb = ycc[:, :, 1], ycc[:, :, 2]
    skin = ((cr > 133) & (cr < 180) & (cb > 77) & (cb < 130)).astype(np.uint8) * 255
    g = cv2.cvtColor(photo, cv2.COLOR_BGR2GRAY)
    local = cv2.GaussianBlur(g, (0, 0), 35)
    dark = ((local.astype(int) - g.astype(int)) > 9).astype(np.uint8) * 255
    occ = cv2.bitwise_and(cv2.bitwise_or(skin, dark), screen_mask)
    occ = cv2.morphologyEx(occ, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
    occ = cv2.morphologyEx(occ, cv2.MORPH_OPEN,  np.ones((5, 5), np.uint8))
    return cv2.dilate(occ, np.ones((5, 5), np.uint8))

def load(photo_name):
    """원본을 읽고 오른쪽 아래의 Gemini 표시(✦)를 주변 배경으로 메운다."""
    photo = cv2.imread(os.path.join(SRC, photo_name))
    if photo is None:
        raise SystemExit(f"원본 사진을 찾지 못했다 -> {os.path.join(SRC, photo_name)}")
    m = np.zeros(photo.shape[:2], np.uint8)
    cv2.circle(m, (2287, 1680), 64, 255, -1)       # 2400x1792 원본 기준 표시 자리
    return cv2.inpaint(photo, m, 7, cv2.INPAINT_TELEA)

def run(name, shot_override=None, out_dir=None):
    photo_name, shot_rel, quad, do_occ, blur, mode, sat, aspect = SLOTS[name]
    photo = load(photo_name)
    shot_path = shot_override or os.path.join(REPO, shot_rel)
    shot = cv2.imread(shot_path)
    if shot is None:
        raise SystemExit(f"{name}: 넣을 화면을 찾지 못했다 -> {shot_path}")
    q = np.array(quad, np.float32)

    mask = np.zeros(photo.shape[:2], np.uint8)
    cv2.fillConvexPoly(mask, q.astype(int), 255)

    occ = occluders(photo, mask) if do_occ else np.zeros_like(mask)
    screen_only = cv2.bitwise_and(mask, cv2.bitwise_not(occ))

    # 조명맵: 가려진 데는 빈 화면의 중앙값으로 메운 뒤 넓게 흐린다
    base = photo.copy()
    med = np.array([np.median(photo[:, :, c][screen_only > 0]) for c in range(3)])
    base[occ > 0] = med
    illum = cv2.GaussianBlur(base.astype(np.float32), (0, 0), 25) / 255.0
    illum = np.clip(illum, 0.0, 1.0)

    w = (np.linalg.norm(q[1]-q[0]) + np.linalg.norm(q[2]-q[3])) / 2
    h = (np.linalg.norm(q[3]-q[0]) + np.linalg.norm(q[2]-q[1])) / 2
    # 캔버스는 '겉보기'가 아니라 화면의 실제 비율로 깐다.
    # 겉보기로 깔면 비스듬히 놓인 태블릿에서 내용이 미리 눌린 채 들어간다.
    scale = 3.0                                   # 원근 축소에 대비해 크게 깔고 줄인다
    W = int(round(max(w, h) * scale))
    H = int(round(W / aspect))
    canvas = fit_to_aspect(shot, W, H, mode)
    src = np.array([[0,0],[W-1,0],[W-1,H-1],[0,H-1]], np.float32)
    warped = cv2.warpPerspective(canvas, cv2.getPerspectiveTransform(src, q),
                                 (photo.shape[1], photo.shape[0]),
                                 flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
    if sat != 1.0:                                 # 클레이 렌더에는 사진 채도가 과하다
        hsv = cv2.cvtColor(warped, cv2.COLOR_BGR2HSV).astype(np.float32)
        hsv[:, :, 1] *= sat
        warped = cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)
    lit = np.clip(warped.astype(np.float32) * illum, 0, 255).astype(np.uint8)
    if blur > 0:
        lit = cv2.GaussianBlur(lit, (0, 0), blur)

    alpha = cv2.GaussianBlur(screen_only.astype(np.float32)/255.0, (0, 0), 1.2)[..., None]
    out = (lit.astype(np.float32)*alpha + photo.astype(np.float32)*(1-alpha)).astype(np.uint8)

    print(f"{name}: {os.path.basename(shot_path)}  화면 {int(w)}x{int(h)}  가림 {int((occ>0).sum())}px")
    return out

# 결과 파일: (슬롯 또는 합성 없는 원본, 가로, 세로). 가운데를 잘라 줄인다.
EXPORTS = {
  "card-cafe":    ("slot1", 1200, 800),
  "card-word":    (G % "enlo6qenlo6qenlo", 1200, 800),
  "card-survey":  (G % "9u9tb39u9tb39u9t", 1200, 800),
  "home-prepare": ("slot4", 1200, 900),
  "home-join":    ("slot5", 1200, 900),
  "home-tools":   ("slot6", 1200, 900),
  "og-base":      ("slot7", 1200, 630),
}

def export(name):
    src, W, H = EXPORTS[name]
    img = run(src) if src in SLOTS else load(src)
    ih, iw = img.shape[:2]
    s = max(W / iw, H / ih)
    cw, ch = int(round(W / s)), int(round(H / s))
    x, y = (iw - cw) // 2, (ih - ch) // 2
    img = cv2.resize(img[y:y+ch, x:x+cw], (W, H), interpolation=cv2.INTER_AREA)
    p = os.path.join(REPO, "assets", "redesign", name + ".jpg")
    cv2.imwrite(p, img, [cv2.IMWRITE_JPEG_QUALITY, 86])
    print(f"  -> {p}  {os.path.getsize(p)//1024}KB")

if __name__ == "__main__":
    for n in (sys.argv[1:] or EXPORTS):
        export(n)

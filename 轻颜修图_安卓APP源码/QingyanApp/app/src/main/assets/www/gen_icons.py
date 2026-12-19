#!/usr/bin/env python3
"""生成 PWA 所需的 PNG 图标（192/512/maskable/apple-touch）。无外部依赖。"""
import struct, zlib, math

def png(size, path, radius_ratio=0.22, pad_ratio=0.0):
    W = H = size
    r = W * radius_ratio
    pad = W * pad_ratio
    # 背景渐变色 #667eea -> #764ba2
    c1 = (102, 126, 234)
    c2 = (118, 75, 162)
    px = bytearray()
    for y in range(H):
        for x in range(W):
            t = (x + y) / (W + H)
            rr = int(c1[0] + (c2[0] - c1[0]) * t)
            gg = int(c1[1] + (c2[1] - c1[1]) * t)
            bb = int(c1[2] + (c2[2] - c1[2]) * t)
            # 圆角裁剪
            inside = True
            if r > 0:
                cx = min(max(x, pad + r), W - pad - r)
                cy = min(max(y, pad + r), H - pad - r)
                if (x - cx) ** 2 + (y - cy) ** 2 > r * r and not (
                    pad <= x <= W - pad and pad <= y <= H - pad
                ):
                    # 角区域
                    corners = [(pad + r, pad + r), (W - pad - r, pad + r),
                               (pad + r, H - pad - r), (W - pad - r, H - pad - r)]
                    for ccx, ccy in corners:
                        if (x < ccx if ccx < W/2 else x > ccx) and (y < ccy if ccy < H/2 else y > ccy):
                            if (x-ccx)**2 + (y-ccy)**2 > r*r:
                                inside = False
            if inside:
                # 画一个简易相机图形（白色）
                a = _camera(x, y, W, pad)
                if a is not None:
                    px += bytes(a)
                else:
                    px += bytes((rr, gg, bb, 255))
            else:
                px += bytes((0, 0, 0, 0))
    _write_png(path, W, H, px)

def _camera(x, y, W, pad):
    """在中心画相机图标，命中返回白/半透明白 RGBA，否则 None。"""
    s = W  # 画布
    u = s / 100.0
    cx, cy = s/2, s/2 + 4*u
    # 机身 44x30
    bx0, by0, bx1, by1 = cx-24*u, cy-14*u, cx+24*u, cy+16*u
    if bx0 <= x <= bx1 and by0 <= y <= by1:
        # 镜头外圈
        d = math.hypot(x-cx, y-(cy+1*u))
        if d <= 11*u:
            if d >= 8*u:
                return (255, 255, 255, 255)
            elif d <= 5*u:
                return (102, 126, 234, 255)  # 镜头孔透底色
            return (230, 230, 240, 255)
        # 取景器凸起
        if cx-8*u <= x <= cx+8*u and by0-5*u <= y <= by0:
            return (255, 255, 255, 255)
        return (255, 255, 255, 255)
    # 取景器凸起块
    if cx-9*u <= x <= cx+9*u and by0-6*u <= y <= by0:
        return (255, 255, 255, 255)
    return None

def _write_png(path, W, H, px):
    def chunk(t, d):
        c = t + d
        return struct.pack('>I', len(d)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)
    raw = b''
    for y in range(H):
        raw += b'\x00' + bytes(px[y*W*4:(y+1)*W*4])
    comp = zlib.compress(raw, 9)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(chunk(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 6, 0, 0, 0)))
        f.write(chunk(b'IDAT', comp))
        f.write(chunk(b'IEND', b''))

png(192, 'icon-192.png', 0.22)
png(512, 'icon-512.png', 0.22)
png(512, 'icon-maskable.png', 0.0)          # maskable：满幅，系统自行裁形
png(180, 'apple-touch-icon.png', 0.0)       # iOS 会自动加圆角，给满幅
print('icons done')

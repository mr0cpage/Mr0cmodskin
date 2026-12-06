# MR0C Skin Studio

Browser-based skin editor cho **Ranked Surfers** — chạy hoàn toàn tĩnh, deploy trên Vercel, không cần backend.

---

## Tính năng

| Tính năng | Trạng thái |
|---|---|
| 3D preview nhân vật với orbit + zoom | ✅ |
| Xoay bằng kéo chuột / ngón tay | ✅ |
| Zoom bằng cuộn chuột / chụm ngón tay | ✅ |
| Tải texture PNG / JPG / WebP | ✅ |
| Vẽ trực tiếp trên UV canvas 512×512 | ✅ |
| Chọn màu, kích thước cọ, opacity | ✅ |
| Công cụ tẩy | ✅ |
| Undo / Redo (50 bước) | ✅ |
| Hiện / ẩn UV layout | ✅ |
| Tải UV template (PNG đen trắng) | ✅ |
| Xuất texture PNG 512×512 | ✅ |
| Upload mesh.json thủ công | ✅ |
| Giao diện tối (dark theme) | ✅ |
| Tối ưu cho điện thoại Android | ✅ |
| Tự động tải mesh từ Ranked Surfers | ⚠️ (xem bên dưới) |

---

## Cấu trúc file

```
Mr0cmodskin/
├── index.html   ← shell HTML
├── style.css    ← dark theme, mobile-first
├── app.js       ← Three.js renderer + paint engine
└── README.md    ← file này
```

---

## Chạy local

Không cần build step. Chỉ cần serve tĩnh — ví dụ:

```bash
# Dùng Python (có sẵn trên mọi máy)
python3 -m http.server 3000

# Hoặc dùng Node.js
npx serve .

# Hoặc Live Server trong VS Code
```

Mở trình duyệt: `http://localhost:3000`

> **Lưu ý:** Mở trực tiếp `index.html` bằng `file://` sẽ bị lỗi CORS khi tải mesh.  
> Luôn dùng server HTTP dù là local.

---

## Deploy lên Vercel

### Cách 1 — Vercel CLI

```bash
npm install -g vercel
cd Mr0cmodskin
vercel
```

Vercel tự phát hiện đây là static site. Deploy trong ~30 giây.

### Cách 2 — Vercel Dashboard (không cần máy tính)

1. Truy cập [vercel.com](https://vercel.com) → **New Project**
2. Import repository `mr0cpage/Mr0cmodskin` từ GitHub
3. Framework Preset: **Other** (không cần thay đổi gì)
4. Nhấn **Deploy**

Vercel sẽ tạo URL dạng `https://mr0cmodskin.vercel.app`.

---

## Vấn đề CORS với mesh.json

App cố tải mesh từ:
```
https://rankedsurfers.com/game/releases/b0a355f0d170feb02745/skin-paint/mesh.json
```

Nếu server Ranked Surfers không cho phép CORS từ domain của bạn, một banner cảnh báo sẽ hiện lên.

**Cách xử lý:** Tải file `mesh.json` từ URL trên về máy, rồi dùng nút trong banner để upload thủ công. App sẽ dùng file đó để render 3D.

---

## Giới hạn kỹ thuật

- **Không tự upload skin vào game.** Sau khi xuất PNG, bạn phải import thủ công qua giao diện Skin Paint trong game.
- **Mesh.json phụ thuộc server Ranked Surfers** — nếu URL thay đổi, cập nhật `MESH_URL` trong `app.js`.
- **Undo/Redo** lưu tối đa 50 trạng thái trong RAM — không persist khi tải lại trang.
- **Canvas texture** là 512×512 như yêu cầu của game.

---

## Dữ liệu mesh

Mesh là Ranked Surfers runner model, dựa trên **Kenney characterMedium** (CC0 license), tư thế tay thả xuống.

| Mảng | Mô tả | Kích thước |
|---|---|---|
| `pos` | Tọa độ vertex (x,y,z) | 1029 vertices |
| `uv`  | UV coordinates (u,v) | 1029 pairs |
| `idx` | Triangle indices | 1604 triangles |
| `reg` | Region ID per triangle | 1604 IDs |

---

## Repository không liên quan

Repository `mr0cpage/Mr0cpagevercel` **không bị chỉnh sửa** bởi project này.

---

*MR0C Skin Studio — static, no-backend, Vercel-ready.*

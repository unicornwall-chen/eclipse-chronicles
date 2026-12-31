# 美術素材替換指南（Art Asset Replacement Guide）

本專案的 **Godot 4 專案** 與 **GitHub Pages 網頁版** 共用同一套 `assets/` 目錄。美術人員只需依照以下檔名與規格覆蓋 PNG 檔案，**不需修改任何程式碼**，即可同時更新雙平台畫面！

---

## 1. 角色 2.5D 大頭小人精靈圖（`assets/sprites/*.png`）
- **格式**：PNG（透明背景 RGBA）
- **尺寸規格**：**水平 4 幀橫條圖**，建議 `256 × 64`（單幀 `64 × 64`）或等比例放大如 `512 × 128`（單幀 `128 × 128`），程式會自動平均切 4 格：
  - **第 1 格（左起 0%）**：待機姿勢 A（Idle 1）
  - **第 2 格（25%）**：待機呼吸 / 移動跳躍姿勢（Idle 2 / Walk）
  - **第 3 格（50%）**：攻擊 / 施法揮動姿勢（Attack / Cast）
  - **第 4 格（75%）**：受擊 / 格擋姿勢（Hurt / Guard）
- **面向**：所有精靈預設**面向右側**（敵方或向左移動時引擎會自動水平翻轉）。

| 檔名 | 對應角色／職業 |
|---|---|
| `hero_paladin.png` | 萊恩（聖殿騎士）／加雷斯（龍槍衛士，可再拆新圖） |
| `priestess_light.png` | 瑟拉菲娜（晨曦祭司） |
| `shadow_blade.png` | 諾克斯（影刃刺客） |
| `arcane_mage.png` | 艾莉絲（星詠魔導士） |
| `dark_knight.png` | 凱爾文（黑曜騎士 Boss） |
| `dark_soldier.png` | 蝕影步兵 |
| `dark_archer.png` | 幽影弓手／莉亞（聖弓遊俠，可再拆新圖） |
| `dark_mage.png` | 暗月術士 |

---

## 2. 角色對話／狀態頭像（`assets/portraits/*.png`）
- **格式**：PNG（建議 `128 × 128` 或 `256 × 256` 正方形）
- **檔名**：與 `assets/sprites/` 完全同名（例如 `hero_paladin.png`）。

---

## 3. HD-2D 地形貼圖（`assets/textures/*.png`）
- **格式**：PNG，建議 `64 × 64` 或 `128 × 128` 無縫方塊貼圖（支援 Nearest 像素風格或高解析度手繪風格）。

| 檔名 | 地形用途 |
|---|---|
| `tile_grass.png` | 草地頂面 |
| `tile_forest.png` | 森林頂面 |
| `tile_stone.png` | 石板道路頂面 |
| `tile_ruins.png` | 古代遺跡頂面 |
| `tile_bridge.png` | 石橋／木橋頂面 |
| `tile_water.png` | 河流／水面 |
| `tile_light_altar.png` | 聖光祭壇頂面 |
| `tile_dark_rift.png` | 蝕影裂隙頂面 |
| `tile_cliff.png` | 高低差峭壁側面 |

# 《蝕光紀元：聖影戰記》第一章音樂與音效規劃書（Audio Direction & Cue Sheet）

> **核心聽覺主題**：「光明與黑暗的對位法（Counterpoint of Light & Shadow）」  
> **格式規範**：Godot 4 & 手機網頁版共用 `assets/audio/`，BGM 採 `.ogg`（Vorbi/Opus 雙無縫循環，44.1kHz Stereo），UI／戰鬥音效採 `.wav` 或低延遲 `.ogg`（Mono/Stereo，單檔 < 150KB 以利手機即時載入）。

---

## 一、音樂美學與雙陣營配器語言

為了呼應《光明與黑暗》式的王道奇幻與「雙日交蝕」的世界觀，第一章配樂明確劃分兩組核心音色，並在衝突高潮處交織：

- **☀ 聖光主題（索爾 / 白銀聖約國）**
  - **主奏樂器**：豎琴（Harp）、長笛／愛爾蘭哨笛、明亮小提琴群、銅管法國號（French Horn）、空靈女聲合唱（Choir）。
  - **和聲語言**：大調五聲與利底亞調式（Lydian），象徵秩序、希望與晨光。
- **☾ 暗影主題（諾克圖斯 / 蝕影騎士團）**
  - **主奏樂器**：獨奏大提琴（Cello）、低音管風琴（Pipe Organ）、撥弦低音大提琴、戰鼓／太鼓（Taiko）、微失真電吉他或低沉男聲吟唱。
  - **和聲語言**：和聲小調與弗里吉亞調式（Phrygian），象徵壓抑、反抗與宿命感。
- **✦ 交蝕主題（主角團的抉擇）**
  - 雙主題動機以鋼琴與弦樂對位交錯，成為全遊戲六章貫穿的主旋律（Leitmotif）。

---

## 二、第一章完整 BGM 曲目清單（共 8 首核心曲目）

| 編號 | 檔名 (`assets/audio/bgm/`) | 曲名 | 播放場景 | 曲風／配器 | BPM / 調性 | 長度（無縫循環） |
|---|---|---|---|---|---|---|
| **BGM-01** | `bgm_title_eclipse.ogg` | **雙日之誓（Main Theme）** | 標題畫面 | 鋼琴獨奏起頭 → 豎琴＋弦樂漸強 → 史詩管弦合奏 | 86 BPM / D 小調轉 F 大調 | 2:10 (Loop) |
| **BGM-02** | `bgm_story_calm.ogg` | **邊境的微光** | 序章／日常對話 | 豎琴、木吉他、柔美長笛、溫暖大提琴墊底 | 78 BPM / G 大調 | 1:45 (Loop) |
| **BGM-03** | `bgm_story_tension.ogg` | **紫霧迫近** | 凱爾文登場／敵襲劇情 | 低音大提琴震音、管風琴長音、懸疑定音鼓心跳 | 96 BPM / C# 小調 | 1:35 (Loop) |
| **BGM-04** | `bgm_battle_skirmish.ogg` | **晨曦初陣** | 序章〈邊境哨站遭遇戰〉 | 輕快凱爾特小提琴＋行軍小鼓＋銅管號角 | 124 BPM / A 小調 | 2:00 (Loop) |
| **BGM-05** | `bgm_battle_bridge.ogg` | **曙光橋的決意** | 第一章・一幕〈曙光橋的蝕影〉 | 疾走弦樂、史詩銅管與大提琴對位、強烈戰鼓 | 136 BPM / D 小調 | 2:30 (Loop) |
| **BGM-06** | `bgm_boss_kelvin.ogg` | **黑曜之刃・宿命師徒** | 第一章・終幕〈晨曦要塞〉／凱爾文 Boss 戰 | 宏大管風琴＋拉丁文合唱＋急促小提琴獨奏＋重擊太鼓 | 146 BPM / E 小調 | 2:45 (Loop) |
| **BGM-07** | `bgm_victory_fanfare.ogg` | **破曉凱歌** | 戰役勝利結算畫面 | 明亮小號號角前奏（6 秒）→ 榮耀弦樂循環尾段 | 116 BPM / F 大調 | 0:55 (Intro+Loop) |
| **BGM-08** | `bgm_defeat_requiem.ogg` | **蝕落安魂曲** | 我方全滅／敗北畫面 | 哀傷獨奏大提琴與鋼琴慢板 | 64 BPM / D 小調 | 0:50 (One-shot) |

### 動態音樂過渡設計（手機戰棋節奏加分項）
- **我方回合 ↔ 敵方回合（選配雙軌）**：`bgm_battle_bridge` 與 `bgm_boss_kelvin` 可提供兩條同步音軌——我方回合為完整旋律、敵方回合平滑淡出高音旋律並加重低音鼓與管風琴張力（使用 Godot `AudioStreamInteractive` 或 Web Audio 雙 GainNode 交叉淡入淡出 0.6 秒）。

---

## 三、第一章音效清單（SFX Cue Sheet，共 28 顆核心音效）

### 3.1 UI 與手機觸控回饋（`assets/audio/sfx/ui_*.ogg`）
| 檔名 | 觸發時機 | 聲音質感設計 |
|---|---|---|
| `ui_tap_tile.ogg` | 點擊棋盤格／選中角色 | 清脆溫潤的木質／石子輕敲聲（低疲勞感） |
| `ui_confirm.ogg` | 確認攻擊／施放技能／開始遊戲 | 細膩的金屬鈴響＋短促共鳴 |
| `ui_cancel.ogg` | 撤銷移動／關閉面板 | 柔和低沉的收鞘／翻頁微響 |
| `ui_equip_swap.ogg` | 戰場即時更換裝備 | 俐落的甲冑扣環與劍刃歸鞘聲 |
| `ui_phase_player.ogg` | 「我方回合」橫幅出現 | 明亮短號角＋清亮聖光和弦 |
| `ui_phase_enemy.ogg` | 「敵方回合」橫幅出現 | 低沉戰鼓重擊＋暗影低頻嗡鳴 |
| `ui_dialogue_blip.ogg` | 對話打字機逐字音效 | 極輕微羊皮紙書寫／水晶滴答聲（每 2 字觸發一次） |

### 3.2 角色移動與物理戰鬥（`assets/audio/sfx/combat_*.ogg`）
| 檔名 | 觸發時機 | 聲音質感設計 |
|---|---|---|
| `combat_step_stone.ogg` | 角色於石板／石橋／要塞跳步移動 | 輕快鎧甲靴踏石聲（每次移動微調 Pitch ±8%） |
| `combat_step_grass.ogg` | 角色於草地／森林跳步移動 | 柔和草葉摩擦與輕踏聲 |
| `combat_sword_swing.ogg` | 騎士／步兵揮劍 | 俐落金屬破空聲 |
| `combat_dagger_slash.ogg` | 刺客雙匕連斬 | 雙段高頻銳利切裂聲 |
| `combat_bow_release.ogg` | 弓手拉弓射箭 | 弓弦震鳴＋箭矢呼嘯 |
| `combat_hit_normal.ogg` | 普通物理命中 | 紮實的刀劍擊甲頓擊感 |
| `combat_hit_crit.ogg` | 暴擊命中（1.5x） | 強烈金屬爆裂＋高頻閃光共鳴＋微低頻重擊 |
| `combat_unit_ko.ogg` | 單位陣亡消散 | 鎧甲倒地＋幽微靈光消散尾音 |

### 3.3 光／暗／星辰技能專屬音效（`assets/audio/sfx/skill_*.ogg`）
| 檔名 | 對應技能群 | 聲音質感設計 |
|---|---|---|
| `skill_holy_slash.ogg` | 聖光斬 | 劍鋒揮斬融合聖光清亮泛音與火花爆裂 |
| `skill_radiant_pillar.ogg` | 聖輝光柱 / 晨曦審判 | 詠唱法陣展開 → 聖光柱從天而降的宏偉轟鳴與合唱尾音 |
| `skill_shadow_step.ogg` | 影步瞬殺 / 蝕影毒刃 | 瞬移風壓「咻」→ 暗影銳刃交叉切開與低頻撕裂 |
| `skill_dark_nova.ogg` | 暗月新星 / 蝕月重斬 | 能量內吸靜默 0.1s → 深淵衝擊波炸裂與低頻回響 |
| `skill_starfall.ogg` | 星辰隕落 / 冰霜禁錮 | 水晶風鈴墜落呼嘯 → 冰星結晶碎裂衝擊 |
| `skill_heal_aura.ogg` | 晨曦治癒 / 光盾守護 / 聖陽祝福 | 溫暖豎琴琶音向上滑奏＋閃亮治癒鈴聲 |
| `skill_drain.ogg` | 深淵吸魂 | 幽暗吸力渦流聲＋生命回流微光 |

### 3.4 場景環境音（Ambience，`assets/audio/ambience/`）
| 檔名 | 適用地圖 | 聲音設計 |
|---|---|---|
| `amb_morning_forest.ogg` | 序章〈邊境哨站〉 | 微風吹過松林＋遠方鳥鳴 |
| `amb_river_bridge.ogg` | 第一章・一幕〈曙光橋〉 | 橋下激流河水聲＋黃昏峽谷風聲 |
| `amb_eclipse_fortress.ogg` | 第一章・終幕〈晨曦要塞〉 | 高城呼嘯夜風＋火盆噼啪燃燒＋遠方雷鳴低響 |

---

## 四、手機端音訊最佳化與混音標準
1. **響度標準（Loudness）**：BGM 統一正規化至 `-16 LUFS`（避免在手機揚聲器破音並留出 SFX 空間）；SFX 統一峰值 `-3 dBFS`，暴擊與大招可達 `-1 dBFS`。
2. **行動裝置省流控制**：第一章全套音訊壓縮總體積控制在 **15～20 MB 以內**（BGM 96kbps Opus/OGG、SFX 64kbps OGG）。
3. **手機瀏覽器自動播放解鎖**：網頁版須於玩家**首次點擊標題畫面關卡卡片**時喚醒 `AudioContext`，確保 iOS Safari 與 Android Chrome 100% 正常出聲。
4. **音量分軌設定**：遊戲設定預留 3 條獨立滑桿——`BGM 音樂`、`SFX 音效`、`環境音 Ambience`（與未來語音 `Voice` 預留第 4 軌）。

# Audio Drop-In Directory (`assets/audio/`)

將作曲／音效製作完成的 `.ogg` 檔案放入對應資料夾即可自動生效（Godot 4 與手機網頁版都會優先讀取這裡的正式音檔，尚未放入時網頁版會自動以內建合成器配樂補位）：

- `assets/audio/bgm/`：`bgm_title_eclipse.ogg`, `bgm_battle_skirmish.ogg`, `bgm_battle_bridge.ogg`, `bgm_boss_kelvin.ogg`, `bgm_victory_fanfare.ogg`, `bgm_defeat_requiem.ogg`
- `assets/audio/sfx/`：`ui_tap_tile.ogg`, `ui_confirm.ogg`, `ui_cancel.ogg`, `ui_equip_swap.ogg`, `ui_phase_player.ogg`, `ui_phase_enemy.ogg`, `combat_step.ogg`, `combat_hit_normal.ogg`, `combat_hit_crit.ogg`, `combat_unit_ko.ogg`, `holy_slash.ogg`, `radiant_pillar.ogg`, `shadow_slash.ogg`, `dark_nova.ogg`, `starfall.ogg`, `heal_aura.ogg`
- `assets/audio/ambience/`：`amb_morning_forest.ogg`, `amb_river_bridge.ogg`, `amb_eclipse_fortress.ogg`

詳細 BPM、調性與混音規範請見 `docs/CH01_AUDIO_DIRECTION_音樂音效規劃書.md`。

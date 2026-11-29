# Drop-In Custom 3D Models (`.glb`) for Iron Corridor

Drop any sculpted `.glb` 3D model into this `public/models/` folder and register it in `manifest.json` — the game will automatically load, scale, ground-align, shadow-enable, and swap it in!

## Example `manifest.json`
```json
{
  "towers": {
    "abrams_turret": { "file": "abrams.glb", "targetSize": 0.95, "rotationYDeg": 90 },
    "ciws": { "file": "phalanx_ciws.glb", "targetSize": 0.85, "rotationYDeg": 0 },
    "artillery": { "file": "m777.glb", "targetSize": 0.95, "rotationYDeg": 90 }
  },
  "enemies": {
    "t90m": { "file": "t90m.glb", "targetSize": 0.95, "rotationYDeg": 90 },
    "ka52": { "file": "ka52.glb", "targetSize": 1.15, "rotationYDeg": 90 },
    "su57_felon": { "file": "su57.glb", "targetSize": 1.35, "rotationYDeg": 90 }
  },
  "landmarks": {
    "white_house": { "file": "white_house.glb", "targetSize": 1.85, "rotationYDeg": -90 },
    "pine_tree": { "file": "pine_tree.glb", "targetSize": 0.9 }
  }
}
```

## Valid IDs
- **Towers:** `mg_nest`, `anti_tank`, `abrams_turret`, `artillery`, `switchblade`, `sam_launcher`, `helios_laser`, `ciws`, `laser_turret`, `reaper_pad`, `ew_radar`, `supply_depot`
- **Enemies:** `infantry`, `flamethrower_troop`, `sniper_team`, `tigr`, `kamikaze_truck`, `btr82`, `bmp3`, `shield_apc`, `krasukha_ew`, `t90m`, `t14_armata`, `emp_walker`, `tesla_mech`, `plasma_tank`, `tos1a`, `shahed_drone`, `lancet_drone`, `orlan_stealth`, `ka52`, `mi28_havoc`, `cryo_drone`, `stealth_bomber`, `su25`, `su57_felon`, `goliath_airship`
- **Landmarks:** `white_house`, `pine_tree`, `oak_tree`, `boulder`

## Free / Fast `.glb` Sources
- **Tripo3D.ai / Meshy.ai:** Generate custom `.glb` models from text or your weapon photos in ~60 seconds.
- **Sketchfab.com** (filter: Downloadable + CC0/CC-BY) & **Poly.pizza** & **Quaternius.com**.

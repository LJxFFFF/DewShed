use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;

use crate::models::{
    MonsterSlayerProgress, NamedCheckItem, PerfectionCategory, SavePerfectionReport,
    SkillLevelInfo, VillagerFriendStatus,
};

/// Official Stardew Valley 1.6 shippable Farm & Forage collection item IDs (154 items).
const VANILLA_16_SHIPPED_IDS: &[&str] = &[
    // Classic 1.0–1.5 Farm & Forage shipped collection (145 items incl. Banana 91, excl. Clam 372)
    "16", "18", "20", "22", "24", "78", "88", "90", "91", "92",
    "174", "176", "180", "182", "184", "186", "188", "190", "192",
    "248", "250", "252", "254", "256", "257", "258", "259", "260", "262",
    "264", "266", "268", "270", "271", "272", "274", "276", "278", "280",
    "281", "282", "283", "284", "289", "296", "300", "303", "304", "305",
    "306", "307", "308", "330", "334", "335", "336", "337", "338", "340",
    "342", "344", "346", "348", "350", "376", "378", "380", "382", "384",
    "386", "388", "390", "392", "393", "394", "396", "397", "398", "399",
    "400", "402", "404", "406", "408", "410", "412", "414", "416", "417",
    "418", "420", "421", "422", "424", "426", "428", "430", "432", "433",
    "436", "438", "440", "442", "444", "445", "446", "447", "454", "459",
    "591", "593", "595", "597", "613", "614", "634", "635", "636", "637",
    "638", "684", "709", "724", "725", "726", "766", "767", "768", "769",
    "771", "787", "807", "812", "814", "815", "829", "830", "832", "834",
    "848", "851", "881", "909", "910",
    // Stardew Valley 1.6 additions (10 items -> wait: 144 + 10 = 154; Clam 372 excluded, Cave Carrot 78 check)
    "Carrot", "SummerSquash", "Broccoli", "Powdermelon", "SmokedFish",
    "Moss", "Raisins", "DriedFruit", "DriedMushrooms", "MysticSyrup",
];

/// Official Stardew Valley 1.6 Fish Collection IDs (72 entries).
const VANILLA_16_FISH_IDS: &[&str] = &[
    "128", "129", "130", "131", "132", "136", "137", "138", "139", "140",
    "141", "142", "143", "144", "145", "146", "147", "148", "149", "150",
    "151", "152", "153", "154", "155", "156", "157", "158", "159", "160",
    "161", "162", "163", "164", "165", "267", "269", "372", "682", "698",
    "699", "700", "701", "702", "704", "705", "706", "707", "708", "715",
    "716", "717", "718", "719", "720", "721", "722", "723", "734", "775",
    "795", "796", "798", "799", "800", "836", "837", "838", "Goby",
    "SeaJelly", "RiverJelly", "CaveJelly",
];

/// Official Stardew Valley 1.6 Perfection villagers (34 NPCs: 12 dateable = 8 hearts, 22 non-dateable = 10 hearts).
const VANILLA_VILLAGERS: &[(&str, &str, bool)] = &[
    // 12 marriageable singles (target = 8 hearts / 2000 pts)
    ("Abigail", "阿比盖尔", true),
    ("Alex", "亚历克斯", true),
    ("Elliott", "艾利欧特", true),
    ("Emily", "艾米丽", true),
    ("Haley", "海莉", true),
    ("Harvey", "哈维", true),
    ("Leah", "莉亚", true),
    ("Maru", "玛鲁", true),
    ("Penny", "潘妮", true),
    ("Sam", "山姆", true),
    ("Sebastian", "塞巴斯蒂安", true),
    ("Shane", "谢恩", true),
    // 22 non-marriageable villagers (target = 10 hearts / 2500 pts)
    ("Caroline", "卡洛琳", false),
    ("Clint", "克林特", false),
    ("Demetrius", "德米特里厄斯", false),
    ("Dwarf", "矮人", false),
    ("Evelyn", "艾芙琳", false),
    ("George", "乔治", false),
    ("Gus", "格斯", false),
    ("Jas", "贾斯", false),
    ("Jodi", "乔迪", false),
    ("Kent", "肯特", false),
    ("Krobus", "科罗布斯", false),
    ("Leo", "雷欧", false),
    ("Lewis", "刘易斯", false),
    ("Linus", "莱纳斯", false),
    ("Marnie", "玛妮", false),
    ("Pam", "潘姆", false),
    ("Pierre", "皮埃尔", false),
    ("Robin", "罗宾", false),
    ("Sandy", "桑迪", false),
    ("Vincent", "文森特", false),
    ("Willy", "威利", false),
    ("Wizard", "法师", false),
];

/// Official Stardew Valley 1.6 Adventurer's Guild Monster Slayer Hero goals (12 categories).
const MONSTER_SLAYER_GOALS: &[(&str, &str, u32, &[&str])] = &[
    (
        "slimes",
        "史莱姆",
        1000,
        &["Green Slime", "Frost Jelly", "Sludge", "Tiger Slime", "Big Slime"],
    ),
    (
        "void_spirits",
        "虚空幽灵",
        150,
        &["Shadow Guy", "Shadow Shaman", "Shadow Brute", "Shadow Sniper"],
    ),
    (
        "bats",
        "蝙蝠",
        200,
        &["Bat", "Frost Bat", "Lava Bat", "Iridium Bat"],
    ),
    ("skeletons", "骷髅", 50, &["Skeleton", "Skeleton Mage"]),
    (
        "cave_insects",
        "洞穴昆虫",
        80,
        &["Bug", "Fly", "Grub", "Armored Bug", "Mutant Fly", "Mutant Grub"],
    ),
    ("duggies", "掘地虫", 30, &["Duggy", "Magma Duggy"]),
    ("dust_sprites", "灰尘精灵", 500, &["Dust Spirit"]),
    (
        "rock_crabs",
        "岩石蟹",
        60,
        &["Rock Crab", "Lava Crab", "Iridium Crab"],
    ),
    ("mummies", "木乃伊", 100, &["Mummy"]),
    ("pepper_rex", "霸王喷火龙", 50, &["Pepper Rex"]),
    ("serpents", "飞蛇", 250, &["Serpent", "Royal Serpent"]),
    (
        "magma_sprites",
        "熔岩精灵",
        150,
        &["Magma Sprite", "Magma Sparker"],
    ),
];

const STARDROPS: &[(&str, &str, &str)] = &[
    ("CF_Fair", "星露谷展览会", "秋季 16 日用 2,000 星币兑换"),
    ("CF_Mines", "矿井 100 层", "普通矿井第 100 层宝箱获得"),
    ("CF_Spouse", "配偶 / 室友赠礼", "结婚或同居且好感达到 12.5 心"),
    ("CF_Sewer", "下水道商店", "科罗布斯处花费 20,000g 购买"),
    ("CF_Statue", "老大师雕像", "秘密森林献上宝石甜莓"),
    ("CF_Fish", "钓鱼大师", "钓齐每一种鱼后收到威利来信"),
    ("museumComplete", "博物馆全捐赠", "捐齐全部 95 件古物与矿物"),
];

const OBELISKS: &[(&str, &str, &str)] = &[
    ("Earth Obelisk", "土之方尖碑", "传送至深山"),
    ("Water Obelisk", "水之方尖碑", "传送至沙滩"),
    ("Desert Obelisk", "沙漠方尖碑", "传送至卡利科沙漠"),
    ("Island Obelisk", "姜岛方尖碑", "传送至姜岛"),
];

pub fn inspect_save_perfection(save_dir: &Path) -> Result<SavePerfectionReport, String> {
    let folder_name = save_dir
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .ok_or_else(|| "无效的存档文件夹".to_string())?;
    let main_path = save_dir.join(&folder_name);
    if !main_path.is_file() {
        return Err(format!("找不到主存档文件: {}", folder_name));
    }

    let xml = fs::read_to_string(&main_path)
        .map_err(|e| format!("读取主存档失败: {}", e))?;
    Ok(parse_perfection_xml(&xml))
}

pub fn parse_perfection_xml(xml: &str) -> SavePerfectionReport {
    let player_xml = extract_xml_block(xml, "player").unwrap_or(xml);
    let stats_xml = extract_xml_block(player_xml, "stats").unwrap_or(player_xml);

    // Overview stats
    let farm_perfect = extract_tag_text(xml, "farmPerfect")
        .map(|v| v.eq_ignore_ascii_case("true"))
        .unwrap_or(false);
    let perfection_waivers = extract_tag_text(xml, "perfectionWaivers")
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(0);
    let total_money_earned = extract_tag_text(player_xml, "totalMoneyEarned")
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);

    let stat_values = extract_string_u32_map(stats_xml, "Values");
    let days_played = stat_values
        .get("daysPlayed")
        .copied()
        .or_else(|| {
            extract_tag_text(stats_xml, "DaysPlayed").and_then(|s| s.parse::<u32>().ok())
        })
        .unwrap_or(0);

    // 1. Produce & Forage Shipped (15%, 154 items in 1.6)
    let shipped_map = extract_string_i32_map(player_xml, "basicShipped");
    let shipped_set: HashSet<String> = shipped_map
        .into_iter()
        .filter(|(_, count)| *count > 0)
        .map(|(k, _)| strip_object_qualifier(&k).to_string())
        .collect();
    let shipped_target: u32 = 154;
    let shipped_count = VANILLA_16_SHIPPED_IDS
        .iter()
        .filter(|&&id| shipped_set.contains(id))
        .count()
        .min(shipped_target as usize) as u32;
    let shipped_earned = (shipped_count as f64 / shipped_target as f64) * 15.0;

    // 2. Obelisks on Farm (4%, 4 x 1%) & 3. Golden Clock (10%)
    let buildings = extract_all_tag_texts(xml, "buildingType");
    let obelisks: Vec<NamedCheckItem> = OBELISKS
        .iter()
        .map(|&(id, label, hint)| NamedCheckItem {
            id: id.to_string(),
            label: label.to_string(),
            hint: hint.to_string(),
            completed: buildings.iter().any(|b| b == id),
        })
        .collect();
    let obelisk_count = obelisks.iter().filter(|o| o.completed).count() as u32;
    let obelisk_earned = obelisk_count as f64; // 1% each

    let has_gold_clock = buildings.iter().any(|b| b == "Gold Clock");
    let clock_earned = if has_gold_clock { 10.0 } else { 0.0 };

    // 4. Monster Slayer Hero (10%, all-or-nothing across 12 goals)
    let kills_map = extract_string_i32_map(stats_xml, "specificMonstersKilled");
    let monster_goals: Vec<MonsterSlayerProgress> = MONSTER_SLAYER_GOALS
        .iter()
        .map(|&(id, label, target, variants)| {
            let killed: u32 = variants
                .iter()
                .map(|&name| kills_map.get(name).copied().unwrap_or(0).max(0) as u32)
                .sum();
            MonsterSlayerProgress {
                id: id.to_string(),
                label: label.to_string(),
                killed,
                target,
                completed: killed >= target,
            }
        })
        .collect();
    let monster_done_count = monster_goals.iter().filter(|m| m.completed).count() as u32;
    let monster_all_done = monster_done_count == monster_goals.len() as u32;
    let monster_earned = if monster_all_done { 10.0 } else { 0.0 };

    // 5. Great Friends (11%, 34 villagers)
    let friendships = extract_friendship_points(player_xml);
    let mut maxed_friends_count = 0u32;
    let mut unmaxed_friends = Vec::new();
    for &(npc_id, name_zh, is_dateable) in VANILLA_VILLAGERS {
        let points = friendships.get(npc_id).copied().unwrap_or(0);
        let target_hearts = if is_dateable { 8 } else { 10 };
        let target_points = target_hearts * 250;
        let hearts = (points / 250).min(14);
        let maxed = points >= target_points;
        if maxed {
            maxed_friends_count += 1;
        } else {
            unmaxed_friends.push(VillagerFriendStatus {
                id: npc_id.to_string(),
                name_zh: name_zh.to_string(),
                hearts,
                target_hearts,
                points,
                maxed: false,
            });
        }
    }
    unmaxed_friends.sort_by(|a, b| b.points.cmp(&a.points).then_with(|| a.name_zh.cmp(&b.name_zh)));
    let total_friends_count = VANILLA_VILLAGERS.len() as u32;
    let friends_earned = (maxed_friends_count as f64 / total_friends_count as f64) * 11.0;

    // 6. Farmer Level (5%, 25 levels = sum of 5 skills / 2) + 1.6 Mastery
    let farming = extract_u32_tag(player_xml, "farmingLevel").min(10);
    let fishing = extract_u32_tag(player_xml, "fishingLevel").min(10);
    let foraging = extract_u32_tag(player_xml, "foragingLevel").min(10);
    let mining = extract_u32_tag(player_xml, "miningLevel").min(10);
    let combat = extract_u32_tag(player_xml, "combatLevel").min(10);
    let farmer_level = (farming + fishing + foraging + mining + combat) / 2;
    let level_earned = (farmer_level as f64 / 25.0) * 5.0;

    let skills = vec![
        SkillLevelInfo {
            id: "farming".into(),
            label: "耕种".into(),
            level: farming,
            mastered: stat_values.get("mastery_0").copied().unwrap_or(0) > 0,
        },
        SkillLevelInfo {
            id: "fishing".into(),
            label: "钓鱼".into(),
            level: fishing,
            mastered: stat_values.get("mastery_1").copied().unwrap_or(0) > 0,
        },
        SkillLevelInfo {
            id: "foraging".into(),
            label: "采集".into(),
            level: foraging,
            mastered: stat_values.get("mastery_2").copied().unwrap_or(0) > 0,
        },
        SkillLevelInfo {
            id: "mining".into(),
            label: "采矿".into(),
            level: mining,
            mastered: stat_values.get("mastery_3").copied().unwrap_or(0) > 0,
        },
        SkillLevelInfo {
            id: "combat".into(),
            label: "战斗".into(),
            level: combat,
            mastered: stat_values.get("mastery_4").copied().unwrap_or(0) > 0,
        },
    ];
    let mastery_count = skills.iter().filter(|s| s.mastered).count() as u32;

    // 7. Found All Stardrops (10%, all-or-nothing across 7)
    let mail_block = extract_xml_block(player_xml, "mailReceived").unwrap_or("");
    let stardrops: Vec<NamedCheckItem> = STARDROPS
        .iter()
        .map(|&(flag, label, hint)| NamedCheckItem {
            id: flag.to_string(),
            label: label.to_string(),
            hint: hint.to_string(),
            completed: mail_block.contains(&format!("<string>{}</string>", flag)),
        })
        .collect();
    let stardrop_count = stardrops.iter().filter(|s| s.completed).count() as u32;
    let stardrop_all_done = stardrop_count == STARDROPS.len() as u32;
    let stardrop_earned = if stardrop_all_done { 10.0 } else { 0.0 };

    // 8. Cooking Recipes Made (10%, 81 recipes in 1.6)
    let cooked_map = extract_string_i32_map(player_xml, "recipesCooked");
    let cooked_target: u32 = 81;
    let cooked_count = cooked_map
        .into_iter()
        .filter(|(_, count)| *count > 0)
        .count()
        .min(cooked_target as usize) as u32;
    let cooking_earned = (cooked_count as f64 / cooked_target as f64) * 10.0;

    // 9. Crafting Recipes Made (10%, 149 single-player recipes in 1.6, excluding Wedding Ring)
    let crafted_map = extract_string_i32_map(player_xml, "craftingRecipes");
    let crafted_target: u32 = 149;
    let crafted_count = crafted_map
        .into_iter()
        .filter(|(k, count)| *count > 0 && !k.eq_ignore_ascii_case("Wedding Ring"))
        .count()
        .min(crafted_target as usize) as u32;
    let crafting_earned = (crafted_count as f64 / crafted_target as f64) * 10.0;

    // 10. Fish Caught (10%, 72 fish in 1.6)
    let caught_keys = extract_fish_caught_keys(player_xml);
    let fish_target = VANILLA_16_FISH_IDS.len() as u32;
    let fish_count = VANILLA_16_FISH_IDS
        .iter()
        .filter(|&&id| caught_keys.contains(id))
        .count() as u32;
    let fish_earned = (fish_count as f64 / fish_target as f64) * 10.0;

    // 11. Golden Walnuts Found (5%, 130 walnuts)
    let walnuts_target: u32 = 130;
    let walnuts_count = extract_u32_tag(xml, "goldenWalnutsFound").min(walnuts_target);
    let walnuts_earned = (walnuts_count as f64 / walnuts_target as f64) * 5.0;

    let raw_percent = shipped_earned
        + obelisk_earned
        + clock_earned
        + monster_earned
        + friends_earned
        + level_earned
        + stardrop_earned
        + cooking_earned
        + crafting_earned
        + fish_earned
        + walnuts_earned;

    let total_percent = if farm_perfect {
        100.0
    } else {
        (raw_percent + perfection_waivers as f64).min(100.0)
    };

    let categories = vec![
        PerfectionCategory {
            id: "shipped".into(),
            title: "售出农作物与采集物".into(),
            weight_percent: 15.0,
            earned_percent: round1(shipped_earned),
            current: shipped_count,
            target: shipped_target,
            completed: shipped_count >= shipped_target,
            detail_text: format!("{} / {} 种（1.6 原版出货图鉴）", shipped_count, shipped_target),
        },
        PerfectionCategory {
            id: "obelisks".into(),
            title: "农场方尖碑".into(),
            weight_percent: 4.0,
            earned_percent: round1(obelisk_earned),
            current: obelisk_count,
            target: 4,
            completed: obelisk_count >= 4,
            detail_text: format!("{} / 4 座（每座占 1%）", obelisk_count),
        },
        PerfectionCategory {
            id: "gold_clock".into(),
            title: "黄金时钟".into(),
            weight_percent: 10.0,
            earned_percent: round1(clock_earned),
            current: if has_gold_clock { 1 } else { 0 },
            target: 1,
            completed: has_gold_clock,
            detail_text: if has_gold_clock {
                "已建造（价值 10,000,000g）".into()
            } else {
                "尚未建造（法师塔购买）".into()
            },
        },
        PerfectionCategory {
            id: "monster_slayer".into(),
            title: "怪物杀手英雄".into(),
            weight_percent: 10.0,
            earned_percent: round1(monster_earned),
            current: monster_done_count,
            target: monster_goals.len() as u32,
            completed: monster_all_done,
            detail_text: format!(
                "{} / {} 项达标（需全部完成才计分）",
                monster_done_count,
                monster_goals.len()
            ),
        },
        PerfectionCategory {
            id: "friends".into(),
            title: "与所有村民成为好朋友".into(),
            weight_percent: 11.0,
            earned_percent: round1(friends_earned),
            current: maxed_friends_count,
            target: total_friends_count,
            completed: maxed_friends_count >= total_friends_count,
            detail_text: format!("{} / {} 位满心", maxed_friends_count, total_friends_count),
        },
        PerfectionCategory {
            id: "farmer_level".into(),
            title: "农夫技能等级".into(),
            weight_percent: 5.0,
            earned_percent: round1(level_earned),
            current: farmer_level,
            target: 25,
            completed: farmer_level >= 25,
            detail_text: format!("{} / 25 级（5 项技能总和 ÷ 2）", farmer_level),
        },
        PerfectionCategory {
            id: "stardrops".into(),
            title: "找到所有星之果实".into(),
            weight_percent: 10.0,
            earned_percent: round1(stardrop_earned),
            current: stardrop_count,
            target: STARDROPS.len() as u32,
            completed: stardrop_all_done,
            detail_text: format!("{} / 7 颗（需找齐才计分）", stardrop_count),
        },
        PerfectionCategory {
            id: "cooking".into(),
            title: "烹制全部食谱".into(),
            weight_percent: 10.0,
            earned_percent: round1(cooking_earned),
            current: cooked_count,
            target: cooked_target,
            completed: cooked_count >= cooked_target,
            detail_text: format!("{} / {} 道菜肴", cooked_count, cooked_target),
        },
        PerfectionCategory {
            id: "crafting".into(),
            title: "制作全部配方".into(),
            weight_percent: 10.0,
            earned_percent: round1(crafting_earned),
            current: crafted_count,
            target: crafted_target,
            completed: crafted_count >= crafted_target,
            detail_text: format!("{} / {} 种道具（单人不含结婚戒指）", crafted_count, crafted_target),
        },
        PerfectionCategory {
            id: "fish".into(),
            title: "钓齐每一种鱼".into(),
            weight_percent: 10.0,
            earned_percent: round1(fish_earned),
            current: fish_count,
            target: fish_target,
            completed: fish_count >= fish_target,
            detail_text: format!("{} / {} 种（含 1.6 虾虎鱼与果冻）", fish_count, fish_target),
        },
        PerfectionCategory {
            id: "walnuts".into(),
            title: "金色核桃".into(),
            weight_percent: 5.0,
            earned_percent: round1(walnuts_earned),
            current: walnuts_count,
            target: walnuts_target,
            completed: walnuts_count >= walnuts_target,
            detail_text: format!("{} / {} 颗（姜岛探索收集）", walnuts_count, walnuts_target),
        },
    ];

    SavePerfectionReport {
        total_percent: round1(total_percent),
        raw_percent: round1(raw_percent),
        farm_perfect,
        perfection_waivers,
        total_money_earned,
        days_played,
        categories,
        obelisks,
        stardrops,
        monster_goals,
        skills,
        mastery_count,
        unmaxed_friends,
        maxed_friends_count,
        total_friends_count,
    }
}

fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

fn strip_object_qualifier(key: &str) -> &str {
    key.strip_prefix("(O)").unwrap_or(key).trim()
}

fn extract_xml_block<'a>(xml: &'a str, tag: &str) -> Option<&'a str> {
    let open = format!("<{}>", tag);
    let close = format!("</{}>", tag);
    let start = xml.find(&open)? + open.len();
    let rest = &xml[start..];
    let end = rest.find(&close)?;
    Some(&rest[..end])
}

fn extract_tag_text(xml: &str, tag: &str) -> Option<String> {
    let open = format!("<{}>", tag);
    let close = format!("</{}>", tag);
    let start = xml.find(&open)? + open.len();
    let rest = &xml[start..];
    let end = rest.find(&close)?;
    let val = rest[..end].trim();
    if val.is_empty() || val.contains('<') {
        None
    } else {
        Some(val.to_string())
    }
}

fn extract_u32_tag(xml: &str, tag: &str) -> u32 {
    extract_tag_text(xml, tag)
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(0)
}

fn extract_all_tag_texts(xml: &str, tag: &str) -> Vec<String> {
    let open = format!("<{}>", tag);
    let close = format!("</{}>", tag);
    let mut results = Vec::new();
    let mut cursor = xml;
    while let Some(pos) = cursor.find(&open) {
        let rest = &cursor[pos + open.len()..];
        let Some(end) = rest.find(&close) else {
            break;
        };
        let val = rest[..end].trim();
        if !val.is_empty() && !val.contains('<') {
            results.push(val.to_string());
        }
        cursor = &rest[end + close.len()..];
    }
    results
}

fn extract_string_i32_map(xml: &str, block_tag: &str) -> HashMap<String, i32> {
    let mut map = HashMap::new();
    let Some(block) = extract_xml_block(xml, block_tag) else {
        return map;
    };
    let mut cursor = block;
    while let Some(pos) = cursor.find("<item>") {
        let rest = &cursor[pos + "<item>".len()..];
        let Some(end) = rest.find("</item>") else {
            break;
        };
        let item = &rest[..end];
        if let (Some(k), Some(v_str)) = (
            extract_tag_text(item, "string"),
            extract_tag_text(item, "int"),
        ) {
            if let Ok(v) = v_str.parse::<i32>() {
                map.insert(k, v);
            }
        }
        cursor = &rest[end + "</item>".len()..];
    }
    map
}

fn extract_string_u32_map(xml: &str, block_tag: &str) -> HashMap<String, u32> {
    let mut map = HashMap::new();
    let Some(block) = extract_xml_block(xml, block_tag) else {
        return map;
    };
    let mut cursor = block;
    while let Some(pos) = cursor.find("<item>") {
        let rest = &cursor[pos + "<item>".len()..];
        let Some(end) = rest.find("</item>") else {
            break;
        };
        let item = &rest[..end];
        if let (Some(k), Some(v_str)) = (
            extract_tag_text(item, "string"),
            extract_tag_text(item, "unsignedInt").or_else(|| extract_tag_text(item, "int")),
        ) {
            if let Ok(v) = v_str.parse::<u32>() {
                map.insert(k, v);
            }
        }
        cursor = &rest[end + "</item>".len()..];
    }
    map
}

fn extract_fish_caught_keys(player_xml: &str) -> HashSet<String> {
    let mut set = HashSet::new();
    let Some(block) = extract_xml_block(player_xml, "fishCaught") else {
        return set;
    };
    let mut cursor = block;
    while let Some(pos) = cursor.find("<item>") {
        let rest = &cursor[pos + "<item>".len()..];
        let Some(end) = rest.find("</item>") else {
            break;
        };
        let item = &rest[..end];
        if let Some(k) = extract_tag_text(item, "string") {
            // Confirm caught count (first <int> in ArrayOfInt) > 0 if present
            let count = extract_tag_text(item, "int")
                .and_then(|s| s.parse::<i32>().ok())
                .unwrap_or(1);
            if count > 0 {
                set.insert(strip_object_qualifier(&k).to_string());
            }
        }
        cursor = &rest[end + "</item>".len()..];
    }
    set
}

fn extract_friendship_points(player_xml: &str) -> HashMap<String, u32> {
    let mut map = HashMap::new();
    let Some(block) = extract_xml_block(player_xml, "friendshipData") else {
        return map;
    };
    let mut cursor = block;
    while let Some(pos) = cursor.find("<item>") {
        let rest = &cursor[pos + "<item>".len()..];
        let Some(end) = rest.find("</item>") else {
            break;
        };
        let item = &rest[..end];
        if let (Some(name), Some(pts)) = (
            extract_tag_text(item, "string"),
            extract_tag_text(item, "Points").and_then(|s| s.parse::<u32>().ok()),
        ) {
            map.insert(name, pts);
        }
        cursor = &rest[end + "</item>".len()..];
    }
    map
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_perfection_metrics_and_weights_sum_to_100() {
        let sample = r#"
        <SaveGame>
          <player>
            <totalMoneyEarned>15000000</totalMoneyEarned>
            <farmingLevel>10</farmingLevel>
            <fishingLevel>10</fishingLevel>
            <foragingLevel>10</foragingLevel>
            <miningLevel>10</miningLevel>
            <combatLevel>10</combatLevel>
            <basicShipped>
              <item><key><string>24</string></key><value><int>10</int></value></item>
              <item><key><string>Carrot</string></key><value><int>3</int></value></item>
            </basicShipped>
            <fishCaught>
              <item><key><string>(O)145</string></key><value><ArrayOfInt><int>4</int><int>20</int></ArrayOfInt></value></item>
              <item><key><string>(O)Goby</string></key><value><ArrayOfInt><int>1</int><int>10</int></ArrayOfInt></value></item>
            </fishCaught>
            <recipesCooked>
              <item><key><string>194</string></key><value><int>2</int></value></item>
            </recipesCooked>
            <craftingRecipes>
              <item><key><string>Chest</string></key><value><int>5</int></value></item>
              <item><key><string>Wedding Ring</string></key><value><int>1</int></value></item>
            </craftingRecipes>
            <friendshipData>
              <item><key><string>Abigail</string></key><value><Friendship><Points>2500</Points></Friendship></value></item>
              <item><key><string>Lewis</string></key><value><Friendship><Points>1500</Points></Friendship></value></item>
            </friendshipData>
            <mailReceived>
              <string>CF_Fair</string>
              <string>CF_Mines</string>
              <string>CF_Spouse</string>
              <string>CF_Sewer</string>
              <string>CF_Statue</string>
              <string>CF_Fish</string>
              <string>museumComplete</string>
            </mailReceived>
            <stats>
              <specificMonstersKilled>
                <item><key><string>Green Slime</string></key><value><int>1000</int></value></item>
              </specificMonstersKilled>
              <Values>
                <item><key><string>daysPlayed</string></key><value><unsignedInt>280</unsignedInt></value></item>
                <item><key><string>mastery_0</string></key><value><unsignedInt>1</unsignedInt></value></item>
              </Values>
            </stats>
          </player>
          <goldenWalnutsFound>130</goldenWalnutsFound>
          <perfectionWaivers>2</perfectionWaivers>
          <farmPerfect>false</farmPerfect>
          <buildings>
            <Building><buildingType>Earth Obelisk</buildingType></Building>
            <Building><buildingType>Gold Clock</buildingType></Building>
          </buildings>
        </SaveGame>
        "#;

        let rep = parse_perfection_xml(sample);
        let weight_sum: f64 = rep.categories.iter().map(|c| c.weight_percent).sum();
        assert!((weight_sum - 100.0).abs() < 0.001);
        assert_eq!(rep.days_played, 280);
        assert_eq!(rep.mastery_count, 1);
        assert_eq!(rep.perfection_waivers, 2);
        assert_eq!(rep.maxed_friends_count, 1);
        assert_eq!(rep.stardrops.iter().filter(|s| s.completed).count(), 7);
        assert_eq!(rep.obelisks.iter().filter(|o| o.completed).count(), 1);
        assert!(rep.categories.iter().find(|c| c.id == "gold_clock").unwrap().completed);
        // Wedding Ring must be excluded from single-player crafting count
        assert_eq!(rep.categories.iter().find(|c| c.id == "crafting").unwrap().current, 1);
        assert_eq!(rep.categories.iter().find(|c| c.id == "fish").unwrap().current, 2);
        assert_eq!(rep.categories.iter().find(|c| c.id == "walnuts").unwrap().current, 130);
    }
}

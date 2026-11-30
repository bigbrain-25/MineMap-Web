-- MineMap-Web 範本種子資料：芬蘭與冰島極光跨年 18 天行程 (2026-12-24 ~ 2027-01-10)
-- 套用方式：npx wrangler d1 execute minemap-db --remote --file=migrations/0002_seed_finland_iceland.sql

INSERT OR REPLACE INTO trips (id, title, destination, country_flag, start_date, end_date, notes, theme_color)
VALUES (
  'template-finland-iceland-18d',
  '芬蘭與冰島極光跨年 18 天',
  '芬蘭（羅瓦涅米・赫爾辛基）＆ 冰島環南岸',
  '❄️',
  '2026-12-24',
  '2027-01-10',
  '第一階段：芬蘭極圈聖誕與首都巡禮（Day 1–5）；第二階段：冰島極致自駕・藍湖・跨年煙花・冰川探險（Day 6–16）；第三階段：返回香港（Day 17–18）。',
  '#A8D3E6'
);

-- 預訂憑證 (Bookings)
INSERT OR REPLACE INTO bookings (id, trip_id, category, title, reference_code, booking_time, location, notes) VALUES
('tpl-bk-ay100', 'template-finland-iceland-18d', 'flight', '芬蘭航空 AY100 (HKG → HEL)', 'AY100', '2026-12-24 21:45', '香港國際機場 T1 → 赫爾辛基萬塔機場', '長途夜航，於萬呎高空迎接聖誕夜。當晚機上過夜。'),
('tpl-bk-ay541', 'template-finland-iceland-18d', 'flight', '芬蘭航空 AY541 (HEL → RVN)', 'AY541', '2026-12-25 07:10', '赫爾辛基萬塔機場 → 羅瓦涅米機場', '05:45 抵達赫爾辛基轉機，07:10–08:40 直飛羅瓦涅米。'),
('tpl-bk-vr', 'template-finland-iceland-18d', 'ticket', 'VR 極地夜行臥舖列車', 'VR-SANTA-EXP', '2026-12-25 21:00', '羅瓦涅米車站 → 赫爾辛基中央車站', '經典雙層極地臥舖列車，21:00 啟程，翌日 09:15 抵達赫爾辛基。'),
('tpl-bk-hel-airbnb', 'template-finland-iceland-18d', 'hotel', '赫爾辛基市區 Airbnb', 'HEL-AIRBNB', '2026-12-26 15:00', 'Helsinki City Center', '入住 3 晚（12/26–12/29）。'),
('tpl-bk-ay993', 'template-finland-iceland-18d', 'flight', '芬蘭航空 AY993 (HEL → KEF)', 'AY993', '2026-12-29 15:20', '赫爾辛基萬塔機場 → 凱夫拉維克機場', '15:20 起飛，17:15 抵達冰島凱夫拉維克機場。'),
('tpl-bk-4wd', 'template-finland-iceland-18d', 'car', '冰島 4WD 四驅休旅車租車', 'KEF-4WD-SUV', '2026-12-29 18:00', '凱夫拉維克 (KEF) 機場', '含雪地駕駛保險手續，1/9 08:00 於 KEF 機場還車。'),
('tpl-bk-rek-airbnb', 'template-finland-iceland-18d', 'hotel', '雷克雅維克 Airbnb', 'REK-AIRBNB', '2026-12-29 19:30', 'Reykjavík', '兩段住宿：12/29–1/1（3 晚）及 1/6–1/9（3 晚）。'),
('tpl-bk-bluelagoon', 'template-finland-iceland-18d', 'ticket', '藍湖地熱溫泉 (Blue Lagoon)', 'BLUELAGOON-NYE', '2026-12-31 14:00', 'Blue Lagoon, Grindavík', '跨年日下午浸泡乳藍色礦物溫泉水與體驗天然矽泥面膜。'),
('tpl-bk-vik', 'template-finland-iceland-18d', 'hotel', '維克公寓 (Vík Apartments)', 'VIK-APTS', '2027-01-01 17:00', 'Vík í Mýrdal', '入住日期：1/1（1 晚）與 1/4（1 晚）。'),
('tpl-bk-fosshotel', 'template-finland-iceland-18d', 'hotel', '冰川瀉湖福斯酒店 (Fosshótel Glacier Lagoon)', 'FOSS-GLACIER', '2027-01-02 17:00', 'Hnappavellir, Öræfi', '座落冰川腳下的設計酒店（1/2–1/4 連住 2 晚），有無光害露台可等極光。'),
('tpl-bk-icecave', 'template-finland-iceland-18d', 'ticket', '瓦特納冰川純天然藍冰洞探險團', 'VATNA-ICECAVE', '2027-01-03 09:30', 'Vatnajökull / Jökulsárlón', '專業嚮導帶領深入水晶藍色冰川洞穴。'),
('tpl-bk-katla', 'template-finland-iceland-18d', 'ticket', '卡特拉黑冰洞超級吉普探險團', 'KATLA-JEEP', '2027-01-05 10:00', 'Vík í Mýrdal', '10:00 於維克出發，行程約 3 小時。'),
('tpl-bk-hvolsvollur', 'template-finland-iceland-18d', 'hotel', 'Hvolsvöllur 鄉村風景木屋 Airbnb', 'HVOL-CABIN', '2027-01-05 16:00', 'Hvolsvöllur', '遠離光害的鄉村木屋，適合夜間等待極光。'),
('tpl-bk-snowmobile', 'template-finland-iceland-18d', 'ticket', '埃亞菲亞德拉冰蓋雪地摩托車團', 'BRU-SNOWMOBILE', '2027-01-06 10:00', 'Brú Base Camp', '10:00 抵達營地換裝，冰蓋奔馳約 3 小時。'),
('tpl-bk-ay992', 'template-finland-iceland-18d', 'flight', '芬蘭航空 AY992 (KEF → HEL)', 'AY992', '2027-01-09 10:00', '凱夫拉維克機場 → 赫爾辛基萬塔機場', '10:00 起飛，15:25 抵達赫爾辛基（約 9.5 小時轉機）。'),
('tpl-bk-ay099', 'template-finland-iceland-18d', 'flight', '芬蘭航空 AY099 (HEL → HKG)', 'AY099', '2027-01-10 00:50', '赫爾辛基萬塔機場 → 香港國際機場 T1', '00:50 起飛，19:05 降落香港國際機場 T1。');

-- 每日行程時間軸 (Day 1 – Day 18)
INSERT OR REPLACE INTO itinerary_items (id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id) VALUES
('tpl-d1-1', 'template-finland-iceland-18d', 1, '19:00', '香港國際機場 T1 辦理登機（AY100 21:45 起飛）', 'flight', '傍晚前往機場辦理手續，展開長途夜航，於萬呎高空迎接聖誕夜。住宿：機上過夜。', 22.308, 113.9185, 'tpl-bk-ay100'),
('tpl-d2-1', 'template-finland-iceland-18d', 2, '05:45', '赫爾辛基萬塔機場轉機 → AY541 飛往羅瓦涅米', 'flight', '05:45 抵達赫爾辛基轉機，搭乘 AY541（07:10–08:40）直飛羅瓦涅米。', 60.3172, 24.9633, 'tpl-bk-ay541'),
('tpl-d2-2', 'template-finland-iceland-18d', 2, '10:00', '聖誕老人村・跨越北極圈線 & 馴鹿雪橇', 'bus', '跨越北極圈緯度標誌線（66°33′07″ N）、與聖誕老人合影、寄送北極專屬雙郵戳明信片、體驗雪地馴鹿雪橇。', 66.5436, 25.8472, NULL),
('tpl-d2-3', 'template-finland-iceland-18d', 2, '21:00', '羅瓦涅米車站搭乘 VR 極地夜行臥舖列車', 'train', '傍晚於羅瓦涅米市區享用北歐風味晚餐後登車。住宿：VR 極地夜行臥舖列車。', 66.4979, 25.7061, 'tpl-bk-vr'),
('tpl-d3-1', 'template-finland-iceland-18d', 3, '09:15', '抵達赫爾辛基中央車站 & Airbnb 放行李', 'train', '09:15 臥舖列車抵達市區，辦理 Airbnb 入住與行李卸放。住宿：赫爾辛基 Airbnb。', 60.1719, 24.9414, 'tpl-bk-hel-airbnb'),
('tpl-d3-2', 'template-finland-iceland-18d', 3, '11:30', 'Oodi 頌歌中央圖書館', 'walk', '參訪北歐木質建築地標圖書館。', 60.1738, 24.938, NULL),
('tpl-d3-3', 'template-finland-iceland-18d', 3, '14:30', 'Amos Rex 美術館 & 獨立咖啡館', 'walk', '漫步美術館周邊廣場與地下展館，鑽入獨立咖啡館享受午後悠閒。', 60.1707, 24.9365, NULL),
('tpl-d4-1', 'template-finland-iceland-18d', 4, '09:30', '參議院廣場 & 赫爾辛基大教堂（白教堂）', 'walk', '欣賞新古典主義純白大教堂。', 60.1704, 24.9522, NULL),
('tpl-d4-2', 'template-finland-iceland-18d', 4, '11:00', '烏斯佩斯基大教堂（紅教堂）& 老農貿市場', 'walk', '參觀紅教堂後前往 Old Market Hall 品嚐招牌熱三文魚濃湯。', 60.1684, 24.9599, NULL),
('tpl-d4-3', 'template-finland-iceland-18d', 4, '14:30', '岩石教堂（Temppeliaukion Church）', 'train', '搭路面電車（Tram）探訪開鑿於巨石之中的教堂。住宿：赫爾辛基 Airbnb。', 60.173, 24.9252, NULL),
('tpl-d5-1', 'template-finland-iceland-18d', 5, '10:00', '芬蘭城堡（Suomenlinna）海上要塞', 'ferry', '搭乘市區觀光渡輪前往世界文化遺產群島，漫步防禦工事。', 60.1454, 24.9881, NULL),
('tpl-d5-2', 'template-finland-iceland-18d', 5, '17:30', '芬蘭正統煙燻桑拿（Smoke Sauna）', 'bus', '感受地道冰火交織的放鬆文化。住宿：赫爾辛基 Airbnb。', 60.1502, 24.9301, NULL),
('tpl-d6-1', 'template-finland-iceland-18d', 6, '15:20', 'AY993 赫爾辛基飛往雷克雅維克 & 4WD 取車', 'flight', '17:15 抵達凱夫拉維克（KEF）機場，18:00 辦理 4WD 取車與雪地駕駛保險手續。', 63.985, -22.6056, 'tpl-bk-4wd'),
('tpl-d6-2', 'template-finland-iceland-18d', 6, '19:30', '雷克雅維克市區入住 & Bónus 小豬超市採購', 'car', '辦理入住並進行自駕食材與必備物資大採購。住宿：雷克雅維克 Airbnb。', 64.1466, -21.9426, 'tpl-bk-rek-airbnb'),
('tpl-d7-1', 'template-finland-iceland-18d', 7, '09:30', '辛格維利爾國家公園（Þingvellir）', 'car', '歐美兩大陸板塊大裂縫與古代議會遺址。', 64.2559, -21.1304, NULL),
('tpl-d7-2', 'template-finland-iceland-18d', 7, '12:30', '蓋錫爾間歇泉（Geysir / Strokkur）', 'car', '每隔數分鐘噴發數十米高的沸騰泉柱。', 64.3104, -20.3024, NULL),
('tpl-d7-3', 'template-finland-iceland-18d', 7, '14:30', '黃金瀑布（Gullfoss）', 'car', '雙層階梯式磅礡急流與壯麗冰雪水霧。住宿：雷克雅維克 Airbnb。', 64.3271, -20.1199, NULL),
('tpl-d8-1', 'template-finland-iceland-18d', 8, '14:00', '藍湖地熱溫泉（Blue Lagoon）', 'car', '浸泡乳藍色礦物溫泉水並體驗天然矽泥面膜。', 63.8804, -22.4495, 'tpl-bk-bluelagoon'),
('tpl-d8-2', 'template-finland-iceland-18d', 8, '22:30', '雷克雅維克大教堂前跨年煙花狂歡', 'walk', '午夜於街頭與大教堂前欣賞震撼的全民煙花跨年狂歡。住宿：雷克雅維克 Airbnb。', 64.1417, -21.9266, NULL),
('tpl-d9-1', 'template-finland-iceland-18d', 9, '10:30', '塞里雅蘭瀑布（Seljalandsfoss）& 秘密瀑布（Gljufrabui）', 'car', '沿 1 號公路南行，穿行隱密峽谷尋訪秘密瀑布。', 63.6156, -19.9886, NULL),
('tpl-d9-2', 'template-finland-iceland-18d', 9, '13:00', '斯科加瀑布（Skógafoss）', 'car', '氣勢磅礴的彩虹瀑布。', 63.5321, -19.5114, NULL),
('tpl-d9-3', 'template-finland-iceland-18d', 9, '15:30', '迪霍拉里（Dyrhólaey）海蝕拱門 & 入住維克公寓', 'car', '登上懸崖俯瞰巨大海蝕拱門，傍晚入住維克公寓（Vík Apartments）。', 63.402, -19.1279, 'tpl-bk-vik'),
('tpl-d10-1', 'template-finland-iceland-18d', 10, '09:30', '雷尼斯黑沙灘（Reynisfjara）玄武岩石柱', 'car', '觀賞宏偉的風琴玄武岩石柱壁與壯麗海浪（留意瘋狗浪）。', 63.4048, -19.045, NULL),
('tpl-d10-2', 'template-finland-iceland-18d', 10, '16:30', '穿越熔岩苔原 → 入住冰川瀉湖福斯酒店', 'car', '驅車挺進東南部冰川區，入住 Fosshótel Glacier Lagoon。', 63.9242, -16.5782, 'tpl-bk-fosshotel'),
('tpl-d11-1', 'template-finland-iceland-18d', 11, '09:30', '瓦特納冰川純天然藍冰洞探險團', 'car', '參加專業嚮導團，深入晶瑩剔透的水晶藍色冰川洞穴。', 64.0784, -16.9752, 'tpl-bk-icecave'),
('tpl-d11-2', 'template-finland-iceland-18d', 11, '13:30', '傑古沙龍冰河湖（Jökulsárlón）& 鑽石黑沙灘', 'car', '近距離欣賞湛藍浮冰與擱淺在黑沙上的冰塊光芒，夜間回酒店無光害露台等極光。', 64.0484, -16.1795, NULL),
('tpl-d12-1', 'template-finland-iceland-18d', 12, '10:30', '西角山（Vestrahorn / 蝙蝠山）黑沙灘倒影', 'car', '遠眺奇山倒影並拍下鏡面風景。', 64.2535, -14.9901, NULL),
('tpl-d12-2', 'template-finland-iceland-18d', 12, '12:30', '赫本小鎮（Höfn）現烤海螯蝦大餐 → 折返維克', 'car', '品嚐龍蝦大餐後沿 1 號公路西行折返，晚間入住維克公寓（Vík Apartments）。', 64.2539, -15.2082, 'tpl-bk-vik'),
('tpl-d13-1', 'template-finland-iceland-18d', 13, '10:00', '卡特拉黑冰洞超級吉普探險團（約 3 小時）', 'car', '搭乘改裝超級吉普探索火山灰與千年冰川交織的魔幻紋理。', 63.4186, -19.006, 'tpl-bk-katla'),
('tpl-d13-2', 'template-finland-iceland-18d', 13, '16:00', 'Hvolsvöllur 鄉村風景木屋等待極光', 'car', '入住遠離光害的 Hvolsvöllur Airbnb 木屋。', 63.7533, -20.2233, 'tpl-bk-hvolsvollur'),
('tpl-d14-1', 'template-finland-iceland-18d', 14, '10:00', 'Brú Base Camp 埃亞菲亞德拉冰蓋雪地摩托車團', 'car', '換裝騎乘雪地摩托車奔馳雪原頂峰（約 3 小時），午後沿 1 號公路返回雷克雅維克。', 63.6197, -19.6345, 'tpl-bk-snowmobile'),
('tpl-d14-2', 'template-finland-iceland-18d', 14, '16:30', '重返雷克雅維克 Airbnb', 'car', '返回首都辦理入住並休整。', 64.1466, -21.9426, 'tpl-bk-rek-airbnb'),
('tpl-d15-1', 'template-finland-iceland-18d', 15, '09:30', '選項 A：斯奈山半島（草帽山 Kirkjufell & 黑教堂）', 'car', '深度自駕斯奈山半島一日遊（或改選選項 B：Sky Lagoon）。', 64.9417, -23.3069, NULL),
('tpl-d15-2', 'template-finland-iceland-18d', 15, '16:00', '選項 B：Sky Lagoon 懸崖無邊際地熱溫泉', 'car', '體驗七步水療 SPA 舒壓。住宿：雷克雅維克 Airbnb。', 64.1112, -21.9333, NULL),
('tpl-d16-1', 'template-finland-iceland-18d', 16, '10:30', '雷克雅維克彩虹街 & 哈爾格林姆大教堂', 'walk', '登頂俯瞰彩色鐵皮屋頂全景，採買火山鹽、羊毛織品、甘草糖、魚子醬伴手禮並打包行李。住宿：雷克雅維克 Airbnb。', 64.142, -21.9266, NULL),
('tpl-d17-1', 'template-finland-iceland-18d', 17, '08:00', 'KEF 機場還車 & 搭乘 AY992（10:00–15:25）飛赫爾辛基', 'flight', '08:00 歸還 4WD 車輛並辦理航空托運。', 63.985, -22.6056, 'tpl-bk-ay992'),
('tpl-d17-2', 'template-finland-iceland-18d', 17, '16:30', '赫爾辛基 9.5 小時轉機快閃市區 / 貴賓室休憩', 'train', '搭乘直達火車快閃市區採買或於機場貴賓室淋浴休憩，午夜準備登機。住宿：機上過夜。', 60.1719, 24.9414, NULL),
('tpl-d18-1', 'template-finland-iceland-18d', 18, '00:50', 'AY099 返港航班（19:05 降落香港國際機場 T1）', 'flight', '長途航線平安返抵香港，圓滿結束 18 天北歐極光跨年之旅！', 22.308, 113.9185, 'tpl-bk-ay099');

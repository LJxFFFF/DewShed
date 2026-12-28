use std::fs;
use std::path::Path;

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use lzxd::{Lzxd, WindowSize};

use crate::models::FarmerAvatar;

/// Decoded RGBA8888 image extracted from an XNA/MonoGame `.xnb` Texture2D file.
#[derive(Debug, Clone)]
pub struct RgbaImage {
    pub width: u32,
    pub height: u32,
    pub data: Vec<u8>,
}

impl RgbaImage {
    pub fn new_transparent(width: u32, height: u32) -> Self {
        Self {
            width,
            height,
            data: vec![0u8; (width * height * 4) as usize],
        }
    }

    #[inline]
    pub fn get_pixel(&self, x: u32, y: u32) -> [u8; 4] {
        if x >= self.width || y >= self.height {
            return [0, 0, 0, 0];
        }
        let idx = ((y * self.width + x) * 4) as usize;
        [
            self.data[idx],
            self.data[idx + 1],
            self.data[idx + 2],
            self.data[idx + 3],
        ]
    }

    #[inline]
    pub fn blend_pixel(&mut self, x: i32, y: i32, src: [u8; 4]) {
        if x < 0 || y < 0 || x >= self.width as i32 || y >= self.height as i32 || src[3] == 0 {
            return;
        }
        let idx = ((y as u32 * self.width + x as u32) * 4) as usize;
        if src[3] == 255 || self.data[idx + 3] == 0 {
            self.data[idx] = src[0];
            self.data[idx + 1] = src[1];
            self.data[idx + 2] = src[2];
            self.data[idx + 3] = src[3];
            return;
        }
        let sa = src[3] as u32;
        let inv = 255 - sa;
        self.data[idx] = ((src[0] as u32 * sa + self.data[idx] as u32 * inv) / 255) as u8;
        self.data[idx + 1] = ((src[1] as u32 * sa + self.data[idx + 1] as u32 * inv) / 255) as u8;
        self.data[idx + 2] = ((src[2] as u32 * sa + self.data[idx + 2] as u32 * inv) / 255) as u8;
        self.data[idx + 3] = (sa + (self.data[idx + 3] as u32 * inv) / 255).min(255) as u8;
    }

    /// Draws a sub-rectangle from `src` onto `self` at `(dst_x, dst_y)` with optional RGB tint.
    pub fn blit(
        &mut self,
        src: &RgbaImage,
        src_x: u32,
        src_y: u32,
        w: u32,
        h: u32,
        dst_x: i32,
        dst_y: i32,
        tint: Option<[u8; 3]>,
    ) {
        for dy in 0..h {
            for dx in 0..w {
                let mut px = src.get_pixel(src_x + dx, src_y + dy);
                if px[3] == 0 {
                    continue;
                }
                if let Some([tr, tg, tb]) = tint {
                    px[0] = ((px[0] as u32 * tr as u32) / 255) as u8;
                    px[1] = ((px[1] as u32 * tg as u32) / 255) as u8;
                    px[2] = ((px[2] as u32 * tb as u32) / 255) as u8;
                }
                self.blend_pixel(dst_x + dx as i32, dst_y + dy as i32, px);
            }
        }
    }

    pub fn encode_png(&self) -> Result<Vec<u8>, String> {
        let mut out = Vec::new();
        {
            let mut encoder = png::Encoder::new(&mut out, self.width, self.height);
            encoder.set_color(png::ColorType::Rgba);
            encoder.set_depth(png::BitDepth::Eight);
            let mut writer = encoder
                .write_header()
                .map_err(|e| format!("PNG header error: {}", e))?;
            writer
                .write_image_data(&self.data)
                .map_err(|e| format!("PNG data error: {}", e))?;
        }
        Ok(out)
    }
}

/// Decodes a standard Stardew Valley `.xnb` Texture2D file (uncompressed, LZX, or LZ4).
pub fn decode_xnb_texture(path: &Path) -> Result<RgbaImage, String> {
    let raw = fs::read(path).map_err(|e| format!("无法读取 XNB {}: {}", path.display(), e))?;
    decode_xnb_texture_bytes(&raw)
}

pub fn decode_xnb_texture_bytes(raw: &[u8]) -> Result<RgbaImage, String> {
    if raw.len() < 14 || &raw[0..3] != b"XNB" {
        return Err("不是有效的 XNB 文件".to_string());
    }
    let version = raw[4];
    if version != 5 {
        return Err(format!("不支持的 XNB 版本: {}", version));
    }
    let flags = raw[5];
    let is_lzx = (flags & 0x80) != 0;
    let is_lz4 = (flags & 0x40) != 0;

    let payload: Vec<u8> = if is_lzx {
        let decompressed_size =
            u32::from_le_bytes([raw[10], raw[11], raw[12], raw[13]]) as usize;
        decompress_xnb_lzx(&raw[14..], decompressed_size)?
    } else if is_lz4 {
        let decompressed_size =
            u32::from_le_bytes([raw[10], raw[11], raw[12], raw[13]]) as usize;
        decompress_lz4_block(&raw[14..], decompressed_size)?
    } else {
        raw[10..].to_vec()
    };

    parse_texture2d_payload(&payload)
}

fn decompress_xnb_lzx(src: &[u8], expected_size: usize) -> Result<Vec<u8>, String> {
    let mut lzxd = Lzxd::new(WindowSize::KB64);
    let mut out = Vec::with_capacity(expected_size);
    let mut pos = 0usize;

    while pos + 2 <= src.len() && out.len() < expected_size {
        let hi = src[pos];
        let lo = src[pos + 1];
        let (frame_size, block_size, hdr_len) = if hi == 0xFF {
            if pos + 5 > src.len() {
                break;
            }
            let f = ((lo as usize) << 8) | (src[pos + 2] as usize);
            let b = ((src[pos + 3] as usize) << 8) | (src[pos + 4] as usize);
            (f, b, 5usize)
        } else {
            let b = ((hi as usize) << 8) | (lo as usize);
            (0x8000usize, b, 2usize)
        };

        pos += hdr_len;
        if block_size == 0 || frame_size == 0 || pos + block_size > src.len() {
            break;
        }
        let chunk = &src[pos..pos + block_size];
        pos += block_size;

        let decoded = lzxd
            .decompress_next(chunk, frame_size)
            .map_err(|e| format!("XNB LZX 解压失败: {:?}", e))?;
        out.extend_from_slice(decoded);
    }

    if out.len() > expected_size {
        out.truncate(expected_size);
    }
    Ok(out)
}

fn decompress_lz4_block(src: &[u8], expected_size: usize) -> Result<Vec<u8>, String> {
    let mut out = Vec::with_capacity(expected_size);
    let mut pos = 0usize;
    while pos < src.len() {
        let token = src[pos] as usize;
        pos += 1;

        let mut lit_len = token >> 4;
        if lit_len == 15 {
            while pos < src.len() {
                let b = src[pos] as usize;
                pos += 1;
                lit_len += b;
                if b != 255 {
                    break;
                }
            }
        }
        if pos + lit_len > src.len() {
            return Err("LZ4 literal 越界".to_string());
        }
        out.extend_from_slice(&src[pos..pos + lit_len]);
        pos += lit_len;
        if pos >= src.len() {
            break;
        }

        if pos + 2 > src.len() {
            return Err("LZ4 offset 越界".to_string());
        }
        let offset = u16::from_le_bytes([src[pos], src[pos + 1]]) as usize;
        pos += 2;
        if offset == 0 || offset > out.len() {
            return Err("LZ4 无效回溯偏移".to_string());
        }

        let mut match_len = (token & 0x0F) + 4;
        if (token & 0x0F) == 15 {
            while pos < src.len() {
                let b = src[pos] as usize;
                pos += 1;
                match_len += b;
                if b != 255 {
                    break;
                }
            }
        }
        for _ in 0..match_len {
            let b = out[out.len() - offset];
            out.push(b);
        }
    }
    Ok(out)
}

struct Cursor<'a> {
    buf: &'a [u8],
    pos: usize,
}

impl<'a> Cursor<'a> {
    fn new(buf: &'a [u8]) -> Self {
        Self { buf, pos: 0 }
    }

    fn read_u8(&mut self) -> Result<u8, String> {
        if self.pos >= self.buf.len() {
            return Err("XNB 数据提前结束".to_string());
        }
        let b = self.buf[self.pos];
        self.pos += 1;
        Ok(b)
    }

    fn read_u32(&mut self) -> Result<u32, String> {
        if self.pos + 4 > self.buf.len() {
            return Err("XNB u32 越界".to_string());
        }
        let v = u32::from_le_bytes([
            self.buf[self.pos],
            self.buf[self.pos + 1],
            self.buf[self.pos + 2],
            self.buf[self.pos + 3],
        ]);
        self.pos += 4;
        Ok(v)
    }

    fn read_i32(&mut self) -> Result<i32, String> {
        Ok(self.read_u32()? as i32)
    }

    fn read_7bit_int(&mut self) -> Result<usize, String> {
        let mut result = 0usize;
        let mut shift = 0u32;
        loop {
            let b = self.read_u8()?;
            result |= ((b & 0x7F) as usize) << shift;
            if (b & 0x80) == 0 {
                break;
            }
            shift += 7;
            if shift > 28 {
                return Err("无效的 7-bit 整数".to_string());
            }
        }
        Ok(result)
    }

    fn read_string(&mut self) -> Result<String, String> {
        let len = self.read_7bit_int()?;
        if self.pos + len > self.buf.len() {
            return Err("XNB 字符串越界".to_string());
        }
        let s = String::from_utf8_lossy(&self.buf[self.pos..self.pos + len]).to_string();
        self.pos += len;
        Ok(s)
    }

    fn read_bytes(&mut self, len: usize) -> Result<&'a [u8], String> {
        if self.pos + len > self.buf.len() {
            return Err("XNB 字节块越界".to_string());
        }
        let slice = &self.buf[self.pos..self.pos + len];
        self.pos += len;
        Ok(slice)
    }
}

fn parse_texture2d_payload(payload: &[u8]) -> Result<RgbaImage, String> {
    let mut cur = Cursor::new(payload);
    let reader_count = cur.read_7bit_int()?;
    let mut readers = Vec::with_capacity(reader_count);
    for _ in 0..reader_count {
        let name = cur.read_string()?;
        let _ver = cur.read_i32()?;
        readers.push(name);
    }
    let _shared_resources = cur.read_7bit_int()?;
    let type_id = cur.read_7bit_int()?;
    if type_id == 0 || type_id > readers.len() {
        return Err("无效的 XNB 资源类型索引".to_string());
    }
    if !readers[type_id - 1].contains("Texture2DReader") {
        return Err(format!("不是 Texture2D 资源: {}", readers[type_id - 1]));
    }

    let surface_format = cur.read_i32()?;
    if surface_format != 0 {
        return Err(format!("暂不支持非 RGBA8888 格式: {}", surface_format));
    }
    let width = cur.read_u32()?;
    let height = cur.read_u32()?;
    let mip_count = cur.read_u32()?;
    if mip_count == 0 || width == 0 || height == 0 {
        return Err("空的 Texture2D 贴图".to_string());
    }
    let data_size = cur.read_u32()? as usize;
    let bytes = cur.read_bytes(data_size)?;
    let expected = (width as usize) * (height as usize) * 4;
    if bytes.len() < expected {
        return Err("贴图像素字节数不足".to_string());
    }

    Ok(RgbaImage {
        width,
        height,
        data: bytes[..expected].to_vec(),
    })
}

/// Cached Stardew Valley Farmer sprite sheets decoded at runtime from the user's own
/// local Stardew Valley installation (`<game_dir>/Content/Characters/Farmer/*.xnb`).
pub struct FarmerSpriteAssets {
    pub male_base: RgbaImage,
    pub female_base: RgbaImage,
    pub skin_colors: Option<RgbaImage>,
    pub hairstyles: Option<RgbaImage>,
    pub hairstyles2: Option<RgbaImage>,
    pub shirts: Option<RgbaImage>,
    pub hats: Option<RgbaImage>,
    pub accessories: Option<RgbaImage>,
}

impl FarmerSpriteAssets {
    pub fn load_from_game_dir(game_dir: &Path) -> Option<Self> {
        let farmer_dir = find_farmer_content_dir(game_dir)?;
        let male_base = decode_xnb_texture(&farmer_dir.join("farmer_base.xnb")).ok()?;
        let female_base = decode_xnb_texture(&farmer_dir.join("farmer_girl_base.xnb"))
            .unwrap_or_else(|_| male_base.clone());

        Some(Self {
            male_base,
            female_base,
            skin_colors: decode_xnb_texture(&farmer_dir.join("skinColors.xnb")).ok(),
            hairstyles: decode_xnb_texture(&farmer_dir.join("hairstyles.xnb")).ok(),
            hairstyles2: decode_xnb_texture(&farmer_dir.join("hairstyles2.xnb")).ok(),
            shirts: decode_xnb_texture(&farmer_dir.join("shirts.xnb")).ok(),
            hats: decode_xnb_texture(&farmer_dir.join("hats.xnb")).ok(),
            accessories: decode_xnb_texture(&farmer_dir.join("accessories.xnb")).ok(),
        })
    }

    /// Composites a 24x24 pixel-perfect Stardew Valley Farmer portrait (head + torso + arms +
    /// remapped skin & eyes + exact hairstyle tinted by hairColor + shirt + accessory + hat)
    /// and returns a `data:image/png;base64,...` URI.
    pub fn render_portrait_data_url(&self, avatar: &FarmerAvatar) -> Option<String> {
        let base_sheet = if avatar.is_male {
            &self.male_base
        } else {
            &self.female_base
        };

        // 24x24 canvas gives comfortable top/side headroom for tall hats (e.g. Emily's Magic Hat / Top Hat)
        // Frame 0 (facing forward idle) is at (0, 0, 16, 32) on farmer_base.xnb;
        // we draw the upper 21px (head + torso + arms) centered horizontally at x=4, y=3.
        let mut canvas = RgbaImage::new_transparent(24, 24);
        let dst_x: i32 = 4;
        let dst_y: i32 = 4;
        let visible_h: u32 = 20;

        // Extract exact skin tone palette from skinColors.xnb (3x24)
        let skin_remap = self.skin_colors.as_ref().map(|sc| {
            let row = (avatar.skin % sc.height.max(1)).min(sc.height.saturating_sub(1));
            (
                [sc.get_pixel(0, 0), sc.get_pixel(1, 0), sc.get_pixel(2, 0)],
                [sc.get_pixel(0, row), sc.get_pixel(1, row), sc.get_pixel(2, row)],
            )
        });

        let eye_rgb = parse_hex_rgb(&avatar.eye_color).unwrap_or([122, 68, 52]);
        let eye_dark = [
            ((eye_rgb[0] as u32 * 68) / 100) as u8,
            ((eye_rgb[1] as u32 * 68) / 100) as u8,
            ((eye_rgb[2] as u32 * 68) / 100) as u8,
        ];

        // 1. Draw Farmer Body Frame 0 (0, 0, 16, 20) with exact Stardew skin & eye color replacement
        for dy in 0..visible_h {
            for dx in 0..16u32 {
                let mut px = base_sheet.get_pixel(dx, dy);
                if px[3] == 0 {
                    continue;
                }
                px = remap_farmer_pixel(px, &skin_remap, eye_rgb, eye_dark);
                canvas.blend_pixel(dst_x + dx as i32, dst_y + dy as i32, px);
            }
        }

        // 2. Draw Shirt from shirts.xnb & compute matching sleeve shades for arms
        let mut sleeve_remap: Option<[[u8; 3]; 3]> = None;
        if let (Some(shirts), Some(shirt_idx)) = (&self.shirts, avatar.shirt_index) {
            if shirt_idx >= 0 {
                let idx = shirt_idx as u32;
                let cols = 16u32; // 128px / 8px
                let sx = (idx % cols) * 8;
                let sy = (idx / cols) * 32; // each shirt has 4 directions vertically (8x32), front is y+0
                let shirt_y = dst_y + if avatar.is_male { 15 } else { 16 };
                if sx + 8 <= shirts.width && sy + 8 <= shirts.height {
                    let dye_rgb = if avatar.shirt_dyeable {
                        Some(parse_hex_rgb(&avatar.shirt_color).unwrap_or([255, 255, 255]))
                    } else {
                        None
                    };
                    canvas.blit(shirts, sx, sy, 8, 8, dst_x + 4, shirt_y, None);
                    if let Some(dye) = dye_rgb {
                        if sx + 128 + 8 <= shirts.width {
                            canvas.blit(shirts, sx + 128, sy, 8, 8, dst_x + 4, shirt_y, Some(dye));
                        }
                    }

                    // Sample main sleeve tone from shirt tile edge so arm sleeves match the shirt
                    if let Some(base_sleeve) = sample_shirt_sleeve_color(shirts, sx, sy, dye_rgb) {
                        sleeve_remap = Some([
                            scale_rgb(base_sleeve, 52),
                            scale_rgb(base_sleeve, 78),
                            base_sleeve,
                        ]);
                    }
                }
            }
        }

        // 3. Draw Arms Frame 0 (in farmer_base.xnb, idle arms live at x = 96, y = 0, 16x32)
        if base_sheet.width >= 112 {
            for dy in 0..visible_h {
                for dx in 0..16u32 {
                    let mut px = base_sheet.get_pixel(96 + dx, dy);
                    if px[3] == 0 {
                        continue;
                    }
                    px = remap_arm_sleeve_pixel(px, &sleeve_remap);
                    px = remap_farmer_pixel(px, &skin_remap, eye_rgb, eye_dark);
                    canvas.blend_pixel(dst_x + dx as i32, dst_y + dy as i32, px);
                }
            }
        }

        let hair_rgb = parse_hex_rgb(&avatar.hair_color).unwrap_or([193, 90, 50]);

        // 4. Draw Accessory (glasses, beards, earrings) from accessories.xnb (16x16 front tile, 8 cols, 32px vertical per item)
        if let Some(acc_sheet) = &self.accessories {
            if avatar.accessory >= 0 {
                let idx = avatar.accessory as u32;
                let ax = (idx % 8) * 16;
                let ay = (idx / 8) * 32;
                if ax + 16 <= acc_sheet.width && ay + 16 <= acc_sheet.height {
                    // Beards (indices 0..=5) are tinted with hair color; glasses/earrings are untinted
                    let tint = if avatar.accessory <= 5 {
                        Some(hair_rgb)
                    } else {
                        None
                    };
                    let acc_y = dst_y + if avatar.is_male { 2 } else { 3 };
                    canvas.blit(acc_sheet, ax, ay, 16, 16, dst_x, acc_y, tint);
                }
            }
        }

        // 5. Draw Hairstyle from hairstyles.xnb (index < 100) or hairstyles2.xnb (index >= 100)
        // Each hairstyle is 16x32 front facing (arranged 8 columns wide, vertical stride 96px on hairstyles.xnb, 128px on hairstyles2.xnb)
        if !avatar.hat_hides_hair {
            let (hair_sheet_opt, local_idx, row_stride) = if avatar.hair >= 100 {
                (self.hairstyles2.as_ref(), avatar.hair - 100, 128u32)
            } else {
                (self.hairstyles.as_ref(), avatar.hair, 96u32)
            };

            if let Some(hair_sheet) = hair_sheet_opt {
                let cols = (hair_sheet.width / 16).max(1);
                let hx = (local_idx % cols) * 16;
                let hy = (local_idx / cols) * row_stride;
                let hair_y = dst_y + if avatar.is_male { 2 } else { 3 };
                if hx + 16 <= hair_sheet.width && hy + 20 <= hair_sheet.height {
                    canvas.blit(hair_sheet, hx, hy, 16, 20, dst_x, hair_y, Some(hair_rgb));
                }
            }
        }

        // 6. Draw Hat from hats.xnb (20x20 front facing, 12 columns wide, 80px vertical stride per hat)
        if let (Some(hats), Some(hat_idx)) = (&self.hats, avatar.hat_index) {
            if hat_idx >= 0 {
                let idx = hat_idx as u32;
                let cols = (hats.width / 20).max(1);
                let hx = (idx % cols) * 20;
                let hy = (idx / cols) * 80;
                if hx + 20 <= hats.width && hy + 20 <= hats.height {
                    let hat_y = dst_y - 3 + if avatar.is_male { 0 } else { 1 };
                    canvas.blit(hats, hx, hy, 20, 20, dst_x - 2, hat_y, None);
                }
            }
        }

        let png_bytes = canvas.encode_png().ok()?;
        Some(format!(
            "data:image/png;base64,{}",
            BASE64_STANDARD.encode(png_bytes)
        ))
    }
}

fn find_farmer_content_dir(game_dir: &Path) -> Option<std::path::PathBuf> {
    let direct = game_dir.join("Content").join("Characters").join("Farmer");
    if direct.is_dir() {
        return Some(direct);
    }
    // macOS .app bundle layout: Contents/MacOS -> Contents/Resources/Content/Characters/Farmer
    if let Some(parent) = game_dir.parent() {
        let mac_res = parent
            .join("Resources")
            .join("Content")
            .join("Characters")
            .join("Farmer");
        if mac_res.is_dir() {
            return Some(mac_res);
        }
    }
    None
}

fn remap_farmer_pixel(
    px: [u8; 4],
    skin_remap: &Option<([[u8; 4]; 3], [[u8; 4]; 3])>,
    eye_rgb: [u8; 3],
    eye_dark: [u8; 3],
) -> [u8; 4] {
    // Skin palette remap (exact RGB match against row 0 of skinColors.xnb)
    if let Some((src_pal, dst_pal)) = skin_remap {
        for i in 0..3 {
            if px[0] == src_pal[i][0] && px[1] == src_pal[i][1] && px[2] == src_pal[i][2] {
                return [dst_pal[i][0], dst_pal[i][1], dst_pal[i][2], px[3]];
            }
        }
    }

    // Standard Stardew Valley farmer iris marker RGB in farmer_base.xnb / farmer_girl_base.xnb:
    // primary iris pixel is (104, 43, 15); also handle legacy variants
    if px[0] == 104 && px[1] == 43 && px[2] == 15 {
        return [eye_rgb[0], eye_rgb[1], eye_rgb[2], px[3]];
    }
    if (px[0] == 113 && px[1] == 66 && px[2] == 20)
        || (px[0] == 113 && px[1] == 65 && px[2] == 20)
        || (px[0] == 130 && px[1] == 56 && px[2] == 36)
    {
        return [eye_dark[0], eye_dark[1], eye_dark[2], px[3]];
    }
    if (px[0] == 179 && px[1] == 102 && px[2] == 51)
        || (px[0] == 179 && px[1] == 102 && px[2] == 52)
        || (px[0] == 198 && px[1] == 120 && px[2] == 74)
    {
        return [eye_rgb[0], eye_rgb[1], eye_rgb[2], px[3]];
    }

    px
}

fn remap_arm_sleeve_pixel(px: [u8; 4], sleeve_remap: &Option<[[u8; 3]; 3]>) -> [u8; 4] {
    let Some(pal) = sleeve_remap else {
        return px;
    };
    // Exact arm sleeve template RGBs in farmer_base.xnb:
    // darkest [74, 12, 6], mid [112, 23, 24], light [142, 31, 12]
    if px[0] == 74 && px[1] == 12 && px[2] == 6 {
        return [pal[0][0], pal[0][1], pal[0][2], px[3]];
    }
    if px[0] == 112 && px[1] == 23 && px[2] == 24 {
        return [pal[1][0], pal[1][1], pal[1][2], px[3]];
    }
    if px[0] == 142 && px[1] == 31 && px[2] == 12 {
        return [pal[2][0], pal[2][1], pal[2][2], px[3]];
    }
    px
}

fn sample_shirt_sleeve_color(
    shirts: &RgbaImage,
    sx: u32,
    sy: u32,
    dye: Option<[u8; 3]>,
) -> Option<[u8; 3]> {
    // Prefer upper-left shoulder pixels of the shirt tile (overlay first if dyeable)
    let coords = [(0, 2), (0, 3), (1, 2), (1, 1), (2, 2)];
    if let Some([dr, dg, db]) = dye {
        if sx + 128 + 8 <= shirts.width {
            for (dx, dy) in coords {
                let p = shirts.get_pixel(sx + 128 + dx, sy + dy);
                if p[3] > 200 {
                    return Some([
                        ((p[0] as u32 * dr as u32) / 255) as u8,
                        ((p[1] as u32 * dg as u32) / 255) as u8,
                        ((p[2] as u32 * db as u32) / 255) as u8,
                    ]);
                }
            }
        }
    }
    for (dx, dy) in coords {
        let p = shirts.get_pixel(sx + dx, sy + dy);
        if p[3] > 200 {
            return Some([p[0], p[1], p[2]]);
        }
    }
    None
}

fn scale_rgb(rgb: [u8; 3], pct: u32) -> [u8; 3] {
    [
        ((rgb[0] as u32 * pct) / 100).min(255) as u8,
        ((rgb[1] as u32 * pct) / 100).min(255) as u8,
        ((rgb[2] as u32 * pct) / 100).min(255) as u8,
    ]
}

fn parse_hex_rgb(hex: &str) -> Option<[u8; 3]> {
    let h = hex.trim().trim_start_matches('#');
    if h.len() != 6 {
        return None;
    }
    let r = u8::from_str_radix(&h[0..2], 16).ok()?;
    let g = u8::from_str_radix(&h[2..4], 16).ok()?;
    let b = u8::from_str_radix(&h[4..6], 16).ok()?;
    Some([r, g, b])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_valid_png_data() {
        let mut img = RgbaImage::new_transparent(4, 4);
        img.blend_pixel(1, 1, [255, 100, 50, 255]);
        let bytes = img.encode_png().unwrap();
        assert_eq!(&bytes[0..8], b"\x89PNG\r\n\x1a\n");
    }
}

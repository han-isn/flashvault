use std::fs;
use std::io::{Cursor, Read};
use std::path::Path;

use flate2::read::ZlibDecoder;
use image::{ImageFormat, RgbaImage};
use swf::{decompress_swf, parse_swf, BitmapFormat, DefineBitsLossless, Tag};

use crate::storage::{path_to_string, VaultPaths};

const MIN_COVER_AREA: u64 = 48 * 48;

#[derive(Clone)]
enum CoverImage {
    Jpeg(Vec<u8>),
    Png(Vec<u8>),
}

pub fn extract_cover_from_swf(
    swf_path: &Path,
    game_id: &str,
    paths: &VaultPaths,
) -> Option<String> {
    let bytes = fs::read(swf_path).ok()?;
    let swf_buf = decompress_swf(&mut Cursor::new(bytes)).ok()?;
    let swf_file = parse_swf(&swf_buf).ok()?;

    let mut jpeg_tables: Option<&[u8]> = None;
    let mut best: Option<(u64, CoverImage)> = None;

    for tag in swf_file.tags {
        match tag {
            Tag::JpegTables(tables) => jpeg_tables = Some(tables),
            Tag::DefineBits { jpeg_data, .. } => {
                consider_jpeg(jpeg_tables, jpeg_data, &mut best);
            }
            Tag::DefineBitsJpeg2 { jpeg_data, .. } => {
                consider_jpeg(None, jpeg_data, &mut best);
            }
            Tag::DefineBitsJpeg3(jpeg) => {
                consider_jpeg(None, jpeg.data, &mut best);
            }
            Tag::DefineBitsLossless(lossless) => {
                consider_lossless(&lossless, &mut best);
            }
            _ => {}
        }
    }

    let (_, image) = best?;
    save_cover(game_id, paths, image)
}

fn consider_jpeg(tables: Option<&[u8]>, data: &[u8], best: &mut Option<(u64, CoverImage)>) {
    let jpeg = build_jpeg(tables, data);
    let Ok(decoded) = image::load_from_memory(&jpeg) else {
        return;
    };
    let area = decoded.width() as u64 * decoded.height() as u64;
    if area < MIN_COVER_AREA {
        return;
    }
    if best.as_ref().is_none_or(|(best_area, _)| area > *best_area) {
        *best = Some((area, CoverImage::Jpeg(jpeg)));
    }
}

fn consider_lossless(lossless: &DefineBitsLossless<'_>, best: &mut Option<(u64, CoverImage)>) {
    let Some((width, height, rgba)) = decode_lossless(lossless) else {
        return;
    };
    let area = width as u64 * height as u64;
    if area < MIN_COVER_AREA {
        return;
    }
    if best.as_ref().is_none_or(|(best_area, _)| area > *best_area) {
        let mut png = Vec::new();
        if rgba
            .write_to(&mut Cursor::new(&mut png), ImageFormat::Png)
            .is_err()
        {
            return;
        }
        *best = Some((area, CoverImage::Png(png)));
    }
}

fn build_jpeg(tables: Option<&[u8]>, data: &[u8]) -> Vec<u8> {
    if data.starts_with(&[0xFF, 0xD8]) {
        let mut out = Vec::with_capacity(data.len() + tables.map(|t| t.len()).unwrap_or(0));
        out.extend_from_slice(&data[..2]);
        if let Some(tables) = tables {
            out.extend_from_slice(tables);
        }
        out.extend_from_slice(&data[2..]);
        return out;
    }

    let mut out = Vec::with_capacity(2 + tables.map(|t| t.len()).unwrap_or(0) + data.len());
    out.extend_from_slice(&[0xFF, 0xD8]);
    if let Some(tables) = tables {
        out.extend_from_slice(tables);
    }
    out.extend_from_slice(data);
    out
}

fn decode_lossless(lossless: &DefineBitsLossless<'_>) -> Option<(u32, u32, RgbaImage)> {
    let width = lossless.width as u32 + 1;
    let height = lossless.height as u32 + 1;
    let pixel_count = (width as usize).checked_mul(height as usize)?;

    match lossless.format {
        BitmapFormat::ColorMap8 { num_colors } => {
            let mut data = lossless.data.as_ref();
            let mut palette = Vec::with_capacity(num_colors as usize);
            for _ in 0..num_colors {
                let mut rgb = [0u8; 3];
                data.read_exact(&mut rgb).ok()?;
                palette.push(rgb);
            }

            let mut decoder = ZlibDecoder::new(data);
            let mut indices = vec![0u8; pixel_count];
            decoder.read_exact(&mut indices).ok()?;

            let mut image = RgbaImage::new(width, height);
            for (index, &color_index) in indices.iter().enumerate() {
                let color = palette.get(color_index as usize)?;
                let x = index as u32 % width;
                let y = index as u32 / width;
                image.put_pixel(x, y, image::Rgba([color[0], color[1], color[2], 255]));
            }
            Some((width, height, image))
        }
        BitmapFormat::Rgb15 => {
            let mut decoder = ZlibDecoder::new(lossless.data.as_ref());
            let mut packed = vec![0u8; pixel_count * 2];
            decoder.read_exact(&mut packed).ok()?;

            let mut image = RgbaImage::new(width, height);
            for (index, chunk) in packed.chunks_exact(2).enumerate() {
                let word = u16::from_le_bytes([chunk[0], chunk[1]]);
                let r5 = ((word >> 10) & 0x1F) as u8;
                let g5 = ((word >> 5) & 0x1F) as u8;
                let b5 = (word & 0x1F) as u8;
                let r = (r5 << 3) | (r5 >> 2);
                let g = (g5 << 3) | (g5 >> 2);
                let b = (b5 << 3) | (b5 >> 2);
                let x = index as u32 % width;
                let y = index as u32 / width;
                image.put_pixel(x, y, image::Rgba([r, g, b, 255]));
            }
            Some((width, height, image))
        }
        BitmapFormat::Rgb32 => {
            let mut decoder = ZlibDecoder::new(lossless.data.as_ref());
            let mut packed = vec![0u8; pixel_count * 4];
            decoder.read_exact(&mut packed).ok()?;

            let mut image = RgbaImage::new(width, height);
            for (index, chunk) in packed.chunks_exact(4).enumerate() {
                let x = index as u32 % width;
                let y = index as u32 / width;
                image.put_pixel(
                    x,
                    y,
                    image::Rgba([chunk[1], chunk[2], chunk[3], chunk[0]]),
                );
            }
            Some((width, height, image))
        }
    }
}

fn save_cover(game_id: &str, paths: &VaultPaths, image: CoverImage) -> Option<String> {
    paths.ensure_game_dir(game_id).ok()?;

    let (file_name, bytes) = match image {
        CoverImage::Jpeg(bytes) => ("cover.jpg", bytes),
        CoverImage::Png(bytes) => ("cover.png", bytes),
    };

    let dest = paths.safe_game_dir(game_id).ok()?.join(file_name);
    fs::write(&dest, bytes).ok()?;
    Some(path_to_string(&dest))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn build_jpeg_prepends_tables_after_soi() {
        let tables = [0xFF, 0xDB, 0x00, 0x02];
        let data = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10];
        let out = build_jpeg(Some(&tables), &data);
        assert_eq!(&out[..2], &[0xFF, 0xD8]);
        assert_eq!(&out[2..6], &tables);
        assert_eq!(&out[6..], &data[2..]);
    }
}

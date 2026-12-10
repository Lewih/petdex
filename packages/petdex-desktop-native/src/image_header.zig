//! Pixel dimensions straight from an encoded image's header (PNG and WebP,
//! the two formats pet sheets ship as), so the decode buffer can be sized
//! to the sheet instead of to the largest sheet we accept. No decoding.

const std = @import("std");

pub const Size = struct { width: usize, height: usize };

pub fn size(bytes: []const u8) ?Size {
    return pngSize(bytes) orelse webpSize(bytes);
}

/// Decode-buffer size for an encoded image: exactly width x height x 4 when
/// the header is readable, `cap` when it is not, and null when the header
/// promises more than `cap`.
pub fn pixelBytes(encoded: []const u8, cap: usize) ?usize {
    const dims = size(encoded) orelse return cap;
    const px = std.math.mul(usize, dims.width, dims.height) catch return null;
    const bytes = std.math.mul(usize, px, 4) catch return null;
    if (bytes > cap) return null;
    return bytes;
}

fn pngSize(b: []const u8) ?Size {
    const sig = "\x89PNG\r\n\x1a\n";
    if (b.len < 24 or !std.mem.eql(u8, b[0..8], sig)) return null;
    if (!std.mem.eql(u8, b[12..16], "IHDR")) return null;
    return nonZero(std.mem.readInt(u32, b[16..20], .big), std.mem.readInt(u32, b[20..24], .big));
}

fn webpSize(b: []const u8) ?Size {
    if (b.len < 30 or !std.mem.eql(u8, b[0..4], "RIFF") or !std.mem.eql(u8, b[8..12], "WEBP")) return null;
    const kind = b[12..16];
    if (std.mem.eql(u8, kind, "VP8 ")) {
        // Lossy: 3-byte frame tag, start code 9d 01 2a, then 14-bit w/h.
        if (!std.mem.eql(u8, b[23..26], "\x9d\x01\x2a")) return null;
        return nonZero(std.mem.readInt(u16, b[26..28], .little) & 0x3fff, std.mem.readInt(u16, b[28..30], .little) & 0x3fff);
    }
    if (std.mem.eql(u8, kind, "VP8L")) {
        // Lossless: signature 0x2f, then (w-1) and (h-1) in 14 bits each.
        if (b[20] != 0x2f) return null;
        const bits = std.mem.readInt(u32, b[21..25], .little);
        return nonZero((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1);
    }
    if (std.mem.eql(u8, kind, "VP8X")) {
        // Extended: canvas (w-1) and (h-1) as 24-bit little endian.
        // Widen before the +1: a 0xFFFFFF field would overflow u24.
        const w = @as(usize, std.mem.readInt(u24, b[24..27], .little)) + 1;
        const h = @as(usize, std.mem.readInt(u24, b[27..30], .little)) + 1;
        return nonZero(w, h);
    }
    return null;
}

fn nonZero(w: usize, h: usize) ?Size {
    if (w == 0 or h == 0) return null;
    return .{ .width = w, .height = h };
}

test "png header" {
    var b = std.mem.zeroes([33]u8);
    @memcpy(b[0..8], "\x89PNG\r\n\x1a\n");
    @memcpy(b[12..16], "IHDR");
    std.mem.writeInt(u32, b[16..20], 1536, .big);
    std.mem.writeInt(u32, b[20..24], 7072, .big);
    try std.testing.expectEqual(Size{ .width = 1536, .height = 7072 }, size(&b).?);
}

test "webp lossy, lossless and extended headers" {
    var b = std.mem.zeroes([32]u8);
    @memcpy(b[0..4], "RIFF");
    @memcpy(b[8..12], "WEBP");

    @memcpy(b[12..16], "VP8 ");
    @memcpy(b[23..26], "\x9d\x01\x2a");
    std.mem.writeInt(u16, b[26..28], 1536, .little);
    std.mem.writeInt(u16, b[28..30], 2288, .little);
    try std.testing.expectEqual(Size{ .width = 1536, .height = 2288 }, size(&b).?);

    @memcpy(b[12..16], "VP8L");
    b[20] = 0x2f;
    std.mem.writeInt(u32, b[21..25], (1536 - 1) | ((7072 - 1) << 14), .little);
    try std.testing.expectEqual(Size{ .width = 1536, .height = 7072 }, size(&b).?);

    @memcpy(b[12..16], "VP8X");
    std.mem.writeInt(u24, b[24..27], 1536 - 1, .little);
    std.mem.writeInt(u24, b[27..30], 7072 - 1, .little);
    try std.testing.expectEqual(Size{ .width = 1536, .height = 7072 }, size(&b).?);
}

test "pixelBytes sizes to the header, falls back and refuses over the cap" {
    var b = std.mem.zeroes([33]u8);
    @memcpy(b[0..8], "\x89PNG\r\n\x1a\n");
    @memcpy(b[12..16], "IHDR");
    std.mem.writeInt(u32, b[16..20], 1536, .big);
    std.mem.writeInt(u32, b[20..24], 2288, .big);
    try std.testing.expectEqual(@as(?usize, 1536 * 2288 * 4), pixelBytes(&b, 64 * 1024 * 1024));
    try std.testing.expectEqual(@as(?usize, null), pixelBytes(&b, 1024));
    try std.testing.expectEqual(@as(?usize, 1024), pixelBytes("not an image", 1024));
    std.mem.writeInt(u32, b[16..20], 0xffffffff, .big);
    std.mem.writeInt(u32, b[20..24], 0xffffffff, .big);
    try std.testing.expectEqual(@as(?usize, null), pixelBytes(&b, std.math.maxInt(usize)));
}

test "VP8X at the 24-bit limit does not overflow, a truncated one is null" {
    var b = std.mem.zeroes([30]u8);
    @memcpy(b[0..4], "RIFF");
    @memcpy(b[8..12], "WEBP");
    @memcpy(b[12..16], "VP8X");
    @memset(b[24..30], 0xff);
    try std.testing.expectEqual(Size{ .width = 1 << 24, .height = 1 << 24 }, size(&b).?);
    try std.testing.expect(size(b[0..20]) == null);
}

test "unknown or short input is null" {
    try std.testing.expect(size("") == null);
    try std.testing.expect(size("GIF89a not an image at all, but long enough") == null);
    try std.testing.expect(size("RIFF\x00\x00\x00\x00WEBPVP8Z 123456789012345678") == null);
}

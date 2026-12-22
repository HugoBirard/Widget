# Fast Multi-Step Bicubic + Edge-Preserving Unsharp HD Sticker Upscaler
# Smoothly reconstructs anti-aliased anime/cartoon/street-art stickers up to ~1024px HD with zero stair-stepping!
param(
  [Parameter(Mandatory = $true)][string]$InputPath,
  [Parameter(Mandatory = $true)][string]$OutputPath,
  [int]$TargetMin = 960
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$code = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class StickerHdUpscaler {
    static Bitmap BicubicScale(Bitmap src, int nw, int nh) {
        var dst = new Bitmap(nw, nh, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(dst)) {
            g.CompositingMode = CompositingMode.SourceCopy;
            g.CompositingQuality = CompositingQuality.HighQuality;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            using (var ia = new ImageAttributes()) {
                ia.SetWrapMode(WrapMode.TileFlipXY);
                g.DrawImage(src, new Rectangle(0, 0, nw, nh), 0, 0, src.Width, src.Height, GraphicsUnit.Pixel, ia);
            }
        }
        return dst;
    }

    // Separable Gaussian blur + Unsharp Mask with threshold (sharpens real outlines cleanly without noise or jaggies)
    static void UnsharpMask(Bitmap bmp, int radius, float amount, int threshold) {
        int w = bmp.Width, h = bmp.Height;
        int len = w * h;
        int[] src = new int[len];
        var bd = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        Marshal.Copy(bd.Scan0, src, 0, len);

        float[] tmpA = new float[len], tmpR = new float[len], tmpG = new float[len], tmpB = new float[len];
        float[] blrA = new float[len], blrR = new float[len], blrG = new float[len], blrB = new float[len];
        int win = radius * 2 + 1;
        float inv = 1f / win;

        // Horizontal box pass
        for (int y = 0; y < h; y++) {
            int row = y * w;
            float sa = 0, sr = 0, sg = 0, sb = 0;
            for (int k = -radius; k <= radius; k++) {
                int cx = Math.Max(0, Math.Min(w - 1, k));
                int c = src[row + cx];
                sa += (c >> 24) & 255; sr += (c >> 16) & 255; sg += (c >> 8) & 255; sb += c & 255;
            }
            for (int x = 0; x < w; x++) {
                int idx = row + x;
                tmpA[idx] = sa * inv; tmpR[idx] = sr * inv; tmpG[idx] = sg * inv; tmpB[idx] = sb * inv;
                int addX = Math.Min(w - 1, x + radius + 1);
                int subX = Math.Max(0, x - radius);
                int ca = src[row + addX], cs = src[row + subX];
                sa += ((ca >> 24) & 255) - ((cs >> 24) & 255);
                sr += ((ca >> 16) & 255) - ((cs >> 16) & 255);
                sg += ((ca >> 8)  & 255) - ((cs >> 8)  & 255);
                sb += (ca & 255)         - (cs & 255);
            }
        }

        // Vertical box pass
        for (int x = 0; x < w; x++) {
            float sa = 0, sr = 0, sg = 0, sb = 0;
            for (int k = -radius; k <= radius; k++) {
                int cy = Math.Max(0, Math.Min(h - 1, k));
                int idx = cy * w + x;
                sa += tmpA[idx]; sr += tmpR[idx]; sg += tmpG[idx]; sb += tmpB[idx];
            }
            for (int y = 0; y < h; y++) {
                int idx = y * w + x;
                blrA[idx] = sa * inv; blrR[idx] = sr * inv; blrG[idx] = sg * inv; blrB[idx] = sb * inv;
                int addY = Math.Min(h - 1, y + radius + 1);
                int subY = Math.Max(0, y - radius);
                int ia = addY * w + x, isub = subY * w + x;
                sa += tmpA[ia] - tmpA[isub];
                sr += tmpR[ia] - tmpR[isub];
                sg += tmpG[ia] - tmpG[isub];
                sb += tmpB[ia] - tmpB[isub];
            }
        }

        for (int i = 0; i < len; i++) {
            int c = src[i];
            int a = (c >> 24) & 255;
            if (a < 2) continue;
            int r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;

            float dr = r - blrR[i], dg = g - blrG[i], db = b - blrB[i], da = a - blrA[i];
            int nr = Math.Abs(dr) >= threshold ? Math.Max(0, Math.Min(255, (int)(r + dr * amount + 0.5f))) : r;
            int ng = Math.Abs(dg) >= threshold ? Math.Max(0, Math.Min(255, (int)(g + dg * amount + 0.5f))) : g;
            int nb = Math.Abs(db) >= threshold ? Math.Max(0, Math.Min(255, (int)(b + db * amount + 0.5f))) : b;
            // Crisp anti-aliased alpha edge refinement
            int na = Math.Max(0, Math.Min(255, (int)(a + da * (amount * 0.55f) + 0.5f)));
            src[i] = (na << 24) | (nr << 16) | (ng << 8) | nb;
        }

        Marshal.Copy(src, 0, bd.Scan0, len);
        bmp.UnlockBits(bd);
    }

    public static string Upscale(string inPath, string outPath, int targetMin) {
        Bitmap cur = null;
        try {
            using (var orig = new Bitmap(inPath)) {
                int maxDim = Math.Max(orig.Width, orig.Height);
                if (maxDim >= targetMin || maxDim < 16) {
                    return orig.Width + "x" + orig.Height + ":skipped";
                }
                cur = new Bitmap(orig.Width, orig.Height, PixelFormat.Format32bppArgb);
                using (var g = Graphics.FromImage(cur)) g.DrawImage(orig, 0, 0, orig.Width, orig.Height);
            }

            // Progressive 1.6x-2x steps with subtle sharpening per step -> silky smooth curves & crisp outlines!
            int steps = 0;
            while (Math.Max(cur.Width, cur.Height) < targetMin && steps < 3) {
                float factor = Math.Min(2.0f, (float)targetMin / Math.Max(cur.Width, cur.Height));
                if (factor < 1.15f) break;
                int nw = Math.Min(1400, Math.Max(cur.Width + 1, (int)Math.Round(cur.Width * factor)));
                int nh = Math.Min(1400, Math.Max(cur.Height + 1, (int)Math.Round(cur.Height * factor)));
                var next = BicubicScale(cur, nw, nh);
                cur.Dispose();
                cur = next;
                UnsharpMask(cur, 2, 0.95f, 4);
                steps++;
            }

            string tmp = outPath + ".tmp.png";
            cur.Save(tmp, ImageFormat.Png);
            if (System.IO.File.Exists(outPath)) System.IO.File.Delete(outPath);
            System.IO.File.Move(tmp, outPath);
            return cur.Width + "x" + cur.Height + ":hd(" + steps + "steps)";
        } finally {
            if (cur != null) cur.Dispose();
        }
    }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
$res = [StickerHdUpscaler]::Upscale($InputPath, $OutputPath, $TargetMin)
Write-Output $res

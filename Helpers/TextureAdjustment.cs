using Unity.Burst;
using Unity.Collections;
using Unity.Jobs;
using Unity.Mathematics;
using UnityEngine;

namespace MapTextureReplacer.Helpers
{
    //values are stored in slider units, keys missing from older JSON keep these defaults
    public class TextureAdjustment
    {
        public float Brightness;
        public float Contrast;
        public float Saturation;
        public float TintStrength;
        public float TintR = 1f;
        public float TintG = 1f;
        public float TintB = 1f;
        public float Shine;
        public float NormalStrength = 100f;
        public float Rotation;

        public bool IsIdentity(bool normal) => normal
            ? Mathf.Approximately(NormalStrength, 100f) && Mathf.Approximately(Rotation, 0f)
            : Mathf.Approximately(Brightness, 0f) && Mathf.Approximately(Contrast, 0f) && Mathf.Approximately(Saturation, 0f) && Mathf.Approximately(TintStrength, 0f) && Mathf.Approximately(Shine, 0f);

        public TextureAdjustment Clone() => (TextureAdjustment)MemberwiseClone();

        //unclamped so typed values can go past the slider range like tiling, the job saturates the final pixel
        public bool TrySet(string field, float value)
        {
            if (float.IsNaN(value) || float.IsInfinity(value)) return false;
            switch (field)
            {
                case nameof(Brightness): Brightness = value; return true;
                case nameof(Contrast): Contrast = value; return true;
                case nameof(Saturation): Saturation = value; return true;
                case nameof(TintStrength): TintStrength = value; return true;
                case nameof(Shine): Shine = value; return true;
                case nameof(NormalStrength): NormalStrength = value; return true;
                case nameof(Rotation): Rotation = value; return true;
                default: return false;
            }
        }

        public void SetTint(float r, float g, float b)
        {
            TintR = Mathf.Clamp01(r);
            TintG = Mathf.Clamp01(g);
            TintB = Mathf.Clamp01(b);
        }
    }

    //diffuse pixels are the stored sRGB bytes so the adjustments behave like an image editor
    //diffuse alpha is linear smoothness, shine lerps it toward 1 so the variation is kept
    //normal pixels only touch RG (tangent XY), B and A are left as-is for both legacy and new packing
    [BurstCompile]
    public struct AdjustPixelsJob : IJobParallelFor
    {
        public NativeArray<Color32> Pixels;
        public bool Normal;
        public float Brightness;
        public float Contrast;
        public float Saturation;
        public float TintStrength;
        public float3 Tint;
        public float Shine;
        public float Strength;
        public float Cos;
        public float Sin;

        public static AdjustPixelsJob Create(NativeArray<Color32> pixels, TextureAdjustment adjustment, bool normal)
        {
            float radians = math.radians(adjustment.Rotation);
            return new AdjustPixelsJob
            {
                Pixels = pixels,
                Normal = normal,
                Brightness = 1f + adjustment.Brightness / 100f,
                Contrast = 1f + adjustment.Contrast / 100f,
                Saturation = 1f + adjustment.Saturation / 100f,
                TintStrength = adjustment.TintStrength / 100f,
                Tint = new float3(adjustment.TintR, adjustment.TintG, adjustment.TintB),
                Shine = math.saturate(adjustment.Shine / 100f),
                Strength = adjustment.NormalStrength / 100f,
                Cos = math.cos(radians),
                Sin = math.sin(radians),
            };
        }

        public void Execute(int index)
        {
            Color32 pixel = Pixels[index];
            if (Normal)
            {
                float2 xy = new float2(pixel.r, pixel.g) / 127.5f - 1f;
                xy = new float2(xy.x * Cos - xy.y * Sin, xy.x * Sin + xy.y * Cos) * Strength;
                float length = math.length(xy);
                if (length > 1f) xy /= length;
                pixel.r = ToByte(xy.x * 0.5f + 0.5f);
                pixel.g = ToByte(xy.y * 0.5f + 0.5f);
            }
            else
            {
                float3 color = new float3(pixel.r, pixel.g, pixel.b) / 255f * Brightness;
                color = (color - 0.5f) * Contrast + 0.5f;
                float luma = math.dot(color, new float3(0.2126f, 0.7152f, 0.0722f));
                color = math.lerp(new float3(luma), color, Saturation);
                color = math.lerp(color, color * Tint, TintStrength);
                pixel.r = ToByte(color.x);
                pixel.g = ToByte(color.y);
                pixel.b = ToByte(color.z);
                pixel.a = ToByte(math.lerp(pixel.a / 255f, 1f, Shine));
            }
            Pixels[index] = pixel;
        }

        private static byte ToByte(float value) => (byte)math.round(math.saturate(value) * 255f);
    }
}

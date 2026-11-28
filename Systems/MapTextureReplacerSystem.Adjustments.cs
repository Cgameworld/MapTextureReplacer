using Colossal.IO.AssetDatabase;
using MapTextureReplacer.Helpers;
using Newtonsoft.Json;
using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using Unity.Collections;
using Unity.Jobs;
using UnityEngine;
using UnityEngine.Experimental.Rendering;
using UnityEngine.Rendering;

namespace MapTextureReplacer.Systems
{
    //per-slot brightness/contrast/saturation/tint (diffuse) and strength/rotation (normal)
    //runtime shader-global overlay only: the adjusted copy replaces the slot's global, nothing serialized is touched
    public partial class MapTextureReplacerSystem
    {
        public string textureAdjustmentsJsonString = "[]";

        private Dictionary<string, TextureAdjustment> m_adjustments = new Dictionary<string, TextureAdjustment>();
        private readonly Dictionary<string, Texture> m_vanillaTextures = new Dictionary<string, Texture>();
        private readonly Dictionary<string, (RenderTexture tex, Texture source)> m_adjusted = new Dictionary<string, (RenderTexture, Texture)>();
        private readonly HashSet<string> m_adjustBusy = new HashSet<string>();
        private readonly HashSet<string> m_adjustDirty = new HashSet<string>();
        private bool m_adjustmentsEnabled;
        private bool m_adjustmentSaveScheduled;

        private void LoadAdjustments()
        {
            m_adjustments = new Dictionary<string, TextureAdjustment>();
            if (!string.IsNullOrEmpty(Mod.Options.TextureAdjustmentData))
            {
                try
                {
                    Dictionary<string, TextureAdjustment> saved = JsonConvert.DeserializeObject<Dictionary<string, TextureAdjustment>>(Mod.Options.TextureAdjustmentData);
                    foreach (KeyValuePair<string, TextureAdjustment> kv in saved ?? new Dictionary<string, TextureAdjustment>())
                    {
                        if (IndexOfSlot(kv.Key) >= 0 && kv.Value != null) m_adjustments[kv.Key] = kv.Value;
                    }
                }
                catch (Exception ex)
                {
                    Mod.errorLog.Error($"Malformed texture adjustment settings, adjustments were reset: {ex.Message}");
                }
            }
            SetAdjustmentsJson();
        }

        private void SetAdjustmentsJson() =>
            textureAdjustmentsJsonString = JsonConvert.SerializeObject(SlotOrder.Select(AdjustmentFor));

        private TextureAdjustment AdjustmentFor(string slot) =>
            m_adjustments.TryGetValue(slot, out TextureAdjustment adjustment) ? adjustment : new TextureAdjustment();

        private bool HasAdjustment(string slot) =>
            m_adjustments.TryGetValue(slot, out TextureAdjustment adjustment) && !adjustment.IsIdentity(IsNormalSlot(slot));

        public void SetTextureAdjustment(int index, string field, float value)
        {
            string slot = ShaderPropertyAt(index);
            if (slot != null)
            {
                TextureAdjustment adjustment = AdjustmentFor(slot).Clone();
                if (adjustment.TrySet(field, value))
                {
                    m_adjustments[slot] = adjustment;
                    OnAdjustmentChanged(slot);
                }
                else
                {
                    Mod.log.Info($"Ignoring adjustment {field} {value}");
                }
            }
        }

        public void SetTextureTint(int index, float r, float g, float b)
        {
            string slot = ShaderPropertyAt(index);
            if (slot != null)
            {
                TextureAdjustment adjustment = AdjustmentFor(slot).Clone();
                adjustment.SetTint(r, g, b);
                m_adjustments[slot] = adjustment;
                OnAdjustmentChanged(slot);
            }
        }

        public void ResetTextureAdjustment(int index)
        {
            string slot = ShaderPropertyAt(index);
            if (slot != null && m_adjustments.Remove(slot)) OnAdjustmentChanged(slot);
        }

        private void OnAdjustmentChanged(string slot)
        {
            SetAdjustmentsJson();
            ScheduleAdjustmentSave();
            RefreshAdjustedTexture(slot, true);
        }

        private void ScheduleAdjustmentSave()
        {
            if (!m_adjustmentSaveScheduled)
            {
                m_adjustmentSaveScheduled = true;
                StaticCoroutine.Start(SaveAdjustmentsAfterDelay());
            }
        }

        private IEnumerator SaveAdjustmentsAfterDelay()
        {
            yield return new WaitForSeconds(1.5f);
            PersistAdjustments();
            m_adjustmentSaveScheduled = false;
        }

        //identity entries are dropped so an untouched slot leaves nothing in the .coc
        private void PersistAdjustments()
        {
            Dictionary<string, TextureAdjustment> changed = m_adjustments
                .Where(kv => !kv.Value.IsIdentity(IsNormalSlot(kv.Key)))
                .ToDictionary(kv => kv.Key, kv => kv.Value);
            Mod.Options.TextureAdjustmentData = changed.Count > 0 ? JsonConvert.SerializeObject(changed) : "";
            AssetDatabase.global.SaveSettings();
        }

        //runs right after the game's ApplyRenderSettings, while every terrain global still holds the vanilla texture
        public void OnRenderSettingsApplied()
        {
            foreach (string slot in SlotOrder)
            {
                m_vanillaTextures[slot] = Shader.GetGlobalTexture(Shader.PropertyToID(slot));
            }
            ApplyAllOverrides();
            foreach (string slot in SlotOrder) RefreshAdjustedTexture(slot);
        }

        //called once the saved textures are reapplied after a load
        public void EnableAdjustments()
        {
            m_adjustmentsEnabled = true;
            foreach (string slot in SlotOrder) RefreshAdjustedTexture(slot);
        }

        private Texture BaseTexture(string slot)
        {
            if (m_overrides.TryGetValue(slot, out (Texture tex, bool legacy) entry)) return entry.tex;
            return m_vanillaTextures.TryGetValue(slot, out Texture vanilla) && vanilla != null ? vanilla : null;
        }

        //keeps the last adjusted copy on screen while a rebuild for a new source is running, avoids a flash of the raw texture
        //valuesChanged=false only rebuilds when the slot's source texture was swapped (pack change, vanilla reload)
        private void RefreshAdjustedTexture(string slot, bool valuesChanged = false)
        {
            if (!HasAdjustment(slot))
            {
                RemoveAdjustedTexture(slot);
            }
            else if (m_adjustmentsEnabled && HasActiveTerrain())
            {
                bool hasCurrent = m_adjusted.TryGetValue(slot, out (RenderTexture tex, Texture source) current);
                if (hasCurrent) Shader.SetGlobalTexture(Shader.PropertyToID(slot), current.tex);
                if (valuesChanged || !hasCurrent || !ReferenceEquals(current.source, BaseTexture(slot)))
                {
                    m_adjustDirty.Add(slot);
                    if (!m_adjustBusy.Contains(slot)) StartAdjustmentRebuild(slot);
                }
            }
        }

        private void RemoveAdjustedTexture(string slot)
        {
            m_adjustDirty.Remove(slot);
            if (m_adjusted.ContainsKey(slot))
            {
                ReleaseAdjustedTexture(slot);
                Texture baseTexture = BaseTexture(slot);
                if (baseTexture != null) Shader.SetGlobalTexture(Shader.PropertyToID(slot), baseTexture);
            }
        }

        private void ReleaseAdjustedTexture(string slot)
        {
            if (m_adjusted.TryGetValue(slot, out (RenderTexture tex, Texture source) current))
            {
                current.tex.Release();
                UnityEngine.Object.Destroy(current.tex);
                m_adjusted.Remove(slot);
            }
        }

        //globals still point at the released copies until the caller's ApplyRenderSettings restores them
        private void ClearAdjustments()
        {
            m_adjustments.Clear();
            SetAdjustmentsJson();
            PersistAdjustments();
            ReleaseAllAdjustedTextures();
        }

        private void ReleaseAllAdjustedTextures()
        {
            foreach (string slot in m_adjusted.Keys.ToList()) ReleaseAdjustedTexture(slot);
            m_adjustDirty.Clear();
            m_vanillaTextures.Clear();
        }

        //source -> GPU copy -> async readback -> Burst job -> upload into a mip-mapped render texture
        private void StartAdjustmentRebuild(string slot)
        {
            m_adjustDirty.Remove(slot);
            Texture source = BaseTexture(slot);
            if (source != null)
            {
                m_adjustBusy.Add(slot);
                bool normal = IsNormalSlot(slot);
                TextureAdjustment adjustment = AdjustmentFor(slot).Clone();
                RenderTexture readback = RenderTexture.GetTemporary(source.width, source.height, 0, AdjustedFormat(normal));
                RenderTexture previousActive = RenderTexture.active;
                Graphics.Blit(source, readback);
                RenderTexture.active = previousActive;
                AsyncGPUReadback.Request(readback, 0, request =>
                {
                    RenderTexture.ReleaseTemporary(readback);
                    if (request.hasError)
                    {
                        Mod.log.Info($"Adjustment readback failed for {slot}");
                        FinishAdjustmentRebuild(slot);
                    }
                    else
                    {
                        NativeArray<Color32> pixels = new NativeArray<Color32>(request.GetData<Color32>(), Allocator.Persistent);
                        JobHandle handle = AdjustPixelsJob.Create(pixels, adjustment, normal).Schedule(pixels.Length, 4096);
                        StaticCoroutine.Start(CompleteAdjustmentRebuild(slot, source, pixels, handle, request.width, request.height));
                    }
                });
            }
            else
            {
                Mod.log.Info($"No source texture for {slot} adjustment");
            }
        }

        private IEnumerator CompleteAdjustmentRebuild(string slot, Texture source, NativeArray<Color32> pixels, JobHandle handle, int width, int height)
        {
            while (!handle.IsCompleted) yield return null;
            handle.Complete();

            //the slot may have been reset or the player left the map while the job ran
            if (m_adjustmentsEnabled && HasActiveTerrain() && HasAdjustment(slot))
            {
                bool normal = IsNormalSlot(slot);
                Texture2D upload = new Texture2D(width, height, TextureFormat.RGBA32, false, normal);
                upload.SetPixelData(pixels, 0);
                upload.Apply(false, false);

                RenderTexture result = CreateAdjustedTarget(width, height, normal);
                RenderTexture previousActive = RenderTexture.active;
                Graphics.Blit(upload, result);
                RenderTexture.active = previousActive;
                UnityEngine.Object.Destroy(upload);

                ReleaseAdjustedTexture(slot);
                m_adjusted[slot] = (result, source);
                Shader.SetGlobalTexture(Shader.PropertyToID(slot), result);
            }
            pixels.Dispose();
            FinishAdjustmentRebuild(slot);
        }

        private void FinishAdjustmentRebuild(string slot)
        {
            m_adjustBusy.Remove(slot);
            if (m_adjustDirty.Contains(slot)) RefreshAdjustedTexture(slot, true);
        }

        private static GraphicsFormat AdjustedFormat(bool normal) =>
            normal ? GraphicsFormat.R8G8B8A8_UNorm : GraphicsFormat.R8G8B8A8_SRGB;

        //mips are generated on the GPU, sampler settings match TryDecodeTexture
        private static RenderTexture CreateAdjustedTarget(int width, int height, bool normal)
        {
            RenderTextureDescriptor descriptor = new RenderTextureDescriptor(width, height, AdjustedFormat(normal), 0)
            {
                useMipMap = true,
                autoGenerateMips = true,
            };
            RenderTexture target = new RenderTexture(descriptor)
            {
                name = "MapTextureReplacerAdjusted",
                anisoLevel = 16,
                filterMode = FilterMode.Trilinear,
                wrapMode = TextureWrapMode.Repeat,
            };
            target.Create();
            return target;
        }
    }
}

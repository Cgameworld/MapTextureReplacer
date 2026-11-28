using Colossal.IO.AssetDatabase;
using MapTextureReplacer.Helpers;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Linq;

namespace MapTextureReplacer.Systems
{
    //the live Options strings always hold the active preset, so editing anything auto-saves into it
    //runtime overlay only: switching tears down and rebuilds the same overrides a pack change does
    public partial class MapTextureReplacerSystem
    {
        public string presetsJsonString = "{}";

        //keeps three tabs fitting in the bar at the window width
        private const int MaxPresetNameLength = 20;

        private List<TexturePreset> m_presets = new List<TexturePreset>();

        private void LoadPresets()
        {
            m_presets = new List<TexturePreset>();
            if (!string.IsNullOrEmpty(Mod.Options.PresetData))
            {
                try
                {
                    m_presets = JsonConvert.DeserializeObject<List<TexturePreset>>(Mod.Options.PresetData)?.Where(p => p != null).ToList() ?? new List<TexturePreset>();
                }
                catch (Exception ex)
                {
                    Mod.errorLog.Error($"Malformed preset settings, presets were reset: {ex.Message}");
                    m_presets = new List<TexturePreset>();
                }
            }
            //older .coc files have no presets, the current settings become Preset 1
            if (m_presets.Count == 0) m_presets.Add(CaptureLivePreset(NextPresetName()));
            Mod.Options.ActivePreset = Math.Max(0, Math.Min(Mod.Options.ActivePreset, m_presets.Count - 1));
            PersistPresets();
        }

        public void AddPreset()
        {
            SyncActivePreset();
            m_presets.Add(CaptureLivePreset(NextPresetName()));
            Mod.Options.ActivePreset = m_presets.Count - 1;
            PersistPresets();
        }

        public void SelectPreset(int index)
        {
            if (index >= 0 && index < m_presets.Count && index != Mod.Options.ActivePreset)
            {
                SyncActivePreset();
                Mod.Options.ActivePreset = index;
                PersistPresets();
                ApplyPreset(m_presets[index]);
            }
        }

        public void DeletePreset(int index)
        {
            if (m_presets.Count > 1 && index >= 0 && index < m_presets.Count)
            {
                int active = Mod.Options.ActivePreset;
                m_presets.RemoveAt(index);
                if (index == active)
                {
                    Mod.Options.ActivePreset = Math.Min(index, m_presets.Count - 1);
                    PersistPresets();
                    ApplyPreset(m_presets[Mod.Options.ActivePreset]);
                }
                else
                {
                    if (index < active) Mod.Options.ActivePreset = active - 1;
                    PersistPresets();
                }
            }
        }

        public void RenamePreset(int index, string name)
        {
            string trimmed = name?.Trim() ?? "";
            if (index >= 0 && index < m_presets.Count && trimmed.Length > 0)
            {
                m_presets[index].Name = trimmed.Length > MaxPresetNameLength ? trimmed.Substring(0, MaxPresetNameLength) : trimmed;
                PersistPresets();
            }
        }

        //only the order changes, the active preset keeps its live settings and just follows to its new index
        public void MovePreset(int from, int to)
        {
            if (from >= 0 && from < m_presets.Count && to >= 0 && to < m_presets.Count && from != to)
            {
                TexturePreset activePreset = m_presets[Mod.Options.ActivePreset];
                TexturePreset moved = m_presets[from];
                m_presets.RemoveAt(from);
                m_presets.Insert(to, moved);
                Mod.Options.ActivePreset = m_presets.IndexOf(activePreset);
                PersistPresets();
            }
        }

        //tiling and adjustments save on a delay, flush them so the snapshot has the latest values
        //tiling only flushes in a map, outside one there are no prefab floats and the diff would come out empty
        private void SyncActivePreset()
        {
            if (HasActiveTerrain()) PersistTiling();
            PersistAdjustments();
            int active = Mod.Options.ActivePreset;
            m_presets[active] = CaptureLivePreset(m_presets[active].Name);
        }

        private static TexturePreset CaptureLivePreset(string name) => new TexturePreset
        {
            Name = name,
            ActiveDropdown = Mod.Options.ActiveDropdown,
            TextureSelectData = Mod.Options.TextureSelectData,
            TilingFloatData = Mod.Options.TilingFloatData,
            TextureAdjustmentData = Mod.Options.TextureAdjustmentData,
        };

        //outside a map only the settings strings change, the next map load applies them
        private void ApplyPreset(TexturePreset preset)
        {
            bool inMap = HasActiveTerrain();
            if (inMap)
            {
                m_adjustmentsEnabled = false;
                RestoreTilingDefaults();
                ClearAllOverrides();
                ReleaseAllAdjustedTextures();
            }

            Mod.Options.ActiveDropdown = preset.ActiveDropdown ?? "none";
            Mod.Options.TilingFloatData = preset.TilingFloatData ?? "";
            Mod.Options.TextureAdjustmentData = preset.TextureAdjustmentData ?? "";
            try
            {
                textureSelectData = string.IsNullOrEmpty(preset.TextureSelectData) ? DefaultSelectData() : JsonConvert.DeserializeObject<List<KeyValuePair<string, string>>>(preset.TextureSelectData);
            }
            catch (Exception ex)
            {
                Mod.errorLog.Error($"Malformed texture selections in '{preset.Name}', using default textures: {ex.Message}");
                textureSelectData = DefaultSelectData();
            }
            PadSelectData();
            SetTextureSelectDataJson();
            LoadAdjustments();

            if (inMap)
            {
                m_terrainMaterialSystem.ApplyRenderSettings();
                ReapplySavedState();
            }
            Mod.log.Info($"Applied {preset.Name}");
        }

        private string NextPresetName()
        {
            int n = 1;
            while (m_presets.Any(p => p.Name == $"Preset {n}")) n++;
            return $"Preset {n}";
        }

        private void PersistPresets()
        {
            Mod.Options.PresetData = JsonConvert.SerializeObject(m_presets);
            presetsJsonString = JsonConvert.SerializeObject(new { names = m_presets.Select(p => p.Name), active = Mod.Options.ActivePreset });
            AssetDatabase.global.SaveSettings();
        }
    }
}

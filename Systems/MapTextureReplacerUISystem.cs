using Colossal.IO.AssetDatabase;
using Colossal.UI.Binding;
using Game.Prefabs;
using Game.Settings;
using Game.UI;
using Newtonsoft.Json;
using Unity.Collections;
using Unity.Entities;

namespace MapTextureReplacer.Systems
{
    public partial class MapTextureReplacerUISystem : UISystemBase
    {
        public MapTextureReplacerSystem systemManaged;
        private ValueBinding<bool> m_WindowOpen;
        private ValueBinding<string> m_ActiveTab;
        private ValueBinding<float> m_PaintCoverage;
        private ValueBinding<float> m_MapCoverage;
        private const float PaintCoverageWarnPercent = 60f;
        private PrefabSystem m_PrefabSystem;
        private EntityQuery m_TerraformingQuery;
        private string m_PaintBrushIcons = "";
        private const float MapCoveragePollSeconds = 2f;
        private float m_NextMapCoveragePoll;
        private bool m_MapCoveragePending;

        protected override void OnCreate()
        {
            this.systemManaged = this.World.GetExistingSystemManaged<MapTextureReplacerSystem>();

            base.OnCreate();

            m_PrefabSystem = World.GetOrCreateSystemManaged<PrefabSystem>();
            m_TerraformingQuery = GetEntityQuery(ComponentType.ReadOnly<TerraformingData>(), ComponentType.ReadOnly<PrefabData>());
            this.AddUpdateBinding(new GetterValueBinding<string>("map_texture", "paint_brush_icons", GetPaintBrushIcons));

            this.AddUpdateBinding(new GetterValueBinding<bool>("map_texture", "in_univeral_mod_menu", () =>
            {
                return Mod.Options?.InUniversalModMenu ?? false;
            }));

            this.AddUpdateBinding(new GetterValueBinding<string>("map_texture", "texture_pack", () =>
            {
                return systemManaged.PackImportedText;
            }));

            this.AddUpdateBinding(new GetterValueBinding<string>("map_texture", "get_detected_packs", () =>
            {
                return systemManaged.importedPacksJsonString;
            }));

            this.AddUpdateBinding(new GetterValueBinding<string>("map_texture", "get_texture_select_data", () =>
            {
                return systemManaged.textureSelectDataJsonString;
            }));

            this.AddBinding(new TriggerBinding("map_texture", "reset_texture_select_data", this.systemManaged.ResetTextureSelectData));

            this.AddBinding(new TriggerBinding("map_texture", "open_texture_zip", this.systemManaged.GetTextureZip));

            this.AddBinding(new TriggerBinding<string>("map_texture", "change_pack", ChangePack));

            //-1 hides the coverage popup, a measured percentage shows it
            m_PaintCoverage = new ValueBinding<float>("map_texture", "paint_coverage", -1f);
            this.AddBinding(m_PaintCoverage);
            this.AddBinding(new TriggerBinding("map_texture", "dismiss_paint_coverage", () => m_PaintCoverage.Update(-1f)));

            this.AddUpdateBinding(new GetterValueBinding<bool>("map_texture", "show_camera_height", () => Mod.Options?.ShowCameraHeight ?? false));

            this.AddUpdateBinding(new GetterValueBinding<float>("map_texture", "camera_height", () => systemManaged.CurrentCameraHeightAboveGround));

            this.AddUpdateBinding(new GetterValueBinding<string>("map_texture", "get_active_pack_dropdown", () => this.systemManaged.GetActivePackDropdown()));
            this.AddBinding(new TriggerBinding<string>("map_texture", "set_active_pack_dropdown", this.systemManaged.SetActivePackDropdown));

            
            this.AddBinding(new TriggerBinding<int, string>("map_texture", "open_image", this.systemManaged.OpenImage));
            this.AddBinding(new TriggerBinding<int>("map_texture", "reset_texture", this.systemManaged.ResetTexture));
            this.AddBinding(new TriggerBinding<string>("map_texture", "reset_group_textures", this.systemManaged.ResetGroupTextures));
            this.AddBinding(new TriggerBinding("map_texture", "clear_texture_paint", ClearTexturePaint));

            //-1 until measured, refreshed whenever the Texture Paint tab is shown
            m_MapCoverage = new ValueBinding<float>("map_texture", "map_coverage", -1f);
            this.AddBinding(m_MapCoverage);

            this.AddUpdateBinding(new GetterValueBinding<string>("map_texture", "get_texture_floats", () => systemManaged.textureFloatsJsonString));
            this.AddBinding(new TriggerBinding<string, float>("map_texture", "change_float_field", this.systemManaged.ChangeFloatField));
            this.AddBinding(new TriggerBinding<string>("map_texture", "reset_tiling", this.systemManaged.ResetTextureFloats));

            this.AddUpdateBinding(new GetterValueBinding<string>("map_texture", "get_texture_adjustments", () => systemManaged.textureAdjustmentsJsonString));
            this.AddBinding(new TriggerBinding<int, string, float>("map_texture", "set_texture_adjustment", this.systemManaged.SetTextureAdjustment));
            this.AddBinding(new TriggerBinding<int, float, float, float>("map_texture", "set_texture_tint", this.systemManaged.SetTextureTint));
            this.AddBinding(new TriggerBinding<int>("map_texture", "reset_texture_adjustment", this.systemManaged.ResetTextureAdjustment));

            this.AddUpdateBinding(new GetterValueBinding<string>("map_texture", "get_presets", () => systemManaged.presetsJsonString));
            this.AddBinding(new TriggerBinding("map_texture", "add_preset", this.systemManaged.AddPreset));
            this.AddBinding(new TriggerBinding<int>("map_texture", "select_preset", this.systemManaged.SelectPreset));
            this.AddBinding(new TriggerBinding<int>("map_texture", "delete_preset", this.systemManaged.DeletePreset));
            this.AddBinding(new TriggerBinding<int, string>("map_texture", "rename_preset", this.systemManaged.RenamePreset));
            this.AddBinding(new TriggerBinding<int, int>("map_texture", "move_preset", this.systemManaged.MovePreset));

            //polled so toggling it in the mod settings page shows up too
            this.AddUpdateBinding(new GetterValueBinding<bool>("map_texture", "show_preset_bar", () => Mod.Options?.ShowPresetBar ?? true));
            this.AddBinding(new TriggerBinding<bool>("map_texture", "set_show_preset_bar", SetShowPresetBar));

            //polled so changes made in the vanilla options menu show up too
            this.AddUpdateBinding(new GetterValueBinding<bool>("map_texture", "roadside_visual", () => SharedSettings.instance?.gameplay?.roadsideVisual ?? true));
            this.AddBinding(new TriggerBinding<bool>("map_texture", "set_roadside_visual", SetRoadsideVisual));

            m_WindowOpen = new ValueBinding<bool>("map_texture", "window_open", false);
            this.AddBinding(m_WindowOpen);
            this.AddBinding(new TriggerBinding<bool>("map_texture", "window_open", SetWindowOpen));

            m_ActiveTab = new ValueBinding<string>("map_texture", "active_tab", "GRASS");
            this.AddBinding(m_ActiveTab);
            this.AddBinding(new TriggerBinding<string>("map_texture", "active_tab", SetActiveTab));
        }

        public void SetWindowOpen(bool open)
        {
            if (open)
            {
                systemManaged.PrepareTextureFloatSliders();
                if (m_ActiveTab.value == "TEXTURE_PAINT") RefreshMapCoverage();
            }
            m_WindowOpen.Update(open);
        }

        public void SetActiveTab(string tab)
        {
            m_ActiveTab.Update(tab);
            if (tab == "TEXTURE_PAINT") RefreshMapCoverage();
        }

        //re-measure while the Texture Paint tab is visible so painting updates the percentage live
        protected override void OnUpdate()
        {
            base.OnUpdate();
            if (m_WindowOpen.value && m_ActiveTab.value == "TEXTURE_PAINT" && !m_MapCoveragePending && UnityEngine.Time.realtimeSinceStartup >= m_NextMapCoveragePoll)
            {
                RefreshMapCoverage();
            }
        }

        private void RefreshMapCoverage()
        {
            m_MapCoveragePending = true;
            m_NextMapCoveragePoll = UnityEngine.Time.realtimeSinceStartup + MapCoveragePollSeconds;
            systemManaged.MeasurePaintCoverage(percent =>
            {
                m_MapCoveragePending = false;
                m_MapCoverage.Update(percent);
            }, () => m_MapCoveragePending = false);
        }

        public void ClearTexturePaint()
        {
            systemManaged.ClearTexturePaint();
            m_MapCoverage.Update(0f);
        }

        //icons indexed by Extra slot (0-3), read once from the vanilla material brush prefabs
        private string GetPaintBrushIcons()
        {
            if (m_PaintBrushIcons.Length == 0 && !m_TerraformingQuery.IsEmptyIgnoreFilter)
            {
                string[] icons = new string[4];
                using (NativeArray<Entity> entities = m_TerraformingQuery.ToEntityArray(Allocator.Temp))
                {
                    foreach (Entity entity in entities)
                    {
                        if (m_PrefabSystem.TryGetPrefab(entity, out TerraformingPrefab prefab) && prefab.TryGet(out TerrainMaterialProperties props) && props.m_Type != TerrainMaterialType.None && prefab.TryGet(out UIObject ui))
                        {
                            icons[(int)props.m_Type - (int)TerrainMaterialType.Extra1] = ui.m_Icon;
                        }
                    }
                }
                m_PaintBrushIcons = JsonConvert.SerializeObject(icons);
                Mod.log.Info($"Paint brush icons {m_PaintBrushIcons}");
            }
            return m_PaintBrushIcons;
        }

        public void ChangePack(string pack)
        {
            systemManaged.ChangePack(pack);
            if (systemManaged.IsLegacyPack(pack))
            {
                systemManaged.MeasurePaintCoverage(percent =>
                {
                    if (percent > PaintCoverageWarnPercent) m_PaintCoverage.Update(percent);
                });
            }
        }

        public void SetShowPresetBar(bool show)
        {
            Mod.Options.ShowPresetBar = show;
            AssetDatabase.global.SaveSettings();
        }

        public void SetRoadsideVisual(bool enabled)
        {
            GameplaySettings gameplay = SharedSettings.instance?.gameplay;
            if (gameplay != null)
            {
                gameplay.roadsideVisual = enabled;
                gameplay.Apply();
                AssetDatabase.global.SaveSettings();
            }
        }
    }
}

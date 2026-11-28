using Colossal.IO.AssetDatabase;
using Game;
using Game.Prefabs;
using Game.Prefabs.Terrain;
using Game.UI.InGame;
using MapTextureReplacer.Helpers;
using Newtonsoft.Json;
using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using Unity.Entities;
using Unity.Entities.UniversalDelegates;
using UnityEngine;

namespace MapTextureReplacer.Systems
{
    public partial class MapTextureReplacerInGameLoadedSystem : GameSystemBase
    {
        private MapTextureReplacerSystem m_mapTextureReplacerSystem;
        private PrefabSystem m_prefabSystem;

        protected override void OnCreate()
        {
        }

        public void RunAction()
        {
            m_mapTextureReplacerSystem = World.GetOrCreateSystemManaged<MapTextureReplacerSystem>();
            m_prefabSystem = World.GetOrCreateSystemManaged<PrefabSystem>();

            base.OnCreate();

            //grab asset packs

            //check local
            foreach (PrefabAsset asset in AssetDatabase.user.GetAssets(default(SearchFilter<PrefabAsset>)))
            {
                CheckPrefabs(asset, "local");
            }

            //check downloaded from paradox mods
            foreach (PrefabAsset asset in AssetDatabase<ParadoxMods>.instance.GetAssets(default(SearchFilter<PrefabAsset>)))
            {
                CheckPrefabs(asset, "pdx");
            }

            AddVanillaPrefabs();
            m_mapTextureReplacerSystem.SerializeImportedPacksWithSource();

            StaticCoroutine.Start(ReapplyTexture(m_mapTextureReplacerSystem));
        }
        private void CheckPrefabs(PrefabAsset asset, string source)
        {
            PrefabBase prefab = asset.Load<PrefabBase>(Array.Empty<IAssetDatabase>());
            if (prefab is TerrainRenderSettingsPrefab settings) AddTerrainPack(settings, source);
        }

        //vanilla biome prefabs are only reachable through the prefab system's internal list; mediterranean then arid first, then stock/others, base theme always last
        private void AddVanillaPrefabs()
        {
            FieldInfo prefabsField = typeof(PrefabSystem).GetField("m_Prefabs", BindingFlags.Instance | BindingFlags.NonPublic);
            if (!(prefabsField?.GetValue(m_prefabSystem) is List<PrefabBase> prefabs))
            {
                Mod.log.Info("PrefabSystem.m_Prefabs not found, skipping vanilla terrain prefabs");
                return;
            }

            List<TerrainRenderSettingsPrefab> vanilla = new List<TerrainRenderSettingsPrefab>();
            TerrainRenderSettingsPrefab stock = StockTerrainPrefab();
            if (stock != null) vanilla.Add(stock);

            foreach (PrefabBase prefab in prefabs)
            {
                if (prefab is TerrainRenderSettingsPrefab settings && AssetDatabase.global.resources.prefabsMap.TryGetGuid(settings, out _)) vanilla.Add(settings);
            }

            foreach (TerrainRenderSettingsPrefab settings in vanilla.OrderBy(p => VanillaRank(p.name)))
            {
                AddTerrainPack(settings, "vanilla");
            }
        }

        private static int VanillaRank(string prefabName) => prefabName.Contains("Mediterranean") ? 0 : prefabName.Contains("Arid") ? 1 : prefabName == "DefaultTerrainRenderSettings" ? 3 : 2;

        private TerrainRenderSettingsPrefab StockTerrainPrefab()
        {
            EntityQuery query = GetEntityQuery(ComponentType.ReadOnly<NewMapSettingsData>());
            return query.TryGetSingleton(out NewMapSettingsData data) && m_prefabSystem.TryGetPrefab(data.m_DefaultTerrainRenderSettings, out TerrainRenderSettingsPrefab stock) ? stock : null;
        }

        private void AddTerrainPack(TerrainRenderSettingsPrefab settings, string source)
        {
            string key = settings.GetPrefabID().ToString();
            if (m_mapTextureReplacerSystem.importedPacks.TryAdd(key, source == "vanilla" ? VanillaDisplayName(settings.name) : settings.name))
            {
                Mod.log.Info($"Found {source} terrain prefab {key}");
                m_mapTextureReplacerSystem.packSources[key] = source;
                m_mapTextureReplacerSystem.packValidSlots[key] = m_mapTextureReplacerSystem.ValidSlotsForPrefab(settings);
            }
        }

        //"DefaultAridTerrainRenderSettings" -> "Vanilla Arid Theme", "DefaultTerrainRenderSettings" -> "Vanilla Base Theme"
        private static string VanillaDisplayName(string prefabName)
        {
            Match match = Regex.Match(prefabName, "^Default(.*)TerrainRenderSettings$");
            if (!match.Success) return prefabName;
            string theme = Regex.Replace(match.Groups[1].Value, "(?<=[a-z0-9])(?=[A-Z])", " ");
            return $"Vanilla {(theme.Length > 0 ? theme : "Base")} Theme";
        }

        static IEnumerator ReapplyTexture(MapTextureReplacerSystem m_mapTextureReplacerSystem)
        {
            //wait for the game world textures to show?
            yield return new WaitForEndOfFrame();
            yield return new WaitForEndOfFrame();
            yield return new WaitForEndOfFrame();

            //snapshot this map's pristine float defaults (for Reset) before applying any saved tiling
            m_mapTextureReplacerSystem.CaptureFloatDefaults();
            m_mapTextureReplacerSystem.ApplySavedTiling();
            m_mapTextureReplacerSystem.RefreshIgnoredRockTiling();
            m_mapTextureReplacerSystem.PrepareTextureFloatSliders();

            for (int i = 0; i < m_mapTextureReplacerSystem.textureSelectData.Count; i++)
            {
                if (m_mapTextureReplacerSystem.textureSelectData[i].Value != "none")
                {
                    m_mapTextureReplacerSystem.OpenImage(i, m_mapTextureReplacerSystem.textureSelectData[i].Value);
                }
            }

            //after the saved textures so each adjusted slot builds once from its final source
            m_mapTextureReplacerSystem.EnableAdjustments();

            yield break;
        }
        protected override void OnUpdate()
        {

        }
    }
}

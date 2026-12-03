import { bindValue, trigger } from "cs2/api";

const GROUP = "map_texture";

// --- window state ---
export const WindowOpen$ = bindValue<boolean>(GROUP, "window_open", false);
export const SetWindowOpen = (open: boolean) => trigger(GROUP, "window_open", open);
export const ActiveTab$ = bindValue<string>(GROUP, "active_tab", "GRASS");
export const SetActiveTab = (id: string) => trigger(GROUP, "active_tab", id);

// --- data getters (C# -> UI) ---
export const DetectedPacks$ = bindValue<string>(GROUP, "get_detected_packs", "{}");
export const TextureSelectData$ = bindValue<string>(GROUP, "get_texture_select_data", "[]");
export const TextureFloats$ = bindValue<string>(GROUP, "get_texture_floats", "[]");
export const ActivePackDropdown$ = bindValue<string>(GROUP, "get_active_pack_dropdown", "none");
export const TexturePack$ = bindValue<string>(GROUP, "texture_pack", "");
export const RoadsideVisual$ = bindValue<boolean>(GROUP, "roadside_visual", true);
export const PaintCoverage$ = bindValue<number>(GROUP, "paint_coverage", -1);
export const MapCoverage$ = bindValue<number>(GROUP, "map_coverage", -1);
export const PaintBrushIcons$ =bindValue<string>(GROUP, "paint_brush_icons", "");
export const TextureAdjustments$ = bindValue<string>(GROUP, "get_texture_adjustments", "[]");
export const Presets$ = bindValue<string>(GROUP, "get_presets", "{}");
export const ShowPresetBar$ = bindValue<boolean>(GROUP, "show_preset_bar", true);

// --- vanilla interface options ---
export const TextScale$ = bindValue<number>("options", "textScale", 1);

// --- triggers (UI -> C#) ---
export const ChangePack = (value: string) => trigger(GROUP, "change_pack", value);
export const SetActivePackDropdown = (value: string) => trigger(GROUP, "set_active_pack_dropdown", value);
export const ResetTextureSelectData = () => trigger(GROUP, "reset_texture_select_data");
export const OpenTextureZip = () => trigger(GROUP, "open_texture_zip");
export const OpenImage = (index: number, path: string) => trigger(GROUP, "open_image", index, path);
export const ResetTexture = (index: number) => trigger(GROUP, "reset_texture", index);
export const ResetGroupTextures = (group: string) => trigger(GROUP, "reset_group_textures", group);
export const ClearTexturePaint = () => trigger(GROUP, "clear_texture_paint");
export const DismissPaintCoverage = () => trigger(GROUP, "dismiss_paint_coverage");
export const ChangeFloatField = (name: string, value: number) => trigger(GROUP, "change_float_field", name, value);
export const ResetTiling = (group: string) => trigger(GROUP, "reset_tiling", group);
export const SetRoadsideVisual = (enabled: boolean) => trigger(GROUP, "set_roadside_visual", enabled);
export const SetTextureAdjustment = (index: number, field: string, value: number) => trigger(GROUP, "set_texture_adjustment", index, field, value);
export const SetTextureTint = (index: number, r: number, g: number, b: number) => trigger(GROUP, "set_texture_tint", index, r, g, b);
export const ResetTextureAdjustment = (index: number) => trigger(GROUP, "reset_texture_adjustment", index);
export const AddPreset = () => trigger(GROUP, "add_preset");
export const SelectPreset = (index: number) => trigger(GROUP, "select_preset", index);
export const DeletePreset = (index: number) => trigger(GROUP, "delete_preset", index);
export const RenamePreset = (index: number, name: string) => trigger(GROUP, "rename_preset", index, name);
export const MovePreset = (from: number, to: number) => trigger(GROUP, "move_preset", from, to);
export const SetShowPresetBar = (show: boolean) => trigger(GROUP, "set_show_preset_bar", show);

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useValue } from 'cs2/api';
import { Scrollable } from 'cs2/ui';
import engine from 'cohtml/cohtml';
import { VanillaComponentsResolver } from '../../types/internal';
import styles from './MapTextureReplacerWindow.module.scss';
import DraggablePanel from './DraggablePanel';
import Dropdown, { DropdownOption } from './Dropdown';
import Slider from './Slider';
import TextureSelect from './TextureSelect';
import ToggleButton from './ToggleButton';
import ClearTexturePaintButton from './ClearTexturePaintButton';
import PaintBrushFoldouts from './PaintBrushFoldouts';
import TextureAdjustmentPanel from './TextureAdjustmentPanel';
import PresetTabs from './PresetTabs';
import PresetSettingsPanel from './PresetSettingsPanel';
import {
    WindowOpen$, SetWindowOpen, ActiveTab$, SetActiveTab,
    DetectedPacks$, ActivePackDropdown$, TexturePack$, TextureFloats$, RoadsideVisual$,
    ChangePack, SetActivePackDropdown, ResetTextureSelectData, OpenTextureZip,
    ChangeFloatField, ResetTiling, ResetGroupTextures, SetRoadsideVisual, TextScale$,
} from '../bindings';

// mirrors the vanilla Gameplay > Roadside Visuals option
const RoadsideVisualToggle: React.FC = () => {
    const enabled = useValue(RoadsideVisual$);
    return (
        <div className="field_MBO" style={{ minHeight: '52.5rem' }}>
            <div className="label_DGc label_ZLb">Roadside Visuals</div>
            <ToggleButton active={enabled} onClick={() => SetRoadsideVisual(!enabled)} />
        </div>
    );
};

interface FloatEntry {
    name: string;
    label: string;
    value: number;
    min: number;
    max: number;
    group: string;
    extra: number;  // parent Extra index (1-4), 0 for non-extra fields
    alert?: string | null;  // legacy-pack value that was ignored on load; shown as a warning triangle tooltip
    options?: { value: number; label: string }[] | null;  // set for enum fields (e.g. roadside material), rendered as a dropdown
}

// label/column layout copied from Slider so the dropdown's left edge lines up with the slider tracks
const FloatDropdown: React.FC<{ entry: FloatEntry }> = ({ entry }) => (
    <div className="field_MBO" style={{ minHeight: '52.5rem' }}>
        <div className="row_d2o">
            <div className="label_ZLb label_test2" style={{ width: '140rem', marginRight: '12rem', display: 'flex', alignItems: 'center', overflow: 'visible' }}>
                {entry.label}
            </div>
            <div style={{ flexGrow: 1, flexShrink: 1, width: '55%', position: 'relative', left: '20rem' }}>
                <Dropdown
                    options={(entry.options ?? []).map(o => ({ value: String(o.value), label: o.label }))}
                    selected={String(entry.value)}
                    onSelectionChanged={(v) => ChangeFloatField(entry.name, Number(v))}
                    style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
                />
            </div>
        </div>
    </div>
);

const useFloats = (): FloatEntry[] => {
    const raw = useValue(TextureFloats$);
    try { return JSON.parse(raw || '[]'); } catch { return []; }
};

// sliders for a group, optionally narrowed to a single parent Extra index
const TilingSliderList: React.FC<{ group: string; extra?: number }> = ({ group, extra }) => {
    const matching = useFloats().filter(f => f.group === group && (extra === undefined || f.extra === extra));
    return (
        <>
            {matching.map(f => f.options
                ? <FloatDropdown key={f.name} entry={f} />
                : <Slider key={f.name} title={f.label} min={f.min} max={f.max} value={f.value} alert={f.alert} onChange={(v) => ChangeFloatField(f.name, v)} />
            )}
        </>
    );
};

// textures reset before tiling so the tiling push lands after ApplyRenderSettings
const ResetTilingButton: React.FC<{ group: string; label: string; resetTextures?: boolean }> = ({ group, label, resetTextures }) => (
    <div className="field_MBO" style={{ minHeight: '52.5rem' }}>
        <button className="button_WWa button_SH8" onClick={() => { if (resetTextures) ResetGroupTextures(group); ResetTiling(group); engine.trigger('audio.playSound', 'select-item', 1); }}>
            Reset {label}
        </button>
    </div>
);

const TilingSliders: React.FC<{ group: string; resetLabel: string }> = ({ group, resetLabel }) => {
    if (!useFloats().some(f => f.group === group)) return null;
    return (
        <div>
            <TilingSliderList group={group} />
            <ResetTilingButton group={group} label={resetLabel} />
        </div>
    );
};

const MapTextureReplacerWindow: React.FC = () => {
    const open = useValue(WindowOpen$);
    const persistedPack = useValue(ActivePackDropdown$);
    const detected = useValue(DetectedPacks$);
    const texturePack = useValue(TexturePack$);
    const activeTab = useValue(ActiveTab$);
    const textScale = useValue(TextScale$);

    const [selectedPack, setSelectedPack] = useState<string>(persistedPack);
    const [zipOptions, setZipOptions] = useState<DropdownOption[]>([]);
    const [adjustingIndex, setAdjustingIndex] = useState<number | null>(null);
    const [presetLoading, setPresetLoading] = useState(false);
    const [presetSettingsOpen, setPresetSettingsOpen] = useState(false);
    const lastTexturePackRef = useRef<string>(texturePack); // baseline so we ignore the value present at mount

    // the adjustment panel belongs to a row on the current tab
    useEffect(() => { setAdjustingIndex(null); }, [activeTab]);

    // the adjustment and preset panels share the attachment slot, opening one closes the other
    const toggleAdjust = (index: number) => {
        setPresetSettingsOpen(false);
        setAdjustingIndex(current => current === index ? null : index);
    };
    const togglePresetSettings = () => {
        setAdjustingIndex(null);
        setPresetSettingsOpen(open => !open);
    };
    const textureSelect = (index: number, label: string) => (
        <TextureSelect index={index} label={label} packOptions={packOptions} adjustingIndex={adjustingIndex} onAdjust={toggleAdjust} />
    );

    // mirror the persisted (C#) base-pack selection
    useEffect(() => { setSelectedPack(persistedPack); }, [persistedPack]);

    // a zip chosen via the file dialog arrives as "name,path" on the texture_pack binding.
    // Only react to a genuine change (not the stale value already present at mount).
    useEffect(() => {
        if (texturePack === lastTexturePackRef.current) return;
        lastTexturePackRef.current = texturePack;
        if (texturePack && texturePack !== ',' && texturePack.includes(',')) {
            setZipOptions(prev => prev.some(o => o.value === texturePack) ? prev : [...prev, { value: texturePack, label: texturePack.split(',')[0] }]);
            setSelectedPack(texturePack);
            ChangePack(texturePack);
            SetActivePackDropdown(texturePack);
        }
    }, [texturePack]);

    const packOptions = useMemo<DropdownOption[]>(() => {
        try {
            const obj = JSON.parse(detected || '{}');
            return Object.keys(obj).map(key => ({ value: key, label: obj[key].name, source: obj[key].source, slots: obj[key].slots }));
        } catch {
            return [];
        }
    }, [detected]);

    const { TabBar, Tab } = VanillaComponentsResolver.instance;

    const onSelectTab = (id: unknown) => {
        engine.trigger('audio.playSound', 'select-item', 1);
        SetActiveTab(id as string);
    };

    const onBasePackChange = (value: string) => {
        ResetTextureSelectData();
        if (value === 'loadzipfile') {
            OpenTextureZip();
            return;
        }

        setSelectedPack('Loading...');
        setTimeout(() => {
            ChangePack(value);
            SetActivePackDropdown(value);
            setSelectedPack(value);
        }, 100);
    };

    const basePackOptions: DropdownOption[] = [
        { value: 'none', label: 'Default' },
        ...packOptions,
        ...zipOptions,
        { value: 'loadzipfile', label: 'Load from zip...' },
    ];

    const TABS: { id: string; label: string; width: number; content: React.ReactNode }[] = [
        {
            id: 'GRASS', label: 'Grass', width: 84, content: (
                <>
                    {textureSelect(0, "Grass Diffuse")}
                    {textureSelect(1, "Grass Normal")}
                    <TilingSliders group="grass" resetLabel="Grass" />
                </>
            )
        },
        {
            id: 'DIRT', label: 'Dirt', width: 80, content: (
                <>
                    {textureSelect(2, "Dirt Diffuse")}
                    {textureSelect(3, "Dirt Normal")}
                    <TilingSliders group="dirt" resetLabel="Dirt" />
                </>
            )
        },
        {
            id: 'ROCK', label: 'Rock', width: 82, content: (
                <>
                    {textureSelect(4, "Rock Diffuse")}
                    {textureSelect(5, "Rock Normal")}
                    <TilingSliders group="rock" resetLabel="Rock" />
                </>
            )
        },
        {
            id: 'TEXTURE_PAINT', label: 'Texture Paint', width: 139, content: (
                <>
                    <ClearTexturePaintButton />
                    <PaintBrushFoldouts brushFields={(i) => (
                        <>
                            {textureSelect(6 + i * 2, "Diffuse")}
                            {textureSelect(7 + i * 2, "Normal")}
                            <TilingSliderList group="extra" extra={i + 1} />
                        </>
                    )} />
                    <ResetTilingButton group="extra" label="Texture Paint" resetTextures />
                </>
            )
        },
        {
            id: 'ROADSIDE', label: 'Roadside', width: 110, content: (
                <>
                    <RoadsideVisualToggle />
                    <TilingSliders group="roadside" resetLabel="Roadside" />
                </>
            )
        },
        {
            id: 'COMMON', label: 'Common', width: 110, content: <TilingSliders group="common" resetLabel="Common" />
        },
    ];

    if (!open) return null;

    const active = TABS.find(t => t.id === activeTab) ?? TABS[0];

    return (
        <DraggablePanel
            title="Map Texture Replacer"
            onClose={() => SetWindowOpen(false)}
            style={{ width: '450rem' }}
            attachment={adjustingIndex !== null
                ? <TextureAdjustmentPanel index={adjustingIndex} onClose={() => setAdjustingIndex(null)} />
                : presetSettingsOpen ? <PresetSettingsPanel onClose={() => setPresetSettingsOpen(false)} /> : null}
        >
            <div style={{ padding: '8rem' }}>
                <PresetTabs onLoadingChange={setPresetLoading} onToggleSettings={togglePresetSettings} />

                <div className="field_MBO" style={{ minHeight: '52.5rem', marginTop: '4rem' }}>
                    <div className="label_DGc label_ZLb">Base Pack</div>
                    <div style={{ width: '67%' }}>
                        <Dropdown options={basePackOptions} selected={presetLoading ? 'Loading...' : selectedPack} onSelectionChanged={onBasePackChange} />
                    </div>
                </div>

                <TabBar className={styles.tabBar}>
                    {TABS.map(tab => (
                        <Tab key={tab.id} id={tab.id} selectedId={activeTab} onSelect={onSelectTab} className={styles.tab}>
                            <div className={styles.tabLabel} style={{ width: `${tab.width * textScale}rem` }}>{tab.label}</div>
                        </Tab>
                    ))}
                </TabBar>

                <Scrollable vertical trackVisibility="reserve" style={{ maxHeight: '570rem', marginTop: '8rem' }}>
                    {active.content}
                </Scrollable>

            </div>
        </DraggablePanel>
    );
};

export default MapTextureReplacerWindow;

import React, { useEffect, useState } from 'react';
import { useValue } from 'cs2/api';
import engine from 'cohtml/cohtml';
import { RgbaColor, VanillaComponentsResolver } from '../../types/internal';
import { PanelFrame } from './DraggablePanel';
import Slider from './Slider';
import { TextureAdjustments$, SetTextureAdjustment, SetTextureTint, ResetTextureAdjustment } from '../bindings';

export interface TextureAdjustment {
    Brightness: number;
    Contrast: number;
    Saturation: number;
    TintStrength: number;
    TintR: number;
    TintG: number;
    TintB: number;
    Shine: number;
    NormalStrength: number;
    Rotation: number;
}

interface AdjustmentField {
    field: keyof TextureAdjustment;
    label: string;
    min: number;
    max: number;
}

// field names match the C# TextureAdjustment members
const DIFFUSE_FIELDS: AdjustmentField[] = [
    { field: 'Brightness', label: 'Brightness', min: -100, max: 100 },
    { field: 'Contrast', label: 'Contrast', min: -100, max: 100 },
    { field: 'Saturation', label: 'Saturation', min: -100, max: 100 },
    { field: 'Shine', label: 'Shine', min: 0, max: 100 },
];

const NORMAL_FIELDS: AdjustmentField[] = [
    { field: 'NormalStrength', label: 'Strength', min: 0, max: 200 },
    { field: 'Rotation', label: 'Rotation', min: -180, max: 180 },
];

// indexed by slot pair (slot index / 2), mirrors MapTextureReplacerSystem.SlotOrder
const MATERIAL_NAMES = ['Grass', 'Dirt', 'Rock', 'Dry Paint', 'Lush Paint', 'Dirt Paint', 'Sand Paint'];

const DEFAULT_ADJUSTMENT: TextureAdjustment = {
    Brightness: 0, Contrast: 0, Saturation: 0, TintStrength: 0, TintR: 1, TintG: 1, TintB: 1, Shine: 0, NormalStrength: 100, Rotation: 0,
};

export const isNormalSlot = (index: number) => index % 2 === 1;

export const slotTitle = (index: number) => `${MATERIAL_NAMES[Math.floor(index / 2)] ?? 'Texture'} ${isNormalSlot(index) ? 'Normal' : 'Diffuse'}`;

export const useAdjustment = (index: number): TextureAdjustment => {
    const raw = useValue(TextureAdjustments$);
    try { return { ...DEFAULT_ADJUSTMENT, ...(JSON.parse(raw || '[]')[index] ?? {}) }; } catch { return DEFAULT_ADJUSTMENT; }
};

// mirrors C# TextureAdjustment.IsIdentity
export const isAdjusted = (index: number, a: TextureAdjustment): boolean => {
    const changed = (value: number, identity: number) => Math.abs(value - identity) > 1e-4;
    return isNormalSlot(index)
        ? changed(a.NormalStrength, 100) || changed(a.Rotation, 0)
        : changed(a.Brightness, 0) || changed(a.Contrast, 0) || changed(a.Saturation, 0) || changed(a.TintStrength, 0) || changed(a.Shine, 0);
};

// mirrored locally so the open picker doesn't wait on the C# round trip
const TintSwatch: React.FC<{ index: number; adjustment: TextureAdjustment }> = ({ index, adjustment }) => {
    const { ColorCustomizeField } = VanillaComponentsResolver.instance;
    const [color, setColor] = useState<RgbaColor>({ r: adjustment.TintR, g: adjustment.TintG, b: adjustment.TintB, a: 1 });

    useEffect(() => {
        setColor({ r: adjustment.TintR, g: adjustment.TintG, b: adjustment.TintB, a: 1 });
    }, [adjustment.TintR, adjustment.TintG, adjustment.TintB]);

    const onChange = (next: RgbaColor) => {
        setColor({ ...next, a: 1 });
        SetTextureTint(index, next.r, next.g, next.b);
    };

    return (
        <div style={{ marginLeft: '12rem', flex: '0 0 auto' }}>
            <ColorCustomizeField value={color} onChange={onChange} />
        </div>
    );
};

const TextureAdjustmentPanel: React.FC<{ index: number; onClose: () => void }> = ({ index, onClose }) => {
    const adjustment = useAdjustment(index);
    const fields = isNormalSlot(index) ? NORMAL_FIELDS : DIFFUSE_FIELDS;

    return (
        <PanelFrame title={slotTitle(index)} onClose={onClose} style={{ width: '400rem', marginLeft: '6rem' }}>
            <div style={{ padding: '8rem' }}>
                {fields.map(f => (
                    <Slider key={f.field} title={f.label} min={f.min} max={f.max} step={1} value={adjustment[f.field]} onChange={(v) => SetTextureAdjustment(index, f.field, v)} />
                ))}
                {!isNormalSlot(index) && (
                    <Slider
                        title="Tint"
                        min={0}
                        max={100}
                        step={1}
                        value={adjustment.TintStrength}
                        labelAccessory={<TintSwatch index={index} adjustment={adjustment} />}
                        onChange={(v) => SetTextureAdjustment(index, 'TintStrength', v)}
                    />
                )}
                <div className="field_MBO" style={{ minHeight: '52.5rem' }}>
                    <button className="button_WWa button_SH8" onClick={() => { ResetTextureAdjustment(index); engine.trigger('audio.playSound', 'select-item', 1); }}>
                        Reset Adjustments
                    </button>
                </div>
            </div>
        </PanelFrame>
    );
};

export default TextureAdjustmentPanel;
